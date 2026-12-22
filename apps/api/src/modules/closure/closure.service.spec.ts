import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ClosureService } from './closure.service';
import { requirementBlocker, requirementsProgress } from './closure-requirements';
import type { RequirementStatus } from './closure-requirements';
import { RequestStateService } from '../request/request-state.service';
import type { CurrentActor } from '../auth/current-actor';
import { withReferenceLookups } from '../../testing/reference-lookups';

function actor(jefe: boolean): CurrentActor {
  return {
    userId: jefe ? 'jefe' : 'lider',
    isJefeArea: jefe,
    isLiderProceso: false,
    isAdmin: false,
    scopedProcessIds: new Set(['p1']),
    roleCodes: new Set(),
    grants: [],
  } as unknown as CurrentActor;
}

interface Setup {
  state?: string;
  planStatus?: string;
  tasksTotal?: number;
  tasksDone?: number;
  docs?: Array<{ status: string }>;
  pending?: boolean;
  /** Regla de documentación del cierre pendiente (por defecto REQUISITOS). */
  rule?: 'REQUISITOS' | 'ANTERIOR';
  /** Checklist de requisitos del proyecto (por defecto, los tres base aprobados). */
  items?: Array<{ name: string; status: RequirementStatus }>;
  /** GC5 existente (null = aun no materializado). */
  gc5?: { id: string; status: string; waiverReason: string | null } | null;
}

