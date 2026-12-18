/**
 * Constantes de la bitácora del proyecto (BL-095). Los textos son los que se
 * guardan en la base de datos (columnas `type`, `closed_by`, `origin`), por eso
 * no se renombran.
 */
export const PROJECT_NOTE_TYPES = ['COMENTARIO', 'DECISION', 'AVANCE', 'RESTRICCION'] as const;
export type ProjectNoteType = (typeof PROJECT_NOTE_TYPES)[number];

export const RESTRICTION_CLOSED_BY = ['DESBLOQUEO', 'CAMBIO_ESTADO'] as const;
export type RestrictionClosedBy = (typeof RESTRICTION_CLOSED_BY)[number];

export const RESTRICTION_ORIGINS = ['SISTEMA', 'MIGRACION'] as const;
export type RestrictionOrigin = (typeof RESTRICTION_ORIGINS)[number];

/** Motivo que se guarda cuando se bloquea sin escribir uno (el de la tarea es opcional). */
export const NO_REASON_TEXT = 'Sin motivo registrado.';

/** Elementos por página de la línea de tiempo y tope de `limit`. */
export const TIMELINE_PAGE_SIZE = 30;
export const TIMELINE_PAGE_SIZE_MAX = 100;

/** Tope de personas mencionadas y de citas guardadas por nota. */
export const PROJECT_NOTE_MENTION_IDS_MAX = 50;
export const PROJECT_NOTE_REFS_MAX = 20;

/** Tope de caracteres de la nota de cierre de una restricción. */
export const CLOSING_NOTE_MAX = 2000;

/** Origen de las líneas de tiempo: solo el proyecto o el proyecto con sus tareas. */
export const TIMELINE_SCOPES = ['project', 'project+tasks'] as const;
export type TimelineScope = (typeof TIMELINE_SCOPES)[number];

/** Qué trae la línea de tiempo (`include`). */
export const TIMELINE_INCLUDES = ['notes', 'system', 'restrictions'] as const;
export type TimelineInclude = (typeof TIMELINE_INCLUDES)[number];

/** Solicitud en estos estados: la bitácora es de solo lectura (D6). */
export const READ_ONLY_REQUEST_STATES: readonly string[] = ['CERRADA', 'RETIRADA'];

/** Enlace interno de una nota en la bitácora de una solicitud (pestaña Bitácora abierta). */
export function requestNoteLinkPrefix(requestId: string): string {
  return `/demanda/solicitudes/${requestId}?tab=bitacora`;
}
export function requestNoteLink(requestId: string, noteId: string): string {
  return `${requestNoteLinkPrefix(requestId)}&nota=${noteId}`;
}

/** Enlace interno de una nota en la bitácora de una tarea. */
export function taskNoteLinkPrefix(taskId: string): string {
  return `/seguimiento/tareas?taskId=${taskId}&tab=bitacora`;
}
export function taskNoteLink(taskId: string, noteId: string): string {
  return `${taskNoteLinkPrefix(taskId)}&nota=${noteId}`;
}