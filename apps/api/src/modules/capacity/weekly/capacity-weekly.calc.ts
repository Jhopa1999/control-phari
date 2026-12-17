/**
 * Cálculo de la capacidad semanal (BL-087, contrato §6). Funciones puras, sin
 * Prisma ni Nest: reciben horarios, excepciones, tareas ya filtradas (plan
 * AUTORIZADO, solicitud viva, no terminada, responsable en alcance) y
 * parámetros, y devuelven capacidad, planificado, utilización y estado.
 *
 * Reglas:
 * - Capacidad del día = horas netas del horario vigente ese día
 *   × workPercent de la excepción (la menor si hay varias) / 100
 *   × FACTOR_DEDICACION / 100.
 * - Horas restantes = estimateHours × (100 − avance) / 100, con un decimal.
 * - Reparto: entre los días de [inicio, fin] con capacidad > 0, en proporción
 *   a la capacidad de cada día. Sin ninguno, todo al primer día con capacidad
 *   desde el inicio (`fueraDeHorario`).
 * - Atrasado: fin anterior al lunes de la semana actual; no suma a ninguna semana.
 */
import { CapacityParams } from './capacity-params';
import { addDays, isoWeekday, startOfUtcDay, toIsoDate } from './iso-date';

export type WeekState =
  | 'HOLGURA'
  | 'NORMAL'
  | 'EN_LIMITE'
  | 'SOBRECARGA'
  | 'SIN_CAPACIDAD';

export const WEEK_STATES: readonly WeekState[] = [
  'HOLGURA',
  'NORMAL',
  'EN_LIMITE',
  'SOBRECARGA',
  'SIN_CAPACIDAD',
];

export type DataGapReason = 'SIN_RESPONSABLE' | 'SIN_FECHAS' | 'SIN_HORAS';

export const DATA_GAP_REASONS: readonly DataGapReason[] = [
  'SIN_RESPONSABLE',
  'SIN_FECHAS',
  'SIN_HORAS',
];

export interface ScheduleDayInput {
  weekday: number;
  startMinute: number;
  endMinute: number;
  breakMinutes: number;
}

export interface ScheduleVersionInput {
  id: string;
  /** `null` = plantilla por defecto. */
  userId: string | null;
  effectiveFrom: Date;
  /** La persona usa la plantilla desde esta fecha (versión sin días). */
  useDefault: boolean;
  days: ScheduleDayInput[];
}

export interface ExceptionInput {
  /** `null` = global (festivo o medio día). */
  userId: string | null;
  dateFrom: Date;
  dateTo: Date;
  workPercent: number;
  reason: string;
}

export interface PlanTaskInput {
  id: string;
  responsibleUserId: string | null;
  startDate: Date | null;
  endDate: Date | null;
  estimateHours: number | null;
  progress: number;
}

export interface PersonInput {
  userId: string;
  userName: string;
}

/** Holgura numérica para comparar sumas de fracciones. */
const EPSILON = 1e-9;
/** Días que se buscan hacia delante cuando el rango de la tarea no tiene jornada. */
const FALLBACK_SEARCH_DAYS = 366;

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Horas netas de un día del horario: jornada bruta menos almuerzo. */
export function netHoursOfDay(day: ScheduleDayInput): number {
  return (day.endMinute - day.startMinute - day.breakMinutes) / 60;
}

/** Total semanal de un horario (sin excepciones ni factor). */
export function weeklyHoursOf(days: ReadonlyArray<ScheduleDayInput>): number {
  return round2(days.reduce((sum, day) => sum + netHoursOfDay(day), 0));
}

/** Horario que rige una fecha para una persona. */
export interface ResolvedSchedule {
  version: ScheduleVersionInput | null;
  /** La fecha usa la plantilla (sin horario propio o con `useDefault`). */
  usesDefault: boolean;
}

/**
 * Calendario de capacidad: resuelve horario vigente, excepción y capacidad de
 * cada persona y día.
 */
export class CapacityCalendar {
  private readonly byUser = new Map<string, ScheduleVersionInput[]>();
  private readonly defaults: ScheduleVersionInput[];

