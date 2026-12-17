import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { CurrentActor } from '../auth/current-actor';
import { PlanStatus } from '../plan/plan-status';
import { TaskStatus } from '../plan/task-status';
import { requestScopeWhere } from '../request/request-scope.service';
import { CapacityParamsService } from './capacity-params.service';
import { DEAD_REQUEST_STATES } from './capacity-rules';
import { CapacityScheduleService } from './capacity-schedule.service';
import {
  DataGapDto,
  WeekCellDto,
  WeeklyDetailQueryDto,
  WeeklyDetailResponseDto,
  WeeklyQueryDto,
  WeeklyResponseDto,
} from './dto/weekly.dto';
import { CapacityParams } from './weekly/capacity-params';
import {
  PersonInput,
  PlanTaskInput,
  WeekCell,
  WeeklyPersonResult,
  computeDataGaps,
  computeWeekly,
} from './weekly/capacity-weekly.calc';
import {
  addDays,
  mondayOf,
  parseIsoDate,
  startOfUtcDay,
  toIsoDate,
} from './weekly/iso-date';

/** Días que se cargan de excepciones tras el fin de la ventana (reparto «fuera de horario»). */
const EXCEPTION_LOOKAHEAD_DAYS = 366;

/** Plan AUTORIZADO en solicitud viva (D2, misma regla D7 del cálculo mensual). */
const LIVE_AUTHORIZED_PLAN = {
  status: PlanStatus.AUTORIZADO,
  request: {
    deletedAt: null,
    operationalState: { notIn: [...DEAD_REQUEST_STATES] },
  },
} satisfies Prisma.PlanWhereInput;

const TASK_SELECT = {
  id: true,
  code: true,
  title: true,
  phaseId: true,
  responsibleUserId: true,
  startDate: true,
  endDate: true,
  estimateHours: true,
  progress: true,
  status: true,
  phase: { select: { plan: { select: { request: { select: { id: true, code: true, title: true } } } } } },
} as const satisfies Prisma.TaskSelect;

type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_SELECT }>;
type WeeklyTask = PlanTaskInput & { row: TaskRow };

function cellDto(cell: WeekCell): WeekCellDto {
  return { ...cell };
}

function dateOrNull(date: Date | null): string | null {
  return date ? toIsoDate(date) : null;
}

/**
 * Capacidad semanal (BL-087): matriz persona por semanas, detalle de una celda
 * y tareas con datos faltantes. Carga con un número fijo de consultas y
 * delega el cálculo en la función pura `computeWeekly`.
 */
