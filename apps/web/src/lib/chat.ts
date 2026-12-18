import type { components } from '@plantilla-portales/api-client';
import { api, apiBaseUrl, authHeaders } from './api-client';
import { ApiError, apiErrorFrom, messageFromBody, toApiError } from './api-error';
import { createChatSseParser } from './chat-sse';

export { ApiError };

/**
 * Capa de consumo del chat de GIBO (BL-091, fase 1). REST con el cliente
 * tipado del contrato; el flujo en tiempo real usa `fetch` porque el cliente
 * tipado no expone un stream. Los tipos salen del contrato, sin copias.
 */
export type ChatConversation = components['schemas']['ChatConversationDto'];
export type ChatConversationDetail = components['schemas']['ChatConversationDetailDto'];
export type ChatMessage = components['schemas']['ChatMessageDto'];
export type ChatMention = components['schemas']['ChatMentionDto'];
export type ChatMessagePage = components['schemas']['ChatMessagePageDto'];
export type ChatMember = components['schemas']['ChatMemberDto'];
export type ChatPerson = components['schemas']['ChatPersonDto'];
export type ChatChannel = components['schemas']['ChatChannelDto'];
export type ChatChannelPage = components['schemas']['ChatChannelPageDto'];
export type ChatUnread = components['schemas']['ChatUnreadDto'];
export type CreateChatConversation = components['schemas']['CreateConversationDto'];
export type UpdateChatConversation = components['schemas']['UpdateConversationDto'];

