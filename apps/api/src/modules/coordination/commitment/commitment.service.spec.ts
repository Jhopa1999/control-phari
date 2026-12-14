import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CurrentActor } from '../../auth/current-actor';
import { RoleCode } from '../../auth/role-code';
import { CoordinationScopeService } from '../coordination-scope.service';
import { WorkflowStateService } from '../workflow-state.service';
import { CommitmentService } from './commitment.service';

function createMocks() {
  const prismaObj: Record<string, any> = {
    commitment: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    meeting: { findFirst: jest.fn() },
    request: { findFirst: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    catalogItem: { findMany: jest.fn().mockResolvedValue([]) },
    user: {
      findMany: jest.fn(),
      // Por defecto todas las personas existen y pertenecen al proceso.
      count: jest.fn((args: { where: { id: { in: string[] } } }) =>
        Promise.resolve(args.where.id.in.length),
      ),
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
  const workflow = new WorkflowStateService();
  const notifications = {
    notify: jest.fn(),
    areaHeadsForProcess: jest.fn().mockResolvedValue([]),
    processLeaders: jest.fn().mockResolvedValue([]),
  };
  const service = new CommitmentService(prisma, audit, scope, workflow, notifications as never);
  return { prismaObj, auditRecord, service, notifications };
}

function integrante(scoped: string[] = ['p1']): CurrentActor {
  return {
    userId: 'ui',
    name: 'Integrante',
    identifier: 'integrante@demo.local',
    grants: scoped.map((p) => ({
      processId: p,
      processCode: p,
      processName: p,
      roleCode: RoleCode.INTEGRANTE,
      roleName: 'INTEGRANTE',
    })),
    roleCodes: new Set([RoleCode.INTEGRANTE]),
    scopedProcessIds: new Set(scoped),
    isJefeArea: false,
    isLiderProceso: false,
    isAdmin: false,
  };
}

const now = new Date('2025-03-10T00:00:00.000Z');

function commitmentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    processId: 'p1',
    title: 'Entregar X',
    state: 'EN_CURSO',
    relatedRequestId: null,
    responsibleUserId: null,
    assignedUserId: 'ui',
    dueDate: new Date(Date.UTC(2025, 2, 20)),
    relatedProjectRequestId: null,
    sourceMeetingId: null,
    expectedResult: null,
    result: null,
    blockers: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('CommitmentService', () => {
  let m: ReturnType<typeof createMocks>;

  beforeEach(() => {
    // Hoy fijo: los vencimientos de la prueba (marzo de 2025) quedan dentro del rango de D5.
    jest.useFakeTimers({
      now: new Date('2025-03-10T12:00:00.000Z'),
      doNotFake: [
        'nextTick',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'queueMicrotask',
        'hrtime',
        'performance',
      ],
    });
    m = createMocks();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('crea con dueDate y audita CREATE COMMITMENT con scopeProcessId del registro', async () => {
    m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
      Promise.resolve(commitmentRow(data)),
    );
    const res = await m.service.create(integrante(), {
      processId: 'p1',
      title: 'Entregar X',
      dueDate: '2025-03-20',
    });
    expect(res.dueDate).toBe('2025-03-20');
    expect(m.auditRecord.mock.calls[0][1]).toMatchObject({
      action: 'CREATE',
      objectType: 'COMMITMENT',
      scopeProcessId: 'p1',
    });
  });

  it('sourceMeetingId solo relaciona: no crea nada automatico (§11 D7)', async () => {
    m.prismaObj.meeting.findFirst.mockResolvedValue({ id: 'mt1', state: 'BORRADOR', processId: 'p1', responsibleUserId: 'ui' });
    m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
      Promise.resolve(commitmentRow(data)),
    );
    const res = await m.service.create(integrante(), {
      processId: 'p1',
      title: 'Entregar X',
      dueDate: '2025-03-20',
      sourceMeetingId: '11111111-1111-1111-1111-111111111111',
    });
    expect(res.sourceMeetingId).toBe('11111111-1111-1111-1111-111111111111');
    // Solo la reunion se LEE (validacion de visibilidad), nunca se muta.
    expect(m.prismaObj.meeting.findFirst).toHaveBeenCalled();
  });

  describe('acta de origen', () => {
    const MT = '11111111-1111-1111-1111-111111111111';

    it('no se agregan compromisos a un acta cerrada -> 409', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue({ id: 'mt1', state: 'COMPLETADO', processId: 'p1', responsibleUserId: 'ui' });
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2025-03-20', sourceMeetingId: MT }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(m.prismaObj.commitment.create).not.toHaveBeenCalled();
    });

    it('el compromiso debe ser del mismo proceso que el acta -> 400', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue({ id: 'mt1', state: 'BORRADOR', processId: 'p2', responsibleUserId: 'ui' });
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2025-03-20', sourceMeetingId: MT }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    describe('asignación a participantes de otro proceso', () => {
      // Solo las personas sin grant en el proceso "no existen" en él.
      function onlyParticipantsOutsideProcess(): void {
        m.prismaObj.user.count.mockImplementation(
          (args: { where: { id: { in: string[] }; grants?: unknown } }) =>
            Promise.resolve(args.where.grants ? 0 : args.where.id.in.length),
        );
      }

      it('permite asignar a un participante del acta aunque no sea del proceso', async () => {
        onlyParticipantsOutsideProcess();
        m.prismaObj.meeting.findFirst.mockResolvedValue({
          id: 'mt1',
          state: 'BORRADOR',
          processId: 'p1',
          responsibleUserId: 'ui',
          participants: [{ userId: 'ubi' }],
        });
        m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
          Promise.resolve(commitmentRow(data)),
        );
        const res = await m.service.create(integrante(), {
          processId: 'p1',
          title: 'Entregar X',
          dueDate: '2025-03-20',
          sourceMeetingId: MT,
          assignedUserId: 'ubi',
        });
        expect(res.assignedUserId).toBe('ubi');
      });

      it('rechaza (400) a quien no participa en el acta ni es del proceso', async () => {
        onlyParticipantsOutsideProcess();
        m.prismaObj.meeting.findFirst.mockResolvedValue({
          id: 'mt1',
          state: 'BORRADOR',
          processId: 'p1',
          responsibleUserId: 'ui',
          participants: [{ userId: 'ubi' }],
        });
        await expect(
          m.service.create(integrante(), {
            processId: 'p1',
            title: 'Entregar X',
            dueDate: '2025-03-20',
            sourceMeetingId: MT,
            assignedUserId: 'ajeno',
          }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(m.prismaObj.commitment.create).not.toHaveBeenCalled();
      });

      it('sin acta de origen sigue exigiendo que sea del proceso', async () => {
        onlyParticipantsOutsideProcess();
        await expect(
          m.service.create(integrante(), {
            processId: 'p1',
            title: 'Entregar X',
            dueDate: '2025-03-20',
            assignedUserId: 'ubi',
          }),
        ).rejects.toBeInstanceOf(BadRequestException);
      });
    });

    it('notifica al asignado y al responsable al crear', async () => {
      m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow(data)),
      );
      await m.service.create(integrante(), {
        processId: 'p1', title: 'X', dueDate: '2025-03-20', assignedUserId: 'ua', responsibleUserId: 'ur',
      });
      expect(m.notifications.notify).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'COMMITMENT_ASSIGNED', userIds: ['ua', 'ur'] }),
      );
    });

    describe('quién edita los compromisos del acta (D2)', () => {
      const participante = () => integrante();
      const actaDe = (responsibleUserId: string) => ({
        id: 'mt1',
        state: 'BORRADOR',
        processId: 'p1',
        responsibleUserId,
      });
      it('un participante no crea compromisos en el acta -> 403', async () => {
        m.prismaObj.meeting.findFirst.mockResolvedValue(actaDe('ur'));
        await expect(
          m.service.create(participante(), {
            processId: 'p1', title: 'X', dueDate: '2025-03-20', sourceMeetingId: MT,
          }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(m.prismaObj.commitment.create).not.toHaveBeenCalled();
      });
      it('el líder del proceso crea compromisos en el acta', async () => {
        m.prismaObj.meeting.findFirst.mockResolvedValue(actaDe('ur'));
        m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
          Promise.resolve(commitmentRow(data)),
        );
        const lider: CurrentActor = {
          ...integrante(),
          userId: 'ul',
          grants: [
            { processId: 'p1', processCode: 'p1', processName: 'p1', roleCode: RoleCode.LIDER_PROCESO, roleName: 'LIDER_PROCESO' },
          ],
        };
        await expect(
          m.service.create(lider, { processId: 'p1', title: 'X', dueDate: '2025-03-20', sourceMeetingId: MT }),
        ).resolves.toBeDefined();
      });
      it('el jefe de área crea compromisos en el acta', async () => {
        m.prismaObj.meeting.findFirst.mockResolvedValue(actaDe('ur'));
        m.prismaObj.process = { findFirst: jest.fn().mockResolvedValue({ id: 'p1' }) };
        m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
          Promise.resolve(commitmentRow(data)),
        );
        const jefe: CurrentActor = { ...integrante(), userId: 'uj', isJefeArea: true };
        await expect(
          m.service.create(jefe, { processId: 'p1', title: 'X', dueDate: '2025-03-20', sourceMeetingId: MT }),
        ).resolves.toBeDefined();
      });
      it('un participante no cambia el título de un compromiso del acta -> 403', async () => {
        m.prismaObj.commitment.findFirst.mockResolvedValue(
          commitmentRow({ sourceMeetingId: 'mt1' }),
        );
        m.prismaObj.meeting.findFirst.mockResolvedValue(actaDe('ur'));
        await expect(
          m.service.update(participante(), 'c1', { title: 'Otro' }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(m.prismaObj.commitment.update).not.toHaveBeenCalled();
      });
      it('el asignado sí registra resultado y bloqueos de su compromiso', async () => {
        m.prismaObj.commitment.findFirst.mockResolvedValue(
          commitmentRow({ sourceMeetingId: 'mt1' }),
        );
        m.prismaObj.meeting.findFirst.mockResolvedValue(actaDe('ur'));
        m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
          Promise.resolve(commitmentRow({ sourceMeetingId: 'mt1', ...data })),
        );
        const res = await m.service.update(participante(), 'c1', {
          result: 'hecho',
          blockers: 'ninguno',
        });
        expect(res.result).toBe('hecho');
      });
      it('el asignado sigue completando su compromiso del acta', async () => {
        m.prismaObj.commitment.findFirst.mockResolvedValue(
          commitmentRow({ sourceMeetingId: 'mt1' }),
        );
        m.prismaObj.commitment.update.mockResolvedValue(
          commitmentRow({ sourceMeetingId: 'mt1', state: 'COMPLETADO' }),
        );
        const res = await m.service.transition(participante(), 'c1', {
          toState: 'COMPLETADO',
        });
        expect(res.state).toBe('COMPLETADO');
      });
    });
    it('no se elimina un compromiso de un acta cerrada -> 409', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow({ sourceMeetingId: 'mt1' }));
      m.prismaObj.meeting.findFirst.mockResolvedValue({ state: 'COMPLETADO' });
      await expect(m.service.remove(integrante(), 'c1')).rejects.toBeInstanceOf(ConflictException);
      expect(m.prismaObj.commitment.delete).not.toHaveBeenCalled();
    });
  });

  describe('transition (grafo igual que Issue)', () => {
    it('EN_CURSO -> BLOQUEADO permitido', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.commitment.update.mockResolvedValue(
        commitmentRow({ state: 'BLOQUEADO' }),
      );
      const res = await m.service.transition(integrante(), 'c1', {
        toState: 'BLOQUEADO',
        blockedReason: 'Falta la aprobación',
      });
      expect(res.state).toBe('BLOQUEADO');
    });

    it('salto no permitido -> 400', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      await expect(
        m.service.transition(integrante(), 'c1', { toState: 'ARCHIVADO' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('reapertura COMPLETADO -> EN_CURSO ok', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(
        commitmentRow({ state: 'COMPLETADO' }),
      );
      m.prismaObj.commitment.update.mockResolvedValue(
        commitmentRow({ state: 'EN_CURSO' }),
      );
      const res = await m.service.transition(integrante(), 'c1', {
        toState: 'EN_CURSO',
      });
      expect(res.state).toBe('EN_CURSO');
    });
  });

  it('alcance integrante por asignado/responsable: :id ajeno -> 404', async () => {
    m.prismaObj.commitment.findFirst.mockResolvedValue(null);
    await expect(
      m.service.get(integrante(), 'ajeno'),
    ).rejects.toBeInstanceOf(NotFoundException);
    const where = m.prismaObj.commitment.findFirst.mock.calls[0][0].where;
    expect(where.AND).toContainEqual({
      OR: [{ assignedUserId: 'ui' }, { responsibleUserId: 'ui' }],
    });
  });

  describe('create: validacion de relaciones visibles', () => {
    it('reunion fuente no visible -> 404', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue(null);
      await expect(
        m.service.create(integrante(), {
          processId: 'p1',
          title: 'X',
          dueDate: '2025-03-20',
          sourceMeetingId: '11111111-1111-1111-1111-111111111111',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(m.prismaObj.commitment.create).not.toHaveBeenCalled();
    });

    it('relatedRequestId no visible -> 404', async () => {
      m.prismaObj.request.findFirst.mockResolvedValue(null);
      await expect(
        m.service.create(integrante(), {
          processId: 'p1',
          title: 'X',
          dueDate: '2025-03-20',
          relatedRequestId: '22222222-2222-2222-2222-222222222222',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('relatedProjectRequestId no visible -> 404', async () => {
      m.prismaObj.request.findFirst.mockResolvedValue(null);
      await expect(
        m.service.create(integrante(), {
          processId: 'p1',
          title: 'X',
          dueDate: '2025-03-20',
          relatedProjectRequestId: '33333333-3333-3333-3333-333333333333',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('crea con todos los campos opcionales presentes', async () => {
      m.prismaObj.meeting.findFirst.mockResolvedValue({ id: 'mt1', state: 'BORRADOR', processId: 'p1', responsibleUserId: 'ui', participants: [] });
      m.prismaObj.request.findFirst.mockResolvedValue({ id: 'r1' });
      m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow(data)),
      );
      const res = await m.service.create(integrante(), {
        processId: 'p1',
        title: 'Completo',
        dueDate: '2025-03-20',
        sourceMeetingId: '11111111-1111-1111-1111-111111111111',
        assignedUserId: 'ua',
        responsibleUserId: 'ur',
        relatedRequestId: '22222222-2222-2222-2222-222222222222',
        relatedProjectRequestId: '33333333-3333-3333-3333-333333333333',
        expectedResult: 'esperado',
        result: 'resultado',
        blockers: 'ninguno',
      });
      expect(res.assignedUserId).toBe('ua');
      expect(res.responsibleUserId).toBe('ur');
      expect(res.expectedResult).toBe('esperado');
      expect(res.blockers).toBe('ninguno');
    });
  });

  describe('update', () => {
    it('actualiza campos y audita UPDATE con before/after', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow({ ...data })),
      );
      const res = await m.service.update(integrante(), 'c1', {
        title: 'Nuevo titulo',
        dueDate: '2025-04-01',
        result: 'hecho',
      });
      expect(res.title).toBe('Nuevo titulo');
      expect(res.dueDate).toBe('2025-04-01');
      const auditCall = m.auditRecord.mock.calls[0][1];
      expect(auditCall).toMatchObject({ action: 'UPDATE', objectType: 'COMMITMENT' });
      expect(auditCall.before).not.toBeNull();
      expect(auditCall.after).not.toBeNull();
    });

    it('sin dueDate conserva la fecha previa', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow({ ...data })),
      );
      await m.service.update(integrante(), 'c1', { title: 'Solo titulo' });
      const data = m.prismaObj.commitment.update.mock.calls[0][0].data;
      expect(data.dueDate).toBeUndefined();
    });

    it('reenviar asignado/responsable sin cambios no valida pertenencia (persona ya sin grant) -> no 400', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(
        commitmentRow({ assignedUserId: 'ua', responsibleUserId: 'ur' }),
      );
      // Simula que ninguna persona pertenece ya al proceso.
      m.prismaObj.user.count.mockResolvedValue(0);
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow({ assignedUserId: 'ua', responsibleUserId: 'ur', ...data })),
      );
      const res = await m.service.update(integrante(), 'c1', {
        title: 'Nuevo',
        assignedUserId: 'ua',
        responsibleUserId: 'ur',
      });
      expect(res.title).toBe('Nuevo');
      expect(m.prismaObj.user.count).not.toHaveBeenCalled();
    });

    it('cambiar a una persona ajena al proceso sigue dando 400', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(
        commitmentRow({ assignedUserId: 'ua' }),
      );
      m.prismaObj.user.count.mockResolvedValue(0);
      await expect(
        m.service.update(integrante(), 'c1', { assignedUserId: 'otra' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it(':id fuera de alcance -> 404', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(null);
      await expect(
        m.service.update(integrante(), 'ajeno', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('update con reunion fuente no visible -> 404', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.meeting.findFirst.mockResolvedValue(null);
      await expect(
        m.service.update(integrante(), 'c1', {
          sourceMeetingId: '11111111-1111-1111-1111-111111111111',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('update con relatedRequestId/relatedProjectRequestId no visible -> 404', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.request.findFirst.mockResolvedValue(null);
      await expect(
        m.service.update(integrante(), 'c1', {
          relatedRequestId: '22222222-2222-2222-2222-222222222222',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('list', () => {
    it('busca q en título, resultado, acta y solicitud relacionada', async () => {
      m.prismaObj.commitment.findMany.mockResolvedValue([]);
      await m.service.list(integrante(), { q: 'informe' } as any);
      const and = m.prismaObj.commitment.findMany.mock.calls[0][0].where.AND;
      expect(and).toHaveLength(2);
      const or = and[1].OR;
      expect(or).toHaveLength(5);
      expect(or[0]).toEqual({ title: { contains: 'informe', mode: 'insensitive' } });
      expect(or[2]).toEqual({ sourceMeeting: { is: { title: { contains: 'informe', mode: 'insensitive' } } } });
    });
    it('pagina y filtra por vista, persona y acta en el servidor', async () => {
      m.prismaObj.commitment.findMany.mockResolvedValue([]);
      m.prismaObj.commitment.count.mockResolvedValue(130);
      const res = await m.service.list(integrante(), {
        page: 2,
        pageSize: 25,
        view: 'VENCIDOS',
        personId: 'ui',
        withoutMeeting: true,
        meetingId: 'ignorado',
      } as any);
      const args = m.prismaObj.commitment.findMany.mock.calls[0][0];
      expect(args.skip).toBe(25);
      expect(args.take).toBe(25);
      expect(res.total).toBe(130);
      expect(args.where.AND).toContainEqual({
        state: { in: ['EN_CURSO', 'BLOQUEADO'] },
        dueDate: { lt: new Date('2025-03-10T00:00:00.000Z') },
      });
      expect(args.where.AND).toContainEqual({
        OR: [{ assignedUserId: 'ui' }, { responsibleUserId: 'ui' }],
      });
      expect(args.where.AND).toContainEqual({ sourceMeetingId: null });
      expect(JSON.stringify(args.where.AND)).not.toContain('ignorado');
    });
    it('aplica filtros state/processId/assignedUserId', async () => {
      m.prismaObj.commitment.findMany.mockResolvedValue([commitmentRow()]);
      const res = await m.service.list(integrante(), {
        state: 'EN_CURSO',
        processId: 'p1',
        assignedUserId: 'ui',
      } as any);
      expect(res.rows).toHaveLength(1);
      const and = m.prismaObj.commitment.findMany.mock.calls[0][0].where.AND;
      expect(and).toContainEqual({ state: 'EN_CURSO' });
      expect(and).toContainEqual({ processId: 'p1' });
      expect(and).toContainEqual({ assignedUserId: 'ui' });
    });

    it('filtra por solicitud (relacionada o proyecto) sin saltarse el alcance', async () => {
      m.prismaObj.commitment.findMany.mockResolvedValue([]);
      await m.service.list(integrante(), { requestId: 'r1' } as any);
      const and = m.prismaObj.commitment.findMany.mock.calls[0][0].where.AND;
      expect(and).toHaveLength(2);
      expect(and).toContainEqual({
        OR: [{ relatedRequestId: 'r1' }, { relatedProjectRequestId: 'r1' }],
      });
    });

    it('sin filtros devuelve solo alcance', async () => {
      m.prismaObj.commitment.findMany.mockResolvedValue([]);
      const res = await m.service.list(integrante(), {} as any);
      expect(res.rows).toEqual([]);
      const and = m.prismaObj.commitment.findMany.mock.calls[0][0].where.AND;
      expect(and).toHaveLength(1);
    });
  });

  describe('límites de fecha (D5)', () => {
    it('rechaza al crear un vencimiento a más de 5 años', async () => {
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2030-03-11' }),
      ).rejects.toThrow('La fecha límite debe estar entre 10/03/2024 y 10/03/2030.');
      expect(m.prismaObj.commitment.create).not.toHaveBeenCalled();
    });
    it('rechaza al crear un vencimiento de hace más de un año', async () => {
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2024-03-09' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
    it('acepta los extremos del rango', async () => {
      m.prismaObj.commitment.create.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow(data)),
      );
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2024-03-10' }),
      ).resolves.toBeDefined();
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2030-03-10' }),
      ).resolves.toBeDefined();
    });
    it('usa los años de la maestra COMMITMENT_PARAM', async () => {
      m.prismaObj.catalogItem.findMany.mockResolvedValue([
        { code: 'DUE_YEARS_AHEAD', label: '2' },
        { code: 'DUE_YEARS_BACK', label: 'x' },
      ]);
      await expect(
        m.service.create(integrante(), { processId: 'p1', title: 'X', dueDate: '2027-03-11' }),
      ).rejects.toThrow('entre 10/03/2024 y 10/03/2027');
    });
    it('al editar solo valida cuando la fecha cambia', async () => {
      const viejo = commitmentRow({ dueDate: new Date(Date.UTC(2020, 0, 1)) });
      m.prismaObj.commitment.findFirst.mockResolvedValue(viejo);
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve({ ...viejo, ...data }),
      );
      // Reenviar la misma fecha antigua no bloquea la edición.
      await expect(
        m.service.update(integrante(), 'c1', { title: 'Nuevo', dueDate: '2020-01-01' }),
      ).resolves.toBeDefined();
      // Cambiarla a otra fuera de rango sí se rechaza.
      await expect(
        m.service.update(integrante(), 'c1', { dueDate: '2019-01-01' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
  describe('motivo del bloqueo', () => {
    it('guarda blockedReason en los bloqueos al pasar a BLOQUEADO', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow(data)),
      );
      const res = await m.service.transition(integrante(), 'c1', {
        toState: 'BLOQUEADO',
        blockedReason: 'Falta la aprobación',
      });
      expect(m.prismaObj.commitment.update.mock.calls[0][0].data).toMatchObject({
        state: 'BLOQUEADO',
        blockers: 'Falta la aprobación',
      });
      expect(res.blockers).toBe('Falta la aprobación');
    });
    it('pasar a BLOQUEADO sin motivo -> 400 aunque ya hubiera bloqueos escritos', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow({ blockers: 'previo' }));
      await expect(
        m.service.transition(integrante(), 'c1', { toState: 'BLOQUEADO' }),
      ).rejects.toThrow('motivo del bloqueo');
      expect(m.prismaObj.commitment.update).not.toHaveBeenCalled();
    });
    it('otras transiciones no exigen motivo ni tocan los bloqueos', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(
        commitmentRow({ state: 'BLOQUEADO', blockers: 'previo' }),
      );
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow(data)),
      );
      await m.service.transition(integrante(), 'c1', { toState: 'EN_CURSO' });
      expect(m.prismaObj.commitment.update.mock.calls[0][0].data).not.toHaveProperty('blockers');
    });
    it('update de un compromiso BLOQUEADO que vacía los bloqueos -> 400', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(
        commitmentRow({ state: 'BLOQUEADO', blockers: 'previo' }),
      );
      await expect(
        m.service.update(integrante(), 'c1', { blockers: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(m.prismaObj.commitment.update).not.toHaveBeenCalled();
    });
    it('update de un compromiso BLOQUEADO por otros campos no exige motivo', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(
        commitmentRow({ state: 'BLOQUEADO', blockers: null }),
      );
      m.prismaObj.commitment.update.mockImplementation(({ data }: any) =>
        Promise.resolve(commitmentRow({ state: 'BLOQUEADO', ...data })),
      );
      await expect(
        m.service.update(integrante(), 'c1', { title: 'Nuevo título' }),
      ).resolves.toBeDefined();
    });
    it('blockedReason con otro estado -> 400', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow({ state: 'BLOQUEADO' }));
      await expect(
        m.service.transition(integrante(), 'c1', { toState: 'EN_CURSO', blockedReason: 'x' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
  describe('remove', () => {
    it('elimina y audita DELETE con after null', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(commitmentRow());
      m.prismaObj.commitment.delete.mockResolvedValue(commitmentRow());
      await m.service.remove(integrante(), 'c1');
      expect(m.prismaObj.commitment.delete).toHaveBeenCalledWith({
        where: { id: 'c1' },
      });
      const auditCall = m.auditRecord.mock.calls[0][1];
      expect(auditCall).toMatchObject({ action: 'DELETE', objectType: 'COMMITMENT' });
      expect(auditCall.after).toBeNull();
    });

    it(':id fuera de alcance -> 404', async () => {
      m.prismaObj.commitment.findFirst.mockResolvedValue(null);
      await expect(
        m.service.remove(integrante(), 'ajeno'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
