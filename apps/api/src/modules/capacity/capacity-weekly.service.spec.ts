import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  grantsFindMany,
  integranteActor,
  jefeActor,
  liderActor,
  usersFindMany,
} from '../../testing/capacity-fixtures';
import { CapacityParamsService } from './capacity-params.service';
import { CapacityScheduleService } from './capacity-schedule.service';
import { CapacityScopeService } from './capacity-scope.service';
import { CapacityWeeklyService } from './capacity-weekly.service';

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

/** Plantilla de 42 h: lunes a jueves 8,5 h y viernes 8 h. */
const TEMPLATE = {
  id: 'tpl',
  userId: null,
  effectiveFrom: utc(2026, 1, 5),
  useDefault: false,
  createdAt: new Date(),
  createdByUserId: null,
  days: [1, 2, 3, 4]
    .map((weekday) => ({ weekday, startMinute: 450, endMinute: 1020, breakMinutes: 60 }))
    .concat([{ weekday: 5, startMinute: 450, endMinute: 990, breakMinutes: 60 }]),
};

function taskRow(id: string, user: string | null, hours: number, start: Date, end: Date = start) {
  return {
    id,
    code: `PRY-0008-${id}`,
    title: `Tarea ${id}`,
    phaseId: 'ph1',
    responsibleUserId: user,
    startDate: start,
    endDate: end,
    estimateHours: hours,
    progress: 0,
    status: 'POR_HACER',
    phase: { plan: { request: { id: 'r8', code: 'PRY-0008', title: 'Solicitud 8' } } },
  };
}

function createService() {
  const prismaObj: Record<string, Record<string, jest.Mock>> = {
    user: { findMany: jest.fn(usersFindMany), findFirst: jest.fn() },
    grant: { findMany: jest.fn(grantsFindMany) },
    workSchedule: { findMany: jest.fn().mockResolvedValue([TEMPLATE]) },
    capacityException: { findMany: jest.fn().mockResolvedValue([]) },
    catalogItem: { findMany: jest.fn().mockResolvedValue([]) },
    task: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const prisma = prismaObj as unknown as PrismaService;
  const scope = new CapacityScopeService(prisma);
  const schedules = new CapacityScheduleService(prisma, { record: jest.fn() } as unknown as AuditService, scope);
  const service = new CapacityWeeklyService(prisma, new CapacityParamsService(prisma), schedules);
  return { service, prismaObj };
}

describe('CapacityWeeklyService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-17T12:00:00Z'));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('solo cuenta tareas no terminadas de planes AUTORIZADO en solicitudes vivas', async () => {
    const { service, prismaObj } = createService();
    await service.weekly(jefeActor(), {});
    const where = prismaObj.task.findMany.mock.calls[0][0].where;
    expect(where.phase).toEqual({
      plan: {
        status: 'AUTORIZADO',
        request: { deletedAt: null, operationalState: { notIn: ['RECHAZADA', 'RETIRADA', 'CERRADA'] } },
      },
    });
    expect(where.status).toEqual({ not: 'TERMINADA' });
    expect(where.estimateHours).toEqual({ gt: 0 });
  });

  it('el jefe ve a todas las personas; sin parámetros en Maestras usa los valores por defecto', async () => {
    const { service } = createService();
    const out = await service.weekly(jefeActor(), {});
    expect(out.personas.map((p) => p.userId)).toEqual(['uj', 'ui', 'ul', 'uo']);
    expect(out.parametros).toEqual({ factorDedicacion: 100, umbralHolgura: 70, umbralLimite: 90, semanasVista: 6 });
    expect(out.semanaActual).toBe('2026-12-14');
    expect(out.semanas).toHaveLength(6);
    expect(out.personas[0]).toMatchObject({ usaPlantillaPorDefecto: true, horasSemanales: 42 });
  });

  it('si la maestra falla, también aplica los valores por defecto', async () => {
    const { service, prismaObj } = createService();
    prismaObj.catalogItem.findMany.mockRejectedValue(new Error('sin BD'));
    const out = await service.weekly(jefeActor(), { weeks: 2 });
    expect(out.parametros.semanasVista).toBe(6);
    expect(out.semanas).toHaveLength(2);
  });

  it('el líder ve su alcance y el integrante solo su propia fila', async () => {
    const { service } = createService();
    const lider = await service.weekly(liderActor(), {});
    expect(lider.personas.map((p) => p.userId).sort()).toEqual(['ui', 'ul']);
    const integrante = await service.weekly(integranteActor(), {});
    expect(integrante.personas.map((p) => p.userId)).toEqual(['ui']);
    const ajeno = await service.weekly(integranteActor(), { userId: 'uo' });
    expect(ajeno.personas).toEqual([]);
  });

  it('userId=me filtra a quien consulta y weekStart se lleva al lunes', async () => {
    const { service } = createService();
    const out = await service.weekly(liderActor(), { userId: 'me', weekStart: '2026-12-23', weeks: 1 });
    expect(out.personas.map((p) => p.userId)).toEqual(['ul']);
    expect(out.semanas).toEqual([{ weekStart: '2026-12-21', weekEnd: '2026-12-27' }]);
  });

  it('el detalle de un integrante sobre otra persona responde 404', async () => {
    const { service } = createService();
    await expect(service.detail(integranteActor(), { userId: 'uo', weekStart: '2026-12-21' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('el detalle suma exactamente el planificado de la celda y lleva los códigos', async () => {
    const { service, prismaObj } = createService();
    prismaObj.task.findMany.mockResolvedValue([
      taskRow('T01', 'ui', 3, utc(2026, 12, 21)),
      taskRow('T02', 'ui', 4, utc(2026, 12, 21), utc(2026, 12, 22)),
      taskRow('T07', 'ui', 5, utc(2026, 12, 23), utc(2026, 12, 24)),
    ]);
    const out = await service.detail(integranteActor(), { userId: 'me', weekStart: '2026-12-21' });
    const sum = out.tareas.reduce((s, t) => s + t.horasEnSemana, 0);
    expect(sum).toBe(out.celda.planificado);
    expect(out.celda.planificado).toBe(12);
    expect(out.dias).toHaveLength(7);
    expect(out.tareas[0]).toMatchObject({ code: 'PRY-0008-T01', requestCode: 'PRY-0008', startDate: '2026-12-21', horasEnSemana: 3 });
  });

  it('datos faltantes: código de tarea, motivos y alcance de solicitudes', async () => {
    const { service, prismaObj } = createService();
    prismaObj.task.findMany.mockResolvedValue([
      { ...taskRow('T03', 'ui', 0, utc(2026, 12, 21)), estimateHours: null, isMilestone: false, responsible: { name: 'Beto' } },
      { ...taskRow('T07', null, 4, utc(2026, 12, 21)), isMilestone: false, responsible: null },
    ]);
    const out = await service.dataGaps(liderActor());
    expect(out).toEqual([
      expect.objectContaining({ taskCode: 'PRY-0008-T07', requestCode: 'PRY-0008', responsableNombre: null, motivos: ['SIN_RESPONSABLE'] }),
      expect.objectContaining({ taskCode: 'PRY-0008-T03', responsableNombre: 'Beto', motivos: ['SIN_HORAS'] }),
    ]);
    const where = prismaObj.task.findMany.mock.calls[0][0].where;
    expect(where.phase.plan.status).toBe('AUTORIZADO');
    expect(where.phase.plan.request.AND).toHaveLength(2);
  });
});
