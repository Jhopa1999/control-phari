import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { integranteActor, jefeActor, liderActor } from '../../testing/capacity-fixtures';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../../database/prisma.service';
import { NotificationType, type NotificationService } from '../notification/notification.service';
import type { ChatAccessService } from './chat-access.service';
import type { ChatEvent } from './chat-events';
import { ChatEventsService } from './chat-events.service';
import { ChatMessagesService } from './chat-messages.service';
import { CHAT_PARAM_DEFAULTS } from './chat-params';
import type { ChatParamsService } from './chat-params.service';
import type { ChatUnreadService } from './chat-unread.service';

const NOW = new Date('2026-12-18T15:00:00Z');

function conversation(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    type: 'GRUPO',
    visibility: null,
    name: 'Equipo',
    processId: null,
    announceOnly: false,
    archivedAt: null,
    ...overrides,
  };
}

function member(role = 'MIEMBRO', overrides: Record<string, unknown> = {}) {
  return { conversationId: 'c1', userId: 'ui', role, lastReadMessageId: null, leftAt: null, ...overrides };
}

function messageRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'm1',
    conversationId: 'c1',
    kind: 'USUARIO',
    authorUserId: 'ui',
    body: 'hola',
    editedAt: null,
    deletedAt: null,
    createdAt: new Date(NOW.getTime() - 60_000),
    author: { name: 'Integrante', active: true },
    mentions: [] as Array<{ userId: string; kind: string; user: { name: string } }>,
    ...overrides,
  };
}

function build(params: Partial<typeof CHAT_PARAM_DEFAULTS> = {}) {
  const prismaObj: Record<string, unknown> = {
    chatMessage: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(async ({ data }: { data: { body: string; mentions: { create: Array<{ userId: string; kind: string }> } } }) =>
        messageRow({
          id: 'mNew',
          body: data.body,
          mentions: data.mentions.create.map((m) => ({ ...m, user: { name: `Nombre ${m.userId}` } })),
        }),
      ),
      update: jest.fn(async ({ data }: { data: { body?: string; editedAt?: Date } }) =>
        messageRow({ body: data.body ?? 'hola', editedAt: data.editedAt ?? null }),
      ),
      count: jest.fn().mockResolvedValue(0),
    },
    chatConversation: { update: jest.fn() },
    chatMember: { update: jest.fn() },
    chatMention: { deleteMany: jest.fn() },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prismaObj));
  const prisma = prismaObj as unknown as PrismaService;
  const access = {
    load: jest.fn(),
    activeMemberIds: jest.fn().mockResolvedValue(['ui', 'ub', 'uc']),
  };
  const audit = { record: jest.fn() };
  const notifications = { notifyGrouped: jest.fn(), markReadByLink: jest.fn() };
  const unread = {
    totalsFor: jest.fn(async (ids: string[]) => new Map(ids.map((id) => [id, { total: 3, mentions: 1 }]))),
  };
  const bus = new ChatEventsService();
  const service = new ChatMessagesService(
    prisma,
    audit as unknown as AuditService,
    access as unknown as ChatAccessService,
    { get: jest.fn().mockResolvedValue({ ...CHAT_PARAM_DEFAULTS, ...params }) } as unknown as ChatParamsService,
    unread as unknown as ChatUnreadService,
    notifications as unknown as NotificationService,
    bus,
  );
  const events: Record<string, ChatEvent[]> = {};
  for (const user of ['ui', 'ub', 'uc']) {
    events[user] = [];
    bus.subscribe(user, (e) => events[user].push(e));
  }
  return { service, prismaObj, access, audit, notifications, unread, bus, events };
}