  constructor(
    versions: ReadonlyArray<ScheduleVersionInput>,
    private readonly exceptions: ReadonlyArray<ExceptionInput>,
    private readonly factorDedicacion: number,
  ) {
    const desc = (a: ScheduleVersionInput, b: ScheduleVersionInput) =>
      b.effectiveFrom.getTime() - a.effectiveFrom.getTime();
    this.defaults = versions.filter((v) => v.userId === null).sort(desc);
    for (const version of versions) {
      if (version.userId === null) continue;
      const list = this.byUser.get(version.userId) ?? [];
      list.push(version);
      this.byUser.set(version.userId, list);
    }
    for (const list of this.byUser.values()) list.sort(desc);
  }

  /** Versión con `effectiveFrom` más reciente que no supere la fecha. */
  private static latest(
    list: ReadonlyArray<ScheduleVersionInput> | undefined,
    date: Date,
  ): ScheduleVersionInput | null {
    if (!list) return null;
    return list.find((v) => v.effectiveFrom.getTime() <= date.getTime()) ?? null;
  }

  resolve(userId: string, date: Date): ResolvedSchedule {
    const own = CapacityCalendar.latest(this.byUser.get(userId), date);
    if (own && !own.useDefault) {
      return { version: own, usesDefault: false };
    }
    return {
      version: CapacityCalendar.latest(this.defaults, date),
      usesDefault: true,
    };
  }

  /** Horas netas del horario vigente ese día (sin excepción ni factor). */
  baseHours(userId: string, date: Date): number {
    const { version } = this.resolve(userId, date);
    if (!version) return 0;
    const weekday = isoWeekday(date);
    const day = version.days.find((d) => d.weekday === weekday);
    return day ? netHoursOfDay(day) : 0;
  }

  /** Excepción que aplica (global o propia); con varias, la de menor porcentaje. */
  exception(userId: string, date: Date): ExceptionInput | null {
    const t = date.getTime();
    let found: ExceptionInput | null = null;
    for (const ex of this.exceptions) {
      if (ex.userId !== null && ex.userId !== userId) continue;
      if (ex.dateFrom.getTime() > t || ex.dateTo.getTime() < t) continue;
      if (!found || ex.workPercent < found.workPercent) found = ex;
    }
    return found;
  }

  capacity(userId: string, date: Date): number {
    const base = this.baseHours(userId, date);
    if (base <= 0) return 0;
    const percent = this.exception(userId, date)?.workPercent ?? 100;
    return (base * percent * this.factorDedicacion) / 10000;
  }
}

/** Horas restantes de la tarea (D3), con un decimal. */
export function remainingHours(task: PlanTaskInput): number {
  const estimate = task.estimateHours ?? 0;
  if (estimate <= 0) return 0;
  const progress = Math.min(100, Math.max(0, task.progress));
  return round1((estimate * (100 - progress)) / 100);
}

/** Primer y último día de la tarea (si falta uno, se usa el otro). */
function taskRange(task: PlanTaskInput): { s: Date; e: Date } | null {
  const rawStart = task.startDate ?? task.endDate;
  const rawEnd = task.endDate ?? task.startDate;
  if (!rawStart || !rawEnd) return null;
  const s = startOfUtcDay(rawStart);
  const e = startOfUtcDay(rawEnd);
  return e.getTime() < s.getTime() ? { s, e: s } : { s, e };
}

/** Atrasado: fin (o inicio si falta) anterior al lunes de la semana actual. */
export function isOverdue(task: PlanTaskInput, currentMonday: Date): boolean {
  const range = taskRange(task);
  return range !== null && range.e.getTime() < currentMonday.getTime();
}

export interface TaskDistribution {
  /** Horas por día (`YYYY-MM-DD`), sin redondear. */
  byDay: Map<string, number>;
  fueraDeHorario: boolean;
  horasRestantes: number;
}

/** Reparte las horas restantes de la tarea por día (contrato §6). */
export function distributeTask(
  calendar: CapacityCalendar,
  task: PlanTaskInput,
): TaskDistribution | null {
  const range = taskRange(task);
  const hours = remainingHours(task);
  if (!range || hours <= 0 || task.responsibleUserId === null) return null;
  const userId = task.responsibleUserId;

  const days: Array<{ key: string; cap: number }> = [];
  let total = 0;
  for (let d = range.s; d.getTime() <= range.e.getTime(); d = addDays(d, 1)) {
    const cap = calendar.capacity(userId, d);
    if (cap > 0) {
      days.push({ key: toIsoDate(d), cap });
      total += cap;
    }
  }

  const byDay = new Map<string, number>();
  if (total > 0) {
    for (const day of days) {
      byDay.set(day.key, (hours * day.cap) / total);
    }
    return { byDay, fueraDeHorario: false, horasRestantes: hours };
  }

  // Sin jornada en el rango: al primer día con capacidad desde el inicio; si no
  // hay ninguno en un año, al día de inicio (la semana queda SIN_CAPACIDAD).
  let target = range.s;
  for (let i = 0; i <= FALLBACK_SEARCH_DAYS; i += 1) {
    const d = addDays(range.s, i);
    if (calendar.capacity(userId, d) > 0) {
      target = d;
      break;
    }
  }
  byDay.set(toIsoDate(target), hours);
  return { byDay, fueraDeHorario: true, horasRestantes: hours };
}