@Injectable()
export class CapacityWeeklyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly params: CapacityParamsService,
    private readonly schedules: CapacityScheduleService,
  ) {}

  private static monday(value: string): Date {
    const date = parseIsoDate(value);
    if (!date) throw new BadRequestException('La semana no es una fecha válida.');
    return mondayOf(date);
  }

  /** `me` -> quien consulta. */
  private static resolveUserId(actor: CurrentActor, userId: string): string {
    return userId === 'me' ? actor.userId : userId;
  }

  /** Tareas del plan que pueden pesar en la ventana (o como atrasado). */
  private async loadTasks(userIds: string[], windowEnd: Date): Promise<WeeklyTask[]> {
    if (userIds.length === 0) return [];
    const rows = await this.prisma.task.findMany({
      where: {
        phase: { plan: LIVE_AUTHORIZED_PLAN },
        responsibleUserId: { in: userIds },
        status: { not: TaskStatus.TERMINADA },
        estimateHours: { gt: 0 },
        OR: [
          { startDate: { lte: windowEnd } },
          { startDate: null, endDate: { lte: windowEnd } },
        ],
      },
      select: TASK_SELECT,
    });
    return rows.map((row) => ({
      id: row.id,
      responsibleUserId: row.responsibleUserId,
      startDate: row.startDate,
      endDate: row.endDate,
      estimateHours: row.estimateHours,
      progress: row.progress,
      row,
    }));
  }

  private async compute(
    people: PersonInput[],
    params: CapacityParams,
    weekStart: Date,
    weeks: number,
  ): Promise<{ results: Array<WeeklyPersonResult<WeeklyTask>>; currentMonday: Date }> {
    const now = new Date();
    const today = startOfUtcDay(now);
    const currentMonday = mondayOf(now);
    const windowEnd = addDays(weekStart, weeks * 7 - 1);
    const userIds = people.map((p) => p.userId);

    const [versions, tasks] = await Promise.all([
      this.schedules.versionsFor(userIds),
      this.loadTasks(userIds, windowEnd),
    ]);

    // El reparto necesita las excepciones de todo el rango de cada tarea.
    let from = weekStart;
    let to = windowEnd;
    for (const t of tasks) {
      for (const date of [t.startDate, t.endDate]) {
        if (!date) continue;
        const day = startOfUtcDay(date);
        if (day.getTime() < from.getTime()) from = day;
        if (day.getTime() > to.getTime()) to = day;
      }
    }
    to = addDays(to, EXCEPTION_LOOKAHEAD_DAYS);
    const exceptions = await this.prisma.capacityException.findMany({
      where: {
        OR: [{ userId: null }, { userId: { in: userIds } }],
        dateFrom: { lte: to },
        dateTo: { gte: from },
      },
      select: { userId: true, dateFrom: true, dateTo: true, workPercent: true, reason: true },
    });

    const results = computeWeekly({
      people,
      versions,
      exceptions,
      tasks,
      params,
      currentMonday,
      today,
      weekStart,
      weeks,
    });
    return { results, currentMonday };
  }

  async weekly(actor: CurrentActor, query: WeeklyQueryDto): Promise<WeeklyResponseDto> {
    const params = await this.params.get();
    const weekStart = query.weekStart
      ? CapacityWeeklyService.monday(query.weekStart)
      : mondayOf(new Date());
    const weeks = query.weeks ?? params.semanasVista;

    let people = await this.schedules.peopleInScope(actor);
    if (query.userId !== undefined) {
      const target = CapacityWeeklyService.resolveUserId(actor, query.userId);
      // El filtro solo interseca el alcance: fuera de él, la matriz sale vacía.
      people = people.filter((p) => p.userId === target);
    }

    const { results, currentMonday } = await this.compute(people, params, weekStart, weeks);
    return {
      parametros: params,
      semanaActual: toIsoDate(currentMonday),
      semanas: Array.from({ length: weeks }, (_, i) => {
        const start = addDays(weekStart, i * 7);
        return { weekStart: toIsoDate(start), weekEnd: toIsoDate(addDays(start, 6)) };
      }),
      personas: results.map((r) => ({
        userId: r.userId,
        userName: r.userName,
        usaPlantillaPorDefecto: r.usaPlantillaPorDefecto,
        horasSemanales: r.horasSemanales,
        vigenteDesde: r.vigenteDesde,
        atrasado: r.atrasado,
        celdas: r.semanas.map((w) => cellDto(w.cell)),
      })),
    };
  }

  async detail(
    actor: CurrentActor,
    query: WeeklyDetailQueryDto,
  ): Promise<WeeklyDetailResponseDto> {
    const params = await this.params.get();
    const weekStart = CapacityWeeklyService.monday(query.weekStart);
    const target = CapacityWeeklyService.resolveUserId(actor, query.userId);
    const person = (await this.schedules.peopleInScope(actor)).find(
      (p) => p.userId === target,
    );
    if (!person) throw new NotFoundException('La persona está fuera de tu alcance.');

    const { results } = await this.compute([person], params, weekStart, 1);
    const [result] = results;
    const [week] = result.semanas;
    const tareas = [...week.tareas]
      .sort(
        (a, b) =>
          (a.task.row.startDate?.getTime() ?? 0) - (b.task.row.startDate?.getTime() ?? 0) ||
          a.task.row.code.localeCompare(b.task.row.code),
      )
      .map(({ task, horasEnSemana, horasRestantes, fueraDeHorario }) => {
        const request = task.row.phase.plan.request;
        return {
          id: task.row.id,
          code: task.row.code,
          title: task.row.title,
          requestId: request.id,
          requestCode: request.code,
          requestTitle: request.title,
          phaseId: task.row.phaseId,
          startDate: dateOrNull(task.row.startDate),
          endDate: dateOrNull(task.row.endDate),
          progress: task.row.progress,
          status: task.row.status,
          horasEnSemana,
          horasRestantes,
          fueraDeHorario,
        };
      });

    return {
      userId: result.userId,
      userName: result.userName,
      usaPlantillaPorDefecto: result.usaPlantillaPorDefecto,
      horasSemanales: result.horasSemanales,
      vigenteDesde: result.vigenteDesde,
      celda: cellDto(week.cell),
      dias: week.dias,
      tareas,
    };
  }

  /**
   * Tareas de planes autorizados vivos, no terminadas, sin responsable, sin
   * fechas o sin horas (si no es hito), dentro del alcance de solicitudes.
   */
  async dataGaps(actor: CurrentActor): Promise<DataGapDto[]> {
    const rows = await this.prisma.task.findMany({
      where: {
        phase: { plan: { ...LIVE_AUTHORIZED_PLAN, request: { AND: [LIVE_AUTHORIZED_PLAN.request, requestScopeWhere(actor)] } } },
        status: { not: TaskStatus.TERMINADA },
        OR: [
          { responsibleUserId: null },
          { startDate: null, endDate: null },
          { isMilestone: false, OR: [{ estimateHours: null }, { estimateHours: { lte: 0 } }] },
        ],
      },
      select: {
        id: true,
        code: true,
        title: true,
        phaseId: true,
        responsibleUserId: true,
        startDate: true,
        endDate: true,
        estimateHours: true,
        isMilestone: true,
        responsible: { select: { name: true } },
        phase: { select: { plan: { select: { request: { select: { id: true, code: true, title: true } } } } } },
      },
    });

    return computeDataGaps(rows).map(({ task, motivos }) => {
      const request = task.phase.plan.request;
      return {
        taskId: task.id,
        taskCode: task.code,
        title: task.title,
        requestId: request.id,
        requestCode: request.code,
        requestTitle: request.title,
        phaseId: task.phaseId,
        responsableNombre: task.responsible?.name ?? null,
        motivos,
      };
    });
  }
}
