import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { ChatConversationModel } from '../../generated/prisma/models/ChatConversation';
import { AuditService } from '../audit/audit.service';
import type { CurrentActor } from '../auth/current-actor';
import { NotificationService, NotificationType } from '../notification/notification.service';
import { ChatAccessService } from './chat-access.service';
import { CHAT_EVENT_BUS, type ChatEventBus } from './chat-events';
import { MESSAGE_INCLUDE, toMessageDto, type ChatMessageRow, type ChatMessageViewer } from './chat-mapper';
import { chatDirectText, chatMentionText } from './chat-notification-text';
import { canMentionChannel, canPublish, isWithinEditWindow } from './chat-rules';
import type { ChatMentionKind, ChatMemberRole } from './chat.constants';
import { CHAT_PAGE_SIZE, chatLink } from './chat.constants';
import { ChatParamsService } from './chat-params.service';
import { detectBroadcastMentions, normalizeBody } from './chat-text';
import { ChatUnreadService } from './chat-unread.service';
import type {
  ChatMessageDto,
  ChatMessagePageDto,
  EditMessageDto,
  ListMessagesDto,
  SendMessageDto,
} from './dto/chat.dto';

const MESSAGE_NOT_FOUND = 'No se encontró el mensaje.';

/** Mensajes de las conversaciones: lectura paginada, envío, edición, borrado y lectura. */
@Injectable()
export class ChatMessagesService {
  private readonly logger = new Logger(ChatMessagesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: ChatAccessService,
    private readonly params: ChatParamsService,
    private readonly unread: ChatUnreadService,
    private readonly notifications: NotificationService,
    @Inject(CHAT_EVENT_BUS) private readonly bus: ChatEventBus,
  ) {}

  // ----------------------------------------------------------------- lectura

  /**
   * Mensajes por cursor (id del mensaje): hacia atrás con `before` (o sin
   * cursor, los más recientes) y hacia adelante con `after` (recuperación tras
   * reconectar). Siempre en orden cronológico.
   */
  async list(actor: CurrentActor, conversationId: string, query: ListMessagesDto): Promise<ChatMessagePageDto> {
    const { conversation, member } = await this.access.load(actor.userId, conversationId);
    if (query.before && query.after) {
      throw new BadRequestException('Indica solo uno entre «before» y «after».');
    }
    const limit = query.limit ?? CHAT_PAGE_SIZE;
    const cursorId = query.before ?? query.after;
    let cursorWhere: Record<string, unknown> = {};
    if (cursorId) {
      const cursor = await this.prisma.chatMessage.findFirst({
        where: { id: cursorId, conversationId },
        select: { id: true, createdAt: true },
      });
      if (!cursor) {
        throw new BadRequestException('El mensaje de referencia no pertenece a la conversación.');
      }
      const op = query.before ? 'lt' : 'gt';
      cursorWhere = {
        OR: [
          { createdAt: { [op]: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { [op]: cursor.id } },
        ],
      };
    }
    const ascending = query.after !== undefined;
    const rows = await this.prisma.chatMessage.findMany({
      where: { conversationId, ...cursorWhere },
      orderBy: ascending
        ? [{ createdAt: 'asc' }, { id: 'asc' }]
        : [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: MESSAGE_INCLUDE,
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    if (!ascending) page.reverse();
    const params = await this.params.get();
    const viewer = this.viewerOf(actor, conversation, member !== null, params.edicionMinutos);
    return { items: page.map((row) => toMessageDto(row, viewer)), hasMore };
  }

  // ------------------------------------------------------------------ envío

  async send(actor: CurrentActor, conversationId: string, dto: SendMessageDto): Promise<ChatMessageDto> {
    const { conversation, member } = await this.access.load(actor.userId, conversationId);
    if (!member) throw new ForbiddenException('Únete al canal para escribir en él.');
    this.assertWritable(conversation);
    if (!canPublish(this.asPublish(conversation), member.role as ChatMemberRole, actor)) {
      throw new ForbiddenException('En este canal solo publican el dueño, el jefe de área y el líder de proceso.');
    }
    const params = await this.params.get();
    const body = this.validateBody(dto.body, params.mensajeMaxCaracteres);
    const memberIds = await this.access.activeMemberIds(conversationId);
    if (conversation.type === 'DIRECTO' && memberIds.length < 2) {
      throw new ConflictException('La otra persona ya no está activa en GIBO.');
    }
    await this.assertRateLimit(actor.userId, params.envioMaxPorMinuto);
    const mentions = this.resolveMentions({
      conversation,
      memberIds,
      actor,
      role: member.role as ChatMemberRole,
      body,
      mentionUserIds: dto.mentionUserIds,
      mencionCanalMax: params.mencionCanalMax,
    });

    const created = await this.prisma.$transaction(async (tx) => {
      const message = await tx.chatMessage.create({
        data: {
          conversationId,
          authorUserId: actor.userId,
          kind: 'USUARIO',
          body,
          mentions: {
            create: [...mentions].map(([userId, kind]) => ({ userId, kind })),
          },
        },
        include: MESSAGE_INCLUDE,
      });
      await tx.chatConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: message.createdAt },
      });
      await tx.chatMember.update({
        where: { conversationId_userId: { conversationId, userId: actor.userId } },
        data: { lastReadMessageId: message.id },
      });
      return message;
    });

    const result = toMessageDto(created, this.viewerOf(actor, conversation, true, params.edicionMinutos));
    this.safely(() =>
      this.publishMessage('message.created', { conversation, memberIds, row: created, actor, own: result }),
    );
    await this.afterCreated({ conversation, memberIds, message: result, actor, mentions, body });
    return result;
  }

  // ----------------------------------------------------------------- edición

  async edit(actor: CurrentActor, messageId: string, dto: EditMessageDto): Promise<ChatMessageDto> {
    const { message, conversation, member } = await this.loadOwnMessage(actor, messageId);
    if (message.deletedAt !== null) throw new ConflictException('El mensaje fue eliminado.');
    this.assertWritable(conversation);
    if (!member) throw new ForbiddenException('Ya no eres miembro de la conversación.');
    const params = await this.params.get();
    if (!isWithinEditWindow(message.createdAt, new Date(), params.edicionMinutos)) {
      throw new ConflictException(
        params.edicionMinutos > 0
          ? `Solo puedes editar un mensaje durante los primeros ${params.edicionMinutos} minutos.`
          : 'La edición de mensajes está desactivada.',
      );
    }
    const body = this.validateBody(dto.body, params.mensajeMaxCaracteres);
    const memberIds = await this.access.activeMemberIds(conversation.id);
    const mentions = this.resolveMentions({
      conversation,
      memberIds,
      actor,
      role: member.role as ChatMemberRole,
      body,
      mentionUserIds: dto.mentionUserIds,
      mencionCanalMax: params.mencionCanalMax,
    });
    const previous = new Set(message.mentions.map((m) => m.userId));

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.chatMention.deleteMany({ where: { messageId } });
      return tx.chatMessage.update({
        where: { id: messageId },
        data: {
          body,
          editedAt: new Date(),
          mentions: { create: [...mentions].map(([userId, kind]) => ({ userId, kind })) },
        },
        include: MESSAGE_INCLUDE,
      });
    });

