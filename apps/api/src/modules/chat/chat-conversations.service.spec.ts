import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { integranteActor, jefeActor, liderActor } from '../../testing/capacity-fixtures';
import type { AuditService } from '../audit/audit.service';
import type { ChatAccessService } from './chat-access.service';
import { ChatConversationsService } from './chat-conversations.service';
import { ChatEventsService } from './chat-events.service';
import type { ChatMessagesService } from './chat-messages.service';
import { CHAT_PARAM_DEFAULTS } from './chat-params';
import type { ChatParamsService } from './chat-params.service';
import type { ChatUnreadService } from './chat-unread.service';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

function conv(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    type: 'GRUPO',
    visibility: null,
    name: 'Equipo',
    description: null,
    processId: null,
    announceOnly: false,
    archivedAt: null,
    ...overrides,
  };
}

function member(role = 'MIEMBRO', overrides: Record<string, unknown> = {}) {
  return { conversationId: 'c1', userId: 'ui', role, leftAt: null, ...overrides };
}

function build() {
  const prismaObj: Record<string, Record<string, jest.Mock> | jest.Mock> = {
    user: { findFirst: jest.fn(), count: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    chatConversation: {
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => conv({ id: 'cNew', ...data })),
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => conv(data)),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    chatMember: {
      findUnique: jest.fn(),
      findFirst: jest.fn().mockResolvedValue({ userId: 'ub' }),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
      groupBy: jest.fn().mockResolvedValue([]),
    },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prismaObj));
  const access = { load: jest.fn(), activeMemberIds: jest.fn().mockResolvedValue(['ui', 'ub', 'uc']) };
  const audit = { record: jest.fn() };
  const messages = { postSystem: jest.fn() };
  const service = new ChatConversationsService(
    prismaObj as unknown as PrismaService,
    audit as unknown as AuditService,
    access as unknown as ChatAccessService,
    { get: jest.fn().mockResolvedValue({ ...CHAT_PARAM_DEFAULTS }) } as unknown as ChatParamsService,
    {} as ChatUnreadService,
    messages as unknown as ChatMessagesService,
    new ChatEventsService(),
  );
  const detail = jest.spyOn(service, 'getOne').mockResolvedValue({ id: 'ok' } as never);
  return { service, prismaObj, access, audit, messages, detail };
}

const db = (t: ReturnType<typeof build>, name: string) =>
  t.prismaObj[name] as unknown as Record<string, jest.Mock>;

