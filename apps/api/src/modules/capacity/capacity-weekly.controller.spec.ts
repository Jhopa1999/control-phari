import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RoleCode } from '../auth/role-code';
import { jefeActor } from '../../testing/capacity-fixtures';
import { CapacityScheduleService } from './capacity-schedule.service';
import { CapacityWeeklyController } from './capacity-weekly.controller';
import { CapacityWeeklyService } from './capacity-weekly.service';

function rolesOf(handler: keyof CapacityWeeklyController): RoleCode[] | undefined {
  const method = CapacityWeeklyController.prototype[handler] as object;
  return Reflect.getMetadata(ROLES_KEY, method) as RoleCode[] | undefined;
}

describe('CapacityWeeklyController', () => {
  const scheduleService = {
    listSchedules: jest.fn().mockResolvedValue('schedules'),
    upsertSchedule: jest.fn().mockResolvedValue('upsert'),
    listExceptions: jest.fn().mockResolvedValue('exceptions'),
    createException: jest.fn().mockResolvedValue('create'),
    updateException: jest.fn().mockResolvedValue('update'),
    removeException: jest.fn().mockResolvedValue(undefined),
  } as unknown as CapacityScheduleService;
  const weeklyService = {
    weekly: jest.fn().mockResolvedValue('weekly'),
    detail: jest.fn().mockResolvedValue('detail'),
    dataGaps: jest.fn().mockResolvedValue('gaps'),
  } as unknown as CapacityWeeklyService;
  const controller = new CapacityWeeklyController(scheduleService, weeklyService);
  const a = jefeActor();

  it('delega las lecturas', async () => {
    await expect(controller.weekly(a, {})).resolves.toBe('weekly');
    await expect(controller.detail(a, { userId: 'me', weekStart: '2026-12-21' })).resolves.toBe('detail');
    await expect(controller.dataGaps(a)).resolves.toBe('gaps');
    await expect(controller.listSchedules(a)).resolves.toBe('schedules');
    await expect(controller.listExceptions({ from: '2026-12-01', to: '2026-12-31' })).resolves.toBe('exceptions');
  });

  it('PUT de horario admite default o UUID y rechaza otra cosa con 400', async () => {
    const dto = { effectiveFrom: '2026-12-21', days: [] };
    await expect(controller.upsertSchedule(a, 'default', dto)).resolves.toBe('upsert');
    await expect(controller.upsertSchedule(a, '3f1c2a6e-1b2c-4d5e-8f90-123456789abc', dto)).resolves.toBe('upsert');
    expect(() => controller.upsertSchedule(a, 'otro', dto)).toThrow(BadRequestException);
  });

  it('las escrituras restringen roles: horario jefe y líder; festivos solo jefe', () => {
    expect(rolesOf('upsertSchedule')).toEqual([RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO]);
    expect(rolesOf('dataGaps')).toEqual([RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO]);
    for (const handler of ['createException', 'updateException', 'removeException'] as const) {
      expect(rolesOf(handler)).toEqual([RoleCode.JEFE_AREA]);
    }
    expect(rolesOf('weekly')).toBeUndefined();
    expect(Reflect.getMetadata(ROLES_KEY, CapacityWeeklyController)).toEqual([
      RoleCode.JEFE_AREA,
      RoleCode.LIDER_PROCESO,
      RoleCode.INTEGRANTE,
    ]);
  });
});
