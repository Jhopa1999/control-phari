import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { CurrentActor } from '../auth/current-actor';
import { NotificationService, NotificationType } from '../notification/notification.service';
import { requestScopeWhere } from '../request/request-scope.service';
import type {
  CreateProjectNoteDto,
  CreateTaskNoteDto,
  EditProjectNoteDto,
  ProjectNoteDto,
  ProjectNoteRevisionListDto,
} from './dto/project-note.dto';
import {
  ProjectNoteAccessService,
  type RequestAccess,
  type TaskAccess,
} from './project-note-access.service';
import { NOTE_INCLUDE, ProjectNoteMapperService, type ProjectNoteRow } from './project-note-mapper.service';
import { noteMentionText, noteOnMyTaskText, noteTarget } from './project-note-notification-text';
import { ProjectNoteParamsService } from './project-note-params.service';
import { ProjectNoteRealtimeService } from './project-note-realtime.service';
import { isWithinEditWindow } from '../chat/chat-rules';
import { writeBlockedReason } from './project-note-rules';
import { extractVisibleCodes, normalizeBody, splitCodes } from './project-note-text';
import {
  requestNoteLink,
  requestNoteLinkPrefix,
  taskNoteLink,
  taskNoteLinkPrefix,
  type ProjectNoteType,
} from './project-note.constants';

const NOTE_NOT_FOUND = 'No se encontró la nota.';

/** Objeto donde se escribe: la solicitud o una de sus tareas. */
interface NoteTarget {
  request: RequestAccess;
  task: TaskAccess | null;
}

interface RefRow {
  refRequestId?: string;
  refTaskId?: string;
  refTaskCode?: string;
}

/**
 * Notas de la bitácora (BL-095, 4.1): escribir, responder, editar con versiones y
 * eliminar de forma lógica. Quien puede ver la solicitud (alcance compartido)
 * puede leer y escribir; solo el autor edita (dentro de la ventana) y solo el
 * autor o el jefe de área eliminan. Las notificaciones y el tiempo real son
 * efectos secundarios: un fallo nunca revierte la nota.
 */
@Injectable()
export class ProjectNoteService {
  private readonly logger = new Logger(ProjectNoteService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: ProjectNoteAccessService,
    private readonly params: ProjectNoteParamsService,
    private readonly mapper: ProjectNoteMapperService,
    private readonly notifications: NotificationService,
    private readonly realtime: ProjectNoteRealtimeService,
  ) {}

  // ------------------------------------------------------------------ crear

  async createOnRequest(actor: CurrentActor, requestId: string, dto: CreateProjectNoteDto): Promise<ProjectNoteDto> {
    const request = await this.access.requireRequest(actor, requestId);
    return this.create(actor, { request, task: null }, dto);
  }

  async createOnTask(actor: CurrentActor, taskId: string, dto: CreateTaskNoteDto): Promise<ProjectNoteDto> {
    const task = await this.access.requireTask(actor, taskId);
    return this.create(actor, { request: task.request, task }, dto);
  }

  private async create(
    actor: CurrentActor,
    target: NoteTarget,
    dto: CreateTaskNoteDto,
  ): Promise<ProjectNoteDto> {
    const { request, task } = target;
    this.assertWritable(request);
    const params = await this.params.get();
    const body = this.validateBody(dto.body, params.notaMaxCaracteres);
    await this.assertRateLimit(actor.userId, params.envioMaxPorMinuto);

    const taskId = task?.id ?? null;
    const parent = dto.parentId ? await this.requireParent(dto.parentId, request.id, taskId) : null;
    const open = await this.prisma.restrictionPeriod.findFirst({
      where: { requestId: request.id, taskId, endedAt: null },
      select: { id: true },
    });
    if (dto.restrictionPeriodId !== undefined && dto.restrictionPeriodId !== open?.id) {
      throw new ConflictException('La restricción ya no está abierta: actualiza la bitácora.');
    }
    let type: ProjectNoteType;
    if (parent) {
      type = 'COMENTARIO';
    } else if (dto.type === 'RESTRICCION' && !open) {
      throw new BadRequestException(
        'El tipo «Seguimiento de la restricción» solo se usa mientras hay una restricción abierta.',
      );
    } else {
      type = dto.type ?? (open ? 'RESTRICCION' : 'COMENTARIO');
    }

    const mentionIds = await this.resolveMentions(actor, request.id, dto.mentionUserIds);
    const refs = await this.resolveRefs(actor, body, { requestId: request.id, taskId });

    const created = await this.prisma.$transaction((tx) =>
      tx.projectNote.create({
        data: {
          requestId: request.id,
          taskId,
          taskCode: task?.code ?? null,
          type,
          body,
          authorUserId: actor.userId,
          parentId: parent?.id ?? null,
          restrictionPeriodId: open?.id ?? null,
          mentions: { create: mentionIds.map((userId) => ({ userId })) },
          refs: { create: refs },
        },
        include: NOTE_INCLUDE,
      }),
    );

    const result = await this.toDto(actor, created, params.edicionMinutos);
    void this.realtime.publish('project_note.created', {
      requestId: request.id,
      taskId,
      noteId: created.id,
      actorUserId: actor.userId,
    });
    await this.notifyCreated({ actor, target, noteId: created.id, body, mentionIds });
    return result;
  }

