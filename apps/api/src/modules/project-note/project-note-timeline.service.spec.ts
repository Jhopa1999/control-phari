import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PROJECT_NOTE_PARAM_DEFAULTS } from './project-note-params';
import { ProjectNoteTimelineService } from './project-note-timeline.service';

const REQ = { id: 'r1', code: 'PRY-0042', title: 'Proyecto', operationalState: 'EN_EJECUCION', mainProcessId: 'p1', deletedAt: null };
const actor = { userId: 'u1', name: 'Uno', isJefeArea: false, isLiderProceso: false, scopedProcessIds: new Set(['p1']) } as never;

const at = (iso: string) => new Date(iso);
function note(id: string, iso: string, over: Record<string, unknown> = {}) {
  return {
    id, requestId: 'r1', taskId: null, taskCode: null, type: 'COMENTARIO', body: `Nota ${id}`, authorUserId: 'u1',
    parentId: null, restrictionPeriodId: null, editedAt: null, deletedAt: null, deletedByUserId: null,
    createdAt: at(iso), author: { id: 'u1', name: 'Uno' }, deletedBy: null, mentions: [], refs: [], _count: { revisions: 0 },
    ...over,
  };
}
function audit(id: string, iso: string, objectType: string, action: string, before: unknown, after: unknown, objectId = 'x') {
  return { id, createdAt: at(iso), objectType, action, objectId, before, after, actorUserId: 'u2', actor: { id: 'u2', name: 'Ana' } };
}
function period(over: Record<string, unknown> = {}) {
  return {
    id: 'per1', requestId: 'r1', taskId: 't1', taskCode: 'PRY-0042-T07', startedAt: at('2026-12-10T10:00:00Z'),
    startedByUserId: 'u2', startedBy: { id: 'u2', name: 'Ana' }, reason: 'Falta VPN', endedAt: null, endedByUserId: null,
    endedBy: null, closingNote: null, closedBy: null, origin: 'SISTEMA', ...over,
  };
}

