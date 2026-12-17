import type { UpsertWorkScheduleDay, WorkScheduleVersion } from '@/lib/api-client';
import { addDaysIso, formatHoursNumber, hhmmToMinutes, netHours } from '@/lib/capacity-format';
import { localWeekMondayInputValue } from '@/lib/format';

/** A quién se edita el horario: una persona o la plantilla por defecto (`userId = 'default'`). */
export interface HorarioTarget {
  userId: string;
  personName: string;
  /** Lunes de esta semana (calendario local), calculado al abrir el diálogo. */
  currentMonday: string;
  /** Vigencia propuesta: el lunes de la próxima semana. */
  defaultFrom: string;
}

/** Crea el destino al pulsar «Editar horario»: así las fechas locales se leen en el evento y no al pintar. */
export function newHorarioTarget(userId: string, personName: string): HorarioTarget {
  const currentMonday = localWeekMondayInputValue();
  return { userId, personName, currentMonday, defaultFrom: addDaysIso(currentMonday, 7) };
}

/** Valores de un día en el formulario de horario (todo texto, como lo escribe la persona). */
export interface DayDraft {
  works: boolean;
  start: string;
  end: string;
  breakMinutes: string;
}

/** Día ISO 1 (lunes) a 7 (domingo). */
export type DaysDraft = Record<number, DayDraft>;

export interface DayErrors {
  start?: string;
  end?: string;
  break?: string;
}

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Valores de un día que se marca «Trabaja» cuando no hay nada que restaurar. */
export const DEFAULT_DAY: DayDraft = { works: true, start: '07:30', end: '17:00', breakMinutes: '60' };

const EMPTY_DAY: DayDraft = { works: false, start: '', end: '', breakMinutes: '' };

/** Días del formulario a partir de una versión de horario (lo que no trae es un día sin trabajo). */
export function draftFromVersion(version: WorkScheduleVersion | null): DaysDraft {
  const draft: DaysDraft = {};
  for (const weekday of WEEKDAYS) {
    const day = version?.days.find((d) => d.weekday === weekday);
    draft[weekday] = day
      ? {
          works: true,
          start: day.start,
          end: day.end,
          breakMinutes: String(day.breakMinutes),
        }
      : { ...EMPTY_DAY };
  }
  return draft;
}

/** Horario propuesto cuando no hay ninguno: lunes a viernes de 7:30 a 17:00 con 60 min de almuerzo. */
export function prefilledDays(): DaysDraft {
  const draft = draftFromVersion(null);
  for (const weekday of [1, 2, 3, 4, 5]) draft[weekday] = { ...DEFAULT_DAY };
  return draft;
}

function parseBreak(value: string): number | null {
  const text = value.trim();
  return /^\d+$/.test(text) ? Number(text) : null;
}

/** Horas netas de un día del formulario; null si la fila no es válida. */
export function dayNetHours(day: DayDraft): number | null {
  if (!day.works) return null;
  const minutes = parseBreak(day.breakMinutes);
  if (minutes === null) return null;
  return netHours(day.start, day.end, minutes);
}

export interface ScheduleValidation {
  errors: Record<number, DayErrors>;
  /** Mensaje de la tabla (ningún día de trabajo). */
  tableError: string | null;
  /** Día del primer campo inválido, en orden del formulario. */
  firstInvalid: { weekday: number; field: 'start' | 'end' | 'break' } | null;
  /** Suma de las horas netas de las filas válidas. */
  total: number;
  /** Hay filas de trabajo con errores. */
  hasErrors: boolean;
}

/** Reglas del formulario de horario (UI §8.2). La API repite las mismas al guardar. */
export function validateDays(days: DaysDraft): ScheduleValidation {
  const errors: Record<number, DayErrors> = {};
  let firstInvalid: ScheduleValidation['firstInvalid'] = null;
  let total = 0;
  let hasErrors = false;
  let anyWorks = false;
  const mark = (weekday: number, field: 'start' | 'end' | 'break', message: string): void => {
    errors[weekday] = { ...errors[weekday], [field]: message };
    hasErrors = true;
    firstInvalid ??= { weekday, field };
  };
  for (const weekday of WEEKDAYS) {
    const day = days[weekday];
    if (!day.works) continue;
    anyWorks = true;
    const from = day.start ? hhmmToMinutes(day.start) : null;
    const to = day.end ? hhmmToMinutes(day.end) : null;
    if (!day.start || from === null) mark(weekday, 'start', 'Indica la hora de entrada.');
    if (!day.end || to === null) mark(weekday, 'end', 'Indica la hora de salida.');
    if (from !== null && to !== null && to <= from) {
      mark(weekday, 'end', 'La hora de salida debe ser posterior a la de entrada.');
    }
    const minutes = parseBreak(day.breakMinutes);
    if (minutes === null) {
      mark(weekday, 'break', 'El almuerzo debe ser un número entero de minutos, de 0 en adelante.');
    } else if (from !== null && to !== null && to > from && minutes >= to - from) {
      mark(
        weekday,
        'break',
        `El almuerzo debe ser menor que la jornada de ${formatHoursNumber((to - from) / 60)} h.`,
      );
    }
    const net = dayNetHours(day);
    if (net !== null) total += net;
  }
  return {
    errors,
    tableError: anyWorks ? null : 'Marca al menos un día de trabajo.',
    firstInvalid,
    total,
    hasErrors,
  };
}

/** Días que se envían a la API: solo los que trabajan. */
export function toUpsertDays(days: DaysDraft): UpsertWorkScheduleDay[] {
  return WEEKDAYS.filter((weekday) => days[weekday].works).map((weekday) => ({
    weekday,
    start: days[weekday].start,
    end: days[weekday].end,
    breakMinutes: Number(days[weekday].breakMinutes.trim()),
  }));
}
