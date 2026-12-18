import { BadRequestException } from '@nestjs/common';
import { PROJECT_NOTE_PARAM_DEFAULTS } from './project-note-params';
import { RestrictionPeriodService } from './restriction-period.service';

const actor = { userId: 'u1', name: 'Uno' } as never;

function build(required = false) {
  const tx: Record<string, any> = {
    restrictionPeriod: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'per1', ...data })),
      update: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'per1', ...data })),
    },
    projectNote: { create: jest.fn().mockResolvedValue({}) },
  };
  const audit = { record: jest.fn() };
  const params = { get: jest.fn().mockResolvedValue({ ...PROJECT_NOTE_PARAM_DEFAULTS, cierreRestriccionObligatorio: required }) };
  const realtime = { publish: jest.fn().mockResolvedValue(undefined) };
  const service = new RestrictionPeriodService(params as never, audit as never, realtime as never);
  return { service, tx, audit, realtime };
}

describe('RestrictionPeriodService.open', () => {
  it('abre el periodo de una tarea con el motivo como primera nota RESTRICCION y lo audita', async () => {
    const m = build();
    const change = await m.service.open(m.tx as never, {
      requestId: 'r1',
      mainProcessId: 'p1',
      task: { id: 't1', code: 'PRY-0042-T07' },
      actor,
      reason: '  Falta el acceso a la VPN  ',
    });
    const period = m.tx.restrictionPeriod.create.mock.calls[0][0].data;
    expect(period).toMatchObject({
      requestId: 'r1',
      taskId: 't1',
      taskCode: 'PRY-0042-T07',
      startedByUserId: 'u1',
      reason: 'Falta el acceso a la VPN',
      origin: 'SISTEMA',
    });
    const note = m.tx.projectNote.create.mock.calls[0][0].data;
    expect(note).toMatchObject({ type: 'RESTRICCION', body: 'Falta el acceso a la VPN', restrictionPeriodId: 'per1', taskId: 't1' });
    // La nota del motivo comparte la fecha de inicio del periodo.
    expect(note.createdAt).toBe(period.startedAt);
    expect(m.audit.record.mock.calls[0][1]).toMatchObject({ action: 'CREATE', objectType: 'RESTRICTION_PERIOD', objectId: 'per1' });
    expect(change).toMatchObject({ event: 'restriction.opened', requestId: 'r1', taskId: 't1', periodId: 'per1' });
  });

  it('sin motivo guarda «Sin motivo registrado.» y no crea nota', async () => {
    const m = build();
    await m.service.open(m.tx as never, { requestId: 'r1', mainProcessId: null, task: { id: 't1', code: 'C' }, actor, reason: null });
    expect(m.tx.restrictionPeriod.create.mock.calls[0][0].data.reason).toBe('Sin motivo registrado.');
    expect(m.tx.projectNote.create).not.toHaveBeenCalled();
  });

  it('periodo de la solicitud: sin tarea', async () => {
    const m = build();
    await m.service.open(m.tx as never, { requestId: 'r1', mainProcessId: 'p1', actor, reason: 'Espera de presupuesto' });
    expect(m.tx.restrictionPeriod.create.mock.calls[0][0].data).toMatchObject({ taskId: null, taskCode: null });
  });

  it('si ya hay un periodo abierto no crea otro', async () => {
    const m = build();
    m.tx.restrictionPeriod.findFirst.mockResolvedValue({ id: 'viejo' });
    expect(await m.service.open(m.tx as never, { requestId: 'r1', mainProcessId: null, actor, reason: 'x' })).toBeNull();
    expect(m.tx.restrictionPeriod.create).not.toHaveBeenCalled();
  });
});