describe('ChatConversationsService', () => {
  describe('directos', () => {
    it('no se abre un directo con uno mismo (400)', async () => {
      const t = build();
      await expect(t.service.openDirect(integranteActor(), 'ui')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('la otra persona debe existir y estar activa (404)', async () => {
      const t = build();
      db(t, 'user').findFirst.mockResolvedValue(null);
      await expect(t.service.openDirect(integranteActor(), 'ub')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('crea el directo con su clave de pareja, dos miembros sin dueño y lo audita', async () => {
      const t = build();
      db(t, 'user').findFirst.mockResolvedValue({ id: 'ub' });
      db(t, 'chatConversation').findUnique.mockResolvedValue(null);

      await t.service.openDirect(integranteActor(), 'ub');

      const data = db(t, 'chatConversation').create.mock.calls[0][0].data;
      expect(data.type).toBe('DIRECTO');
      expect(data.directKey).toBe('ub:ui');
      expect(data.members.create.map((m: { role: string }) => m.role)).toEqual(['MIEMBRO', 'MIEMBRO']);
      expect(t.audit.record.mock.calls[0][1]).toMatchObject({
        action: 'CREATE',
        objectType: 'CHAT_CONVERSATION',
      });
    });

    it('un segundo intento reutiliza el directo existente y reactiva a quien salió', async () => {
      const t = build();
      db(t, 'user').findFirst.mockResolvedValue({ id: 'ub' });
      db(t, 'chatConversation').findUnique.mockResolvedValue(conv({ id: 'cExist', type: 'DIRECTO' }));

      await t.service.openDirect(integranteActor(), 'ub');

      expect(db(t, 'chatConversation').create).not.toHaveBeenCalled();
      expect(db(t, 'chatMember').updateMany.mock.calls[0][0].data).toEqual({ leftAt: null });
      expect(t.detail).toHaveBeenCalledWith(expect.anything(), 'cExist');
    });

    it('si otra petición lo creó a la vez (P2002) reutiliza el existente', async () => {
      const t = build();
      db(t, 'user').findFirst.mockResolvedValue({ id: 'ub' });
      db(t, 'chatConversation').findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(conv({ id: 'cRace', type: 'DIRECTO' }));
      db(t, 'chatConversation').create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
      );
      await t.service.openDirect(integranteActor(), 'ub');
      expect(t.detail).toHaveBeenCalledWith(expect.anything(), 'cRace');
    });
  });

  describe('crear grupos y canales', () => {
    it('un grupo necesita al menos tres personas y respeta GRUPO_MAX_MIEMBROS', async () => {
      const t = build();
      db(t, 'user').count.mockImplementation(async ({ where }: { where: { id: { in: string[] } } }) => where.id.in.length);
      await expect(
        t.service.create(integranteActor(), { type: 'GRUPO', memberIds: [UUID_A] }),
      ).rejects.toBeInstanceOf(BadRequestException);
      const many = Array.from({ length: 20 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
      await expect(
        t.service.create(integranteActor(), { type: 'GRUPO', memberIds: many }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        t.service.create(integranteActor(), { type: 'GRUPO', memberIds: [UUID_A, UUID_B] }),
      ).resolves.toBeDefined();
    });

    it('el creador del grupo es dueño y el resto miembros', async () => {
      const t = build();
      db(t, 'user').count.mockResolvedValue(2);
      await t.service.create(integranteActor(), { type: 'GRUPO', memberIds: [UUID_A, UUID_B] });
      const members = db(t, 'chatConversation').create.mock.calls[0][0].data.members.create;
      expect(members).toEqual([
        { userId: 'ui', role: 'DUENO' },
        { userId: UUID_A, role: 'MIEMBRO' },
        { userId: UUID_B, role: 'MIEMBRO' },
      ]);
    });

    it('un integrante no crea canales públicos (403) pero sí privados; el líder crea públicos', async () => {
      const t = build();
      await expect(
        t.service.create(integranteActor(), { type: 'CANAL', name: 'Anuncios', visibility: 'PUBLICO' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        t.service.create(integranteActor(), { type: 'CANAL', name: 'Reservado', visibility: 'PRIVADO' }),
      ).resolves.toBeDefined();
      await expect(
        t.service.create(liderActor(), { type: 'CANAL', name: 'Anuncios', visibility: 'PUBLICO' }),
      ).resolves.toBeDefined();
      await expect(
        t.service.create(jefeActor(), { type: 'CANAL', name: 'General', visibility: 'PUBLICO' }),
      ).resolves.toBeDefined();
    });

    it('sin visibilidad el canal nace privado', async () => {
      const t = build();
      await t.service.create(integranteActor(), { type: 'CANAL', name: 'Sin vis' });
      expect(db(t, 'chatConversation').create.mock.calls[0][0].data.visibility).toBe('PRIVADO');
    });

    it('el nombre del canal es obligatorio (2 a 60) y único entre los públicos (409)', async () => {
      const t = build();
      await expect(t.service.create(liderActor(), { type: 'CANAL' })).rejects.toBeInstanceOf(BadRequestException);
      await expect(t.service.create(liderActor(), { type: 'CANAL', name: 'a' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        t.service.create(liderActor(), { type: 'CANAL', name: 'x'.repeat(61) }),
      ).rejects.toBeInstanceOf(BadRequestException);
      db(t, 'chatConversation').findFirst.mockResolvedValue({ id: 'otro' });
      await expect(
        t.service.create(liderActor(), { type: 'CANAL', name: 'General', visibility: 'PUBLICO' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('personas inexistentes o inactivas dan 400', async () => {
      const t = build();
      db(t, 'user').count.mockResolvedValue(1);
      await expect(
        t.service.create(liderActor(), { type: 'CANAL', name: 'Canal', memberIds: [UUID_A, UUID_C] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('canales de proceso (automáticos)', () => {
    const proceso = conv({ type: 'CANAL', visibility: 'PRIVADO', processId: 'p1', name: '#BI' });

    it('nadie los renombra, archiva, sale ni añade gente a mano (403)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: proceso, member: member('MIEMBRO') });
      await expect(t.service.update(jefeActor(), 'c1', { name: 'otro' })).rejects.toBeInstanceOf(ForbiddenException);
      await expect(t.service.update(jefeActor(), 'c1', { archived: true })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(t.service.removeMember(integranteActor(), 'c1', 'ui')).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        t.service.addMembers(integranteActor(), 'c1', { userIds: [UUID_A] }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('unirse, añadir y salir', () => {
    const publico = conv({ type: 'CANAL', visibility: 'PUBLICO', name: 'General' });

    it('cualquiera se une a un canal público y queda un mensaje del sistema', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: publico, member: null });
      await t.service.join(integranteActor(), 'c1');
      expect(db(t, 'chatMember').upsert).toHaveBeenCalledTimes(1);
      expect(t.messages.postSystem).toHaveBeenCalledWith('c1', expect.stringContaining('se unió'));
    });

    it('un canal privado no admite unirse (403) y uno archivado tampoco (409)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conv({ type: 'CANAL', visibility: 'PRIVADO' }), member: null });
      await expect(t.service.join(integranteActor(), 'c1')).rejects.toBeInstanceOf(ForbiddenException);
      t.access.load.mockResolvedValue({ conversation: { ...publico, archivedAt: new Date() }, member: null });
      await expect(t.service.join(integranteActor(), 'c1')).rejects.toBeInstanceOf(ConflictException);
    });

    it('cualquier miembro añade a un grupo, pero en un canal solo el dueño', async () => {
      const t = build();
      db(t, 'user').count.mockResolvedValue(1);
      t.access.load.mockResolvedValue({ conversation: conv(), member: member('MIEMBRO') });
      await expect(t.service.addMembers(integranteActor(), 'c1', { userIds: [UUID_A] })).resolves.toBeDefined();

      t.access.load.mockResolvedValue({ conversation: publico, member: member('MIEMBRO') });
      await expect(t.service.addMembers(integranteActor(), 'c1', { userIds: [UUID_A] })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('superar GRUPO_MAX_MIEMBROS al añadir da 400', async () => {
      const t = build();
      db(t, 'user').count.mockResolvedValue(1);
      t.access.load.mockResolvedValue({ conversation: conv(), member: member('MIEMBRO') });
      t.access.activeMemberIds.mockResolvedValue(Array.from({ length: 20 }, (_, i) => `u${i}`));
      await expect(t.service.addMembers(integranteActor(), 'c1', { userIds: [UUID_A] })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('a un directo no se le añade gente (400) ni se sale de él (400)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conv({ type: 'DIRECTO' }), member: member() });
      await expect(t.service.addMembers(integranteActor(), 'c1', { userIds: [UUID_A] })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(t.service.removeMember(integranteActor(), 'c1', 'ui')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('solo el dueño quita a otros; cualquiera puede salir', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conv(), member: member('MIEMBRO') });
      await expect(t.service.removeMember(integranteActor(), 'c1', 'ub')).rejects.toBeInstanceOf(ForbiddenException);

      db(t, 'chatMember').findUnique.mockResolvedValue(member('MIEMBRO'));
      await t.service.removeMember(integranteActor(), 'c1', 'ui');
      expect(db(t, 'chatMember').update.mock.calls[0][0].data.leftAt).toBeInstanceOf(Date);
    });

    it('si el último dueño sale, la propiedad pasa al miembro más antiguo', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conv(), member: member('DUENO') });
      db(t, 'chatMember').findUnique.mockResolvedValue(member('DUENO'));
      // Sin dueño vigente; el más antiguo es «ub».
      db(t, 'chatMember').findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: 'ub' });

      await t.service.removeMember(integranteActor(), 'c1', 'ui');

      const promoted = db(t, 'chatMember').update.mock.calls.find((c) => c[0].data.role === 'DUENO');
      expect(promoted?.[0].where.conversationId_userId).toEqual({ conversationId: 'c1', userId: 'ub' });
    });
  });

  describe('cambios y archivado', () => {
    const canal = conv({ type: 'CANAL', visibility: 'PUBLICO', name: 'General' });

    it('el dueño renombra y se registra un mensaje del sistema y la auditoría', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: canal, member: member('DUENO') });
      await t.service.update(integranteActor(), 'c1', { name: 'Novedades' });
      expect(db(t, 'chatConversation').update.mock.calls[0][0].data.name).toBe('Novedades');
      expect(t.messages.postSystem).toHaveBeenCalledWith('c1', expect.stringContaining('Novedades'));
      expect(t.audit.record.mock.calls[0][1]).toMatchObject({ action: 'UPDATE', objectType: 'CHAT_CONVERSATION' });
    });

    it('un miembro no renombra (403)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: canal, member: member('MIEMBRO') });
      await expect(t.service.update(integranteActor(), 'c1', { name: 'X1' })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('archivan el dueño o el jefe de área, no un miembro', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: canal, member: member('MIEMBRO') });
      await expect(t.service.update(integranteActor(), 'c1', { archived: true })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      // El jefe de área puede archivar un canal público sin ser miembro.
      t.access.load.mockResolvedValue({ conversation: canal, member: null });
      await t.service.update(jefeActor(), 'c1', { archived: true });
      expect(db(t, 'chatConversation').update.mock.calls[0][0].data.archivedAt).toBeInstanceOf(Date);
    });

    it('un grupo no se archiva (400) y cambiar el nombre a uno público repetido da 409', async () => {
      const t = build();
      t.access.load.mockResolvedValue({ conversation: conv(), member: member('DUENO') });
      await expect(t.service.update(integranteActor(), 'c1', { archived: true })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      t.access.load.mockResolvedValue({ conversation: canal, member: member('DUENO') });
      db(t, 'chatConversation').findFirst.mockResolvedValue({ id: 'otro' });
      await expect(t.service.update(integranteActor(), 'c1', { name: 'Repetido' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('una conversación archivada no admite cambios de contenido (409)', async () => {
      const t = build();
      t.access.load.mockResolvedValue({
        conversation: { ...canal, archivedAt: new Date() },
        member: member('DUENO'),
      });
      await expect(t.service.update(integranteActor(), 'c1', { description: 'x' })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('personas', () => {
    it('devuelve solo id y nombre de personas activas, sin la propia', async () => {
      const t = build();
      db(t, 'user').findMany.mockResolvedValue([{ id: 'ub', name: 'Beto', active: true }]);
      const people = await t.service.listPeople(integranteActor(), { q: ' be ' });
      const args = db(t, 'user').findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({ active: true, id: { not: 'ui' } });
      expect(args.select).toEqual({ id: true, name: true, active: true });
      expect(people).toEqual([{ id: 'ub', name: 'Beto', active: true }]);
    });
  });
});
