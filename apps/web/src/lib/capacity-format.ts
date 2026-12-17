/**
 * Presentación de la capacidad semanal (BL-087): etiquetas de semana, resumen
 * del horario y formato de utilización. Solo presenta lo que entrega la API: no
 * calcula utilización, estados ni umbrales.
 *
 * Módulo puro: sin importaciones del alias `@/` ni de ./api-client, para poder
 * cargarlo en Node.
 */

const NBSP = '\u00a0';

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const WEEKDAYS_LONG = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** ¿Es una fecha de calendario válida con formato AAAA-MM-DD? */
export function isIsoDate(value: string | null | undefined): value is string {
  if (!value) return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return toIsoDate(date) === value;
}

function toDate(iso: string): Date {
  const match = ISO_DATE.exec(iso);
  if (!match) return new Date(Number.NaN);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function toIsoDate(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Suma días a una fecha AAAA-MM-DD (aritmética en UTC, sin zonas horarias). */
export function addDaysIso(iso: string, days: number): string {
  return toIsoDate(new Date(toDate(iso).getTime() + days * DAY_MS));
}

/** Día ISO de la semana: 1 = lunes … 7 = domingo. */
export function isoWeekday(iso: string): number {
  const day = toDate(iso).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Lunes de la semana de una fecha. */
export function mondayOfIso(iso: string): string {
  return addDaysIso(iso, 1 - isoWeekday(iso));
}

/** Días entre dos fechas AAAA-MM-DD (b − a). */
export function diffDaysIso(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY_MS);
}

function parts(iso: string): { day: number; month: number; year: number } {
  const date = toDate(iso);
  return { day: date.getUTCDate(), month: date.getUTCMonth(), year: date.getUTCFullYear() };
}

function monthWithDot(month: number): string {
  const short = MONTHS_SHORT[month];
  return short === 'may' ? short : `${short}.`;
}

/** «14–20 dic» o «28 dic–3 ene» (columna de la matriz). */
export function weekRangeShort(weekStart: string): string {
  const a = parts(weekStart);
  const b = parts(addDaysIso(weekStart, 6));
  if (a.month === b.month) return `${a.day}\u2013${b.day} ${MONTHS_SHORT[a.month]}`;
  return `${a.day} ${MONTHS_SHORT[a.month]}\u2013${b.day} ${MONTHS_SHORT[b.month]}`;
}

/** «Semana del 14 al 20 de dic. de 2026» (selector de semana). */
export function weekLabelLong(weekStart: string): string {
  const a = parts(weekStart);
  const b = parts(addDaysIso(weekStart, 6));
  const from = a.month === b.month ? `${a.day}` : `${a.day} de ${monthWithDot(a.month)}`;
  return `Semana del ${from} al ${b.day} de ${monthWithDot(b.month)} de ${b.year}`;
}

/** «semana del 21 al 27 de diciembre» / «semana del 28 de diciembre al 3 de enero» (lectores de pantalla). */
export function weekLabelSpoken(weekStart: string): string {
  const a = parts(weekStart);
  const b = parts(addDaysIso(weekStart, 6));
  const from = a.month === b.month ? `${a.day}` : `${a.day} de ${MONTHS_LONG[a.month]}`;
  return `semana del ${from} al ${b.day} de ${MONTHS_LONG[b.month]}`;
}

/** «Semana del 21 al 27 de diciembre de 2026» (cabecera del detalle). */
export function weekLabelFull(weekStart: string): string {
  const b = parts(addDaysIso(weekStart, 6));
  const spoken = weekLabelSpoken(weekStart);
  return `${spoken.charAt(0).toUpperCase()}${spoken.slice(1)} de ${b.year}`;
}

/** «28 de diciembre de 2026». */
export function formatLongDate(iso: string): string {
  const { day, month, year } = parts(iso);
  return `${day} de ${MONTHS_LONG[month]} de ${year}`;
}

/** «21 dic 2026». */
export function formatShortDate(iso: string): string {
  const { day, month, year } = parts(iso);
  return `${day} ${MONTHS_SHORT[month]}${NBSP}${year}`;
}

/** «Lun 21 dic». */
export function formatDayLabel(iso: string): string {
  const { day, month } = parts(iso);
  return `${WEEKDAYS_SHORT[isoWeekday(iso) - 1]} ${day} ${MONTHS_SHORT[month]}`;
}

/** Nombre completo del día ISO (1 = «Lunes»). */
export function weekdayName(weekday: number): string {
  return WEEKDAYS_LONG[weekday - 1] ?? '';
}

/** Nombre del día en minúsculas con artículo para etiquetas («del lunes»). */
export function weekdayLower(weekday: number): string {
  return weekdayName(weekday).toLowerCase();
}

/** Fechas de una tarea: «21–23 dic», «24 dic», «hasta el 24 dic» o «desde el 21 dic». */
export function formatTaskDates(start: string | null, end: string | null): string {
  if (start && end) {
    if (start === end) {
      const { day, month } = parts(start);
      return `${day} ${MONTHS_SHORT[month]}`;
    }
    return weekdayRange(start, end);
  }
  if (end) {
    const { day, month } = parts(end);
    return `hasta el ${day} ${MONTHS_SHORT[month]}`;
  }
  if (start) {
    const { day, month } = parts(start);
    return `desde el ${day} ${MONTHS_SHORT[month]}`;
  }
  return '—';
}

function weekdayRange(start: string, end: string): string {
  const a = parts(start);
  const b = parts(end);
  if (a.month === b.month && a.year === b.year) {
    return `${a.day}\u2013${b.day} ${MONTHS_SHORT[a.month]}`;
  }
  return `${a.day} ${MONTHS_SHORT[a.month]}\u2013${b.day} ${MONTHS_SHORT[b.month]}`;
}

const NUMBER_2 = new Intl.NumberFormat('es', { maximumFractionDigits: 2 });
const NUMBER_1 = new Intl.NumberFormat('es', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Horas con hasta dos decimales y coma decimal, sin unidad («29,75»). */
export function formatHoursNumber(n: number): string {
  const text = NUMBER_2.format(Math.abs(n));
  return n < 0 && text !== '0' ? `\u2212${text}` : text;
}

/** Horas con unidad y espacio duro: «29,75 h». */
export function formatHoursUnit(n: number): string {
  return `${formatHoursNumber(n)}${NBSP}h`;
}

/** «2 días sobre capacidad» / «1 día sobre capacidad». */
export function formatOverDays(n: number): string {
  return `${n} ${n === 1 ? 'día sobre capacidad' : 'días sobre capacidad'}`;
}

export interface UtilizationThresholds {
  umbralHolgura: number;
  umbralLimite: number;
}

/**
 * «118 %» o, solo si el entero contradice el estado que decidió la API, un
 * decimal («100,4 %»). Nunca recalcula el estado. `null` da «—».
 */
export function formatUtilization(
  value: number | null,
  estado: string | null,
  thresholds?: UtilizationThresholds,
): string {
  if (value === null) return '\u2014';
  const rounded = Math.round(value);
  let contradicts = false;
  if (estado === 'SOBRECARGA') contradicts = rounded <= 100;
  else if (estado === 'EN_LIMITE') {
    contradicts = rounded > 100 || (thresholds !== undefined && rounded < thresholds.umbralLimite);
  } else if (estado === 'NORMAL' && thresholds) {
    contradicts = rounded <= thresholds.umbralHolgura || rounded >= thresholds.umbralLimite;
  } else if (estado === 'HOLGURA' && thresholds) {
    contradicts = rounded > thresholds.umbralHolgura;
  }
  const text = contradicts ? NUMBER_1.format(value) : String(rounded);
  return `${text}${NBSP}%`;
}

/** «07:30» → minutos desde la medianoche; null si no es una hora válida. */
export function hhmmToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes > 0)) return null;
  return hours * 60 + minutes;
}