function build(s: Setup = {}) {
  const request = {
    id: 'r1',
    code: 'PRY-0001',
    title: 'Proyecto',
    mainProcessId: 'p1',
    assetId: 'a1',
    operationalState: s.state ?? 'EN_EJECUCION',
    closedAt: null,
    closedByUserId: null,
  };
  const pendingRow = {
    id: 'c1',
    requestId: 'r1',
    status: 'PENDIENTE',
    requestedByUserId: 'lider',
    requestedAt: new Date(),
    decidedByUserId: null,
    decidedAt: null,
    decisionReason: null,
    documentationRule: s.rule ?? 'REQUISITOS',
  };
  const items = s.items ?? [
    { name: 'Arquitectura', status: 'APROBADO' as RequirementStatus },
    { name: 'Acta de cierre', status: 'APROBADO' as RequirementStatus },
    { name: 'Manual técnico', status: 'APROBADO' as RequirementStatus },
  ];
  const requirements = {
    checklist: jest.fn().mockResolvedValue({
      requestId: 'r1',
      requestCode: 'PRY-0001',
      assetId: 'a1',
      items: items.map((i) => ({ ...i, requirementId: i.name })),
      progress: requirementsProgress(items.map((i) => i.status)),
    }),
    blockers: (list: Array<{ name: string; status: string }>) =>
      list
        .map((i) => requirementBlocker(i.name, i.status as RequirementStatus))
        .filter((b): b is string => b !== null),
  };
  const tx = {
    projectClosure: {
      create: jest.fn().mockResolvedValue(pendingRow),
      update: jest.fn().mockImplementation(({ data }) => ({ ...pendingRow, ...data })),
    },
    request: { update: jest.fn().mockResolvedValue({}) },
    gateCheck: {
      findUnique: jest.fn().mockResolvedValue(s.gc5 ?? null),
      upsert: jest.fn().mockImplementation(({ create, update }) => ({ id: 'g5', ...create, ...update })),
    },
  };
  const prisma = {
    request: { findFirst: jest.fn().mockResolvedValue(request) },
    plan: {
      findFirst: jest.fn().mockResolvedValue({ id: 'plan1', status: s.planStatus ?? 'AUTORIZADO' }),
    },
    task: {
      count: jest
        .fn()
        .mockResolvedValueOnce(s.tasksTotal ?? 3)
        .mockResolvedValueOnce(s.tasksDone ?? 3)
        .mockResolvedValue(s.tasksTotal ?? 3),
    },
    document: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          (s.docs ?? [{ status: 'VIGENTE' }]).map((d, i) => ({
            id: `d${i}`,
            title: `Doc ${i}`,
            reviewReason: null,
            ...d,
          })),
        ),
    },
    projectClosure: {
      findFirst: jest.fn().mockResolvedValue(s.pending ? pendingRow : null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { record: jest.fn() };
  const notifications = {
    notify: jest.fn(),
    areaHeadsForProcess: jest.fn().mockResolvedValue(['jefe']),
    processLeaders: jest.fn().mockResolvedValue(['lider']),
  };
  const service = new ClosureService(
    prisma as never,
    audit as never,
    new RequestStateService(withReferenceLookups(prisma as never)),
    notifications as never,
    requirements as never,
  );
  return { service, prisma, tx, audit, notifications, requirements };
}

describe('ClosureService', () => {
  it('bloquea la solicitud de cierre si hay tareas pendientes', async () => {
    const { service, tx } = build({ tasksTotal: 3, tasksDone: 2 });
    await expect(service.requestClosure(actor(false), 'r1')).rejects.toThrow(
      /tarea sin terminar/,
    );
    expect(tx.projectClosure.create).not.toHaveBeenCalled();
  });

  it('bloquea la solicitud si falta un documento requerido y nombra cuál', async () => {
    await expect(
      build({
        items: [
          { name: 'Arquitectura', status: 'APROBADO' },
          { name: 'Manual técnico', status: 'PENDIENTE' },
        ],
      }).service.requestClosure(actor(false), 'r1'),
    ).rejects.toThrow(/Falta aprobar: Manual técnico/);
    await expect(
      build({
        items: [{ name: 'Acta de cierre', status: 'EN_APROBACION' }],
      }).service.requestClosure(actor(false), 'r1'),
    ).rejects.toThrow(/Falta aprobar: Acta de cierre \(en aprobación\)/);
  });
  it('un proyecto sin documentos requeridos no se bloquea por documentación', async () => {
    const { service, tx } = build({ items: [] });
    await service.requestClosure(actor(false), 'r1');
    expect(tx.projectClosure.create).toHaveBeenCalled();
  });
  it('un cierre solicitado queda con la regla de requisitos', async () => {
    const { service, tx } = build();
    await service.requestClosure(actor(false), 'r1');
    expect(tx.projectClosure.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ documentationRule: 'REQUISITOS' }),
    });
  });
  it('un cierre pendiente anterior al despliegue conserva la regla anterior (D7)', async () => {
    // Faltan requisitos, pero hay un documento CIERRE vigente: con la regla anterior se aprueba.
    const { service, tx } = build({
      pending: true,
      rule: 'ANTERIOR',
      items: [{ name: 'Manual técnico', status: 'PENDIENTE' }],
      docs: [{ status: 'VIGENTE' }],
    });
    await service.decide(actor(true), 'r1', { decision: 'APROBAR' });
    expect(tx.request.update).toHaveBeenCalled();
  });
  it('un cierre pendiente anterior sin documento de cierre aprobado sigue bloqueado', async () => {
    const { service } = build({ pending: true, rule: 'ANTERIOR', docs: [] });
    await expect(
      service.decide(actor(true), 'r1', { decision: 'APROBAR' }),
    ).rejects.toThrow(/No hay documentación de cierre/);
  });
  it('un cierre pendiente con la regla nueva se bloquea si luego falta un requisito', async () => {
    const { service } = build({
      pending: true,
      items: [{ name: 'Manual técnico', status: 'RECHAZADO' }],
    });
    await expect(
      service.decide(actor(true), 'r1', { decision: 'APROBAR' }),
    ).rejects.toThrow(/Falta aprobar: Manual técnico \(rechazado\)/);
  });
  it('getStatus devuelve el checklist, el progreso y la fase según los requisitos', async () => {
    const { service } = build({
      items: [
        { name: 'Arquitectura', status: 'APROBADO' },
        { name: 'Manual técnico', status: 'EN_APROBACION' },
      ],
    });
    const status = await service.getStatus(actor(false), 'r1');
    expect(status.requirements).toHaveLength(2);
    expect(status.requirementsProgress).toEqual({ total: 2, approved: 1, percent: 50 });
    expect(status.phase).toBe('PENDIENTE_APROBACION_DOCUMENTAL');
    expect(status.documentationRule).toBe('REQUISITOS');
    expect(status.canRequestClosure).toBe(false);
    expect(status.blockers.join(' ')).toMatch(/Falta aprobar: Manual técnico/);
  });
  it('getStatus con todos los requisitos aprobados habilita el cierre', async () => {
    const status = await build().service.getStatus(actor(false), 'r1');
    expect(status.phase).toBe('EJECUCION_FINALIZADA');
    expect(status.canRequestClosure).toBe(true);
  });
  it('crea la solicitud de cierre, audita y notifica a los jefes', async () => {
    const { service, tx, audit, notifications } = build();
    await service.requestClosure(actor(false), 'r1');
    expect(tx.projectClosure.create).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ objectType: 'PROJECT_CLOSURE', action: 'CREATE' }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'CLOSURE_REQUESTED' }),
    );
  });

  it('no permite una segunda solicitud pendiente', async () => {
    const { service } = build({ pending: true });
    await expect(service.requestClosure(actor(false), 'r1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('solo el jefe decide; aprobar cierra el proyecto con usuario y fecha', async () => {
    await expect(
      build({ pending: true }).service.decide(actor(false), 'r1', { decision: 'APROBAR' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const { service, tx } = build({ pending: true });
    await service.decide(actor(true), 'r1', { decision: 'APROBAR' });
    expect(tx.request.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: expect.objectContaining({
        operationalState: 'CERRADA',
        closedByUserId: 'jefe',
        closedAt: expect.any(Date),
      }),
    });
  });

  it('rechazar exige observaciones y no cierra el proyecto', async () => {
    await expect(
      build({ pending: true }).service.decide(actor(true), 'r1', { decision: 'RECHAZAR' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const { service, tx } = build({ pending: true });
    await service.decide(actor(true), 'r1', { decision: 'RECHAZAR', reason: 'Falta el acta' });
    expect(tx.projectClosure.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'RECHAZADO', decisionReason: 'Falta el acta' }),
      }),
    );
    expect(tx.request.update).not.toHaveBeenCalled();
  });

  it('la reapertura solo la hace el jefe y vuelve el proyecto a ejecución', async () => {
    await expect(
      build({ state: 'CERRADA' }).service.reopen(actor(false), 'r1', { reason: 'x' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const { service, tx } = build({ state: 'CERRADA' });
    await service.reopen(actor(true), 'r1', { reason: 'Ajuste pendiente' });
    expect(tx.request.update).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { operationalState: 'EN_EJECUCION', closedAt: null, closedByUserId: null },
    });
  });
});

describe('ClosureService · GC5 refleja el cierre formal (D10)', () => {
  it('aprobar el cierre deja GC5 CUMPLIDO con quién y cuándo, en la misma transacción y auditado', async () => {
    const { service, tx, audit } = build({ pending: true });
    await service.decide(actor(true), 'r1', { decision: 'APROBAR' });
    expect(tx.gateCheck.upsert).toHaveBeenCalledTimes(1);
    const arg = tx.gateCheck.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({
      gate_check_request_gate_unique: { requestId: 'r1', gateCode: 'GC5' },
    });
    expect(arg.update).toEqual(
      expect.objectContaining({
        status: 'CUMPLIDO',
        decidedByUserId: 'jefe',
        decidedAt: expect.any(Date),
        waiverReason: null,
      }),
    );
    expect(arg.create).toEqual(
      expect.objectContaining({ requestId: 'r1', gateCode: 'GC5', status: 'CUMPLIDO' }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ objectType: 'GATE_CHECK', action: 'UPDATE' }),
    );
  });

  it('un GC5 marcado «No aplica» pasa a CUMPLIDO al aprobar el cierre', async () => {
    const { service, tx } = build({
      pending: true,
      gc5: { id: 'g5', status: 'NO_APLICA', waiverReason: 'x' },
    });
    await service.decide(actor(true), 'r1', { decision: 'APROBAR' });
    expect(tx.gateCheck.upsert.mock.calls[0][0].update.status).toBe('CUMPLIDO');
  });

  it('rechazar el cierre no toca GC5', async () => {
    const { service, tx } = build({ pending: true });
    await service.decide(actor(true), 'r1', { decision: 'RECHAZAR', reason: 'Falta el acta' });
    expect(tx.gateCheck.upsert).not.toHaveBeenCalled();
  });

  it('reabrir no revierte GC5 (queda como historia)', async () => {
    const { service, tx } = build({ state: 'CERRADA' });
    await service.reopen(actor(true), 'r1', { reason: 'Ajuste pendiente' });
    expect(tx.gateCheck.upsert).not.toHaveBeenCalled();
  });
});
describe('ClosureService.pendingDocuments (Mi trabajo)', () => {
  function scoped(a: CurrentActor) {
    const ctx = build();
    const rows = [{ id: 'r1', code: 'PRY-0001', title: 'Proyecto', mainProcessId: 'p1', operationalState: 'EN_EJECUCION', assetId: 'a1' }];
    (ctx.prisma as unknown as { request: { findMany: jest.Mock } }).request.findMany = jest.fn().mockResolvedValue(rows);
    (ctx.requirements as unknown as { pendingDocuments: jest.Mock }).pendingDocuments = jest
      .fn()
      .mockResolvedValue({ totalDocuments: 0, projects: [] });
    return { ...ctx, rows, a };
  }
  it('el jefe de área ve todos los procesos y parte del alcance único de solicitudes', async () => {
    const { service, prisma, requirements, rows } = scoped(actor(true));
    await service.pendingDocuments(actor(true));
    const where = (prisma as unknown as { request: { findMany: jest.Mock } }).request.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain('"deletedAt":null');
    expect(JSON.stringify(where)).toContain('PENDIENTE');
    expect(JSON.stringify(where)).toContain('POR_HACER');
    expect((requirements as unknown as { pendingDocuments: jest.Mock }).pendingDocuments).toHaveBeenCalledWith(rows, null);
  });
  it('quien no es jefe se limita a los proyectos donde participan sus procesos', async () => {
    const { service, prisma, requirements, rows } = scoped(actor(false));
    await service.pendingDocuments(actor(false));
    const where = (prisma as unknown as { request: { findMany: jest.Mock } }).request.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain('"participants":{"some":{"processId":{"in":["p1"]}}}');
    expect((requirements as unknown as { pendingDocuments: jest.Mock }).pendingDocuments).toHaveBeenCalledWith(
      rows,
      new Set(['p1']),
    );
  });
});