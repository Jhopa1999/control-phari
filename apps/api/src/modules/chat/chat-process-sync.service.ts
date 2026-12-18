import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import { CHAT_EVENT_BUS, type ChatEventBus } from './chat-events';
import { ensureOwner } from './chat-membership';
import { ChatParamsService } from './chat-params.service';
import { CHAT_NAME_MAX } from './chat.constants';

/** Nombre del canal de un proceso: «#{nombre}», recortado al máximo permitido. */
export function processChannelName(processName: string): string {
  const name = `#${processName.replace(/\s+/g, ' ').trim()}`;
  return name.length > CHAT_NAME_MAX ? name.slice(0, CHAT_NAME_MAX).trimEnd() : name;
}

/**
 * Canales automáticos por proceso (BL-091, design §4.1, decisión D3): un canal
 * por proceso activo cuyos miembros son las personas activas con grant activo
 * en él. Se sincroniza al conceder, revocar o reactivar un grant, al crear,
 * activar o desactivar un proceso y al activar o desactivar una persona, más
 * una reconciliación idempotente al arrancar la API.
 *
 * Es un efecto secundario de la acción de negocio: los métodos públicos nunca
 * lanzan (registran el fallo); la reconciliación del arranque lo repara.
 */
@Injectable()
export class ChatProcessSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ChatProcessSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly params: ChatParamsService,
    @Inject(CHAT_EVENT_BUS) private readonly bus: ChatEventBus,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.reconcileAll();
  }

  /** Reconciliación completa e idempotente (arranque de la API). */
  async reconcileAll(): Promise<void> {
    try {
      const params = await this.params.get();
      if (!params.canalesProceso) {
        await this.archiveAllProcessChannels();
      } else {
        const processes = await this.prisma.process.findMany({ select: { id: true } });
        for (const process of processes) {
          await this.syncProcessNow(process.id, true);
        }
      }
      const inactive = await this.prisma.chatMember.findMany({
        where: { leftAt: null, user: { active: false } },
        select: { userId: true },
        distinct: ['userId'],
      });
      if (inactive.length > 0) await this.leaveAll(inactive.map((r) => r.userId));
    } catch (error) {
      this.logger.warn(`No fue posible reconciliar los canales de proceso: ${(error as Error).message}`);
    }
  }

  /** Grant concedido, revocado o reactivado; proceso creado, renombrado, activado o desactivado. */
  async syncProcess(processId: string): Promise<void> {
    try {
      await this.syncProcessNow(processId);
    } catch (error) {
      this.logger.warn(`No fue posible sincronizar el canal del proceso ${processId}: ${(error as Error).message}`);
    }
  }

  /** Persona activada o desactivada. */
  async syncUser(userId: string): Promise<void> {
    try {
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { active: true } });
      if (!user) return;
      if (!user.active) {
        await this.leaveAll([userId]);
        return;
      }
      const grants = await this.prisma.grant.findMany({
        where: { userId, active: true },
        select: { processId: true },
        distinct: ['processId'],
      });
      for (const grant of grants) await this.syncProcessNow(grant.processId);
    } catch (error) {
      this.logger.warn(`No fue posible sincronizar los canales de la persona ${userId}: ${(error as Error).message}`);
    }
  }

  // ---------------------------------------------------------------- internos

  private async syncProcessNow(processId: string, paramsKnownOn = false): Promise<void> {
    if (!paramsKnownOn) {
      const params = await this.params.get();
      if (!params.canalesProceso) {
        await this.archiveAllProcessChannels();
        return;
      }
    }
    const process = await this.prisma.process.findUnique({
      where: { id: processId },
      select: { id: true, name: true, active: true },
    });
    if (!process) return;
    let channel = await this.prisma.chatConversation.findUnique({ where: { processId } });
    if (!process.active) {
      if (channel && channel.archivedAt === null) await this.archive(channel.id, processId);
      return;
    }
    const name = processChannelName(process.name);
    if (!channel) {
      channel = await this.createChannel(processId, name);
    } else if (channel.archivedAt !== null || channel.name !== name) {
      channel = await this.prisma.chatConversation.update({
        where: { id: channel.id },
        data: { archivedAt: null, name },
      });
    }
    await this.syncMembers(channel.id, processId);
  }

  private async createChannel(processId: string, name: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.chatConversation.create({
          data: { type: 'CANAL', visibility: 'PRIVADO', name, processId, createdByUserId: null },
        });
        await this.audit.record(tx, {
          actorUserId: null,
          action: 'CREATE',
          objectType: 'CHAT_CONVERSATION',
          objectId: created.id,
          scopeProcessId: processId,
          before: null,
          after: { id: created.id, type: 'CANAL', visibility: 'PRIVADO', processId, automatic: true },
        });
        return created;
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      // Carrera con otra sincronización: el canal ya existe.
      const existing = await this.prisma.chatConversation.findUnique({ where: { processId } });
      if (!existing) throw error;
      return existing;
    }
  }

  /** Deja como miembros exactamente a las personas activas con grant activo en el proceso. */
  private async syncMembers(conversationId: string, processId: string): Promise<void> {
    const [grants, current] = await Promise.all([
      this.prisma.grant.findMany({
        where: { processId, active: true, user: { active: true } },
        select: { userId: true },
        distinct: ['userId'],
      }),
      this.prisma.chatMember.findMany({ where: { conversationId } }),
    ]);
    const desired = new Set(grants.map((g) => g.userId));
    const activeNow = new Set(current.filter((m) => m.leftAt === null).map((m) => m.userId));
    const known = new Set(current.map((m) => m.userId));
    const toAdd = [...desired].filter((id) => !activeNow.has(id));
    const toRemove = [...activeNow].filter((id) => !desired.has(id));
    if (toAdd.length === 0 && toRemove.length === 0) return;
    await this.prisma.$transaction(async (tx) => {
      for (const userId of toAdd) {
        if (known.has(userId)) {
          await tx.chatMember.update({
            where: { conversationId_userId: { conversationId, userId } },
            data: { leftAt: null, role: 'MIEMBRO', joinedAt: new Date(), lastReadMessageId: null },
          });
        } else {
          await tx.chatMember.create({ data: { conversationId, userId, role: 'MIEMBRO' } });
        }
      }
      if (toRemove.length > 0) {
        await tx.chatMember.updateMany({
          where: { conversationId, userId: { in: toRemove }, leftAt: null },
          data: { leftAt: new Date() },
        });
      }
    });
    this.bus.publish([...toAdd, ...toRemove], 'conversation.updated', { conversationId, reason: 'members' });
  }

  private async archive(conversationId: string, processId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.chatConversation.update({ where: { id: conversationId }, data: { archivedAt: new Date() } });
      await this.audit.record(tx, {
        actorUserId: null,
        action: 'UPDATE',
        objectType: 'CHAT_CONVERSATION',
        objectId: conversationId,
        scopeProcessId: processId,
        before: { archived: false },
        after: { archived: true, automatic: true },
      });
    });
    const members = await this.prisma.chatMember.findMany({
      where: { conversationId, leftAt: null },
      select: { userId: true },
    });
    this.bus.publish(
      members.map((m) => m.userId),
      'conversation.updated',
      { conversationId, reason: 'archived' },
    );
  }

  /** Con el parámetro apagado, los canales de proceso quedan archivados (solo lectura). */
  private async archiveAllProcessChannels(): Promise<void> {
    const open = await this.prisma.chatConversation.findMany({
      where: { processId: { not: null }, archivedAt: null },
      select: { id: true, processId: true },
    });
    for (const channel of open) await this.archive(channel.id, channel.processId as string);
  }

  /** Las personas desactivadas salen de todas sus conversaciones; sus mensajes se conservan. */
  private async leaveAll(userIds: string[]): Promise<void> {
    const memberships = await this.prisma.chatMember.findMany({
      where: { userId: { in: userIds }, leftAt: null },
      select: { conversationId: true, userId: true },
    });
    if (memberships.length === 0) return;
    const conversationIds = [...new Set(memberships.map((m) => m.conversationId))];
    await this.prisma.$transaction(async (tx) => {
      await tx.chatMember.updateMany({
        where: { userId: { in: userIds }, leftAt: null },
        data: { leftAt: new Date(), role: 'MIEMBRO' },
      });
      for (const conversationId of conversationIds) {
        const hasMembers = await ensureOwner(tx, conversationId);
        if (!hasMembers) {
          await tx.chatConversation.updateMany({
            where: { id: conversationId, processId: null, archivedAt: null },
            data: { archivedAt: new Date() },
          });
        }
      }
    });
    for (const conversationId of conversationIds) {
      const remaining = await this.prisma.chatMember.findMany({
        where: { conversationId, leftAt: null },
        select: { userId: true },
      });
      this.bus.publish(
        [...remaining.map((m) => m.userId), ...memberships.filter((m) => m.conversationId === conversationId).map((m) => m.userId)],
        'conversation.updated',
        { conversationId, reason: 'members' },
      );
    }
  }
}
