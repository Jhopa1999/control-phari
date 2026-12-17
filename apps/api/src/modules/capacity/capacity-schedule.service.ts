import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import { CurrentActor } from '../auth/current-actor';
import { CapacityScopeService } from './capacity-scope.service';
import {
  CapacityExceptionDto,
  CreateCapacityExceptionDto,
  ListCapacityExceptionsDto,
  UpdateCapacityExceptionDto,
} from './dto/capacity-exception.dto';
import {
  ScheduleDayDto,
  ScheduleVersionDto,
  SchedulesResponseDto,
  UpsertWorkScheduleDto,
} from './dto/work-schedule.dto';
import {
  CapacityCalendar,
  PersonInput,
  ScheduleVersionInput,
  netHoursOfDay,
  round2,
  weeklyHoursOf,
} from './weekly/capacity-weekly.calc';
import {
  hhmmToMinutes,
  minutesToHhmm,
  parseIsoDate,
  startOfUtcDay,
  toIsoDate,
} from './weekly/iso-date';

/** `:userId` de la plantilla por defecto en `PUT /capacity/schedules/{userId}`. */
export const DEFAULT_SCHEDULE_ID = 'default';

const DUPLICATE_VERSION =
  'Ya existe un horario que rige desde esa fecha. Elige otra fecha.';

const SCHEDULE_INCLUDE = {
  days: { orderBy: { weekday: 'asc' } },
} as const satisfies Prisma.WorkScheduleInclude;

type ScheduleRow = Prisma.WorkScheduleGetPayload<{ include: typeof SCHEDULE_INCLUDE }>;
type ExceptionRow = Prisma.CapacityExceptionGetPayload<object>;

function toVersionInput(row: ScheduleRow): ScheduleVersionInput {
  return {
    id: row.id,
    userId: row.userId,
    effectiveFrom: row.effectiveFrom,
    useDefault: row.useDefault,
    days: row.days.map((d) => ({
      weekday: d.weekday,
      startMinute: d.startMinute,
      endMinute: d.endMinute,
      breakMinutes: d.breakMinutes,
    })),
  };
}

export function toScheduleVersionDto(version: ScheduleVersionInput): ScheduleVersionDto {
  return {
    id: version.id,
    userId: version.userId,
    effectiveFrom: toIsoDate(version.effectiveFrom),
    useDefault: version.useDefault,
    days: version.days.map((d) => ({
      weekday: d.weekday,
      start: minutesToHhmm(d.startMinute),
      end: minutesToHhmm(d.endMinute),
      breakMinutes: d.breakMinutes,
      netHours: round2(netHoursOfDay(d)),
    })),
    weeklyHours: weeklyHoursOf(version.days),
  };
}

function toExceptionDto(row: ExceptionRow): CapacityExceptionDto {
  return {
    id: row.id,
    userId: row.userId,
    dateFrom: toIsoDate(row.dateFrom),
    dateTo: toIsoDate(row.dateTo),
    workPercent: row.workPercent,
    reason: row.reason,
  };
}

function exceptionSnapshot(row: ExceptionRow): Prisma.InputJsonValue {
  return { ...toExceptionDto(row) };
}

