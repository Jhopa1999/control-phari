/**
 * Constantes del chat de GIBO (BL-091, fase 1). Los valores de texto son los
 * que se guardan en la base de datos (columnas `type`, `visibility`, `role`,
 * `kind`), por eso no se renombran.
 */
export const CHAT_CONVERSATION_TYPES = ['DIRECTO', 'GRUPO', 'CANAL'] as const;
export type ChatConversationType = (typeof CHAT_CONVERSATION_TYPES)[number];

export const CHAT_VISIBILITIES = ['PUBLICO', 'PRIVADO'] as const;
export type ChatVisibility = (typeof CHAT_VISIBILITIES)[number];

export const CHAT_MEMBER_ROLES = ['DUENO', 'MIEMBRO'] as const;
export type ChatMemberRole = (typeof CHAT_MEMBER_ROLES)[number];

export const CHAT_MESSAGE_KINDS = ['USUARIO', 'SISTEMA'] as const;
export type ChatMessageKind = (typeof CHAT_MESSAGE_KINDS)[number];

export const CHAT_MENTION_KINDS = ['PERSONA', 'CANAL', 'AQUI'] as const;
export type ChatMentionKind = (typeof CHAT_MENTION_KINDS)[number];

/** Largo del nombre de un canal o grupo (design §4.1). */
export const CHAT_NAME_MIN = 2;
export const CHAT_NAME_MAX = 60;
export const CHAT_DESCRIPTION_MAX = 500;

/** Mensajes por página y tope de `limit` (design §4.2). */
export const CHAT_PAGE_SIZE = 50;
export const CHAT_PAGE_SIZE_MAX = 100;

/** Latido del SSE: un comentario cada 25 s evita que proxies corten el flujo. */
export const CHAT_HEARTBEAT_MS = 25_000;

/** Tope de personas devueltas por `GET /chat/people` y de menciones por mensaje. */
export const CHAT_PEOPLE_MAX = 50;
export const CHAT_MENTION_IDS_MAX = 50;

/** Prefijo de la ruta interna que abren las notificaciones del chat. */
export const CHAT_LINK_PATH = '/chat';

/** Ruta interna de una conversación (y de un mensaje, en las menciones). */
export function chatLink(conversationId: string, messageId?: string): string {
  const base = `${CHAT_LINK_PATH}?c=${conversationId}`;
  return messageId ? `${base}&m=${messageId}` : base;
}
