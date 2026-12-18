import { formatDate } from './format';
import type { ProjectNote, ProjectNoteType, RestrictionPeriod, TimelineItem } from './bitacora';

/**
 * Solo presentación de la bitácora: duraciones, etiquetas y textos. Ninguna
 * regla de negocio vive aquí (permisos, ventana de edición y periodos los
 * resuelve la API).
 */

/**
 * Referencia de presentación (el defecto del parámetro NOTA_MAX_CARACTERES): solo orienta con el contador y
 * el aviso. Nunca bloquea el envío: el límite vigente lo decide el servidor, que responde 400 con su mensaje.
 */
export const NOTE_MAX_CHARS_DEFAULT = 4000;
export const CLOSING_NOTE_MAX_CHARS = 2000;

/** Duración de una restricción: la API entrega días con un decimal; aquí solo se redondea. */
export function formatRestrictionDays(days: number): string {
  if (days < 1) return 'Menos de 1 día';
  if (days < 1.5) return '1 día';
  return `${Math.round(days)} días`;
}

export const NOTE_TYPE_LABEL: Record<ProjectNoteType, string> = {
  RESTRICCION: 'Seguimiento de la restricción',
  COMENTARIO: 'Comentario',
  DECISION: 'Decisión',
  AVANCE: 'Avance',
};

/** Tipos que la persona puede elegir al escribir, en el orden de la especificación. */
export const NOTE_TYPE_ORDER: readonly ProjectNoteType[] = ['RESTRICCION', 'COMENTARIO', 'DECISION', 'AVANCE'];

/** Día corto con año: «3 dic 2026». */
function shortDate(iso: string): string {
  return formatDate(iso);
}

/** Rango de un periodo: «9 nov → 13 nov 2026» o «Desde 3 dic 2026» si sigue abierto. */
export function periodRangeLabel(period: Pick<RestrictionPeriod, 'startedAt' | 'endedAt'>): string {
  if (!period.endedAt) return `Desde ${shortDate(period.startedAt)}`;
  return `${shortDate(period.startedAt)} → ${shortDate(period.endedAt)}`;
}

/** Texto accesible completo de un periodo cerrado. */
export function periodAriaLabel(period: RestrictionPeriod): string {
  const days = formatRestrictionDays(period.durationDays);
  if (!period.endedAt) return `Restricción abierta desde el ${shortDate(period.startedAt)}, ${days}`;
  return `Restricción del ${shortDate(period.startedAt)} al ${shortDate(period.endedAt)}, ${days}`;
}

/** «Restricción del 3 dic 2026» (abierta) o «Restricción del 9 nov al 13 nov 2026» (cerrada). */
export function notePeriodLabel(period: Pick<RestrictionPeriod, 'startedAt' | 'endedAt'>): string {
  if (!period.endedAt) return `Restricción del ${shortDate(period.startedAt)}`;
  return `Restricción del ${shortDate(period.startedAt)} al ${shortDate(period.endedAt)}`;
}

/** «3 notas de seguimiento · última el 16 dic» (o el texto de cero notas). */
export function followUpSummary(count: number, lastNoteAt: string | null): string {
  if (count === 0) return 'Aún sin notas de seguimiento.';
  const base = count === 1 ? '1 nota de seguimiento' : `${count} notas de seguimiento`;
  if (!lastNoteAt) return base;
  const last = new Date(lastNoteAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');
  return `${base} · última el ${last}`;
}

/** Cuántas notas vivas hay en las entradas cargadas (raíces y respuestas, sin las citas de otros objetos). */
export function countLiveNotes(items: TimelineItem[]): number {
  let total = 0;
  for (const item of items) {
    if (item.kind !== 'NOTE' || !item.note || item.viaReference) continue;
    const visit = (note: ProjectNote): void => {
      if (!note.deleted) total += 1;
      note.replies.forEach(visit);
    };
    visit(item.note);
  }
  return total;
}

/** Busca una nota (raíz o respuesta) por id entre las entradas cargadas. */
export function hasNote(items: TimelineItem[], noteId: string): boolean {
  const walk = (note: ProjectNote): boolean => note.id === noteId || note.replies.some(walk);
  return items.some((item) => item.kind === 'NOTE' && item.note !== undefined && walk(item.note));
}

/** Opciones del filtro «Tarea»: las tareas que aparecen en las entradas y en las restricciones cargadas. */
export function taskOptionsFrom(
  items: TimelineItem[],
  periods: RestrictionPeriod[],
): Array<{ id: string; code: string; title: string | null }> {
  const map = new Map<string, { id: string; code: string; title: string | null }>();
  for (const period of periods) {
    if (period.taskId && period.taskCode) {
      map.set(period.taskId, { id: period.taskId, code: period.taskCode, title: period.taskTitle });
    }
  }
  const visit = (note: ProjectNote): void => {
    if (note.taskId && note.taskCode && !note.taskDeleted && !map.has(note.taskId)) {
      map.set(note.taskId, { id: note.taskId, code: note.taskCode, title: null });
    }
    note.replies.forEach(visit);
  };
  for (const item of items) if (item.kind === 'NOTE' && item.note) visit(item.note);
  return [...map.values()].sort((a, b) => a.code.localeCompare(b.code, 'es'));
}

/** Clave de día local para agrupar («2026-12-17»). */
export function itemDayKey(iso: string): string {
  const d = new Date(iso);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** `#texto` bajo el cursor: inicio y búsqueda (el `#` va al inicio o tras un espacio). */
export function refQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const hash = before.lastIndexOf('#');
  if (hash === -1) return null;
  if (hash > 0 && !/\s/.test(before.charAt(hash - 1))) return null;
  const query = before.slice(hash + 1);
  if (/\n/.test(query) || query.length > 40) return null;
  return { start: hash, query };
}

/** Palabras `@algo` del texto que no corresponden a ninguna persona elegida del listado. */
export function unmatchedMentions(text: string, pickedLabels: readonly string[]): string[] {
  const out: string[] = [];
  const pattern = /(^|\s)@(\S+)/g;
  let match = pattern.exec(text);
  while (match !== null) {
    const at = match.index + match[1].length;
    const covered = pickedLabels.some((label) => text.startsWith(`@${label}`, at));
    if (!covered) out.push(`@${match[2]}`);
    match = pattern.exec(text);
  }
  return [...new Set(out)];
}
/**
 * Aviso de las menciones que la API no guardó (la persona no puede ver el proyecto). Compara las personas
 * enviadas con las que devuelve la nota; la autora no cuenta porque no se avisa a sí misma.
 */
export function missingMentionsNotice(
  sent: ReadonlyArray<{ id: string; label: string }>,
  note: Pick<ProjectNote, 'mentions' | 'author'>,
): string | null {
  const saved = new Set(note.mentions.map((m) => m.id));
  const names = sent.filter((p) => p.id !== note.author.id && !saved.has(p.id)).map((p) => p.label);
  if (names.length === 0) return null;
  const verb = names.length === 1 ? 'puede' : 'pueden';
  return `Publicada. No se avisó a ${joinNames(names)}: no ${verb} ver este proyecto.`;
}

function joinNames(names: string[]): string {
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}