    const result = toMessageDto(updated, this.viewerOf(actor, conversation, true, params.edicionMinutos));
    this.safely(() =>
      this.publishMessage('message.updated', { conversation, memberIds, row: updated, actor, own: result }),
    );
    const added = new Map([...mentions].filter(([userId]) => !previous.has(userId)));
    await this.notifyMentions({ conversation, message: result, actor, mentions: added, body });
    return result;
  }

  // ---------------------------------------------------------------- borrado

  async remove(actor: CurrentActor, messageId: string): Promise<ChatMessageDto> {
    const { message, conversation } = await this.loadOwnMessage(actor, messageId, 'eliminar');
    if (message.deletedAt !== null) return toMessageDto(message);
    this.assertWritable(conversation);
    const deleted = await this.prisma.$transaction(async (tx) => {
      const row = await tx.chatMessage.update({
        where: { id: messageId },
        data: { deletedAt: new Date(), deletedByUserId: actor.userId },
        include: MESSAGE_INCLUDE,
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'DELETE',
        objectType: 'CHAT_MESSAGE',
        objectId: row.id,
        scopeProcessId: conversation.processId,
        before: {
          id: row.id,
          conversationId: conversation.id,
          authorUserId: row.authorUserId,
          createdAt: row.createdAt.toISOString(),
        },
        after: { deleted: true },
      });
      return row;
    });
    const memberIds = await this.access.activeMemberIds(conversation.id);
    this.safely(() =>
      this.bus.publish(memberIds, 'message.deleted', { conversationId: conversation.id, messageId }),
    );
    await this.publishUnread(memberIds);
    return toMessageDto(deleted);
  }

  // ----------------------------------------------------------------- lectura

  async markRead(actor: CurrentActor, conversationId: string, messageId: string): Promise<void> {
    const { conversation, member } = await this.access.load(actor.userId, conversationId);
    if (!member) throw new ForbiddenException('No eres miembro de la conversación.');
    const target = await this.prisma.chatMessage.findFirst({
      where: { id: messageId, conversationId },
      select: { id: true, createdAt: true },
    });
    if (!target) throw new NotFoundException(MESSAGE_NOT_FOUND);
    let advance = true;
    if (member.lastReadMessageId) {
      const current = await this.prisma.chatMessage.findUnique({
        where: { id: member.lastReadMessageId },
        select: { id: true, createdAt: true },
      });
      if (current && !isAfter(target, current)) advance = false;
    }
    if (advance) {
      await this.prisma.chatMember.update({
        where: { conversationId_userId: { conversationId, userId: actor.userId } },
        data: { lastReadMessageId: messageId },
      });
    }
    await this.notifications.markReadByLink(
      actor.userId,
      [NotificationType.CHAT_MENTION, NotificationType.CHAT_DIRECT_MESSAGE],
      chatLink(conversationId),
    );
    if (!advance) return;
    const audience = [actor.userId];
    if (conversation.type === 'DIRECTO') audience.push(...(await this.access.activeMemberIds(conversationId)));
    this.safely(() =>
      this.bus.publish(audience, 'conversation.read', { conversationId, userId: actor.userId, messageId }),
    );
    await this.publishUnread([actor.userId]);
  }

  // ---------------------------------------------------------------- sistema

  /** Mensaje del sistema (alta o baja de miembros, renombrar, archivar). Sin autor. */
  async postSystem(conversationId: string, body: string): Promise<void> {
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.chatMessage.create({
          data: { conversationId, authorUserId: null, kind: 'SISTEMA', body },
          include: MESSAGE_INCLUDE,
        });
        await tx.chatConversation.update({
          where: { id: conversationId },
          data: { lastMessageAt: row.createdAt },
        });
        return row;
      });
      const memberIds = await this.access.activeMemberIds(conversationId);
      this.bus.publish(memberIds, 'message.created', {
        conversationId,
        message: toMessageDto(created),
      });
    } catch (error) {
      this.logger.warn(`No fue posible registrar el mensaje del sistema: ${(error as Error).message}`);
    }
  }

  // ---------------------------------------------------------------- privados

  private viewerOf(
    actor: CurrentActor,
    conversation: ChatConversationModel,
    isMember: boolean,
    editMinutes: number,
  ): ChatMessageViewer {
    return {
      userId: actor.userId,
      canWrite: isMember && conversation.archivedAt === null,
      editMinutes,
      now: new Date(),
    };
  }

  /** canEdit/canDelete solo van para el autor: él recibe su versión y las demás personas la neutra. */
  private publishMessage(
    event: 'message.created' | 'message.updated',
    input: {
      conversation: ChatConversationModel;
      memberIds: string[];
      row: ChatMessageRow;
      actor: CurrentActor;
      own: ChatMessageDto;
    },
  ): void {
    const { conversation, memberIds, row, actor, own } = input;
    const others = memberIds.filter((id) => id !== actor.userId);
    this.bus.publish(others, event, { conversationId: conversation.id, message: toMessageDto(row) });
    if (memberIds.includes(actor.userId)) {
      this.bus.publish([actor.userId], event, { conversationId: conversation.id, message: own });
    }
  }

  private asPublish(conversation: ChatConversationModel) {
    return { type: conversation.type as 'DIRECTO' | 'GRUPO' | 'CANAL', announceOnly: conversation.announceOnly };
  }

  private assertWritable(conversation: ChatConversationModel): void {
    if (conversation.archivedAt !== null) {
      throw new ConflictException('La conversación está archivada: es de solo lectura.');
    }
  }

  private validateBody(raw: string, max: number): string {
    const body = normalizeBody(raw);
    if (body.length === 0) throw new BadRequestException('El mensaje no puede estar vacío.');
    if (body.length > max) {
      throw new BadRequestException(`El mensaje no puede superar los ${max} caracteres.`);
    }
    return body;
  }

  private async assertRateLimit(userId: string, max: number): Promise<void> {
    const since = new Date(Date.now() - 60_000);
    const sent = await this.prisma.chatMessage.count({
      where: { authorUserId: userId, kind: 'USUARIO', createdAt: { gte: since } },
    });
    if (sent >= max) {
      throw new HttpException(
        `Enviaste demasiados mensajes en el último minuto (máximo ${max}). Espera un momento e inténtalo de nuevo.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Persona (elegida), @canal y @aqui -> una mención por persona; la más específica gana. */
  private resolveMentions(input: {
    conversation: ChatConversationModel;
    memberIds: string[];
    actor: CurrentActor;
    role: ChatMemberRole;
    body: string;
    mentionUserIds: string[] | undefined;
    mencionCanalMax: number;
  }): Map<string, ChatMentionKind> {
    const result = new Map<string, ChatMentionKind>();
    const members = new Set(input.memberIds);
    const others = input.memberIds.filter((id) => id !== input.actor.userId);
    for (const id of input.mentionUserIds ?? []) {
      if (members.has(id) && id !== input.actor.userId) result.set(id, 'PERSONA');
    }
    if (input.conversation.type === 'DIRECTO') return result;
    const broadcast = detectBroadcastMentions(input.body);
    if (broadcast.canal) {
      const allowed = canMentionChannel({
        role: input.role,
        actor: input.actor,
        memberCount: input.memberIds.length,
        max: input.mencionCanalMax,
      });
      if (!allowed) {
        throw new ForbiddenException(
          `En conversaciones de más de ${input.mencionCanalMax} personas solo el dueño, el jefe de área y el líder de proceso pueden usar @canal.`,
        );
      }
      for (const id of others) if (!result.has(id)) result.set(id, 'CANAL');
    }
    if (broadcast.aqui) {
      for (const id of others) {
        if (!result.has(id) && this.bus.hasSubscribers(id)) result.set(id, 'AQUI');
      }
    }
    return result;
  }

  private async afterCreated(input: {
    conversation: ChatConversationModel;
    memberIds: string[];
    message: ChatMessageDto;
    actor: CurrentActor;
    mentions: Map<string, ChatMentionKind>;
    body: string;
  }): Promise<void> {
    const { conversation, memberIds, message, actor, mentions, body } = input;
    await this.publishUnread(memberIds.filter((id) => id !== actor.userId));
    await this.notifyMentions({ conversation, message, actor, mentions, body });
    if (conversation.type === 'DIRECTO' || conversation.type === 'GRUPO') {
      const recipients = memberIds.filter((id) => id !== actor.userId && !mentions.has(id));
      await this.notifications.notifyGrouped({
        userIds: recipients,
        excludeUserId: actor.userId,
        type: NotificationType.CHAT_DIRECT_MESSAGE,
        linkPrefix: chatLink(conversation.id),
        link: chatLink(conversation.id),
        build: (count) => chatDirectText({ count, senderName: actor.name, body }),
      });
    }
  }

  private async notifyMentions(input: {
    conversation: ChatConversationModel;
    message: ChatMessageDto;
    actor: CurrentActor;
    mentions: Map<string, ChatMentionKind>;
    body: string;
  }): Promise<void> {
    if (input.mentions.size === 0) return;
    const { conversation, actor } = input;
    const where =
      conversation.type === 'CANAL'
        ? `el canal «${conversation.name ?? ''}»`
        : conversation.type === 'GRUPO'
          ? conversation.name
            ? `el grupo «${conversation.name}»`
            : 'un grupo'
          : 'un mensaje directo';
    await this.notifications.notifyGrouped({
      userIds: [...input.mentions.keys()],
      excludeUserId: actor.userId,
      type: NotificationType.CHAT_MENTION,
      linkPrefix: chatLink(conversation.id),
      link: chatLink(conversation.id, input.message.id),
      build: (count) => chatMentionText({ count, senderName: actor.name, where, body: input.body }),
    });
  }

  /** Envía a cada persona su total de no leídos (una sola consulta para todas). */
  private async publishUnread(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;
    try {
      const totals = await this.unread.totalsFor(userIds);
      for (const [userId, value] of totals) {
        this.bus.publish([userId], 'unread.changed', value);
      }
    } catch (error) {
      this.logger.warn(`No fue posible publicar los no leídos: ${(error as Error).message}`);
    }
  }

  private safely(action: () => void): void {
    try {
      action();
    } catch (error) {
      this.logger.warn(`No fue posible publicar el evento: ${(error as Error).message}`);
    }
  }

  /** Mensaje propio, dentro de una conversación a la que aún se tiene acceso. */
  private async loadOwnMessage(actor: CurrentActor, messageId: string, verb = 'editar') {
    const message = await this.prisma.chatMessage.findUnique({
      where: { id: messageId },
      include: MESSAGE_INCLUDE,
    });
    if (!message) throw new NotFoundException(MESSAGE_NOT_FOUND);
    const { conversation, member } = await this.access.load(actor.userId, message.conversationId).catch(() => {
      throw new NotFoundException(MESSAGE_NOT_FOUND);
    });
    if (message.kind !== 'USUARIO' || message.authorUserId !== actor.userId) {
      throw new ForbiddenException(`Solo puedes ${verb} tus propios mensajes.`);
    }
    return { message, conversation, member };
  }
}

/** ¿`a` es posterior a `b`? Orden (createdAt, id), el mismo de los cursores. */
function isAfter(a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }): boolean {
  const diff = a.createdAt.getTime() - b.createdAt.getTime();
  return diff > 0 || (diff === 0 && a.id > b.id);
}
