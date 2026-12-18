import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import type { ChatConversationModel } from '../../generated/prisma/models/ChatConversation';
import type { ChatMemberModel } from '../../generated/prisma/models/ChatMember';
import { AuditService } from '../audit/audit.service';
import type { CurrentActor } from '../auth/current-actor';
import { ChatAccessService } from './chat-access.service';
import { CHAT_EVENT_BUS, type ChatEventBus } from './chat-events';
import { toMessageDto, MESSAGE_INCLUDE } from './chat-mapper';
import { conversationAccess } from './chat-access-flags';
import { ensureOwner } from './chat-membership';
import { ChatMessagesService } from './chat-messages.service';
import { ChatParamsService } from './chat-params.service';
import { canCreatePublicChannel, canPublish, directKeyOf } from './chat-rules';
import { normalizeName } from './chat-text';
import { ChatUnreadService } from './chat-unread.service';
import {
  CHAT_DESCRIPTION_MAX,
  CHAT_NAME_MAX,
  CHAT_NAME_MIN,
  CHAT_PEOPLE_MAX,
  type ChatMemberRole,
} from './chat.constants';
import type {
  AddMembersDto,
  ChatChannelPageDto,
  ChatConversationDetailDto,
  ChatConversationDto,
  ChatMemberDto,
  ChatPersonDto,
  CreateConversationDto,
  ListChannelsDto,
  ListConversationsDto,
  ListPeopleDto,
  UpdateConversationDto,
} from './dto/chat.dto';

type ConversationWithProcess = ChatConversationModel & { process: { code: string } | null };
type MemberWithUser = ChatMemberModel & { user: { id: string; name: string; active: boolean } };

const PROCESS_CHANNEL_MESSAGE = 'Los canales de proceso se gestionan automáticamente con los permisos del proceso.';
const PEOPLE_NOT_FOUND = 'Alguna de las personas indicadas no existe o está inactiva.';

/**
 * Conversaciones del chat: directos, grupos y canales (design §4.1 y §7).
 * Toda decisión de acceso vive aquí; la web solo presenta.
 */
