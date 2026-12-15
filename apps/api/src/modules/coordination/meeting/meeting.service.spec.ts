import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CurrentActor } from '../../auth/current-actor';
import { RoleCode } from '../../auth/role-code';
import { NotificationService } from '../../notification/notification.service';
import { CoordinationScopeService } from '../coordination-scope.service';
import { MeetingService } from './meeting.service';

function createMocks() {
  const prismaObj: Record<string, any> = {
    request: { findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    meeting: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    meetingParticipant: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    dailyLogSuggestionLink: { count: jest.fn().mockResolvedValue(0) },
    user: {
      findMany: jest.fn(),
      // Por defecto todas las personas existen y pertenecen al proceso.
      count: jest.fn((args: { where: { id: string | { in: string[] } } }) => {
        const id = args.where.id;
        return Promise.resolve(typeof id === 'string' ? 1 : id.in.length);
      }),
    },
    grant: { findMany: jest.fn() },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) =>
    cb(prismaObj),
  );
  const prisma = prismaObj as unknown as PrismaService;
  const audit = { record: jest.fn() } as unknown as AuditService;
  const auditRecord = audit.record as unknown as jest.Mock;
  const scope = new CoordinationScopeService(prisma);
  const notify = jest.fn();
  const service = new MeetingService(prisma, audit, scope, {
    notify,
  } as unknown as NotificationService);
  return { prismaObj, auditRecord, service, notify, scope };
}
function integrante(userId = 'ui', processId = 'p1'): CurrentActor {
  return {
    userId,
    name: 'Integrante',
    identifier: 'i@demo.local',
    grants: [
      {
        processId,
        processCode: processId,
        processName: processId,
        roleCode: RoleCode.INTEGRANTE,
        roleName: 'INTEGRANTE',
      },
    ],
    roleCodes: new Set([RoleCode.INTEGRANTE]),
    scopedProcessIds: new Set([processId]),
    isJefeArea: false,
    isLiderProceso: false,
    isAdmin: false,
  };
}
/** Participante tal como lo devuelve Prisma con su usuario. */
function participant(userId: string, name = `Persona ${userId}`) {
  return { userId, user: { name } };
}

function lider(scoped: string[] = ['p1']): CurrentActor {
  return {
    userId: 'ul',
    name: 'Lider',
    identifier: 'lider@demo.local',
    grants: scoped.map((p) => ({
      processId: p,
      processCode: p,
      processName: p,
      roleCode: RoleCode.LIDER_PROCESO,
      roleName: 'LIDER_PROCESO',
    })),
    roleCodes: new Set([RoleCode.LIDER_PROCESO]),
    scopedProcessIds: new Set(scoped),
    isJefeArea: false,
    isLiderProceso: false,
    isAdmin: false,
  };
}

const now = new Date('2025-03-10T00:00:00.000Z');

function meetingRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'mt1',
    processId: 'p1',
    title: 'Sync',
    state: 'BORRADOR',
    relatedRequestId: null,
    responsibleUserId: null,
    meetingDate: new Date(Date.UTC(2025, 2, 10)),
    meetingTime: null,
    relatedProjectRequestId: null,
    agenda: null,
    decisions: null,
    notes: null,
    externalParticipants: [],
    createdAt: now,
    updatedAt: now,
    process: { name: 'Proceso' },
    responsible: null,
    participants: [],
    commitments: [],
    ...overrides,
  };
}