  // ----------------------------------------------------------------- editar

  async edit(actor: CurrentActor, noteId: string, dto: EditProjectNoteDto): Promise<ProjectNoteDto> {
    const { note, request } = await this.loadForWrite(actor, noteId);
    if (note.deletedAt !== null) throw new ConflictException('La nota fue eliminada.');
    if (note.authorUserId !== actor.userId) {
      throw new ForbiddenException('Solo puedes editar tus propias notas.');
    }
    this.assertWritable(request);
    const params = await this.params.get();
    if (!isWithinEditWindow(note.createdAt, new Date(), params.edicionMinutos)) {
      throw new ConflictException(
        params.edicionMinutos > 0
          ? `Solo puedes editar una nota durante los primeros ${params.edicionMinutos} minutos.`
          : 'La edición de notas está desactivada.',
      );
    }
    const body = this.validateBody(dto.body, params.notaMaxCaracteres);
    const previousMentions = new Set(note.mentions.map((m) => m.user.id));
    const mentionIds =
      dto.mentionUserIds === undefined
        ? [...previousMentions]
        : await this.resolveMentions(actor, request.id, dto.mentionUserIds);
    const refs = await this.resolveRefs(actor, body, { requestId: request.id, taskId: note.taskId });
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.projectNoteRevision.create({
        data: { noteId, body: note.body, editedByUserId: actor.userId, editedAt: now },
      });
      await tx.projectNoteMention.deleteMany({ where: { noteId } });
      await tx.projectNoteRef.deleteMany({ where: { noteId } });
      await tx.projectNote.update({
        where: { id: noteId },
        data: {
          body,
          editedAt: now,
          mentions: { create: mentionIds.map((userId) => ({ userId })) },
          refs: { create: refs },
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'PROJECT_NOTE',
        objectId: noteId,
        scopeProcessId: request.mainProcessId,
        before: { requestId: request.id, taskId: note.taskId, bodyLength: note.body.length },
        after: { edited: true, bodyLength: body.length, editedAt: now.toISOString() },
      });
    });