@Injectable()
export class ChatConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: ChatAccessService,
    private readonly params: ChatParamsService,
    private readonly unread: ChatUnreadService,
    private readonly messages: ChatMessagesService,
    @Inject(CHAT_EVENT_BUS) private readonly bus: ChatEventBus,
  ) {}

  // ------------------------------------------------------------------ lectura

  /** Mis conversaciones (activas, o archivadas con `archived=true`), por último mensaje. */
  async listMine(actor: CurrentActor, query: ListConversationsDto): Promise<ChatConversationDto[]> {
    const rows = await this.prisma.chatMember.findMany({
      where: {
        userId: actor.userId,
        leftAt: null,
        conversation: { archivedAt: query.archived ? { not: null } : null },
      },
      include: { conversation: { include: { process: { select: { code: true } } } } },
    });
    const items = rows.map((row) => ({ conversation: row.conversation, member: row as ChatMemberModel }));
    const dtos = await this.buildDtos(actor, items);
    return dtos.sort((a, b) => {
      const ta = (a.lastMessageAt ?? a.createdAt).getTime();
      const tb = (b.lastMessageAt ?? b.createdAt).getTime();
      return tb - ta;
    });
  }

  async getOne(actor: CurrentActor, id: string): Promise<ChatConversationDetailDto> {
    const { conversation, member } = await this.access.load(actor.userId, id);
    return this.detail(actor, conversation, member);
  }

  /** Canales públicos explorables (no archivados), con búsqueda por nombre y paginación. */
  async listChannels(actor: CurrentActor, query: ListChannelsDto): Promise<ChatChannelPageDto> {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 25, 100);
    const where: Prisma.ChatConversationWhereInput = {
      type: 'CANAL',
      visibility: 'PUBLICO',
      archivedAt: null,
      ...(query.q?.trim() ? { name: { contains: query.q.trim(), mode: 'insensitive' } } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.chatConversation.count({ where }),
      this.prisma.chatConversation.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const ids = rows.map((r) => r.id);
    const [counts, mine] =
      ids.length === 0
        ? [[], []]
        : await Promise.all([
            this.prisma.chatMember.groupBy({
              by: ['conversationId'],
              where: { conversationId: { in: ids }, leftAt: null },
              _count: { _all: true },
            }),
            this.prisma.chatMember.findMany({
              where: { conversationId: { in: ids }, userId: actor.userId, leftAt: null },
              select: { conversationId: true },
            }),
          ]);
    const countBy = new Map(counts.map((c) => [c.conversationId, c._count._all]));
    const mineSet = new Set(mine.map((m) => m.conversationId));
    return {
      items: rows.map((r) => ({
        id: r.id,
        name: r.name ?? '',
        description: r.description,
        announceOnly: r.announceOnly,
        memberCount: countBy.get(r.id) ?? 0,
        isMember: mineSet.has(r.id),
        lastMessageAt: r.lastMessageAt,
      })),
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total,
    };
  }

  /** Personas activas para iniciar un directo o añadir miembros: solo id y nombre. */
  async listPeople(actor: CurrentActor, query: ListPeopleDto): Promise<ChatPersonDto[]> {
    const q = query.q?.trim();
    const users = await this.prisma.user.findMany({
      where: {
        active: true,
        id: { not: actor.userId },
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      },
      select: { id: true, name: true, active: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: CHAT_PEOPLE_MAX,
    });
    return users;
  }

  // ----------------------------------------------------------------- creación

  /** Abre el directo con la persona o reutiliza el existente (único por pareja). */
  async openDirect(actor: CurrentActor, userId: string): Promise<ChatConversationDetailDto> {
    if (userId === actor.userId) {
      throw new BadRequestException('No puedes abrir un mensaje directo contigo mismo.');
    }
    const target = await this.prisma.user.findFirst({
      where: { id: userId, active: true },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('No se encontró la persona o está inactiva.');
    const directKey = directKeyOf(actor.userId, userId);
    let conversation = await this.prisma.chatConversation.findUnique({ where: { directKey } });
    if (conversation) {
      await this.reviveDirect(conversation.id, [actor.userId, userId]);
    } else {
      try {
        conversation = await this.prisma.$transaction(async (tx) => {
          const created = await tx.chatConversation.create({
            data: {
              type: 'DIRECTO',
              directKey,
              createdByUserId: actor.userId,
              members: {
                create: [
                  { userId: actor.userId, role: 'MIEMBRO' },
                  { userId, role: 'MIEMBRO' },
                ],
              },
            },
          });
          await this.audit.record(tx, {
            actorUserId: actor.userId,
            action: 'CREATE',
            objectType: 'CHAT_CONVERSATION',
            objectId: created.id,
            scopeProcessId: null,
            before: null,
            after: this.snapshot(created, [actor.userId, userId]),
          });
          return created;
        });
        this.publishUpdated([actor.userId, userId], conversation.id, 'created');
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Carrera: otra petición creó el directo al mismo tiempo; se reutiliza.
        conversation = await this.prisma.chatConversation.findUnique({ where: { directKey } });
        if (!conversation) throw error;
        await this.reviveDirect(conversation.id, [actor.userId, userId]);
      }
    }
    return this.getOne(actor, conversation.id);
  }

  async create(actor: CurrentActor, dto: CreateConversationDto): Promise<ChatConversationDetailDto> {
    const params = await this.params.get();
    const name = dto.name === undefined ? null : normalizeName(dto.name);
    const description = dto.description?.trim() ? dto.description.trim() : null;
    if (description && description.length > CHAT_DESCRIPTION_MAX) {
      throw new BadRequestException(`La descripción no puede superar los ${CHAT_DESCRIPTION_MAX} caracteres.`);
    }
    const memberIds = [...new Set(dto.memberIds ?? [])].filter((id) => id !== actor.userId);
    await this.assertActiveUsers(memberIds);

    let visibility: 'PUBLICO' | 'PRIVADO' | null = null;
    let announceOnly = false;
    if (dto.type === 'GRUPO') {
      if (dto.visibility !== undefined || dto.announceOnly) {
        throw new BadRequestException('La visibilidad y los anuncios solo aplican a los canales.');
      }
      if (memberIds.length < 2) {
        throw new BadRequestException('Un grupo necesita al menos tres personas contigo incluido.');
      }
      if (memberIds.length + 1 > params.grupoMaxMiembros) {
        throw new BadRequestException(`Un grupo admite hasta ${params.grupoMaxMiembros} miembros.`);
      }
      if (name !== null && (name.length < 1 || name.length > CHAT_NAME_MAX)) {
        throw new BadRequestException(`El nombre del grupo no puede superar los ${CHAT_NAME_MAX} caracteres.`);
      }
    } else {
      this.assertChannelName(name);
      visibility = dto.visibility ?? 'PRIVADO';
      announceOnly = dto.announceOnly === true;
      if (visibility === 'PUBLICO') {
        if (!canCreatePublicChannel(actor)) {
          throw new ForbiddenException('Solo el jefe de área y el líder de proceso pueden crear canales públicos.');
        }
        await this.assertPublicNameFree(name as string);
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.chatConversation.create({
        data: {
          type: dto.type,
          visibility,
          name: name === '' ? null : name,
          description,
          announceOnly,
          createdByUserId: actor.userId,
          members: {
            create: [
              { userId: actor.userId, role: 'DUENO' },
              ...memberIds.map((userId) => ({ userId, role: 'MIEMBRO' })),
            ],
          },
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'CREATE',
        objectType: 'CHAT_CONVERSATION',
        objectId: row.id,
        scopeProcessId: null,
        before: null,
        after: this.snapshot(row, [actor.userId, ...memberIds]),
      });
      return row;
    });
    this.publishUpdated([actor.userId, ...memberIds], created.id, 'created');
    return this.getOne(actor, created.id);
  }

  // ------------------------------------------------------------------ cambios

  async update(actor: CurrentActor, id: string, dto: UpdateConversationDto): Promise<ChatConversationDetailDto> {
    const { conversation, member } = await this.access.load(actor.userId, id);
    this.assertManual(conversation);
    const isOwner = member?.role === 'DUENO';
    const changesContent =
      dto.name !== undefined ||
      dto.description !== undefined ||
      dto.announceOnly !== undefined ||
      dto.ownerUserId !== undefined;

    const data: Prisma.ChatConversationUpdateInput = {};
    const notes: string[] = [];
    if (dto.archived !== undefined) {
      if (conversation.type !== 'CANAL') {
        throw new BadRequestException('Solo se pueden archivar los canales.');
      }
      if (!isOwner && !actor.isJefeArea) {
        throw new ForbiddenException('Solo el dueño del canal o el jefe de área pueden archivarlo.');
      }
      const archivedNow = conversation.archivedAt !== null;
      if (dto.archived !== archivedNow) {
        data.archivedAt = dto.archived ? new Date() : null;
        notes.push(dto.archived ? `${actor.name} archivó el canal.` : `${actor.name} reactivó el canal.`);
      }
    }
    if (changesContent) {
      if (!isOwner) throw new ForbiddenException('Solo el dueño puede cambiar esta conversación.');
      if (conversation.archivedAt !== null && !(dto.archived === false)) {
        throw new ConflictException('La conversación está archivada: es de solo lectura.');
      }
      if (dto.name !== undefined) {
        const name = normalizeName(dto.name);
        if (conversation.type === 'CANAL') {
          this.assertChannelName(name);
          if (conversation.visibility === 'PUBLICO' && name.toLowerCase() !== (conversation.name ?? '').toLowerCase()) {
            await this.assertPublicNameFree(name, conversation.id);
          }
        } else if (name.length > CHAT_NAME_MAX) {
          throw new BadRequestException(`El nombre no puede superar los ${CHAT_NAME_MAX} caracteres.`);
        }
        if (name !== (conversation.name ?? '')) {
          data.name = name === '' ? null : name;
          notes.push(`${actor.name} cambió el nombre a «${name}».`);
        }
      }
      if (dto.description !== undefined) {
        const description = dto.description.trim();
        if (description.length > CHAT_DESCRIPTION_MAX) {
          throw new BadRequestException(`La descripción no puede superar los ${CHAT_DESCRIPTION_MAX} caracteres.`);
        }
        data.description = description === '' ? null : description;
      }
      if (dto.announceOnly !== undefined) {
        if (conversation.type !== 'CANAL') {
          throw new BadRequestException('Los anuncios solo aplican a los canales.');
        }
        data.announceOnly = dto.announceOnly;
      }
    }

    let newOwner: string | null = null;
    if (dto.ownerUserId !== undefined && dto.ownerUserId !== actor.userId) {
      const target = await this.prisma.chatMember.findUnique({
        where: { conversationId_userId: { conversationId: id, userId: dto.ownerUserId } },
      });
      if (!target || target.leftAt !== null) {
        throw new BadRequestException('La persona indicada no es miembro de la conversación.');
      }
      newOwner = dto.ownerUserId;
    }

    if (Object.keys(data).length === 0 && newOwner === null) {
      return this.getOne(actor, id);
    }
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.chatConversation.update({ where: { id }, data });
      if (newOwner !== null) {
        await tx.chatMember.update({
          where: { conversationId_userId: { conversationId: id, userId: newOwner } },
          data: { role: 'DUENO' },
        });
        await tx.chatMember.update({
          where: { conversationId_userId: { conversationId: id, userId: actor.userId } },
          data: { role: 'MIEMBRO' },
        });
      }
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CHAT_CONVERSATION',
        objectId: id,
        scopeProcessId: conversation.processId,
        before: this.snapshot(conversation),
        after: { ...this.snapshot(updated), ...(newOwner ? { ownerUserId: newOwner } : {}) },
      });
    });
    for (const note of notes) await this.messages.postSystem(id, note);
    this.publishUpdated(await this.access.activeMemberIds(id), id, 'updated');
    return this.getOne(actor, id);
  }

  async join(actor: CurrentActor, id: string): Promise<ChatConversationDetailDto> {
    const { conversation, member } = await this.access.load(actor.userId, id);
    if (conversation.type !== 'CANAL' || conversation.visibility !== 'PUBLICO') {
      throw new ForbiddenException('Solo puedes unirte a canales públicos.');
    }
    if (conversation.archivedAt !== null) {
      throw new ConflictException('El canal está archivado: es de solo lectura.');
    }
    if (member) return this.getOne(actor, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.chatMember.upsert({
        where: { conversationId_userId: { conversationId: id, userId: actor.userId } },
        create: { conversationId: id, userId: actor.userId, role: 'MIEMBRO' },
        update: { leftAt: null, role: 'MIEMBRO', joinedAt: new Date(), lastReadMessageId: null },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CHAT_CONVERSATION',
        objectId: id,
        scopeProcessId: null,
        before: null,
        after: { memberAdded: actor.userId },
      });
    });
    await this.messages.postSystem(id, `${actor.name} se unió al canal.`);
    this.publishUpdated(await this.access.activeMemberIds(id), id, 'members');
    return this.getOne(actor, id);
  }

  async addMembers(actor: CurrentActor, id: string, dto: AddMembersDto): Promise<ChatConversationDetailDto> {
    const { conversation, member } = await this.access.load(actor.userId, id);
    this.assertManual(conversation);
    if (conversation.type === 'DIRECTO') {
      throw new BadRequestException('A un mensaje directo no se añade gente: crea un grupo.');
    }
    if (!member) throw new ForbiddenException('Únete al canal para poder invitar.');
    if (conversation.archivedAt !== null) {
      throw new ConflictException('La conversación está archivada: es de solo lectura.');
    }
    if (conversation.type === 'CANAL' && member.role !== 'DUENO') {
      throw new ForbiddenException('Solo el dueño del canal puede invitar personas.');
    }
    const userIds = [...new Set(dto.userIds)].filter((u) => u !== actor.userId);
    if (userIds.length === 0) throw new BadRequestException('Indica al menos una persona.');
    await this.assertActiveUsers(userIds);
    const current = new Set(await this.access.activeMemberIds(id));
    const toAdd = userIds.filter((u) => !current.has(u));
    if (toAdd.length === 0) return this.getOne(actor, id);
    if (conversation.type === 'GRUPO') {
      const params = await this.params.get();
      if (current.size + toAdd.length > params.grupoMaxMiembros) {
        throw new BadRequestException(`Un grupo admite hasta ${params.grupoMaxMiembros} miembros.`);
      }
    }
    await this.prisma.$transaction(async (tx) => {
      for (const userId of toAdd) {
        await tx.chatMember.upsert({
          where: { conversationId_userId: { conversationId: id, userId } },
          create: { conversationId: id, userId, role: 'MIEMBRO' },
          update: { leftAt: null, role: 'MIEMBRO', joinedAt: new Date(), lastReadMessageId: null },
        });
      }
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CHAT_CONVERSATION',
        objectId: id,
        scopeProcessId: null,
        before: null,
        after: { membersAdded: toAdd },
      });
    });
    const names = await this.namesOf(toAdd);
    await this.messages.postSystem(id, `${actor.name} añadió a ${names.join(', ')}.`);
    this.publishUpdated([...current, ...toAdd], id, 'members');
    return this.getOne(actor, id);
  }

  /** Quita a otra persona (dueño) o sale uno mismo. */
  async removeMember(actor: CurrentActor, id: string, userId: string): Promise<void> {
    const { conversation, member } = await this.access.load(actor.userId, id);
    this.assertManual(conversation);
    if (conversation.type === 'DIRECTO') {
      throw new BadRequestException('No se puede salir de un mensaje directo.');
    }
    if (!member) throw new ForbiddenException('No eres miembro de la conversación.');
    const self = userId === actor.userId;
    if (!self && member.role !== 'DUENO') {
      throw new ForbiddenException('Solo el dueño puede quitar a otras personas.');
    }
    if (conversation.archivedAt !== null) {
      throw new ConflictException('La conversación está archivada: es de solo lectura.');
    }
    const target = await this.prisma.chatMember.findUnique({
      where: { conversationId_userId: { conversationId: id, userId } },
    });
    if (!target || target.leftAt !== null) {
      throw new NotFoundException('La persona no es miembro de la conversación.');
    }
    const before = await this.access.activeMemberIds(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.chatMember.update({
        where: { conversationId_userId: { conversationId: id, userId } },
        data: { leftAt: new Date(), role: 'MIEMBRO' },
      });
      await ensureOwner(tx, id);
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CHAT_CONVERSATION',
        objectId: id,
        scopeProcessId: null,
        before: null,
        after: { memberRemoved: userId },
      });
    });
    const remaining = await this.access.activeMemberIds(id);
    if (remaining.length === 0) {
      await this.prisma.chatConversation.update({ where: { id }, data: { archivedAt: new Date() } });
    } else {
      const text = self
        ? `${actor.name} salió de la conversación.`
        : `${actor.name} quitó a ${(await this.namesOf([userId]))[0]}.`;
      await this.messages.postSystem(id, text);
    }
    this.publishUpdated(before, id, 'members');
  }

  // ----------------------------------------------------------------- privados

  /** Los canales de proceso y los directos no se administran a mano. */
  private assertManual(conversation: ChatConversationModel): void {
    if (conversation.processId !== null) throw new ForbiddenException(PROCESS_CHANNEL_MESSAGE);
  }

  private assertChannelName(name: string | null): void {
    if (name === null || name.length < CHAT_NAME_MIN || name.length > CHAT_NAME_MAX) {
      throw new BadRequestException(
        `El nombre del canal es obligatorio y debe tener entre ${CHAT_NAME_MIN} y ${CHAT_NAME_MAX} caracteres.`,
      );
    }
  }

  private async assertPublicNameFree(name: string, exceptId?: string): Promise<void> {
    const clash = await this.prisma.chatConversation.findFirst({
      where: {
        type: 'CANAL',
        visibility: 'PUBLICO',
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (clash) throw new ConflictException('Ya existe un canal público con ese nombre.');
  }

  private async assertActiveUsers(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const found = await this.prisma.user.count({ where: { id: { in: ids }, active: true } });
    if (found !== ids.length) throw new BadRequestException(PEOPLE_NOT_FOUND);
  }

  private async namesOf(ids: string[]): Promise<string[]> {
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { name: true } });
    return users.map((u) => u.name);
  }

  /** Reactiva a quien salió de un directo (p. ej. una persona reactivada). */
  private async reviveDirect(conversationId: string, userIds: string[]): Promise<void> {
    await this.prisma.chatMember.updateMany({
      where: { conversationId, userId: { in: userIds }, leftAt: { not: null } },
      data: { leftAt: null },
    });
  }

  private publishUpdated(userIds: string[], conversationId: string, reason: string): void {
    this.bus.publish(userIds, 'conversation.updated', { conversationId, reason });
  }

  /** Datos de la conversación para la auditoría; el nombre solo en canales públicos. */
  private snapshot(conversation: ChatConversationModel, memberIds?: string[]): Prisma.InputJsonObject {
    return {
      id: conversation.id,
      type: conversation.type,
      visibility: conversation.visibility,
      ...(conversation.type === 'CANAL' && conversation.visibility === 'PUBLICO'
        ? { name: conversation.name }
        : {}),
      announceOnly: conversation.announceOnly,
      archived: conversation.archivedAt !== null,
      ...(memberIds ? { memberIds } : {}),
    };
  }

  private async detail(
    actor: CurrentActor,
    conversation: ChatConversationModel,
    member: ChatMemberModel | null,
  ): Promise<ChatConversationDetailDto> {
    const withProcess = await this.withProcess(conversation);
    const [dto] = await this.buildDtos(actor, [{ conversation: withProcess, member }]);
    let members: ChatMemberDto[] = [];
    if (member) {
      const rows = await this.prisma.chatMember.findMany({
        where: { conversationId: conversation.id, leftAt: null },
        include: { user: { select: { id: true, name: true, active: true } } },
        orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
      });
      members = rows.map((r) => this.toMemberDto(r, conversation.type === 'DIRECTO'));
    }
    const params = await this.params.get();
    const access = conversationAccess(dto, actor, params.mencionCanalMax);
    return { ...dto, ...access, limits: { maxMessageLength: params.mensajeMaxCaracteres }, members };
  }

  private async withProcess(conversation: ChatConversationModel): Promise<ConversationWithProcess> {
    if (!conversation.processId) return { ...conversation, process: null };
    const process = await this.prisma.process.findUnique({
      where: { id: conversation.processId },
      select: { code: true },
    });
    return { ...conversation, process };
  }

  private toMemberDto(row: MemberWithUser, withRead: boolean): ChatMemberDto {
    return {
      id: row.user.id,
      name: row.user.name,
      active: row.user.active,
      role: row.role as ChatMemberRole,
      joinedAt: row.joinedAt,
      lastReadMessageId: withRead ? row.lastReadMessageId : null,
    };
  }

  /** Arma los DTO de una lista de conversaciones con consultas por lote (sin N+1). */
  private async buildDtos(
    actor: CurrentActor,
    items: Array<{ conversation: ConversationWithProcess | ChatConversationModel; member: ChatMemberModel | null }>,
  ): Promise<ChatConversationDto[]> {
    if (items.length === 0) return [];
    const ids = items.map((i) => i.conversation.id);
    const smallIds = items.filter((i) => i.conversation.type !== 'CANAL').map((i) => i.conversation.id);
    const channelIds = items.filter((i) => i.conversation.type === 'CANAL').map((i) => i.conversation.id);

    const [smallMembers, channelCounts, lastRows, unreadByUser] = await Promise.all([
      smallIds.length === 0
        ? Promise.resolve([] as MemberWithUser[])
        : this.prisma.chatMember.findMany({
            where: { conversationId: { in: smallIds } },
            include: { user: { select: { id: true, name: true, active: true } } },
          }),
      channelIds.length === 0
        ? Promise.resolve([])
        : this.prisma.chatMember.groupBy({
            by: ['conversationId'],
            where: { conversationId: { in: channelIds }, leftAt: null },
            _count: { _all: true },
          }),
      this.lastMessageIds(ids),
      this.unread.byConversation([actor.userId]),
    ]);
    const lastMessages =
      lastRows.length === 0
        ? []
        : await this.prisma.chatMessage.findMany({ where: { id: { in: lastRows } }, include: MESSAGE_INCLUDE });
    const lastBy = new Map(lastMessages.map((m) => [m.conversationId, m]));
    const countBy = new Map(channelCounts.map((c) => [c.conversationId, c._count._all]));
    const membersBy = new Map<string, MemberWithUser[]>();
    for (const row of smallMembers) {
      const list = membersBy.get(row.conversationId) ?? [];
      list.push(row);
      membersBy.set(row.conversationId, list);
    }
    const unreadBy = new Map((unreadByUser.get(actor.userId) ?? []).map((u) => [u.conversationId, u]));

    return items.map(({ conversation, member }) => {
      const rows = membersBy.get(conversation.id) ?? [];
      const active = rows.filter((r) => r.leftAt === null);
      const other = conversation.type === 'DIRECTO' ? rows.find((r) => r.userId !== actor.userId) : undefined;
      const memberCount = conversation.type === 'CANAL' ? (countBy.get(conversation.id) ?? 0) : active.length;
      const name =
        conversation.type === 'DIRECTO'
          ? (other?.user.name ?? 'Persona')
          : conversation.type === 'GRUPO'
            ? (conversation.name ??
              (active
                .filter((r) => r.userId !== actor.userId)
                .map((r) => r.user.name)
                .join(', ') ||
                'Grupo'))
            : (conversation.name ?? '');
      const role = (member?.role ?? null) as ChatMemberRole | null;
      const directReady = conversation.type !== 'DIRECTO' || active.length >= 2;
      const canPost =
        member !== null &&
        role !== null &&
        conversation.archivedAt === null &&
        directReady &&
        canPublish(
          { type: conversation.type as 'DIRECTO' | 'GRUPO' | 'CANAL', announceOnly: conversation.announceOnly },
          role,
          actor,
        );
      const last = lastBy.get(conversation.id);
      const lastDto = last ? toMessageDto(last) : null;
      const counts = unreadBy.get(conversation.id);
      return {
        id: conversation.id,
        type: conversation.type as ChatConversationDto['type'],
        visibility: conversation.visibility as ChatConversationDto['visibility'],
        name,
        description: conversation.description,
        processId: conversation.processId,
        processCode: 'process' in conversation && conversation.process ? conversation.process.code : null,
        announceOnly: conversation.announceOnly,
        archivedAt: conversation.archivedAt,
        lastMessageAt: conversation.lastMessageAt,
        createdAt: conversation.createdAt,
        lastMessage: lastDto
          ? {
              id: lastDto.id,
              kind: lastDto.kind,
              authorName: lastDto.authorName,
              body: lastDto.body,
              deleted: lastDto.deleted,
              createdAt: lastDto.createdAt,
            }
          : null,
        unreadCount: counts?.unread ?? 0,
        mentionCount: counts?.mentions ?? 0,
        memberCount,
        isMember: member !== null,
        myRole: role,
        canPost,
        otherUser: other ? { id: other.user.id, name: other.user.name, active: other.user.active && other.leftAt === null } : null,
      };
    });
  }

  /** Id del último mensaje de cada conversación (una consulta). */
  private async lastMessageIds(conversationIds: string[]): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT DISTINCT ON (conversation_id) id
        FROM chat_messages
       WHERE conversation_id = ANY(${conversationIds}::uuid[])
       ORDER BY conversation_id, created_at DESC, id DESC
    `);
    return rows.map((r) => r.id);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
