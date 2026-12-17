import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import { CapacityScheduleService } from './capacity-schedule.service';
import { CapacityScopeService } from './capacity-scope.service';
import {
  grantsFindMany,
  integranteActor,
  jefeActor,
  liderActor,
  usersFindMany,
} from '../../testing/capacity-fixtures';

const JULIAN = [1, 2, 3, 4].map((weekday) => ({ weekday, start: '07:30', end: '17:00', breakMinutes: 60 }))
  .concat([{ weekday: 5, start: '07:30', end: '16:30', breakMinutes: 60 }]);

function createService() {
  const prismaObj: Record<string, unknown> = {
    user: { findMany: jest.fn(usersFindMany), findFirst: jest.fn() },
    grant: { findMany: jest.fn(grantsFindMany) },
    workSchedule: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn((args: { data: Record<string, unknown> & { days: { create: unknown[] } } }) =>
        Promise.resolve({
          id: 'ws1',
          userId: args.data.userId,
          effectiveFrom: new Date(Date.UTC(2026, 11, 21)),
          useDefault: args.data.useDefault,
          createdAt: new Date(),
          createdByUserId: args.data.createdByUserId,
          days: args.data.days.create,
        }),
      ),
    },
    capacityException: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn((args: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'ex1', ...args.data }),
      ),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prismaObj));
  const prisma = prismaObj as unknown as PrismaService;
  const audit = { record: jest.fn() } as unknown as AuditService;
  const service = new CapacityScheduleService(prisma, audit, new CapacityScopeService(prisma));
  return {
    service,
    prismaObj: prismaObj as Record<string, Record<string, jest.Mock>>,
    record: audit.record as unknown as jest.Mock,
  };
}

const dto = (extra: Record<string, unknown> = {}) => ({ effectiveFrom: '2026-12-21', days: JULIAN, ...extra });

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-17T12:00:00Z'));
});
afterEach(() => {
  jest.useRealTimers();
});