/** Ejecuta una llamada del cliente tipado y normaliza el error a `ApiError`. */
async function call<T>(
  run: () => Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  try {
    const { data, error, response } = await run();
    if (error !== undefined || data === undefined) {
      throw apiErrorFrom(response.status, error);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw toApiError(undefined);
  }
}

/** Igual que `call`, para respuestas sin cuerpo (204). */
async function callVoid(
  run: () => Promise<{ error?: unknown; response: Response }>,
): Promise<void> {
  try {
    const { error, response } = await run();
    if (error !== undefined || !response.ok) throw apiErrorFrom(response.status, error);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw toApiError(undefined);
  }
}

export function getChatUnread(): Promise<ChatUnread> {
  return call(() => api.GET('/chat/unread'));
}

export function listChatConversations(archived = false): Promise<ChatConversation[]> {
  return call(() => api.GET('/chat/conversations', { params: { query: { archived } } }));
}

export function getChatConversation(id: string): Promise<ChatConversationDetail> {
  return call(() => api.GET('/chat/conversations/{id}', { params: { path: { id } } }));
}

export function openChatDirect(userId: string): Promise<ChatConversationDetail> {
  return call(() => api.POST('/chat/direct', { body: { userId } }));
}

export function createChatConversation(
  body: CreateChatConversation,
): Promise<ChatConversationDetail> {
  return call(() => api.POST('/chat/conversations', { body }));
}

export function updateChatConversation(
  id: string,
  body: UpdateChatConversation,
): Promise<ChatConversationDetail> {
  return call(() => api.PATCH('/chat/conversations/{id}', { params: { path: { id } }, body }));
}

export function addChatMembers(id: string, userIds: string[]): Promise<ChatConversationDetail> {
  return call(() =>
    api.POST('/chat/conversations/{id}/members', { params: { path: { id } }, body: { userIds } }),
  );
}

export function removeChatMember(id: string, userId: string): Promise<void> {
  return callVoid(() =>
    api.DELETE('/chat/conversations/{id}/members/{userId}', {
      params: { path: { id, userId } },
    }),
  );
}

export function joinChatChannel(id: string): Promise<ChatConversationDetail> {
  return call(() => api.POST('/chat/conversations/{id}/join', { params: { path: { id } } }));
}

export function listChatMessages(
  id: string,
  query: { before?: string; after?: string; limit?: number } = {},
): Promise<ChatMessagePage> {
  return call(() =>
    api.GET('/chat/conversations/{id}/messages', { params: { path: { id }, query } }),
  );
}

export function sendChatMessage(
  id: string,
  body: string,
  mentionUserIds: string[],
): Promise<ChatMessage> {
  return call(() =>
    api.POST('/chat/conversations/{id}/messages', {
      params: { path: { id } },
      body: { body, ...(mentionUserIds.length > 0 ? { mentionUserIds } : {}) },
    }),
  );
}

export function markChatRead(id: string, messageId: string): Promise<void> {
  return callVoid(() =>
    api.POST('/chat/conversations/{id}/read', { params: { path: { id } }, body: { messageId } }),
  );
}

export function editChatMessage(
  id: string,
  body: string,
  mentionUserIds: string[],
): Promise<ChatMessage> {
  return call(() =>
    api.PATCH('/chat/messages/{id}', {
      params: { path: { id } },
      body: { body, ...(mentionUserIds.length > 0 ? { mentionUserIds } : {}) },
    }),
  );
}

export function deleteChatMessage(id: string): Promise<ChatMessage> {
  return call(() => api.DELETE('/chat/messages/{id}', { params: { path: { id } } }));
}

export function listChatPeople(q: string): Promise<ChatPerson[]> {
  return call(() =>
    api.GET('/chat/people', { params: { query: q.trim() === '' ? {} : { q: q.trim() } } }),
  );
}

export function listChatChannels(q: string, page: number): Promise<ChatChannelPage> {
  return call(() =>
    api.GET('/chat/channels', {
      params: { query: { page, ...(q.trim() === '' ? {} : { q: q.trim() }) } },
    }),
  );
}

// ------------------------------------------------------------ tiempo real

/** Avisos de la bitácora del proyecto (BL-095): llevan solo identificadores, nunca texto. */
export const PROJECT_STREAM_EVENTS = [
  'project_note.created',
  'project_note.updated',
  'project_note.deleted',
  'restriction.opened',
  'restriction.closed',
] as const;
export type ProjectStreamEventName = (typeof PROJECT_STREAM_EVENTS)[number];
export interface ProjectStreamSignal {
  requestId: string;
  taskId: string | null;
  noteId?: string;
  periodId?: string;
  actorUserId: string;
}

export function isProjectStreamEvent(
  event: ChatStreamEvent,
): event is Extract<ChatStreamEvent, { event: ProjectStreamEventName }> {
  return (PROJECT_STREAM_EVENTS as readonly string[]).includes(event.event);
}

/** Evento del flujo, ya interpretado según su nombre. */
export type ChatStreamEvent =
  | { event: 'message.created'; data: { conversationId: string; message: ChatMessage } }
  | { event: 'message.updated'; data: { conversationId: string; message: ChatMessage } }
  | { event: 'message.deleted'; data: { conversationId: string; messageId: string } }
  | { event: 'conversation.updated'; data: { conversationId: string; reason?: string } }
  | { event: 'conversation.read'; data: { conversationId: string; userId: string; messageId: string } }
  | { event: 'unread.changed'; data: ChatUnread }
  | { event: ProjectStreamEventName; data: ProjectStreamSignal };

const STREAM_EVENTS: readonly string[] = [
  'message.created',
  'message.updated',
  'message.deleted',
  'conversation.updated',
  'conversation.read',
  'unread.changed',
  ...PROJECT_STREAM_EVENTS,
];

/**
 * Abre el flujo SSE y entrega cada evento. Resuelve cuando el servidor cierra
 * el flujo y lanza si la conexión falla; quien llama decide la reconexión.
 * `onOpen` se invoca al recibir las cabeceras.
 */
export async function openChatStream(options: {
  signal: AbortSignal;
  onOpen: () => void;
  onEvent: (event: ChatStreamEvent) => void;
}): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/chat/stream`, {
    method: 'GET',
    headers: { Accept: 'text/event-stream', ...authHeaders() },
    credentials: 'include',
    signal: options.signal,
  });
  if (!response.ok || !response.body) {
    let message: string | undefined;
    try {
      message = messageFromBody(await response.json());
    } catch {
      message = undefined;
    }
    throw new ApiError(message ?? toApiError(response.status).message, response.status);
  }
  options.onOpen();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createChatSseParser();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    for (const raw of parser.push(decoder.decode(value, { stream: true }))) {
      if (!STREAM_EVENTS.includes(raw.event)) continue;
      try {
        const data: unknown = JSON.parse(raw.data);
        options.onEvent({ event: raw.event, data } as ChatStreamEvent);
      } catch {
        // Evento mal formado: se ignora, el siguiente sigue su curso.
      }
    }
  }
}