function requireDate(value: string, message: string): Date {
  const date = parseIsoDate(value);
  if (!date) throw new BadRequestException(message);
  return date;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

/**
 * Horarios de trabajo y excepciones de calendario de la capacidad semanal
 * (BL-087). Alcance por persona: `CapacityScopeService.scopedUserIds`.
 * Cada escritura registra su evento de auditoría en la misma transacción.
 */
@Injectable()
export class CapacityScheduleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: CapacityScopeService,
  ) {}

  /**
   * Personas de la capacidad semanal (P4): usuarios activos con al menos un
   * grant activo, intersecados con el alcance del actor.
   */
  async peopleInScope(actor: CurrentActor): Promise<PersonInput[]> {
    const scoped = await this.scope.scopedUserIds(this.prisma, actor);
    const users = await this.prisma.user.findMany({
      where: {
        active: true,
        grants: { some: { active: true } },
        ...(scoped === 'ALL' ? {} : { id: { in: scoped } }),
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return users.map((u) => ({ userId: u.id, userName: u.name }));
  }

  /** Versiones de horario de esas personas y de la plantilla, con sus días. */
  async versionsFor(userIds: ReadonlyArray<string>): Promise<ScheduleVersionInput[]> {
    const rows = await this.prisma.workSchedule.findMany({
      where: { OR: [{ userId: null }, { userId: { in: [...userIds] } }] },
      include: SCHEDULE_INCLUDE,
    });
    return rows.map(toVersionInput);
  }

  async listSchedules(actor: CurrentActor): Promise<SchedulesResponseDto> {
    const people = await this.peopleInScope(actor);
    const versions = await this.versionsFor(people.map((p) => p.userId));
    const calendar = new CapacityCalendar(versions, [], 100);
    const today = startOfUtcDay(new Date());

    const template = versions
      .filter((v) => v.userId === null && v.effectiveFrom.getTime() <= today.getTime())
      .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0];

    return {
      plantilla: template ? toScheduleVersionDto(template) : null,
      personas: people.map((person) => {
        const resolved = calendar.resolve(person.userId, today);
        return {
          userId: person.userId,
          userName: person.userName,
          usaPlantillaPorDefecto: resolved.usesDefault,
          horario: resolved.version ? toScheduleVersionDto(resolved.version) : null,
          horasSemanales: resolved.version ? weeklyHoursOf(resolved.version.days) : 0,
          vigenteDesde: resolved.version ? toIsoDate(resolved.version.effectiveFrom) : null,
        };
      }),
    };
  }

  /** Jefe: cualquier persona activa; líder: solo dentro de su alcance (404 fuera). */
  private async requireSchedulablePerson(
    actor: CurrentActor,
    userId: string,
  ): Promise<void> {
    if (actor.isJefeArea) {
      const user = await this.prisma.user.findFirst({
        where: { id: userId, active: true },
        select: { id: true },
      });
      if (!user) throw new NotFoundException('No se encontró la persona.');
      return;
    }
    const scoped = await this.scope.scopedUserIds(this.prisma, actor);
    if (scoped !== 'ALL' && !scoped.includes(userId)) {
      throw new NotFoundException('La persona está fuera de tu alcance.');
    }
  }

  /** Valida los días y los pasa a minutos (reglas del contrato §7 y UI §16.12). */
  private static toDays(days: ScheduleDayDto[] | undefined) {
    if (!days || days.length === 0) {
      throw new BadRequestException('Marca al menos un día de trabajo.');
    }
    const seen = new Set<number>();
    return days.map((day) => {
      if (seen.has(day.weekday)) {
        throw new BadRequestException('Hay un día de la semana repetido en el horario.');
      }
      seen.add(day.weekday);
      const startMinute = hhmmToMinutes(day.start);
      const endMinute = hhmmToMinutes(day.end);
      if (startMinute >= 24 * 60) {
        throw new BadRequestException('La hora de entrada debe ser anterior a las 24:00.');
      }
      if (endMinute <= startMinute) {
        throw new BadRequestException('La hora de salida debe ser posterior a la de entrada.');
      }
      if (day.breakMinutes >= endMinute - startMinute) {
        throw new BadRequestException('El almuerzo debe ser menor que la jornada.');
      }
      return { weekday: day.weekday, startMinute, endMinute, breakMinutes: day.breakMinutes };
    });
  }

  /**
   * Crea una versión del horario desde `effectiveFrom` (no edita la anterior).
   * `target` = `default` para la plantilla (solo jefe) o el UUID de la persona.
   */
  async upsertSchedule(
    actor: CurrentActor,
    target: string,
    dto: UpsertWorkScheduleDto,
  ): Promise<ScheduleVersionDto> {
    const isTemplate = target === DEFAULT_SCHEDULE_ID;
    if (isTemplate && !actor.isJefeArea) {
      throw new ForbiddenException('Solo el jefe de área puede cambiar la plantilla por defecto.');
    }
    const useDefault = dto.useDefault === true;
    if (isTemplate && useDefault) {
      throw new BadRequestException('La plantilla por defecto no puede remitir a sí misma.');
    }
    const effectiveFrom = requireDate(dto.effectiveFrom, 'La fecha de vigencia no es válida.');
    const days = useDefault ? [] : CapacityScheduleService.toDays(dto.days);
    const userId = isTemplate ? null : target;
    if (userId !== null) {
      await this.requireSchedulablePerson(actor, userId);
    }

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        // Postgres no ve duplicada la plantilla (user_id NULL) en el índice único.
        if (userId === null) {
          const existing = await tx.workSchedule.findFirst({
            where: { userId: null, effectiveFrom },
            select: { id: true },
          });
          if (existing) throw new ConflictException(DUPLICATE_VERSION);
        }
        const row = await tx.workSchedule.create({
          data: {
            userId,
            effectiveFrom,
            useDefault,
            createdByUserId: actor.userId,
            days: { create: days },
          },
          include: SCHEDULE_INCLUDE,
        });
        const dtoOut = toScheduleVersionDto(toVersionInput(row));
        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'CREATE',
          objectType: 'WORK_SCHEDULE',
          objectId: row.id,
          scopeProcessId: null,
          before: null,
          after: {
            userId: dtoOut.userId,
            effectiveFrom: dtoOut.effectiveFrom,
            useDefault: dtoOut.useDefault,
            days: dtoOut.days.map((d) => ({
              weekday: d.weekday,
              start: d.start,
              end: d.end,
              breakMinutes: d.breakMinutes,
            })),
            weeklyHours: dtoOut.weeklyHours,
          },
        });
        return dtoOut;
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(DUPLICATE_VERSION);
      throw error;
    }
  }

  // --- Excepciones globales ----------------------------------------------

  /** Excepciones globales que solapan el rango (inclusive). */
  async listExceptions(query: ListCapacityExceptionsDto): Promise<CapacityExceptionDto[]> {
    const from = requireDate(query.from, 'La fecha «from» no es válida.');
    const to = requireDate(query.to, 'La fecha «to» no es válida.');
    if (to.getTime() < from.getTime()) {
      throw new BadRequestException('La fecha final no puede ser anterior a la inicial.');
    }
    const rows = await this.prisma.capacityException.findMany({
      where: { userId: null, dateFrom: { lte: to }, dateTo: { gte: from } },
      orderBy: [{ dateFrom: 'asc' }, { dateTo: 'asc' }],
    });
    return rows.map(toExceptionDto);
  }

  async createException(
    actor: CurrentActor,
    dto: CreateCapacityExceptionDto,
  ): Promise<CapacityExceptionDto> {
    const dateFrom = requireDate(dto.dateFrom, 'La fecha inicial no es válida.');
    const dateTo = requireDate(dto.dateTo, 'La fecha final no es válida.');
    if (dateTo.getTime() < dateFrom.getTime()) {
      throw new BadRequestException('La fecha final no puede ser anterior a la inicial.');
    }
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.capacityException.create({
        data: {
          userId: null,
          dateFrom,
          dateTo,
          workPercent: dto.workPercent,
          reason: dto.reason.trim(),
          createdByUserId: actor.userId,
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'CREATE',
        objectType: 'CAPACITY_EXCEPTION',
        objectId: created.id,
        scopeProcessId: null,
        before: null,
        after: exceptionSnapshot(created),
      });
      return created;
    });
    return toExceptionDto(row);
  }

  private async requireException(id: string): Promise<ExceptionRow> {
    const row = await this.prisma.capacityException.findFirst({
      where: { id, userId: null },
    });
    if (!row) throw new NotFoundException('No se encontró la excepción.');
    return row;
  }

  async updateException(
    actor: CurrentActor,
    id: string,
    dto: UpdateCapacityExceptionDto,
  ): Promise<CapacityExceptionDto> {
    const existing = await this.requireException(id);
    const dateFrom = dto.dateFrom
      ? requireDate(dto.dateFrom, 'La fecha inicial no es válida.')
      : existing.dateFrom;
    const dateTo = dto.dateTo
      ? requireDate(dto.dateTo, 'La fecha final no es válida.')
      : existing.dateTo;
    if (dateTo.getTime() < dateFrom.getTime()) {
      throw new BadRequestException('La fecha final no puede ser anterior a la inicial.');
    }
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.capacityException.update({
        where: { id },
        data: {
          dateFrom,
          dateTo,
          ...(dto.workPercent !== undefined ? { workPercent: dto.workPercent } : {}),
          ...(dto.reason !== undefined ? { reason: dto.reason.trim() } : {}),
        },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CAPACITY_EXCEPTION',
        objectId: id,
        scopeProcessId: null,
        before: exceptionSnapshot(existing),
        after: exceptionSnapshot(updated),
      });
      return updated;
    });
    return toExceptionDto(row);
  }

  async removeException(actor: CurrentActor, id: string): Promise<void> {
    const existing = await this.requireException(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.capacityException.delete({ where: { id } });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'DELETE',
        objectType: 'CAPACITY_EXCEPTION',
        objectId: id,
        scopeProcessId: null,
        before: exceptionSnapshot(existing),
        after: null,
      });
    });
  }
}
