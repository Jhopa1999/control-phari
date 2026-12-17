/**
 * Fechas de calendario de la capacidad semanal (BL-087), siempre en UTC: las
 * fechas de tarea llegan a medianoche UTC y las columnas `@db.Date` se leen
 * como medianoche UTC. Una «fecha» aquí es un `Date` a las 00:00 UTC.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` válido -> medianoche UTC; `null` si no es una fecha real. */
export function parseIsoDate(value: string): Date | null {
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return toIsoDate(date) === value ? date : null;
}

/** Fecha -> `YYYY-MM-DD` (UTC). */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Recorta un instante a la medianoche UTC de su día. */
export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Día ISO de la semana: 1 = lunes … 7 = domingo. */
export function isoWeekday(date: Date): number {
  const day = date.getUTCDay();
  return day === 0 ? 7 : day;
}

/** Lunes (00:00 UTC) de la semana de la fecha. */
export function mondayOf(date: Date): Date {
  const day = startOfUtcDay(date);
  return addDays(day, 1 - isoWeekday(day));
}

/** `HH:mm` (00:00 a 24:00) -> minutos desde medianoche. */
export function hhmmToMinutes(value: string): number {
  const [h, m] = value.split(':');
  return Number(h) * 60 + Number(m);
}

/** Minutos desde medianoche -> `HH:mm`. */
export function minutesToHhmm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