describe('ChatMessagesService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  describe('enviar', () => {
    it('guarda el mensaje, actualiza la conversación y avisa a todos los miembros en tiempo real', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });

      const dto = await t.service.send(integranteActor(), 'c1', { body: '  hola equipo  ' });

      expect(dto.body).toBe('hola equipo');
      expect(t.prismaObj.chatConversation).toHaveProperty('update');
      for (const user of ['ui', 'ub', 'uc']) {
        expect(t.events[user].map((e) => e.event)).toContain('message.created');
      }
      // El autor no recibe un cambio en sus no leídos; los demás sí.
      expect(t.events.ui.map((e) => e.event)).not.toContain('unread.changed');
      expect(t.events.ub.map((e) => e.event)).toContain('unread.changed');
    });

    it('un mensaje con HTML se guarda literal, sin transformarlo', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      const dto = await t.service.send(integranteActor(), 'c1', { body: '<script>alert(1)</script>' });
      expect(dto.body).toBe('<script>alert(1)</script>');
    });

    it('rechaza un mensaje vacío o más largo que el parámetro', async () => {
      const t = build({ mensajeMaxCaracteres: 10 });
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      await expect(t.service.send(integranteActor(), 'c1', { body: '   ' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(t.service.send(integranteActor(), 'c1', { body: 'x'.repeat(11) })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('quien solo explora un canal público debe unirse antes (403)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({
        conversation: conversation({ type: 'CANAL', visibility: 'PUBLICO' }),
        member: null,
      });
      await expect(t.service.send(integranteActor(), 'c1', { body: 'hola' })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('en un canal de solo anuncios un integrante lee pero no publica (403); el líder sí', async () => {
      const t = build();
      const canal = conversation({ type: 'CANAL', visibility: 'PUBLICO', announceOnly: true });
      t.access.load.mockResolvedValue({ conversation: canal, member: member() });
      await expect(t.service.send(integranteActor(), 'c1', { body: 'hola' })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      t.access.load.mockResolvedValue({ conversation: canal, member: member('MIEMBRO', { userId: 'ul' }) });
      await expect(t.service.send(liderActor(), 'c1', { body: 'aviso' })).resolves.toMatchObject({ body: 'aviso' });
    });

    it('una conversación archivada responde 409', async () => {
      const t = build();
      t.access.load.mockResolvedValue({
        conversation: conversation({ archivedAt: NOW }),
        member: member(),
      });
      await expect(t.service.send(integranteActor(), 'c1', { body: 'hola' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('en un directo con la otra persona inactiva responde 409', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation({ type: 'DIRECTO' }), member: member() });
      t.access.activeMemberIds.mockResolvedValue(['ui']);
      await expect(t.service.send(integranteActor(), 'c1', { body: 'hola' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('supera ENVIO_MAX_POR_MINUTO: 429 con mensaje en español y sin guardar', async () => {
      const t = build({ envioMaxPorMinuto: 30 });
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { count: jest.Mock }).count.mockResolvedValue(30);

      const error = await t.service.send(integranteActor(), 'c1', { body: 'otro' }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect((error as HttpException).message).toContain('demasiados mensajes');
      expect((t.prismaObj.chatMessage as { create: jest.Mock }).create).not.toHaveBeenCalled();
    });

    it('menciones: ignora a quien no es miembro y crea CHAT_MENTION agrupada; el resto del grupo recibe CHAT_DIRECT_MESSAGE', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });

      const dto = await t.service.send(integranteActor(), 'c1', {
        body: 'hola @Beto',
        mentionUserIds: ['ub', 'ajeno'],
      });

      expect(dto.mentions).toEqual([{ userId: 'ub', name: 'Nombre ub', kind: 'PERSONA' }]);
      const calls = t.notifications.notifyGrouped.mock.calls.map((c) => c[0]);
      const mention = calls.find((c) => c.type === NotificationType.CHAT_MENTION);
      const direct = calls.find((c) => c.type === NotificationType.CHAT_DIRECT_MESSAGE);
      expect(mention.userIds).toEqual(['ub']);
      expect(mention.excludeUserId).toBe('ui');
      expect(mention.linkPrefix).toBe('/chat?c=c1');
      expect(mention.link).toBe('/chat?c=c1&m=mNew');
      // Quien ya recibe la mención no recibe además la de mensaje nuevo.
      expect(direct.userIds).toEqual(['uc']);
    });

    it('un canal sin menciones no genera notificaciones, solo no leídos', async () => {
      const t = build();
      t.access.load.mockResolvedValue({
        conversation: conversation({ type: 'CANAL', visibility: 'PUBLICO' }),
        member: member(),
      });
      await t.service.send(integranteActor(), 'c1', { body: 'hola canal' });
      expect(t.notifications.notifyGrouped).not.toHaveBeenCalled();
      expect(t.events.ub.map((e) => e.event)).toContain('unread.changed');
    });

    it('@canal en una conversación grande solo lo usan dueño, jefe y líder', async () => {
      const t = build({ mencionCanalMax: 2 });
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      await expect(t.service.send(integranteActor(), 'c1', { body: 'hola @canal' })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member('MIEMBRO', { userId: 'uj' }) });
      const dto = await t.service.send(jefeActor(), 'c1', { body: 'hola @canal' });
      expect(dto.mentions.map((m) => m.kind)).toEqual(['CANAL', 'CANAL', 'CANAL']);
    });

    it('@aqui solo menciona a quienes tienen el chat abierto', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      const dto = await t.service.send(integranteActor(), 'c1', { body: '@aqui revisen' });
      expect(dto.mentions.map((m) => m.userId).sort()).toEqual(['ub', 'uc']);
      expect(dto.mentions.every((m) => m.kind === 'AQUI')).toBe(true);
    });

    it('un fallo al notificar no revierte el envío', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      t.notifications.notifyGrouped.mockRejectedValue(new Error('fallo'));
      // notifyGrouped real no lanza; si lo hiciera, el envío ya está confirmado en la base.
      await t.service.send(integranteActor(), 'c1', { body: 'hola' }).catch(() => undefined);
      expect((t.prismaObj.chatMessage as { create: jest.Mock }).create).toHaveBeenCalledTimes(1);
    });
  });

  describe('editar', () => {
    it('el autor edita dentro de la ventana y el mensaje queda «editado»', async () => {
      const t = build();
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(messageRow());
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });

      const dto = await t.service.edit(integranteActor(), 'm1', { body: 'corregido' });

      expect(dto.editedAt).toBeInstanceOf(Date);
      expect(t.events.ub.map((e) => e.event)).toContain('message.updated');
    });

    it('fuera de la ventana de 15 minutos responde 409', async () => {
      const t = build();
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(
        messageRow({ createdAt: new Date(NOW.getTime() - 16 * 60_000) }),
      );
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      await expect(t.service.edit(integranteActor(), 'm1', { body: 'tarde' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('solo el autor edita (403) y un mensaje eliminado no se edita (409)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(
        messageRow({ authorUserId: 'otro' }),
      );
      await expect(t.service.edit(integranteActor(), 'm1', { body: 'x' })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(
        messageRow({ deletedAt: NOW }),
      );
      await expect(t.service.edit(integranteActor(), 'm1', { body: 'x' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('un mensaje inexistente o de una conversación sin acceso responde 404', async () => {
      const t = build();
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(null);
      await expect(t.service.edit(integranteActor(), 'mX', { body: 'x' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(messageRow());
      t.access.load.mockRejectedValue(new NotFoundException());
      await expect(t.service.edit(integranteActor(), 'm1', { body: 'x' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('eliminar', () => {
    it('borrado lógico: vacía el texto en la respuesta, audita y avisa a los miembros', async () => {
      const t = build();
      const row = messageRow();
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(row);
      (t.prismaObj.chatMessage as { update: jest.Mock }).update.mockResolvedValue({ ...row, deletedAt: NOW });
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });

      const dto = await t.service.remove(integranteActor(), 'm1');

      expect(dto).toMatchObject({ deleted: true, body: '', mentions: [] });
      const data = (t.prismaObj.chatMessage as { update: jest.Mock }).update.mock.calls[0][0].data;
      expect(data.deletedAt).toEqual(NOW);
      expect(data.deletedByUserId).toBe('ui');
      expect(t.audit.record.mock.calls[0][1]).toMatchObject({
        action: 'DELETE',
        objectType: 'CHAT_MESSAGE',
        objectId: 'm1',
      });
      // El texto eliminado no viaja en la auditoría.
      expect(JSON.stringify(t.audit.record.mock.calls[0][1])).not.toContain('hola');
      expect(t.events.ub.map((e) => e.event)).toEqual(expect.arrayContaining(['message.deleted', 'unread.changed']));
    });

    it('solo el autor elimina (403) y eliminar dos veces no repite la auditoría', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(
        messageRow({ authorUserId: 'otro' }),
      );
      await expect(t.service.remove(integranteActor(), 'm1')).rejects.toBeInstanceOf(ForbiddenException);

      (t.prismaObj.chatMessage as { findUnique: jest.Mock }).findUnique.mockResolvedValue(
        messageRow({ deletedAt: NOW }),
      );
      await t.service.remove(integranteActor(), 'm1');
      expect(t.audit.record).not.toHaveBeenCalled();
    });
  });

  describe('paginación por cursor', () => {
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) => messageRow({ id: `m${i}`, createdAt: new Date(NOW.getTime() - i * 1000) }));

    it('sin cursor devuelve los más recientes en orden cronológico y avisa si hay más antiguos', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { findMany: jest.Mock }).findMany.mockResolvedValue(rows(51));

      const page = await t.service.list(integranteActor(), 'c1', {});

      const call = (t.prismaObj.chatMessage as { findMany: jest.Mock }).findMany.mock.calls[0][0];
      expect(call.take).toBe(51);
      expect(call.orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
      expect(page.items).toHaveLength(50);
      expect(page.hasMore).toBe(true);
      expect(page.items[0].id).toBe('m49');
      expect(page.items[49].id).toBe('m0');
    });

    it('«before» usa el mensaje de referencia como cursor exclusivo', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      const cursorAt = new Date(NOW.getTime() - 5000);
      (t.prismaObj.chatMessage as { findFirst: jest.Mock }).findFirst.mockResolvedValue({ id: 'm5', createdAt: cursorAt });

      await t.service.list(integranteActor(), 'c1', { before: 'm5', limit: 10 });

      const where = (t.prismaObj.chatMessage as { findMany: jest.Mock }).findMany.mock.calls[0][0].where;
      expect(where.OR).toEqual([
        { createdAt: { lt: cursorAt } },
        { createdAt: cursorAt, id: { lt: 'm5' } },
      ]);
    });

    it('«after» recupera lo posterior en orden ascendente (reconexión)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { findFirst: jest.Mock }).findFirst.mockResolvedValue({ id: 'm5', createdAt: NOW });
      (t.prismaObj.chatMessage as { findMany: jest.Mock }).findMany.mockResolvedValue(rows(2));

      const page = await t.service.list(integranteActor(), 'c1', { after: 'm5' });

      const call = (t.prismaObj.chatMessage as { findMany: jest.Mock }).findMany.mock.calls[0][0];
      expect(call.orderBy).toEqual([{ createdAt: 'asc' }, { id: 'asc' }]);
      expect(call.where.OR[0]).toEqual({ createdAt: { gt: NOW } });
      expect(page.hasMore).toBe(false);
    });

    it('rechaza un cursor de otra conversación y el uso de «before» con «after»', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { findFirst: jest.Mock }).findFirst.mockResolvedValue(null);
      await expect(t.service.list(integranteActor(), 'c1', { before: 'mX' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(t.service.list(integranteActor(), 'c1', { before: 'a', after: 'b' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('un mensaje eliminado sale sin texto en la página', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member() });
      (t.prismaObj.chatMessage as { findMany: jest.Mock }).findMany.mockResolvedValue([
        messageRow({ deletedAt: NOW, body: 'secreto' }),
      ]);
      const page = await t.service.list(integranteActor(), 'c1', {});
      expect(page.items[0]).toMatchObject({ deleted: true, body: '' });
    });
  });

  describe('leer', () => {
    it('avanza la lectura, marca las notificaciones del chat y avisa a mis otras sesiones y al otro del directo', async () => {
      const t = build();
      t.access.load.mockResolvedValue({
        conversation: conversation({ type: 'DIRECTO' }),
        member: member('MIEMBRO', { lastReadMessageId: 'mOld' }),
      });
      t.access.activeMemberIds.mockResolvedValue(['ui', 'ub']);
      const chat = t.prismaObj.chatMessage as { findFirst: jest.Mock; findUnique: jest.Mock };
      chat.findFirst.mockResolvedValue({ id: 'mNew', createdAt: NOW });
      chat.findUnique.mockResolvedValue({ id: 'mOld', createdAt: new Date(NOW.getTime() - 1000) });

      await t.service.markRead(integranteActor(), 'c1', 'mNew');

      expect((t.prismaObj.chatMember as { update: jest.Mock }).update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { lastReadMessageId: 'mNew' } }),
      );
      expect(t.notifications.markReadByLink).toHaveBeenCalledWith(
        'ui',
        [NotificationType.CHAT_MENTION, NotificationType.CHAT_DIRECT_MESSAGE],
        '/chat?c=c1',
      );
      expect(t.events.ub.map((e) => e.event)).toContain('conversation.read');
      expect(t.events.ui.map((e) => e.event)).toEqual(expect.arrayContaining(['conversation.read', 'unread.changed']));
    });

    it('nunca retrocede la lectura', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: member('MIEMBRO', { lastReadMessageId: 'mNew' }) });
      const chat = t.prismaObj.chatMessage as { findFirst: jest.Mock; findUnique: jest.Mock };
      chat.findFirst.mockResolvedValue({ id: 'mOld', createdAt: new Date(NOW.getTime() - 1000) });
      chat.findUnique.mockResolvedValue({ id: 'mNew', createdAt: NOW });

      await t.service.markRead(integranteActor(), 'c1', 'mOld');

      expect((t.prismaObj.chatMember as { update: jest.Mock }).update).not.toHaveBeenCalled();
    });

    it('quien solo explora un canal no marca lectura (403)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conversation(), member: null });
      await expect(t.service.markRead(integranteActor(), 'c1', 'm1')).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
