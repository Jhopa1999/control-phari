import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RoleCode } from '../auth/role-code';
import { NotificationListDto } from './dto/notification-response.dto';
import {
  NOTIFICATION_MAX_MESSAGE,
  NOTIFICATION_MAX_TITLE,
  groupedCount,
  truncateText,
} from './notification-text';

/** Tipos de evento que generan notificaciones (NOT-01). */
export enum NotificationType {
  APPROVAL_PENDING = 'APPROVAL_PENDING',
  PLAN_PENDING_AUTHORIZATION = 'PLAN_PENDING_AUTHORIZATION',
  PLAN_AUTHORIZED = 'PLAN_AUTHORIZED',
  PLAN_RETURNED = 'PLAN_RETURNED',
  TASK_ASSIGNED = 'TASK_ASSIGNED',
  /** Una tarea llegó a «En revisión» (a líderes del proceso y jefes del área). */
  TASK_REVIEW_REQUESTED = 'TASK_REVIEW_REQUESTED',
  /** Una tarea en revisión fue aprobada y quedó terminada (al responsable). */
  TASK_APPROVED = 'TASK_APPROVED',
  /** Una tarea en revisión fue devuelta a «En curso» (al responsable). */
  TASK_RETURNED = 'TASK_RETURNED',
  DOCUMENT_PENDING_APPROVAL = 'DOCUMENT_PENDING_APPROVAL',
  DOCUMENT_APPROVED = 'DOCUMENT_APPROVED',
  DOCUMENT_REJECTED = 'DOCUMENT_REJECTED',
  PLAN_TASKS_COMPLETED = 'PLAN_TASKS_COMPLETED',
  CLOSURE_REQUESTED = 'CLOSURE_REQUESTED',
  CLOSURE_APPROVED = 'CLOSURE_APPROVED',
  CLOSURE_REJECTED = 'CLOSURE_REJECTED',
  /** Terminaron las tareas y aún faltan documentos de cierre (a líderes; agrupada por persona). */
  CLOSURE_DOCS_PENDING = 'CLOSURE_DOCS_PENDING',
  PROJECT_REOPENED = 'PROJECT_REOPENED',
  COMMITMENT_ASSIGNED = 'COMMITMENT_ASSIGNED',
  /** Una solicitud fue devuelta en triage con un motivo (a quien la registró). */
  REQUEST_RETURNED = 'REQUEST_RETURNED',
  /** Una solicitud fue rechazada en triage con un motivo (a quien la registró). */
  REQUEST_REJECTED = 'REQUEST_REJECTED',
  /** Una solicitud devuelta fue reenviada a triage (a los jefes de área). */
  REQUEST_RESUBMITTED = 'REQUEST_RESUBMITTED',
  /** El gasto de IA del mes alcanzó el umbral de alerta (solo administradores). */
  AI_BUDGET_ALERT = 'AI_BUDGET_ALERT',
  /** Se agotó el presupuesto mensual de IA (solo administradores). */
  AI_BUDGET_EXCEEDED = 'AI_BUDGET_EXCEEDED',
  /** Una bitácora o reporte semanal fue marcado como revisado (al autor). */
  WORKLOG_REVIEWED = 'WORKLOG_REVIEWED',
  /** Una bitácora o reporte semanal fue devuelto a borrador con un motivo (al autor). */
  WORKLOG_RETURNED = 'WORKLOG_RETURNED',
  /** Una actividad recurrente ya entro en su ventana de preparacion. */
  RECURRING_WINDOW_OPEN = 'RECURRING_WINDOW_OPEN',
  /** Una actividad recurrente vence hoy. */
  RECURRING_DUE_TODAY = 'RECURRING_DUE_TODAY',
  /** Una actividad recurrente paso a vencida sin completarse. */
  RECURRING_OVERDUE = 'RECURRING_OVERDUE',
  /** Un compromiso vence mañana (a la persona asignada o responsable). */
  COMMITMENT_DUE_SOON = 'COMMITMENT_DUE_SOON',
  /** Un compromiso vence hoy. */
  COMMITMENT_DUE_TODAY = 'COMMITMENT_DUE_TODAY',
  /** Un compromiso quedó vencido sin completarse. */
  COMMITMENT_OVERDUE = 'COMMITMENT_OVERDUE',
  /** Una persona fue incluida como participante de una reunión (enlace al acta). */
  MEETING_PARTICIPANT_ADDED = 'MEETING_PARTICIPANT_ADDED',
  /** Te mencionaron en el chat (agrupada por conversación mientras no se lea). */
  CHAT_MENTION = 'CHAT_MENTION',
  /** Mensaje nuevo en un directo o un grupo (agrupada por conversación). */
  CHAT_DIRECT_MESSAGE = 'CHAT_DIRECT_MESSAGE',
  /** Te mencionaron en la bitácora de un proyecto o de una tarea (agrupada por objeto). */
  PROJECT_NOTE_MENTION = 'PROJECT_NOTE_MENTION',
  /** Nota nueva en una tarea de la que eres responsable (agrupada por tarea). */
  PROJECT_NOTE_ON_MY_TASK = 'PROJECT_NOTE_ON_MY_TASK',
}