describe('RestrictionPeriodService.close', () => {
  const open = { id: 'per1', startedAt: new Date('2026-12-01T10:00:00Z') };

  it('cierra con fin, quién desbloqueó y nota de cierre', async () => {
    const m = build();
    m.tx.restrictionPeriod.findFirst.mockResolvedValue(open);
    const change = await m.service.close(m.tx as never, {
      requestId: 'r1',
      mainProcessId: 'p1',
      taskId: 't1',
      actor,
      closingNote: ' Llegó el acceso ',
      closedBy: 'DESBLOQUEO',
    });
    expect(m.tx.restrictionPeriod.update.mock.calls[0][0].data).toMatchObject({
      endedByUserId: 'u1',
      closingNote: 'Llegó el acceso',
      closedBy: 'DESBLOQUEO',
    });
    expect(m.tx.restrictionPeriod.update.mock.calls[0][0].data.endedAt).toBeInstanceOf(Date);
    expect(m.audit.record.mock.calls[0][1]).toMatchObject({ action: 'UPDATE', objectType: 'RESTRICTION_PERIOD' });
    expect(change).toMatchObject({ event: 'restriction.closed', periodId: 'per1' });
  });

  it('cierre por cambio de estado usa el texto por defecto si no hay nota', async () => {
    const m = build();
    m.tx.restrictionPeriod.findFirst.mockResolvedValue(open);
    await m.service.close(m.tx as never, {
      requestId: 'r1', mainProcessId: null, taskId: 't1', actor, closedBy: 'CAMBIO_ESTADO', defaultNote: 'Cerrado por cambio de estado a «Terminada».',
    });
    expect(m.tx.restrictionPeriod.update.mock.calls[0][0].data).toMatchObject({
      closedBy: 'CAMBIO_ESTADO',
      closingNote: 'Cerrado por cambio de estado a «Terminada».',
    });
  });

  it('sin periodo abierto (bloqueo anterior a la bitácora) no hace nada', async () => {
    const m = build();
    expect(await m.service.close(m.tx as never, { requestId: 'r1', mainProcessId: null, taskId: 't1', actor, closedBy: 'DESBLOQUEO' })).toBeNull();
    expect(m.tx.restrictionPeriod.update).not.toHaveBeenCalled();
  });

  it('cerrar las tareas que se eliminan cierra cada periodo abierto', async () => {
    const m = build();
    m.tx.restrictionPeriod.findMany.mockResolvedValue([{ taskId: 't1' }, { taskId: 't2' }]);
    m.tx.restrictionPeriod.findFirst.mockResolvedValue(open);
    const changes = await m.service.closeForDeletedTasks(m.tx as never, {
      requestId: 'r1', mainProcessId: null, taskIds: ['t1', 't2', 't3'], actor,
    });
    expect(changes).toHaveLength(2);
    expect(m.tx.restrictionPeriod.update.mock.calls[0][0].data.closedBy).toBe('CAMBIO_ESTADO');
    expect(await m.service.closeForDeletedTasks(m.tx as never, { requestId: 'r1', mainProcessId: null, taskIds: [], actor })).toEqual([]);
  });
});

describe('RestrictionPeriodService.assertClosingNote', () => {
  it('opcional por defecto: no exige nada', async () => {
    const m = build(false);
    await expect(m.service.assertClosingNote(undefined)).resolves.toBeUndefined();
  });

  it('con CIERRE_RESTRICCION_OBLIGATORIO exige la nota (400 en español)', async () => {
    const m = build(true);
    await expect(m.service.assertClosingNote(undefined)).rejects.toBeInstanceOf(BadRequestException);
    await expect(m.service.assertClosingNote('   ')).rejects.toThrow('nota de cierre');
    await expect(m.service.assertClosingNote('Resuelto')).resolves.toBeUndefined();
  });
});

describe('RestrictionPeriodService.afterCommit', () => {
  it('publica un aviso por cada cambio y omite los nulos', async () => {
    const m = build();
    await m.service.afterCommit([
      null,
      { event: 'restriction.opened', requestId: 'r1', taskId: null, periodId: 'p', actorUserId: 'u1' },
    ]);
    expect(m.realtime.publish).toHaveBeenCalledTimes(1);
    expect(m.realtime.publish).toHaveBeenCalledWith('restriction.opened', {
      requestId: 'r1', taskId: null, periodId: 'p', actorUserId: 'u1',
    });
  });
});