describe('MeetingService', () => {
  let m: ReturnType<typeof createMocks>;

  beforeEach(() => {
    m = createMocks();
    m.prismaObj.grant.findMany.mockResolvedValue([{ userId: 'uA' }]);
  });

  it('crea con estado inicial BORRADOR y participantes en alcance; audita MEETING', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(
        meetingRow({
          ...data,
          participants: (data.participants?.create ?? []).map((p: any) =>
            participant(p.userId),
          ),
        }),
      ),
    );

    const res = await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
      participantUserIds: ['uA'],
    });
    expect(res.state).toBe('BORRADOR');
    expect(res.participantUserIds).toEqual(['uA']);
    expect(m.auditRecord.mock.calls[0][1]).toMatchObject({
      action: 'CREATE',
      objectType: 'MEETING',
      scopeProcessId: 'p1',
    });
  });

  it('acepta participantes de otro proceso: solo exige que estén activos en GIBO', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(
        meetingRow({
          ...data,
          participants: (data.participants?.create ?? []).map((p: any) =>
            participant(p.userId),
          ),
        }),
      ),
    );
    const res = await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Coordinación multiproceso',
      meetingDate: '2025-03-10',
      participantUserIds: ['ubi', 'uia'],
    });
    expect(res.participantUserIds).toEqual(['ubi', 'uia']);
    // La validación no mira grants del proceso: solo existencia y estado activo.
    const participantCheck = m.prismaObj.user.count.mock.calls.find(
      ([args]: any[]) => Array.isArray(args.where.id?.in) && args.where.id.in.includes('ubi'),
    );
    expect(participantCheck?.[0].where).toEqual({ id: { in: ['ubi', 'uia'] }, active: true });
  });

  it('guarda los asistentes externos (solo texto) sin repetidos ni vacíos', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data })),
    );
    const res = await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
      externalParticipants: ['Ana  Pérez', 'ana pérez', ' ', 'Proveedor X'],
    });
    expect(m.prismaObj.meeting.create.mock.calls[0][0].data.externalParticipants).toEqual([
      'Ana Pérez',
      'Proveedor X',
    ]);
    expect(res.externalParticipants).toEqual(['Ana Pérez', 'Proveedor X']);
  });

  it('PATCH reemplaza los asistentes externos', async () => {
    m.prismaObj.meeting.findFirst.mockResolvedValue(meetingRow({ externalParticipants: ['Viejo'] }));
    m.prismaObj.meeting.update.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data })),
    );
    const res = await m.service.update(lider(['p1']), 'mt1', { externalParticipants: ['Nuevo'] });
    expect(res.externalParticipants).toEqual(['Nuevo']);
  });

  it('participante inexistente o inactivo -> 400 y no crea la reunión', async () => {
    m.prismaObj.user.count.mockResolvedValue(0);
    await expect(
      m.service.create(lider(['p1']), {
        processId: 'p1',
        title: 'Sync',
        meetingDate: '2025-03-10',
        participantUserIds: ['intruso'],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(m.prismaObj.meeting.create).not.toHaveBeenCalled();
  });

  it('PATCH reemplaza el set de participantes (deleteMany + createMany)', async () => {
    m.prismaObj.meeting.findFirst.mockResolvedValue(meetingRow());
    m.prismaObj.meeting.update.mockResolvedValue(
      meetingRow({ participants: [participant('uA')] }),
    );

    await m.service.update(lider(['p1']), 'mt1', {
      participantUserIds: ['uA'],
    });
    expect(m.prismaObj.meetingParticipant.deleteMany).toHaveBeenCalledWith({
      where: { meetingId: 'mt1' },
    });
    expect(m.prismaObj.meetingParticipant.createMany).toHaveBeenCalledWith({
      data: [{ meetingId: 'mt1', userId: 'uA' }],
    });
  });

  it(':id ajeno -> 404', async () => {
    m.prismaObj.meeting.findFirst.mockResolvedValue(null);
    await expect(
      m.service.get(lider(['p1']), 'ajeno'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('create sin responsable: quien crea queda como responsable y ve el acta', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data, participants: [] })),
    );
    const res = await m.service.create(integrante('ui', 'p1'), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
    });
    expect(m.prismaObj.meeting.create.mock.calls[0][0].data.responsibleUserId).toBe('ui');
    expect(res.responsibleUserId).toBe('ui');
    // El alcance del integrante incluye las actas donde es responsable.
    const where = JSON.stringify(m.scope.meetingWhere(integrante('ui', 'p1')));
    expect(where).toContain('responsibleUserId');
  });
  it('create con responsable explícito lo respeta y lo valida contra el proceso', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data, participants: [] })),
    );
    await m.service.create(integrante('ui', 'p1'), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
      responsibleUserId: 'uA',
    });
    expect(m.prismaObj.meeting.create.mock.calls[0][0].data.responsibleUserId).toBe('uA');
    m.prismaObj.user.count.mockResolvedValue(0);
    await expect(
      m.service.create(integrante('ui', 'p1'), {
        processId: 'p1',
        title: 'Sync',
        meetingDate: '2025-03-10',
        responsibleUserId: 'intruso',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('create de un jefe sin pertenencia al proceso deja el responsable vacío y no falla', async () => {
    m.prismaObj.user.count.mockResolvedValue(0);
    // El jefe valida que el proceso exista (assertActorInProcess).
    (m.prismaObj as unknown as { process: { findFirst: jest.Mock } }).process = {
      findFirst: jest.fn().mockResolvedValue({ id: 'p1' }),
    };
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data, participants: [] })),
    );
    const jefe: CurrentActor = { ...lider(['p1']), userId: 'uj', isJefeArea: true };
    const res = await m.service.create(jefe, {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
    });
    expect(m.prismaObj.meeting.create.mock.calls[0][0].data).not.toHaveProperty('responsibleUserId');
    expect(res.responsibleUserId).toBeNull();
  });
  it('create sin participantes (lista vacia) no valida participantes', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data, participants: [] })),
    );
    const res = await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
    });
    expect(res.participantUserIds).toEqual([]);
    // Solo la comprobación del responsable por defecto (quien crea), ninguna de participantes.
    expect(m.prismaObj.user.count).toHaveBeenCalledTimes(1);
    expect(m.notify).not.toHaveBeenCalled();
  });

  it('create de-duplica participantes repetidos', async () => {
    m.prismaObj.user.findMany.mockResolvedValue([
      { id: 'ul', name: 'Lider', identifier: 'l' },
      { id: 'uA', name: 'A', identifier: 'a' },
    ]);
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(
        meetingRow({
          ...data,
          participants: (data.participants?.create ?? []).map((p: any) =>
            participant(p.userId),
          ),
        }),
      ),
    );
    const res = await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
      participantUserIds: ['uA', 'uA'],
    });
    expect(res.participantUserIds).toEqual(['uA']);
  });

  it('create avisa a los participantes, excluye al autor y enlaza el acta', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(
        meetingRow({
          ...data,
          participants: (data.participants?.create ?? []).map((p: any) =>
            participant(p.userId),
          ),
        }),
      ),
    );
    await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
      participantUserIds: ['uA', 'uA', 'uB'],
    });
    expect(m.notify).toHaveBeenCalledTimes(1);
    expect(m.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        userIds: ['uA', 'uB'],
        excludeUserId: 'ul',
        type: 'MEETING_PARTICIPANT_ADDED',
        link: '/seguimiento/reuniones?meetingId=mt1',
      }),
    );
  });
  it('create sin participantes no envía avisos', async () => {
    m.prismaObj.meeting.create.mockImplementation(({ data }: any) =>
      Promise.resolve(meetingRow({ ...data, participants: [] })),
    );
    await m.service.create(lider(['p1']), {
      processId: 'p1',
      title: 'Sync',
      meetingDate: '2025-03-10',
    });
    expect(m.notify).not.toHaveBeenCalled();
  });
  describe('viewerCanEdit', () => {
    const jefe = (): CurrentActor => ({ ...lider(['p1']), userId: 'uj', isJefeArea: true });
    it.each([
      ['responsable', () => integrante('ur'), true],
      ['líder del proceso', () => lider(['p1']), true],
      ['jefe de área', jefe, true],
      ['participante', () => integrante('ui'), false],
      ['líder de otro proceso', () => lider(['p2']), false],
    ])('%s -> %s', async (_n, actor, expected) => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({
          responsibleUserId: 'ur',
          participants: [participant('ui'), participant('ul')],
        }),
      );
      const res = await m.service.get((actor as () => CurrentActor)(), 'mt1');
      expect(res.viewerCanEdit).toBe(expected);
    });
  });
  describe('update', () => {
    it('actualiza campos escalares y audita UPDATE', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(meetingRow());
      m.prismaObj.meeting.update.mockImplementation(({ data }: any) =>
        Promise.resolve(meetingRow({ ...data, participants: [] })),
      );
      const res = await m.service.update(lider(['p1']), 'mt1', {
        title: 'Renombrada',
        state: 'CONFIRMADA',
        meetingDate: '2025-04-01',
        meetingTime: '10:00',
        responsibleUserId: 'ul',
        agenda: 'a',
        decisions: 'd',
        notes: 'n',
      });
      expect(res.title).toBe('Renombrada');
      expect(res.state).toBe('CONFIRMADA');
      expect(res.meetingDate).toBe('2025-04-01');
      expect(m.prismaObj.meetingParticipant.deleteMany).not.toHaveBeenCalled();
      expect(m.auditRecord.mock.calls[0][1]).toMatchObject({
        action: 'UPDATE',
        objectType: 'MEETING',
      });
    });

    it('participantes a lista vacia: deleteMany sin createMany', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ participants: [participant('uA')] }),
      );
      m.prismaObj.meeting.update.mockResolvedValue(
        meetingRow({ participants: [] }),
      );
      await m.service.update(lider(['p1']), 'mt1', {
        participantUserIds: [],
      });
      expect(m.prismaObj.meetingParticipant.deleteMany).toHaveBeenCalled();
      expect(m.prismaObj.meetingParticipant.createMany).not.toHaveBeenCalled();
    });

    it('participante nuevo que no es del proceso en update -> 400', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(meetingRow());
      m.prismaObj.user.count.mockResolvedValue(0);
      await expect(
        m.service.update(lider(['p1']), 'mt1', {
          participantUserIds: ['intruso'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('reenviar el responsable sin cambios no valida pertenencia -> no 400', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(meetingRow({ responsibleUserId: 'ur' }));
      m.prismaObj.user.count.mockResolvedValue(0);
      m.prismaObj.meeting.update.mockImplementation(({ data }: any) =>
        Promise.resolve(meetingRow({ responsibleUserId: 'ur', ...data, participants: [] })),
      );
      const res = await m.service.update(lider(['p1']), 'mt1', {
        title: 'Otro',
        responsibleUserId: 'ur',
      });
      expect(res.title).toBe('Otro');
      expect(m.prismaObj.user.count).not.toHaveBeenCalled();
    });

    it('cambiar el responsable a alguien ajeno al proceso sigue dando 400', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(meetingRow({ responsibleUserId: 'ur' }));
      m.prismaObj.user.count.mockResolvedValue(0);
      await expect(
        m.service.update(lider(['p1']), 'mt1', { responsibleUserId: 'otra' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('un participante que no dirige el acta no la edita (403) y no se guarda nada', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ responsibleUserId: 'ur', participants: [participant('ui')] }),
      );
      await expect(
        m.service.update(integrante('ui'), 'mt1', { title: 'Cambio' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(m.prismaObj.meeting.update).not.toHaveBeenCalled();
      expect(m.notify).not.toHaveBeenCalled();
    });
    it('avisa solo a los participantes nuevos, sin el autor y con enlace al acta', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ participants: [participant('uA')] }),
      );
      m.prismaObj.meeting.update.mockResolvedValue(
        meetingRow({ participants: [participant('uA'), participant('uB')] }),
      );
      await m.service.update(lider(['p1']), 'mt1', {
        participantUserIds: ['uA', 'uB'],
      });
      expect(m.notify).toHaveBeenCalledTimes(1);
      expect(m.notify).toHaveBeenCalledWith(
        expect.objectContaining({
          userIds: ['uB'],
          excludeUserId: 'ul',
          type: 'MEETING_PARTICIPANT_ADDED',
          link: '/seguimiento/reuniones?meetingId=mt1',
        }),
      );
    });
    it('sin participantes nuevos no avisa a nadie', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ participants: [participant('uA')] }),
      );
      m.prismaObj.meeting.update.mockResolvedValue(
        meetingRow({ participants: [participant('uA')] }),
      );
      await m.service.update(lider(['p1']), 'mt1', { participantUserIds: ['uA'] });
      expect(m.notify).not.toHaveBeenCalled();
    });
    it('reenviar un participante guardado que dejó el proceso no da 400', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ participants: [participant('uViejo')] }),
      );
      m.prismaObj.user.count.mockResolvedValue(0);
      m.prismaObj.meeting.update.mockResolvedValue(
        meetingRow({ participants: [participant('uViejo')] }),
      );
      await expect(
        m.service.update(lider(['p1']), 'mt1', { participantUserIds: ['uViejo'] }),
      ).resolves.toBeDefined();
      expect(m.prismaObj.user.count).not.toHaveBeenCalled();
    });
    it(':id fuera de alcance -> 404', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(null);
      await expect(
        m.service.update(lider(['p1']), 'ajeno', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('list', () => {
    it('busca q en título, responsable y solicitud relacionada (solo las legibles)', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([]);
      await m.service.list(lider(['p1']), { q: ' PRY-0012 ' } as any);
      const and = m.prismaObj.meeting.findMany.mock.calls[0][0].where.AND;
      expect(and).toHaveLength(2);
      const or = and[1].OR;
      expect(or[0]).toEqual({ title: { contains: 'PRY-0012', mode: 'insensitive' } });
      expect(or[1]).toEqual({ responsible: { is: { name: { contains: 'PRY-0012', mode: 'insensitive' } } } });
      expect(or).toHaveLength(4);
      expect(JSON.stringify(or[2])).toContain('deletedAt');
    });
    it('pagina: page/pageSize van a skip/take y el total sale del conteo', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([meetingRow()]);
      m.prismaObj.meeting.count.mockResolvedValue(60);
      const res = await m.service.list(lider(['p1']), { page: 3, pageSize: 25 } as any);
      const args = m.prismaObj.meeting.findMany.mock.calls[0][0];
      expect(args.skip).toBe(50);
      expect(args.take).toBe(25);
      expect(res.total).toBe(60);
      expect(res.window.page).toBe(3);
    });
    it('open=true excluye actas cerradas y archivadas', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([]);
      await m.service.list(lider(['p1']), { open: true } as any);
      const and = m.prismaObj.meeting.findMany.mock.calls[0][0].where.AND;
      expect(and).toContainEqual({ state: { notIn: ['COMPLETADO', 'ARCHIVADO'] } });
    });
    it('devuelve código y título de la solicitud relacionada que el actor puede leer', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([
        meetingRow({ relatedProjectRequestId: 'r1' }),
        meetingRow({ id: 'm2', relatedRequestId: 'r2' }),
      ]);
      m.prismaObj.request.findMany.mockResolvedValue([{ id: 'r1', code: 'PRY-0012', title: 'Proyecto uno' }]);
      const res = await m.service.list(lider(['p1']), {} as any);
      expect(res.rows[0]).toMatchObject({ relatedRequestCode: 'PRY-0012', relatedRequestTitle: 'Proyecto uno' });
      // r2 no es legible: sin código ni título (la web dice «No disponible»).
      expect(res.rows[1]).toMatchObject({ relatedRequestCode: null, relatedRequestTitle: null });
    });
    it('aplica filtros processId/state', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([meetingRow()]);
      const res = await m.service.list(lider(['p1']), {
        processId: 'p1',
        state: 'BORRADOR',
      } as any);
      expect(res.rows).toHaveLength(1);
      const and = m.prismaObj.meeting.findMany.mock.calls[0][0].where.AND;
      expect(and).toContainEqual({ processId: 'p1' });
      expect(and).toContainEqual({ state: 'BORRADOR' });
    });

    it('filtra por solicitud (relacionada o proyecto) sin saltarse el alcance', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([]);
      await m.service.list(lider(['p1']), { requestId: 'r1' } as any);
      const and = m.prismaObj.meeting.findMany.mock.calls[0][0].where.AND;
      expect(and).toHaveLength(2);
      expect(and).toContainEqual({
        OR: [{ relatedRequestId: 'r1' }, { relatedProjectRequestId: 'r1' }],
      });
    });

    it('sin filtros devuelve solo alcance', async () => {
      m.prismaObj.meeting.findMany.mockResolvedValue([]);
      const res = await m.service.list(lider(['p1']), {} as any);
      expect(res.rows).toEqual([]);
      expect(res.truncated).toBe(false);
      const and = m.prismaObj.meeting.findMany.mock.calls[0][0].where.AND;
      expect(and).toHaveLength(1);
    });
  });

  describe('remove', () => {
    it('elimina y audita DELETE con after null', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ participants: [participant('uA')] }),
      );
      m.prismaObj.meeting.delete.mockResolvedValue(meetingRow());
      await m.service.remove(lider(['p1']), 'mt1');
      expect(m.prismaObj.meeting.delete).toHaveBeenCalledWith({
        where: { id: 'mt1' },
      });
      expect(m.auditRecord.mock.calls[0][1].after).toBeNull();
    });

    it('un participante que no dirige el acta no la elimina (403)', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(
        meetingRow({ responsibleUserId: 'ur', participants: [participant('ui')] }),
      );
      await expect(m.service.remove(integrante('ui'), 'mt1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(m.prismaObj.meeting.delete).not.toHaveBeenCalled();
    });
    it(':id fuera de alcance -> 404', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(null);
      await expect(
        m.service.remove(lider(['p1']), 'ajeno'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