describe('CapacityScheduleService: horarios', () => {
  it('solo el jefe cambia la plantilla por defecto (403 al líder)', async () => {
    const { service } = createService();
    await expect(service.upsertSchedule(liderActor(), 'default', dto())).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('el líder no edita a una persona fuera de su alcance (404)', async () => {
    const { service } = createService();
    await expect(service.upsertSchedule(liderActor(), 'uo', dto())).rejects.toThrow(
      new NotFoundException('La persona está fuera de tu alcance.'),
    );
  });

  it('el jefe recibe 404 si la persona no existe o está inactiva', async () => {
    const { service, prismaObj } = createService();
    prismaObj.user.findFirst.mockResolvedValue(null);
    await expect(service.upsertSchedule(jefeActor(), 'uo', dto())).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    ['sin días', { days: [] }, 'Marca al menos un día de trabajo.'],
    ['día repetido', { days: [JULIAN[0], JULIAN[0]] }, 'Hay un día de la semana repetido en el horario.'],
    ['salida antes de la entrada', { days: [{ weekday: 1, start: '17:00', end: '07:30', breakMinutes: 0 }] }, 'La hora de salida debe ser posterior a la de entrada.'],
    ['almuerzo mayor que la jornada', { days: [{ weekday: 1, start: '08:00', end: '09:00', breakMinutes: 60 }] }, 'El almuerzo debe ser menor que la jornada.'],
    ['fecha inexistente', { effectiveFrom: '2026-02-30' }, 'La fecha de vigencia no es válida.'],
  ])('400 con %s', async (_name, extra, message) => {
    const { service } = createService();
    await expect(service.upsertSchedule(liderActor(), 'ui', dto(extra))).rejects.toThrow(new BadRequestException(message));
  });

  it('la plantilla no admite useDefault (400)', async () => {
    const { service } = createService();
    await expect(service.upsertSchedule(jefeActor(), 'default', dto({ useDefault: true }))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('409 si la plantilla ya tiene una versión con esa fecha', async () => {
    const { service, prismaObj } = createService();
    prismaObj.workSchedule.findFirst.mockResolvedValue({ id: 'old' });
    await expect(service.upsertSchedule(jefeActor(), 'default', dto())).rejects.toThrow(
      new ConflictException('Ya existe un horario que rige desde esa fecha. Elige otra fecha.'),
    );
  });

  it('409 si la persona ya tiene una versión con esa fecha (P2002)', async () => {
    const { service, prismaObj } = createService();
    prismaObj.workSchedule.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicado', { code: 'P2002', clientVersion: 'test' }),
    );
    await expect(service.upsertSchedule(liderActor(), 'ui', dto())).rejects.toBeInstanceOf(ConflictException);
  });

  it('crea la versión, devuelve 42 h y audita WORK_SCHEDULE con horas HH:mm', async () => {
    const { service, prismaObj, record } = createService();
    const out = await service.upsertSchedule(liderActor(), 'ui', dto());
    expect(out.weeklyHours).toBe(42);
    expect(out.days[0]).toEqual({ weekday: 1, start: '07:30', end: '17:00', breakMinutes: 60, netHours: 8.5 });
    expect(prismaObj.workSchedule.create.mock.calls[0][0].data.days.create[0]).toEqual({
      weekday: 1, startMinute: 450, endMinute: 1020, breakMinutes: 60,
    });
    expect(record).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      action: 'CREATE',
      objectType: 'WORK_SCHEDULE',
      objectId: 'ws1',
      after: expect.objectContaining({ userId: 'ui', weeklyHours: 42 }),
    }));
  });

  it('useDefault crea una versión sin días que remite a la plantilla', async () => {
    const { service, prismaObj } = createService();
    const out = await service.upsertSchedule(liderActor(), 'ui', { effectiveFrom: '2026-12-21', useDefault: true });
    expect(out.useDefault).toBe(true);
    expect(prismaObj.workSchedule.create.mock.calls[0][0].data).toMatchObject({ useDefault: true, days: { create: [] } });
  });

  it('el integrante solo ve su propia fila en schedules y usa la plantilla si no tiene horario', async () => {
    const { service, prismaObj } = createService();
    prismaObj.workSchedule.findMany.mockResolvedValue([
      {
        id: 'tpl', userId: null, effectiveFrom: new Date(Date.UTC(2026, 0, 5)), useDefault: false,
        createdAt: new Date(), createdByUserId: null,
        days: [{ weekday: 1, startMinute: 450, endMinute: 1020, breakMinutes: 60 }],
      },
    ]);
    const out = await service.listSchedules(integranteActor());
    expect(out.personas.map((p) => p.userId)).toEqual(['ui']);
    expect(out.personas[0]).toMatchObject({ usaPlantillaPorDefecto: true, horasSemanales: 8.5, vigenteDesde: '2026-01-05' });
    expect(out.plantilla?.weeklyHours).toBe(8.5);
  });
});

describe('CapacityScheduleService: excepciones', () => {
  const exception = {
    id: 'ex1', userId: null, dateFrom: new Date(Date.UTC(2026, 11, 25)), dateTo: new Date(Date.UTC(2026, 11, 25)),
    workPercent: 0, reason: 'Navidad', createdAt: new Date(), updatedAt: new Date(), createdByUserId: 'uj',
  };

  it('crea un festivo global y audita CAPACITY_EXCEPTION', async () => {
    const { service, record } = createService();
    const out = await service.createException(jefeActor(), { dateFrom: '2026-12-25', dateTo: '2026-12-25', workPercent: 0, reason: ' Navidad ' });
    expect(out).toMatchObject({ userId: null, dateFrom: '2026-12-25', dateTo: '2026-12-25', reason: 'Navidad' });
    expect(record).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'CREATE', objectType: 'CAPACITY_EXCEPTION' }));
  });

  it('400 si la fecha final es anterior a la inicial', async () => {
    const { service } = createService();
    await expect(service.createException(jefeActor(), { dateFrom: '2026-12-25', dateTo: '2026-12-24', workPercent: 0, reason: 'X' }))
      .rejects.toThrow(new BadRequestException('La fecha final no puede ser anterior a la inicial.'));
  });

  it('404 al editar o borrar una excepción inexistente', async () => {
    const { service } = createService();
    await expect(service.updateException(jefeActor(), 'nada', { workPercent: 50 })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.removeException(jefeActor(), 'nada')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('editar y borrar auditan antes y después', async () => {
    const { service, prismaObj, record } = createService();
    prismaObj.capacityException.findFirst.mockResolvedValue(exception);
    prismaObj.capacityException.update.mockResolvedValue({ ...exception, workPercent: 50 });
    await service.updateException(jefeActor(), 'ex1', { workPercent: 50 });
    await service.removeException(jefeActor(), 'ex1');
    expect(record.mock.calls.map((c) => [c[1].action, c[1].objectType])).toEqual([
      ['UPDATE', 'CAPACITY_EXCEPTION'],
      ['DELETE', 'CAPACITY_EXCEPTION'],
    ]);
    expect(record.mock.calls[0][1].before).toMatchObject({ workPercent: 0 });
    expect(record.mock.calls[0][1].after).toMatchObject({ workPercent: 50 });
  });

  it('lista solo las globales que solapan el rango', async () => {
    const { service, prismaObj } = createService();
    await service.listExceptions({ from: '2026-12-01', to: '2026-12-31' });
    expect(prismaObj.capacityException.findMany.mock.calls[0][0].where).toEqual({
      userId: null,
      dateFrom: { lte: new Date(Date.UTC(2026, 11, 31)) },
      dateTo: { gte: new Date(Date.UTC(2026, 11, 1)) },
    });
  });
});
