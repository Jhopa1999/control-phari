import { isWithinEditWindow } from '../chat/chat-rules';
import { READ_ONLY_REQUEST_STATES } from './project-note.constants';

/**
 * Reglas de la bitácora (BL-095). Funciones puras: las usan los servicios y las
 * prueban los specs sin base de datos. La web no las deduce: lee `canEdit` y
 * `canDelete` que calcula la API.
 */

/** ¿La solicitud admite escritura? Cerrada, retirada o eliminada: solo lectura (D6). */
export function writeBlockedReason(request: {
  operationalState: string;
  deletedAt?: Date | null;
}): string | null {
  if (request.deletedAt) return 'La solicitud fue eliminada: su bitácora es de solo lectura.';
  if (READ_ONLY_REQUEST_STATES.includes(request.operationalState)) {
    return request.operationalState === 'CERRADA'
      ? 'El proyecto está cerrado: su bitácora es de solo lectura. Reábrelo para escribir.'
      : 'El proyecto está retirado: su bitácora es de solo lectura.';
  }
  return null;
}

export interface NoteViewer {
  userId: string;
  isJefeArea: boolean;
  now: Date;
  editMinutes: number;
}

export interface NoteForRules {
  authorUserId: string;
  createdAt: Date;
  deletedAt: Date | null;
}

/** Editar: solo el autor, dentro de la ventana, si la nota existe y el proyecto admite escritura. */
export function canEditNote(note: NoteForRules, viewer: NoteViewer, writeBlocked: string | null): boolean {
  if (writeBlocked !== null || note.deletedAt !== null) return false;
  if (note.authorUserId !== viewer.userId) return false;
  return isWithinEditWindow(note.createdAt, viewer.now, viewer.editMinutes);
}

/** Eliminar (lógico): el autor sin límite de tiempo o el jefe de área. */
export function canDeleteNote(note: NoteForRules, viewer: NoteViewer, writeBlocked: string | null): boolean {
  if (writeBlocked !== null || note.deletedAt !== null) return false;
  return note.authorUserId === viewer.userId || viewer.isJefeArea;
}

const DAY_MS = 86_400_000;

/** Días calendario entre dos fechas con un decimal (hasta `now` si el periodo sigue abierto). */
export function durationDays(startedAt: Date, endedAt: Date | null, now: Date): number {
  const end = endedAt ?? now;
  const days = Math.max(end.getTime() - startedAt.getTime(), 0) / DAY_MS;
  return Math.round(days * 10) / 10;
}