/** Utilización y estado de una semana (P8 y UI §16.2). */
export function weekState(
  capacidad: number,
  planificado: number,
  params: Pick<CapacityParams, 'umbralHolgura' | 'umbralLimite'>,
): { utilizacion: number | null; estado: WeekState | null } {
  if (capacidad <= EPSILON) {
    return planificado > EPSILON
      ? { utilizacion: null, estado: 'SIN_CAPACIDAD' }
      : { utilizacion: null, estado: null };
  }
  const raw = (planificado / capacidad) * 100;
  let estado: WeekState;
  if (raw <= params.umbralHolgura) estado = 'HOLGURA';
  else if (raw < params.umbralLimite) estado = 'NORMAL';
  else if (raw <= 100) estado = 'EN_LIMITE';
  else estado = 'SOBRECARGA';
  return { utilizacion: round1(raw), estado };
}

export interface WeekCell {
  weekStart: string;
  weekEnd: string;
  capacidad: number;
  planificado: number;
  utilizacion: number | null;
  estado: WeekState | null;
  diasSobreCapacidad: number;
  semanaTieneExcepcion: boolean;
}

export interface WeekDay {
  fecha: string;
  capacidad: number;
  planificado: number;
  sobreCapacidad: boolean;
  laborable: boolean;
  excepcion: { motivo: string; workPercent: number } | null;
}

export interface WeekTask<T extends PlanTaskInput> {
  task: T;
  horasEnSemana: number;
  horasRestantes: number;
  fueraDeHorario: boolean;
}

export interface PersonWeek<T extends PlanTaskInput> {
  cell: WeekCell;
  dias: WeekDay[];
  tareas: Array<WeekTask<T>>;
}

interface Distributed<T extends PlanTaskInput> {
  task: T;
  dist: TaskDistribution;
}

function buildPersonWeek<T extends PlanTaskInput>(
  calendar: CapacityCalendar,
  userId: string,
  weekStart: Date,
  distributed: ReadonlyArray<Distributed<T>>,
  params: CapacityParams,
): PersonWeek<T> {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const keys = dates.map(toIsoDate);

  const plannedByDay = new Map<string, number>();
  const tareas: Array<WeekTask<T>> = [];
  for (const { task, dist } of distributed) {
    let inWeek = 0;
    for (const key of keys) {
      const h = dist.byDay.get(key);
      if (h === undefined) continue;
      inWeek += h;
      plannedByDay.set(key, (plannedByDay.get(key) ?? 0) + h);
    }
    if (inWeek > EPSILON) {
      tareas.push({
        task,
        horasEnSemana: round2(inWeek),
        horasRestantes: dist.horasRestantes,
        fueraDeHorario: dist.fueraDeHorario,
      });
    }
  }

  let capacidad = 0;
  let diasSobreCapacidad = 0;
  let semanaTieneExcepcion = false;
  const dias: WeekDay[] = dates.map((date, i) => {
    const cap = calendar.capacity(userId, date);
    const planned = plannedByDay.get(keys[i]) ?? 0;
    const ex = calendar.exception(userId, date);
    const over = planned > cap + EPSILON;
    capacidad += cap;
    if (over) diasSobreCapacidad += 1;
    if (ex) semanaTieneExcepcion = true;
    return {
      fecha: keys[i],
      capacidad: round2(cap),
      planificado: round2(planned),
      sobreCapacidad: over,
      laborable: calendar.baseHours(userId, date) > 0,
      excepcion: ex ? { motivo: ex.reason, workPercent: ex.workPercent } : null,
    };
  });

  // P7: la celda suma los `horasEnSemana` ya redondeados, para que el detalle
  // sume exactamente lo mismo que la celda.
  const planificado = round2(tareas.reduce((sum, t) => sum + t.horasEnSemana, 0));
  const { utilizacion, estado } = weekState(capacidad, planificado, params);

  return {
    cell: {
      weekStart: keys[0],
      weekEnd: keys[6],
      capacidad: round2(capacidad),
      planificado,
      utilizacion,
      estado,
      diasSobreCapacidad,
      semanaTieneExcepcion,
    },
    dias,
    tareas,
  };
}