/** «7:30» (sin cero a la izquierda en la hora). */
export function formatClock(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  return `${Number(match[1])}:${match[2]}`;
}

/** Horas netas = salida − entrada − almuerzo; null si la fila no es válida. */
export function netHours(start: string, end: string, breakMinutes: number): number | null {
  const from = hhmmToMinutes(start);
  const to = hhmmToMinutes(end);
  if (from === null || to === null || to <= from) return null;
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes >= to - from) return null;
  return (to - from - breakMinutes) / 60;
}

export interface ScheduleDayLike {
  weekday: number;
  start: string;
  end: string;
}

/**
 * Agrupa los días consecutivos con el mismo horario:
 * «Lun–Jue 7:30–17:00 · Vie 7:30–16:30». Solo presentación.
 */
export function formatScheduleSummary(days: readonly ScheduleDayLike[]): string {
  const sorted = [...days].sort((a, b) => a.weekday - b.weekday);
  const groups: Array<{ from: number; to: number; start: string; end: string }> = [];
  for (const day of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.to === day.weekday - 1 && last.start === day.start && last.end === day.end) {
      last.to = day.weekday;
    } else {
      groups.push({ from: day.weekday, to: day.weekday, start: day.start, end: day.end });
    }
  }
  return groups
    .map((g) => {
      const label =
        g.from === g.to
          ? WEEKDAYS_SHORT[g.from - 1]
          : `${WEEKDAYS_SHORT[g.from - 1]}\u2013${WEEKDAYS_SHORT[g.to - 1]}`;
      return `${label} ${formatClock(g.start)}\u2013${formatClock(g.end)}`;
    })
    .join(' \u00b7 ');
}

/** Lista corta de nombres: «Ana, Luis, Eva y 2 más». */
export function formatShortList(names: readonly string[], max = 3): string {
  if (names.length <= max) {
    if (names.length <= 1) return names.join('');
    return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  }
  return `${names.slice(0, max).join(', ')} y ${names.length - max} más`;
}
