import type { ChatConversation, ChatConversationDetail, ChatMessage } from './chat';
import { flattenForPreview } from './chat-format';

/**
 * Presentación del chat según los datos que entrega la API (BL-091). Los
 * permisos, los bloqueos y los límites los calcula la API (permissions,
 * postBlock, limits, canEdit, canDelete); la web los lee tal cual y
 * muestra el 403/409 en español que ella devuelva.
 */

/** Aviso que sustituye al compositor (lo calcula la API); null si se puede escribir. */
export type PostBlock = ChatConversationDetail['postBlock'];

/** Canal automático de un proceso: sus miembros los sincroniza la API con los permisos. */
export function isProcessChannel(c: Pick<ChatConversation, 'processId'>): boolean {
  return c.processId !== null;
}

/** Nombre mostrado de una persona: «(inactivo)» cuando ya no está activa. */
export function personLabel(name: string, active: boolean): string {
  return active ? name : `${name} (inactivo)`;
}

/** Tipo de conversación en palabras, para nombres accesibles. */
export function typeLabel(c: Pick<ChatConversation, 'type' | 'visibility' | 'processId'>): string {
  if (c.type === 'DIRECTO') return 'mensaje directo';
  if (c.type === 'GRUPO') return 'grupo';
  if (c.processId) return 'canal de proceso';
  return c.visibility === 'PRIVADO' ? 'canal privado' : 'canal público';
}

/** Vista previa de la fila: «Tú: texto», «Rafael: texto», «Mensaje eliminado»… */
export function previewOf(c: ChatConversation, myName: string | null): string {
  const last = c.lastMessage;
  if (!last) return 'Sin mensajes todavía';
  if (last.deleted) return 'Mensaje eliminado';
  const text = flattenForPreview(last.body);
  if (last.kind === 'SISTEMA' || !last.authorName) return text;
  if (c.type === 'DIRECTO') return last.authorName === myName ? `Tú: ${text}` : text;
  const who = last.authorName === myName ? 'Tú' : (last.authorName.split(/\s+/)[0] ?? last.authorName);
  return `${who}: ${text}`;
}

/** Subtítulo del encabezado del hilo. */
export function threadSubtitle(c: ChatConversationDetail): string {
  const members = `${c.memberCount} ${c.memberCount === 1 ? 'miembro' : 'miembros'}`;
  if (c.type === 'DIRECTO') return c.otherUser && !c.otherUser.active ? 'Persona inactiva' : 'Mensaje directo';
  if (c.type === 'GRUPO') return `Grupo · ${members}`;
  const kind = c.processId
    ? 'Canal del proceso'
    : c.visibility === 'PRIVADO'
      ? 'Canal privado'
      : 'Canal público';
  return `${kind} · ${members}${c.description ? ` · ${c.description}` : ''}`;
}

/** Una persona escribe a otra: el mensaje es suyo. */
export function isMine(message: ChatMessage, userId: string | null): boolean {
  return userId !== null && message.authorUserId === userId;
}