export interface WeeklyInput<T extends PlanTaskInput> {
  people: ReadonlyArray<PersonInput>;
  versions: ReadonlyArray<ScheduleVersionInput>;
  exceptions: ReadonlyArray<ExceptionInput>;
  tasks: ReadonlyArray<T>;
  params: CapacityParams;
  /** Lunes de la semana actual (frontera del atrasado). */
  currentMonday: Date;
  /** Fecha de referencia para el horario vigente de la fila. */
  today: Date;
  /** Lunes de la primera semana pedida. */
  weekStart: Date;
  weeks: number;
}

export interface WeeklyPersonResult<T extends PlanTaskInput> {
  userId: string;
  userName: string;
  usaPlantillaPorDefecto: boolean;
  horasSemanales: number;
  vigenteDesde: string | null;
  atrasado: { horas: number; tareas: number };
  semanas: Array<PersonWeek<T>>;
}

/** Matriz persona por semanas (contrato §6, plan P5 a P8). */
export function computeWeekly<T extends PlanTaskInput>(
  input: WeeklyInput<T>,
): Array<WeeklyPersonResult<T>> {
  const calendar = new CapacityCalendar(
    input.versions,
    input.exceptions,
    input.params.factorDedicacion,
  );

  return input.people.map((person) => {
    const own = input.tasks.filter((t) => t.responsibleUserId === person.userId);
    let atrasadoHoras = 0;
    let atrasadoTareas = 0;
    const distributed: Array<Distributed<T>> = [];
    for (const task of own) {
      if (isOverdue(task, input.currentMonday)) {
        const h = remainingHours(task);
        if (h > 0) {
          atrasadoHoras += h;
          atrasadoTareas += 1;
        }
        continue;
      }
      const dist = distributeTask(calendar, task);
      if (dist) distributed.push({ task, dist });
    }

    const resolved = calendar.resolve(person.userId, input.today);
    const semanas = Array.from({ length: input.weeks }, (_, i) =>
      buildPersonWeek(
        calendar,
        person.userId,
        addDays(input.weekStart, i * 7),
        distributed,
        input.params,
      ),
    );

    return {
      userId: person.userId,
      userName: person.userName,
      usaPlantillaPorDefecto: resolved.usesDefault,
      horasSemanales: resolved.version
        ? weeklyHoursOf(resolved.version.days)
        : 0,
      vigenteDesde: resolved.version
        ? toIsoDate(resolved.version.effectiveFrom)
        : null,
      atrasado: { horas: round1(atrasadoHoras), tareas: atrasadoTareas },
      semanas,
    };
  });
}

export interface DataGapTaskInput {
  code: string;
  responsibleUserId: string | null;
  startDate: Date | null;
  endDate: Date | null;
  estimateHours: number | null;
  isMilestone: boolean;
}

/** Motivos de datos faltantes de una tarea (un hito sin horas no falta). */
export function dataGapReasons(task: DataGapTaskInput): DataGapReason[] {
  const reasons: DataGapReason[] = [];
  if (task.responsibleUserId === null) reasons.push('SIN_RESPONSABLE');
  if (task.startDate === null && task.endDate === null) reasons.push('SIN_FECHAS');
  if (!task.isMilestone && (task.estimateHours ?? 0) <= 0) reasons.push('SIN_HORAS');
  return reasons;
}

/**
 * Tareas con datos faltantes y sus motivos, ordenadas como pide la UI §6.3:
 * primero «sin responsable», luego «sin fechas», luego «sin horas»; empates por
 * código.
 */
export function computeDataGaps<T extends DataGapTaskInput>(
  tasks: ReadonlyArray<T>,
): Array<{ task: T; motivos: DataGapReason[] }> {
  const rank = (reasons: DataGapReason[]) =>
    Math.min(...reasons.map((r) => DATA_GAP_REASONS.indexOf(r)));
  return tasks
    .map((task) => ({ task, motivos: dataGapReasons(task) }))
    .filter((row) => row.motivos.length > 0)
    .sort(
      (a, b) =>
        rank(a.motivos) - rank(b.motivos) ||
        a.task.code.localeCompare(b.task.code),
    );
}
