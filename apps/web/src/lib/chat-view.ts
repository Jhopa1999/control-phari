import type { ChatConversation, ChatConversationDetail, ChatMessage } from './chat';
import { flattenForPreview } from './chat-format';

/**
 * Qué muestra la interfaz según los datos que entrega la API (BL-091). Son
 * solo affordances: ni la web decide un permiso ni sustituye a la API, que
 * vuelve a validar cada acción y responde 403/409 con un mensaje en español,
 * el cual la web muestra tal cual.
 */

/** Aviso que sustituye al compositor; `null` si se puede escribir. */
export type PostBlock = 'ARCHIVED' | 'ANNOUNCE_ONLY' | 'NOT_MEMBER' | 'PEER_INACTIVE' | null;

export function postBlockOf(c: ChatConversationDetail): PostBlock {
  if (!c.isMember) return 'NOT_MEMBER';
  if (c.archivedAt) return 'ARCHIVED';
  if (c.type === 'DIRECTO' && c.otherUser && !c.otherUser.active) return 'PEER_INACTIVE';
  if (!c.canPost) return c.announceOnly ? 'ANNOUNCE_ONLY' : 'ARCHIVED';
  return null;
}

/** Canal automático de un proceso: sus miembros los sincroniza la API con los permisos. */
export function isProcessChannel(c: Pick<ChatConversation, 'processId'>): boolean {
  return c.processId !== null;
}

export interface ThreadAffordances {
  canRename: boolean;
  canInvite: boolean;
  canRemoveMembers: boolean;
  canArchive: boolean;
  canLeave: boolean;
}

/** Acciones que se ofrecen en el panel de detalles. `isJefe`: rol de jefe de área del actor. */
export function affordancesOf(c: ChatConversationDetail, isJefe: boolean): ThreadAffordances {
  const none: ThreadAffordances = {
    canRename: false,
    canInvite: false,
    canRemoveMembers: false,
    canArchive: false,
    canLeave: false,
  };
  if (c.type === 'DIRECTO' || !c.isMember || isProcessChannel(c)) return none;
  const owner = c.myRole === 'DUENO';
  const open = !c.archivedAt;
  return {
    canRename: owner && open,
    canInvite: open && (c.type === 'GRUPO' || owner),
    canRemoveMembers: owner && open,
    canArchive: c.type === 'CANAL' && (owner || isJefe),
    canLeave: open,
  };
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