export interface NotifyInput {
  userIds: Iterable<string | null | undefined>;
  /** El autor de la acción no se notifica a sí mismo. */
  excludeUserId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  requestId?: string | null;
}


/**
 * Centro de notificaciones (NOT-01): persiste notificaciones por usuario a
 * partir de eventos reales del backend y resuelve los destinatarios según los
 * roles y procesos actuales. Las notificaciones son un efecto secundario: un
 * fallo al crearlas se registra en el log y nunca revierte la acción de negocio.
 */
@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ------------------------------------------------------------ escritura

  async notify(input: NotifyInput): Promise<void> {
    try {
      const ids = new Set<string>();
      for (const id of input.userIds) {
        if (id && id !== input.excludeUserId) ids.add(id);
      }
      if (ids.size === 0) return;
      const active = await this.prisma.user.findMany({
        where: { id: { in: [...ids] }, active: true },
        select: { id: true },
      });
      if (active.length === 0) return;
      await this.prisma.notification.createMany({
        data: active.map((u) => ({
          userId: u.id,
          type: input.type,
          title: truncateText(input.title, NOTIFICATION_MAX_TITLE),
          message: truncateText(input.message, NOTIFICATION_MAX_MESSAGE),
          link: input.link ?? null,
          requestId: input.requestId ?? null,
        })),
      });
    } catch (error) {
      this.logger.warn(
        `No fue posible registrar la notificación ${input.type}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Notificación agrupada por elemento (chat, BL-091): si la persona ya tiene
   * una no leída del mismo tipo cuyo enlace empieza por linkPrefix, la
   * actualiza (contador, texto, enlace y fecha) en lugar de crear otra. El
   * contador previo sale del título (3 mensajes nuevos de …). Es un efecto
   * secundario: un fallo se registra y nunca se propaga.
   */
  async notifyGrouped(input: {
    userIds: Iterable<string | null | undefined>;
    excludeUserId?: string;
    type: NotificationType;
    /** Prefijo del enlace que identifica el grupo (p. ej. /chat?c=<id>). */
    linkPrefix: string;
    /** Enlace de la notificación (puede llevar más datos que el prefijo). */
    link: string;
    /** Texto según el número de eventos agrupados (incluido el nuevo). */
    build: (count: number) => { title: string; message: string };
  }): Promise<void> {
    try {
      const ids = new Set<string>();
      for (const id of input.userIds) {
        if (id && id !== input.excludeUserId) ids.add(id);
      }
      if (ids.size === 0) return;
      const active = await this.prisma.user.findMany({
        where: { id: { in: [...ids] }, active: true },
        select: { id: true },
      });
      if (active.length === 0) return;
      const existing = await this.prisma.notification.findMany({
        where: {
          userId: { in: active.map((u) => u.id) },
          type: input.type,
          readAt: null,
          link: { startsWith: input.linkPrefix },
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true, userId: true, title: true },
      });
      const byUser = new Map<string, { id: string; title: string }>();
      for (const row of existing) {
        if (!byUser.has(row.userId)) byUser.set(row.userId, row);
      }
      const fresh: Array<{
        userId: string;
        type: NotificationType;
        title: string;
        message: string;
        link: string;
      }> = [];
      for (const user of active) {
        const previous = byUser.get(user.id);
        const text = input.build(previous ? groupedCount(previous.title) + 1 : 1);
        const title = truncateText(text.title, NOTIFICATION_MAX_TITLE);
        const message = truncateText(text.message, NOTIFICATION_MAX_MESSAGE);
        if (previous) {
          await this.prisma.notification.update({
            where: { id: previous.id },
            data: { title, message, link: input.link, createdAt: new Date() },
          });
        } else {
          fresh.push({ userId: user.id, type: input.type, title, message, link: input.link });
        }
      }
      if (fresh.length > 0) {
        await this.prisma.notification.createMany({ data: fresh });
      }
    } catch (error) {
      this.logger.warn(
        `No fue posible registrar la notificación agrupada ${input.type}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Marca como leídas las notificaciones de la persona de esos tipos cuyo
   * enlace empieza por linkPrefix (al leer una conversación del chat). Un
   * fallo se registra y no se propaga.
   */
  async markReadByLink(
    userId: string,
    types: NotificationType[],
    linkPrefix: string,
  ): Promise<void> {
    try {
      await this.prisma.notification.updateMany({
        where: { userId, type: { in: types }, readAt: null, link: { startsWith: linkPrefix } },
        data: { readAt: new Date() },
      });
    } catch (error) {
      this.logger.warn(
        `No fue posible marcar las notificaciones como leídas: ${(error as Error).message}`,
      );
    }
  }

  // ------------------------------------------------------- destinatarios

  /**
   * Jefes de área del área del proceso indicado (grant JEFE_AREA activo en
   * algún proceso de esa área). Si el área no tiene jefe asignado, se notifica
   * a todos los jefes con grant activo para que la aprobación no quede huérfana.
   */
  async areaHeadsForProcess(processId: string | null): Promise<string[]> {
    // Sin proceso (solicitud aún sin triar) no hay destinatarios por proceso.
    if (processId === null) return [];
    try {
      const process = await this.prisma.process.findFirst({
        where: { id: processId },
        select: { areaId: true },
      });
      const base = {
        active: true,
        role: { code: RoleCode.JEFE_AREA },
        user: { active: true },
      };
      const inArea = process
        ? await this.prisma.grant.findMany({
            where: { ...base, process: { areaId: process.areaId } },
            select: { userId: true },
          })
        : [];
      const rows =
        inArea.length > 0
          ? inArea
          : await this.prisma.grant.findMany({ where: base, select: { userId: true } });
      return [...new Set(rows.map((r) => r.userId))];
    } catch {
      return [];
    }
  }

  /**
   * Todos los jefes de área activos. Se usa cuando el evento no tiene proceso
   * (p. ej. una solicitud devuelta antes de fijar su proceso principal).
   */
  async allAreaHeads(): Promise<string[]> {
    try {
      const rows = await this.prisma.grant.findMany({
        where: { active: true, role: { code: RoleCode.JEFE_AREA }, user: { active: true } },
        select: { userId: true },
      });
      return [...new Set(rows.map((r) => r.userId))];
    } catch {
      return [];
    }
  }

  /** Líderes del proceso (grant LIDER_PROCESO activo en el proceso). */
  async processLeaders(processId: string | null): Promise<string[]> {
    // Sin proceso (solicitud aún sin triar) no hay líderes que notificar.
    if (processId === null) return [];
    try {
      const rows = await this.prisma.grant.findMany({
        where: {
          active: true,
          processId,
          role: { code: RoleCode.LIDER_PROCESO },
          user: { active: true },
        },
        select: { userId: true },
      });
      return [...new Set(rows.map((r) => r.userId))];
    } catch {
      return [];
    }
  }

  // ------------------------------------------------------------- lectura

  async listMine(
    userId: string,
    options: { unreadOnly?: boolean; take?: number },
  ): Promise<NotificationListDto> {
    const take = Math.min(Math.max(options.take ?? 30, 1), 100);
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, ...(options.unreadOnly ? { readAt: null } : {}) },
        orderBy: { createdAt: 'desc' },
        take,
      }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return {
      unreadCount,
      items: items.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link,
        requestId: n.requestId,
        read: n.readAt !== null,
        readAt: n.readAt,
        createdAt: n.createdAt,
      })),
    };
  }

  /** Marca una notificación propia como leída (404 si no es del usuario). */
  async markRead(userId: string, id: string): Promise<void> {
    const found = await this.prisma.notification.findFirst({
      where: { id, userId },
      select: { id: true, readAt: true },
    });
    if (!found) {
      throw new NotFoundException('Notificación no encontrada.');
    }
    if (found.readAt === null) {
      await this.prisma.notification.update({
        where: { id },
        data: { readAt: new Date() },
      });
    }
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const res = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: res.count };
  }
}
