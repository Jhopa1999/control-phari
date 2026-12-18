import type { PrismaService } from '../../database/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { ChatEvent } from './chat-events';
import { ChatEventsService } from './chat-events.service';
import { CHAT_PARAM_DEFAULTS } from './chat-params';
import type { ChatParamsService } from './chat-params.service';
import { ChatProcessSyncService, processChannelName } from './chat-process-sync.service';

function build(params: Partial<typeof CHAT_PARAM_DEFAULTS> = {}) {
  const prismaObj: Record<string, Record<string, jest.Mock> | jest.Mock> = {
    process: {
      findUnique: jest.fn().mockResolvedValue({ id: 'p1', name: 'Analítica BI', active: true }),
      findMany: jest.fn().mockResolvedValue([{ id: 'p1' }]),
    },
    chatConversation: {
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'cp1', archivedAt: null, ...data })),
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'cp1', archivedAt: null, name: '#Analítica BI', ...data })),
      updateMany: jest.fn(),
    },
    chatMember: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    grant: { findMany: jest.fn().mockResolvedValue([]) },
    user: { findUnique: jest.fn() },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prismaObj));
  const audit = { record: jest.fn() };
  const bus = new ChatEventsService();
  const events: ChatEvent[] = [];
  for (const user of ['ua', 'ub', 'uc']) bus.subscribe(user, (e) => events.push(e));
  const service = new ChatProcessSyncService(
    prismaObj as unknown as PrismaService,
    audit as unknown as AuditService,
    { get: jest.fn().mockResolvedValue({ ...CHAT_PARAM_DEFAULTS, ...params }) } as unknown as ChatParamsService,
    bus,
  );
  return { service, db: prismaObj as unknown as Record<string, Record<string, jest.Mock>>, audit, events };
}