    const result = await this.loadDto(actor, noteId, params.edicionMinutos);
    void this.realtime.publish('project_note.updated', {
      requestId: request.id,
      taskId: note.taskId,
      noteId,
      actorUserId: actor.userId,
    });
    const added = mentionIds.filter((id) => !previousMentions.has(id));
    if (added.length > 0) {
      await this.notifyMentions({ actor, request, taskCode: note.taskCode, taskId: note.taskId, noteId, body, userIds: added });
    }
    return result;
  }

  // --------------------------------------------------------------- eliminar

  async remove(actor: CurrentActor, noteId: string): Promise<ProjectNoteDto> {
    const { note, request } = await this.loadForWrite(actor, noteId);
    const params = await this.params.get();
    if (note.deletedAt !== null) return this.loadDto(actor, noteId, params.edicionMinutos);
    if (note.authorUserId !== actor.userId && !actor.isJefeArea) {
      throw new ForbiddenException('Solo el autor o el jefe de área pueden eliminar una nota.');
    }
    this.assertWritable(request);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.projectNote.update({
        where: { id: noteId },
        data: { deletedAt: now, deletedByUserId: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'DELETE',
        objectType: 'PROJECT_NOTE',
        objectId: noteId,
        scopeProcessId: request.mainProcessId,
        before: {
          requestId: request.id,
          taskId: note.taskId,
          authorUserId: note.authorUserId,
          createdAt: note.createdAt.toISOString(),
        },
        after: { deleted: true, deletedAt: now.toISOString() },
      });
    });
    const result = await this.loadDto(actor, noteId, params.edicionMinutos);
    void this.realtime.publish('project_note.deleted', {
      requestId: request.id,
      taskId: note.taskId,
      noteId,
      actorUserId: actor.userId,
    });
    return result;
  }

  // --------------------------------------------------------------- versiones

  async revisions(actor: CurrentActor, noteId: string): Promise<ProjectNoteRevisionListDto> {
    const note = await this.prisma.projectNote.findUnique({
      where: { id: noteId },
      select: { id: true, requestId: true, deletedAt: true },
    });
    if (!note) throw new NotFoundException(NOTE_NOT_FOUND);
    await this.access.requireRequest(actor, note.requestId).catch(() => {
      throw new NotFoundException(NOTE_NOT_FOUND);
    });
    // El historial de una nota eliminada también se oculta.
    if (note.deletedAt !== null) return { items: [] };
    const rows = await this.prisma.projectNoteRevision.findMany({
      where: { noteId },
      orderBy: { editedAt: 'desc' },
      include: { editedBy: { select: { id: true, name: true } } },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        body: row.body,
        editedAt: row.editedAt,
        editedBy: { id: row.editedBy.id, name: row.editedBy.name },
      })),
    };
  }

  // ---------------------------------------------------------------- privados

  private assertWritable(request: RequestAccess): void {
    const blocked = writeBlockedReason(request);
    if (blocked) throw new ConflictException(blocked);
  }

  private validateBody(raw: string, max: number): string {
    const body = normalizeBody(raw);
    if (body.length === 0) throw new BadRequestException('La nota no puede estar vacía.');
    if (body.length > max) {
      throw new BadRequestException(`La nota no puede superar los ${max} caracteres.`);
    }
    return body;
  }

  private async assertRateLimit(userId: string, max: number): Promise<void> {
    const since = new Date(Date.now() - 60_000);
    const written = await this.prisma.projectNote.count({
      where: { authorUserId: userId, createdAt: { gte: since } },
    });
    if (written >= max) {
      throw new HttpException(
        `Escribiste demasiadas notas en el último minuto (máximo ${max}). Espera un momento e inténtalo de nuevo.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** La respuesta va a una nota raíz, viva y del mismo objeto (proyecto o tarea). */
  private async requireParent(parentId: string, requestId: string, taskId: string | null) {
    const parent = await this.prisma.projectNote.findUnique({
      where: { id: parentId },
      select: { id: true, requestId: true, taskId: true, parentId: true, deletedAt: true },
    });
    if (!parent || parent.requestId !== requestId || parent.taskId !== taskId) {
      throw new BadRequestException('La nota a la que respondes no pertenece a este objeto.');
    }
    if (parent.parentId !== null) {
      throw new BadRequestException('Solo se responde a una nota principal, no a otra respuesta.');
    }
    if (parent.deletedAt !== null) throw new ConflictException('La nota a la que respondes fue eliminada.');
    return parent;
  }

  /** Menciones válidas: personas activas que pueden ver la solicitud, sin el autor. */
  private async resolveMentions(
    actor: CurrentActor,
    requestId: string,
    ids: readonly string[] | undefined,
  ): Promise<string[]> {
    const wanted = [...new Set(ids ?? [])].filter((id) => id !== actor.userId);
    if (wanted.length === 0) return [];
    return [...(await this.access.usersWhoCanSee(requestId, wanted))];
  }

  /**
   * Tareas y solicitudes citadas por su ID visible. Solo se guardan las que quien
   * escribe puede ver (alcance de lectura), así una nota no se cuela en la
   * bitácora de un proyecto ajeno. No se guarda la cita al propio objeto.
   */
  private async resolveRefs(
    actor: CurrentActor,
    body: string,
    self: { requestId: string; taskId: string | null },
  ): Promise<RefRow[]> {
    const { requestCodes, taskCodes } = splitCodes(extractVisibleCodes(body));
    if (requestCodes.length === 0 && taskCodes.length === 0) return [];
    const scope = requestScopeWhere(actor);
    const [requests, tasks] = await Promise.all([
      requestCodes.length > 0
        ? this.prisma.request.findMany({
            where: { AND: [{ code: { in: requestCodes } }, scope] },
            select: { id: true },
          })
        : Promise.resolve([] as Array<{ id: string }>),
      taskCodes.length > 0
        ? this.prisma.task.findMany({
            where: { code: { in: taskCodes }, phase: { plan: { request: scope } } },
            select: { id: true, code: true },
          })
        : Promise.resolve([] as Array<{ id: string; code: string }>),
    ]);
    const rows: RefRow[] = [];
    for (const r of requests) {
      if (r.id === self.requestId && self.taskId === null) continue;
      rows.push({ refRequestId: r.id });
    }
    for (const t of tasks) {
      if (t.id === self.taskId) continue;
      rows.push({ refTaskId: t.id, refTaskCode: t.code });
    }
    return rows;
  }

  /** Nota con acceso de lectura al proyecto (404 si no) y su solicitud. */
  private async loadForWrite(actor: CurrentActor, noteId: string) {
    const note = await this.prisma.projectNote.findUnique({ where: { id: noteId }, include: NOTE_INCLUDE });
    if (!note) throw new NotFoundException(NOTE_NOT_FOUND);
    const request = await this.access.requireRequest(actor, note.requestId).catch(() => {
      throw new NotFoundException(NOTE_NOT_FOUND);
    });
    return { note, request };
  }

  private async loadDto(actor: CurrentActor, noteId: string, editMinutes: number): Promise<ProjectNoteDto> {
    const row = await this.prisma.projectNote.findUnique({
      where: { id: noteId },
      include: {
        ...NOTE_INCLUDE,
        replies: { include: NOTE_INCLUDE, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!row) throw new NotFoundException(NOTE_NOT_FOUND);
    return this.toDto(actor, row, editMinutes);
  }

  private async toDto(actor: CurrentActor, row: ProjectNoteRow, editMinutes: number): Promise<ProjectNoteDto> {
    const [dto] = await this.mapper.toDtos(actor, [row], this.mapper.viewerOf(actor, editMinutes));
    return dto;
  }

  // ---------------------------------------------------------- notificaciones

  private async notifyCreated(input: {
    actor: CurrentActor;
    target: NoteTarget;
    noteId: string;
    body: string;
    mentionIds: string[];
  }): Promise<void> {
    const { actor, target, noteId, body, mentionIds } = input;
    try {
      if (mentionIds.length > 0) {
        await this.notifyMentions({
          actor,
          request: target.request,
          taskCode: target.task?.code ?? null,
          taskId: target.task?.id ?? null,
          taskTitle: target.task?.title ?? null,
          noteId,
          body,
          userIds: mentionIds,
        });
      }
      const task = target.task;
      const owner = task?.responsibleUserId ?? null;
      if (task && owner && owner !== actor.userId && !mentionIds.includes(owner)) {
        const canSee = await this.access.usersWhoCanSee(target.request.id, [owner]);
        if (canSee.has(owner)) {
          await this.notifications.notifyGrouped({
            userIds: [owner],
            excludeUserId: actor.userId,
            type: NotificationType.PROJECT_NOTE_ON_MY_TASK,
            linkPrefix: taskNoteLinkPrefix(task.id),
            link: taskNoteLink(task.id, noteId),
            build: (count) =>
              noteOnMyTaskText({
                count,
                authorName: actor.name,
                taskCode: task.code,
                taskTitle: task.title,
                body,
              }),
          });
        }
      }
    } catch (error) {
      this.logger.warn(`No fue posible notificar la nota: ${(error as Error).message}`);
    }
  }

  private async notifyMentions(input: {
    actor: CurrentActor;
    request: RequestAccess;
    taskId: string | null;
    taskCode: string | null;
    taskTitle?: string | null;
    noteId: string;
    body: string;
    userIds: string[];
  }): Promise<void> {
    const { actor, request, taskId, taskCode, noteId, body } = input;
    const target = noteTarget({
      taskCode,
      taskTitle: input.taskTitle ?? null,
      requestCode: request.code,
      requestTitle: request.title,
    });
    await this.notifications.notifyGrouped({
      userIds: input.userIds,
      excludeUserId: actor.userId,
      type: NotificationType.PROJECT_NOTE_MENTION,
      linkPrefix: taskId ? taskNoteLinkPrefix(taskId) : requestNoteLinkPrefix(request.id),
      link: taskId ? taskNoteLink(taskId, noteId) : requestNoteLink(request.id, noteId),
      build: (count) => noteMentionText({ count, authorName: actor.name, target, body }),
    });
  }
}