function build(data: { own?: any[]; refs?: any[]; audits?: any[]; periods?: any[]; periodNotes?: any[]; replies?: any[]; readable?: string[] }) {
  const prisma: Record<string, any> = {
    projectNote: {
      findMany: jest.fn(async (args: any) => {
        if (args.where?.parentId?.in) return data.replies ?? [];
        if (args.where?.restrictionPeriodId) return data.periodNotes ?? [];
        if (JSON.stringify(args.where).includes('"refs"')) return data.refs ?? [];
        return data.own ?? [];
      }),
    },
    auditEvent: { findMany: jest.fn().mockResolvedValue(data.audits ?? []) },
    restrictionPeriod: { findMany: jest.fn().mockResolvedValue(data.periods ?? []) },
    task: {
      findMany: jest.fn().mockResolvedValue([{ id: 't1', code: 'PRY-0042-T07', title: 'Tarea siete' }]),
      count: jest.fn().mockResolvedValue(1),
    },
    plan: { findFirst: jest.fn().mockResolvedValue({ id: 'plan1' }) },
    triage: { findMany: jest.fn().mockResolvedValue([]) },
    priorityEvaluation: { findMany: jest.fn().mockResolvedValue([]) },
    approval: { findMany: jest.fn().mockResolvedValue([]) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    planPhase: { findMany: jest.fn().mockResolvedValue([]) },
    request: { findMany: jest.fn().mockResolvedValue((data.readable ?? ['r1', 'r2']).map((id) => ({ id }))) },
  };
  const access = {
    requireRequest: jest.fn().mockResolvedValue(REQ),
    requireTask: jest.fn().mockResolvedValue({ id: 't1', code: 'PRY-0042-T07', title: 'T', status: 'BLOQUEADA', responsibleUserId: null, request: REQ }),
  };
  const mapper = {
    viewerOf: jest.fn().mockReturnValue({}),
    toDtos: jest.fn(async (_a: unknown, rows: any[]) =>
      rows.map((r) => ({ id: r.id, body: r.body, requestId: r.requestId, replies: (r.replies ?? []).map((x: any) => ({ id: x.id })) })),
    ),
  };
  const params = { get: jest.fn().mockResolvedValue({ ...PROJECT_NOTE_PARAM_DEFAULTS }) };
  const service = new ProjectNoteTimelineService(prisma as never, access as never, mapper as never, params as never);
  return { service, prisma, access, mapper };
}

describe('línea de tiempo de la solicitud', () => {
  it('mezcla notas, eventos del sistema y eventos de restricción de la más reciente a la más antigua', async () => {
    const m = build({
      own: [note('n2', '2026-12-12T09:00:00Z'), note('n1', '2026-12-10T10:30:00Z', { taskId: 't1', taskCode: 'PRY-0042-T07' })],
      audits: [
        audit('a1', '2026-12-11T08:00:00Z', 'PLAN', 'UPDATE', { status: 'EN_AUTORIZACION' }, { status: 'AUTORIZADO' }),
        audit('a2', '2026-12-09T08:00:00Z', 'REQUEST', 'UPDATE', { operationalState: 'COMPROMETIDA' }, { operationalState: 'EN_PLANIFICACION' }),
        audit('a3', '2026-12-09T09:00:00Z', 'REQUEST', 'UPDATE', { title: 'a' }, { title: 'b' }),
      ],
      periods: [period({ endedAt: at('2026-12-13T10:00:00Z'), endedByUserId: 'u3', endedBy: { id: 'u3', name: 'Luis' }, closedBy: 'DESBLOQUEO', closingNote: 'Llegó el acceso' })],
    });
    const page = await m.service.requestTimeline(actor, 'r1', {});
    expect(page.items.map((i) => `${i.kind}:${i.event?.text ?? i.note?.id}`)).toEqual([
      'RESTRICTION_CLOSED:Restricción cerrada en la tarea PRY-0042-T07 tras 3 días.',
      'NOTE:n2',
      'EVENT:Plan autorizado.',
      'NOTE:n1',
      'RESTRICTION_OPENED:Restricción abierta en la tarea PRY-0042-T07: Falta VPN',
      'EVENT:Estado de la solicitud: Comprometida → En planificación.',
    ]);
    expect(page.nextCursor).toBeNull();
    expect(page.writeBlockedReason).toBeNull();
    expect(page.items[0].restriction?.durationDays).toBe(3);
  });

  it('los eventos del sistema se pueden ocultar con include', async () => {
    const m = build({ own: [note('n1', '2026-12-10T10:00:00Z')], audits: [audit('a1', '2026-12-11T08:00:00Z', 'REQUEST', 'CREATE', null, {})] });
    const page = await m.service.requestTimeline(actor, 'r1', { include: 'notes' });
    expect(page.items.map((i) => i.kind)).toEqual(['NOTE']);
    expect(m.prisma.auditEvent.findMany).not.toHaveBeenCalled();
    expect(m.prisma.restrictionPeriod.findMany).not.toHaveBeenCalled();
  });

  it('scope=project excluye las notas de las tareas; project+tasks las incluye', async () => {
    const m = build({});
    await m.service.requestTimeline(actor, 'r1', { scope: 'project' });
    const projectOnly = m.prisma.projectNote.findMany.mock.calls[0][0].where.AND[0];
    expect(projectOnly).toEqual({ requestId: 'r1', taskId: null });
    await m.service.requestTimeline(actor, 'r1', { scope: 'project+tasks' });
    const withTasks = m.prisma.projectNote.findMany.mock.calls.find((c: any[]) => c[0].where.AND?.[0]?.requestId === 'r1' && !('taskId' in c[0].where.AND[0]) && c[0].take)?.[0].where.AND[0];
    expect(withTasks).toEqual({ requestId: 'r1' });
  });

  it('el filtro type solo afecta a las notas', async () => {
    const m = build({});
    await m.service.requestTimeline(actor, 'r1', { type: 'DECISION' });
    expect(m.prisma.projectNote.findMany.mock.calls[0][0].where.AND).toEqual(expect.arrayContaining([{ type: 'DECISION' }]));
  });

  it('paginación por cursor: la página trae limit elementos y nextCursor continúa sin repetir', async () => {
    const own = ['5', '4', '3', '2', '1'].map((n) => note(`n${n}`, `2026-12-1${n}T10:00:00Z`));
    const m = build({ own });
    const first = await m.service.requestTimeline(actor, 'r1', { limit: 2, include: 'notes' });
    expect(first.items.map((i) => i.note?.id)).toEqual(['n5', 'n4']);
    expect(first.nextCursor).toBeTruthy();
    const second = await m.service.requestTimeline(actor, 'r1', { limit: 2, include: 'notes', cursor: first.nextCursor as string });
    expect(second.items.map((i) => i.note?.id)).toEqual(['n3', 'n2']);
    const third = await m.service.requestTimeline(actor, 'r1', { limit: 2, include: 'notes', cursor: second.nextCursor as string });
    expect(third.items.map((i) => i.note?.id)).toEqual(['n1']);
    expect(third.nextCursor).toBeNull();
  });

  it('las respuestas se agrupan bajo su nota raíz', async () => {
    const m = build({ own: [note('n1', '2026-12-10T10:00:00Z')], replies: [note('r-1', '2026-12-10T11:00:00Z', { parentId: 'n1' })] });
    const page = await m.service.requestTimeline(actor, 'r1', { include: 'notes' });
    expect(page.items[0].note?.replies).toEqual([{ id: 'r-1' }]);
  });

  it('una nota de otro proyecto que cita este aparece como referencia solo si quien lee ve ese proyecto', async () => {
    const cita = note('c1', '2026-12-11T10:00:00Z', { requestId: 'r2', taskId: 't9', taskCode: 'PRY-0050-T01' });
    const oculta = note('c2', '2026-12-11T11:00:00Z', { requestId: 'r3' });
    const m = build({ refs: [cita, oculta], readable: ['r2'] });
    const page = await m.service.requestTimeline(actor, 'r1', { include: 'notes' });
    expect(page.items.map((i) => [i.note?.id, i.viaReference])).toEqual([['c1', true]]);
  });

  it('no repite una nota que ya está por pertenecer al objeto', async () => {
    const dup = note('n1', '2026-12-10T10:00:00Z');
    const m = build({ own: [dup], refs: [dup] });
    const page = await m.service.requestTimeline(actor, 'r1', { include: 'notes' });
    expect(page.items).toHaveLength(1);
    expect(page.items[0].viaReference).toBeUndefined();
  });

  it('solicitud cerrada: se lee y el resultado informa que no se puede escribir', async () => {
    const m = build({});
    m.access.requireRequest.mockResolvedValue({ ...REQ, operationalState: 'CERRADA' });
    const page = await m.service.requestTimeline(actor, 'r1', {});
    expect(page.writeBlockedReason).toContain('cerrado');
  });

  it('fuera de alcance: 404; taskId de otro plan: 400', async () => {
    const m = build({});
    m.access.requireRequest.mockRejectedValue(new NotFoundException('No se encontró la solicitud.'));
    await expect(m.service.requestTimeline(actor, 'r1', {})).rejects.toBeInstanceOf(NotFoundException);
    const n = build({});
    n.prisma.task.count.mockResolvedValue(0);
    await expect(n.service.requestTimeline(actor, 'r1', { taskId: 't-otro' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('la línea de tiempo de una tarea trae solo lo de esa tarea y la nota que la cita', async () => {
    const m = build({
      own: [note('n1', '2026-12-10T10:30:00Z', { taskId: 't1', taskCode: 'PRY-0042-T07' })],
      refs: [note('c1', '2026-12-12T10:00:00Z', { requestId: 'r1' })],
      audits: [audit('a1', '2026-12-11T08:00:00Z', 'TASK', 'UPDATE', { status: 'EN_CURSO' }, { status: 'EN_REVISION' }, 't1')],
      periods: [period()],
    });
    const page = await m.service.taskTimeline(actor, 't1', {});
    expect(page.items.map((i) => i.kind)).toEqual(['NOTE', 'EVENT', 'NOTE', 'RESTRICTION_OPENED']);
    expect(page.items[1].event).toMatchObject({ text: 'Tarea enviada a revisión.', taskCode: 'PRY-0042-T07', actorName: 'Ana' });
    expect(page.items[0].viaReference).toBe(true);
    const where = m.prisma.auditEvent.findMany.mock.calls[0][0].where.AND[0].OR;
    expect(where).toEqual([{ objectType: 'TASK', objectId: 't1' }]);
    // Regresión: «NOT (task_id = x)» descartaría las notas del proyecto (task_id nulo) que citan la tarea.
    const refQuery = m.prisma.projectNote.findMany.mock.calls.find((c: any[]) => JSON.stringify(c[0].where).includes('refTaskId'))?.[0];
    expect(refQuery.where.AND).toEqual(
      expect.arrayContaining([{ OR: [{ taskId: null }, { taskId: { not: 't1' } }] }]),
    );
  });
});

describe('periodos de restricción', () => {
  it('abiertos primero con duración y conteo de notas de seguimiento (sin contar el motivo)', async () => {
    const abierto = period({ id: 'a', startedAt: at('2026-12-10T10:00:00Z') });
    const cerrado = period({ id: 'c', taskId: null, taskCode: null, startedAt: at('2026-11-01T10:00:00Z'), endedAt: at('2026-11-05T10:00:00Z'), closedBy: 'CAMBIO_ESTADO', closingNote: 'x' });
    const m = build({
      periods: [cerrado, abierto],
      periodNotes: [
        { restrictionPeriodId: 'a', createdAt: at('2026-12-10T10:00:00Z') },
        { restrictionPeriodId: 'a', createdAt: at('2026-12-12T10:00:00Z') },
        { restrictionPeriodId: 'a', createdAt: at('2026-12-14T10:00:00Z') },
      ],
    });
    const list = await m.service.requestRestrictions(actor, 'r1', {});
    expect(list.openCount).toBe(1);
    expect(list.items.map((p) => [p.id, p.open])).toEqual([['a', true], ['c', false]]);
    expect(list.items[0]).toMatchObject({ notesCount: 2, taskTitle: 'Tarea siete', taskDeleted: false });
    expect(list.items[0].lastNoteAt).toEqual(at('2026-12-14T10:00:00Z'));
    expect(list.items[1]).toMatchObject({ durationDays: 4, closedBy: 'CAMBIO_ESTADO' });
  });

  it('el filtro status y el alcance de la solicitud', async () => {
    const m = build({ periods: [period()] });
    const open = await m.service.requestRestrictions(actor, 'r1', { status: 'closed', scope: 'project' });
    expect(open.items).toEqual([]);
    expect(open.openCount).toBe(1);
    expect(m.prisma.restrictionPeriod.findMany.mock.calls[0][0].where).toEqual({ requestId: 'r1', taskId: null });
  });

  it('una tarea eliminada del plan conserva su periodo marcado como eliminada', async () => {
    const m = build({ periods: [period()] });
    m.prisma.task.findMany.mockResolvedValue([]);
    const list = await m.service.requestRestrictions(actor, 'r1', {});
    expect(list.items[0]).toMatchObject({ taskCode: 'PRY-0042-T07', taskTitle: null, taskDeleted: true });
  });
});