describe('ChatProcessSyncService', () => {
  it('el canal se llama «#{proceso}» y se recorta a 60 caracteres', () => {
    expect(processChannelName('Analítica  BI')).toBe('#Analítica BI');
    expect(processChannelName('x'.repeat(100))).toHaveLength(60);
  });

  describe('al conceder o reactivar un grant', () => {
    it('crea el canal privado del proceso (sin creador) y mete a quienes tienen grant activo', async () => {
      const t = build();
      t.db.grant.findMany.mockResolvedValue([{ userId: 'ua' }, { userId: 'ub' }]);

      await t.service.syncProcess('p1');

      const data = t.db.chatConversation.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        type: 'CANAL',
        visibility: 'PRIVADO',
        name: '#Analítica BI',
        processId: 'p1',
        createdByUserId: null,
      });
      expect(t.db.chatMember.create.mock.calls.map((c) => c[0].data.userId)).toEqual(['ua', 'ub']);
      expect(t.db.chatMember.create.mock.calls[0][0].data.role).toBe('MIEMBRO');
      expect(t.audit.record.mock.calls[0][1]).toMatchObject({ action: 'CREATE', actorUserId: null, scopeProcessId: 'p1' });
      expect(t.events.filter((e) => e.event === 'conversation.updated')).toHaveLength(2);
    });

    it('solo consulta grants de personas activas', async () => {
      const t = build();
      await t.service.syncProcess('p1');
      expect(t.db.grant.findMany.mock.calls[0][0].where).toEqual({
        processId: 'p1',
        active: true,
        user: { active: true },
      });
    });

    it('quien ya salió del canal vuelve a entrar al reactivar su grant', async () => {
      const t = build();
      t.db.chatConversation.findUnique.mockResolvedValue({ id: 'cp1', name: '#Analítica BI', archivedAt: null });
      t.db.grant.findMany.mockResolvedValue([{ userId: 'ua' }]);
      t.db.chatMember.findMany.mockResolvedValue([{ userId: 'ua', leftAt: new Date() }]);

      await t.service.syncProcess('p1');

      expect(t.db.chatMember.create).not.toHaveBeenCalled();
      expect(t.db.chatMember.update.mock.calls[0][0].data).toMatchObject({ leftAt: null, role: 'MIEMBRO' });
    });
  });

  describe('al revocar un grant', () => {
    it('la persona sale del canal (salida lógica) y los demás se quedan', async () => {
      const t = build();
      t.db.chatConversation.findUnique.mockResolvedValue({ id: 'cp1', name: '#Analítica BI', archivedAt: null });
      t.db.grant.findMany.mockResolvedValue([{ userId: 'ua' }]);
      t.db.chatMember.findMany.mockResolvedValue([
        { userId: 'ua', leftAt: null },
        { userId: 'ub', leftAt: null },
      ]);

      await t.service.syncProcess('p1');

      const call = t.db.chatMember.updateMany.mock.calls[0][0];
      expect(call.where.userId).toEqual({ in: ['ub'] });
      expect(call.data.leftAt).toBeInstanceOf(Date);
    });

    it('es idempotente: sin diferencias no escribe nada', async () => {
      const t = build();
      t.db.chatConversation.findUnique.mockResolvedValue({ id: 'cp1', name: '#Analítica BI', archivedAt: null });
      t.db.grant.findMany.mockResolvedValue([{ userId: 'ua' }]);
      t.db.chatMember.findMany.mockResolvedValue([{ userId: 'ua', leftAt: null }]);

      await t.service.syncProcess('p1');

      expect(t.db.chatMember.create).not.toHaveBeenCalled();
      expect(t.db.chatMember.update).not.toHaveBeenCalled();
      expect(t.db.chatMember.updateMany).not.toHaveBeenCalled();
      expect(t.db.chatConversation.update).not.toHaveBeenCalled();
    });
  });

  describe('al activar o desactivar un proceso', () => {
    it('un proceso inactivo archiva su canal (solo lectura) y lo audita', async () => {
      const t = build();
      t.db.process.findUnique.mockResolvedValue({ id: 'p1', name: 'BI', active: false });
      t.db.chatConversation.findUnique.mockResolvedValue({ id: 'cp1', name: '#BI', archivedAt: null });

      await t.service.syncProcess('p1');

      expect(t.db.chatConversation.update.mock.calls[0][0].data.archivedAt).toBeInstanceOf(Date);
      expect(t.audit.record.mock.calls[0][1]).toMatchObject({ action: 'UPDATE', actorUserId: null });
      expect(t.db.chatMember.create).not.toHaveBeenCalled();
    });

    it('al reactivarlo (o renombrarlo) el canal se desarchiva y toma el nombre nuevo', async () => {
      const t = build();
      t.db.process.findUnique.mockResolvedValue({ id: 'p1', name: 'BI v2', active: true });
      t.db.chatConversation.findUnique.mockResolvedValue({ id: 'cp1', name: '#BI', archivedAt: new Date() });

      await t.service.syncProcess('p1');

      expect(t.db.chatConversation.update.mock.calls[0][0].data).toEqual({ archivedAt: null, name: '#BI v2' });
    });
  });

  describe('parámetro CANALES_PROCESO apagado', () => {
    it('deja de sincronizar y archiva los canales existentes en solo lectura', async () => {
      const t = build({ canalesProceso: false });
      t.db.chatConversation.findMany.mockResolvedValue([{ id: 'cp1', processId: 'p1' }]);

      await t.service.syncProcess('p1');

      expect(t.db.chatConversation.update.mock.calls[0][0].data.archivedAt).toBeInstanceOf(Date);
      expect(t.db.chatConversation.create).not.toHaveBeenCalled();
      expect(t.db.grant.findMany).not.toHaveBeenCalled();
    });
  });

  describe('personas', () => {
    it('al desactivar a una persona sale de todas sus conversaciones y se conserva un dueño', async () => {
      const t = build();
      t.db.user.findUnique.mockResolvedValue({ active: false });
      t.db.chatMember.findMany.mockResolvedValue([
        { conversationId: 'c1', userId: 'ua' },
        { conversationId: 'c2', userId: 'ua' },
      ]);
      t.db.chatMember.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ userId: 'ub' });

      await t.service.syncUser('ua');

      expect(t.db.chatMember.updateMany.mock.calls[0][0].where).toEqual({ userId: { in: ['ua'] }, leftAt: null });
      expect(t.db.chatMember.update.mock.calls[0][0].data.role).toBe('DUENO');
    });

    it('al reactivarla, vuelve a los canales de los procesos donde tiene grant', async () => {
      const t = build();
      t.db.user.findUnique.mockResolvedValue({ active: true });
      t.db.grant.findMany
        .mockResolvedValueOnce([{ processId: 'p1' }])
        .mockResolvedValue([{ userId: 'ua' }]);

      await t.service.syncUser('ua');

      expect(t.db.chatMember.create.mock.calls[0][0].data.userId).toBe('ua');
    });
  });

  describe('reconciliación al arrancar', () => {
    it('sincroniza todos los procesos y saca a los usuarios inactivos que siguen como miembros', async () => {
      const t = build();
      t.db.process.findMany.mockResolvedValue([{ id: 'p1' }, { id: 'p2' }]);
      t.db.chatMember.findMany.mockResolvedValueOnce([]);

      await t.service.reconcileAll();

      expect(t.db.process.findUnique).toHaveBeenCalledTimes(2);
    });

    it('un fallo se registra y no impide el arranque', async () => {
      const t = build();
      t.db.process.findMany.mockRejectedValue(new Error('sin tablas'));
      await expect(t.service.onApplicationBootstrap()).resolves.toBeUndefined();
    });

    it('los métodos de sincronización nunca lanzan', async () => {
      const t = build();
      t.db.process.findUnique.mockRejectedValue(new Error('caída'));
      await expect(t.service.syncProcess('p1')).resolves.toBeUndefined();
      t.db.user.findUnique.mockRejectedValue(new Error('caída'));
      await expect(t.service.syncUser('ua')).resolves.toBeUndefined();
    });
  });
});
