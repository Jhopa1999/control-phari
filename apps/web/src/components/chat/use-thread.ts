'use client';

import * as React from 'react';
import { useChat } from '@/components/chat/chat-provider';
import {
  ApiError,
  deleteChatMessage,
  editChatMessage,
  getChatConversation,
  listChatMessages,
  markChatRead,
  sendChatMessage,
  type ChatConversationDetail,
  type ChatMessage,
  type ChatStreamEvent,
} from '@/lib/chat';

export type ThreadStatus = 'loading' | 'ready' | 'error';

/** Mensaje propio enviado en esta sesión que la API aún no confirmó (o falló). */
export interface PendingMessage {
  tempId: string;
  body: string;
  mentionIds: string[];
  state: 'sending' | 'failed';
  createdAt: string;
}

export interface SendFailure {
  status?: number;
  message: string;
}

const PAGE = 50;
const MAX_RECOVERY_PAGES = 5;
let tempCounter = 0;

function mergeById(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

/** Primer mensaje sin leer según el contador de la API al abrir (los más recientes de otras personas). */
function firstUnreadOf(messages: ChatMessage[], unreadCount: number, userId: string | null): string | null {
  if (unreadCount <= 0) return null;
  let remaining = unreadCount;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m.kind !== 'USUARIO' || m.deleted || m.authorUserId === userId) continue;
    remaining -= 1;
    if (remaining === 0) return m.id;
  }
  return null;
}

/**
 * Estado de una conversación abierta: detalle, mensajes por cursor, envío
 * optimista, edición, borrado, lectura y recuperación tras reconectar. Se monta
 * con `key={conversationId}`, así que no necesita reiniciarse al cambiar de id.
 */
export function useThread(conversationId: string): {
  status: ThreadStatus;
  error: unknown;
  detail: ChatConversationDetail | null;
  messages: ChatMessage[];
  pending: PendingMessage[];
  firstUnreadId: string | null;
  hasOlder: boolean;
  loadingOlder: boolean;
  olderError: boolean;
  sendFailure: SendFailure | null;
  reload: () => void;
  reloadDetail: () => void;
  loadOlder: () => void;
  send: (body: string, mentionIds: string[]) => Promise<void>;
  retry: (tempId: string) => void;
  discard: (tempId: string) => void;
  edit: (messageId: string, body: string, mentionIds: string[]) => Promise<void>;
  remove: (messageId: string) => Promise<void>;
  markRead: (messageId: string) => void;
} {
  const { subscribe, epoch, userId, refreshUnread, setActiveConversation, enabled } = useChat();
  const [status, setStatus] = React.useState<ThreadStatus>('loading');
  const [error, setError] = React.useState<unknown>(null);
  const [detail, setDetail] = React.useState<ChatConversationDetail | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [pending, setPending] = React.useState<PendingMessage[]>([]);
  const [firstUnreadId, setFirstUnreadId] = React.useState<string | null>(null);
  const [hasOlder, setHasOlder] = React.useState(false);
  const [loadingOlder, setLoadingOlder] = React.useState(false);
  const [olderError, setOlderError] = React.useState(false);
  const [sendFailure, setSendFailure] = React.useState<SendFailure | null>(null);
  const messagesRef = React.useRef<ChatMessage[]>([]);
  const lastMarked = React.useRef<string | null>(null);
  const pendingRef = React.useRef<PendingMessage[]>([]);

  React.useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  React.useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  // La conversación abierta no anuncia sus mensajes nuevos.
  React.useEffect(() => {
    setActiveConversation(conversationId);
    return () => setActiveConversation(null);
  }, [conversationId, setActiveConversation]);

  const reloadDetail = React.useCallback(() => {
    getChatConversation(conversationId)
      .then(setDetail)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404) {
          setError(err);
          setStatus('error');
        }
      });
  }, [conversationId]);

  const load = React.useCallback(() => {
    Promise.all([
      getChatConversation(conversationId),
      listChatMessages(conversationId, { limit: PAGE }),
    ])
      .then(([conversation, page]) => {
        setDetail(conversation);
        setMessages(page.items);
        setHasOlder(page.hasMore);
        setFirstUnreadId(firstUnreadOf(page.items, conversation.unreadCount, userId));
        setError(null);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        setError(err);
        setStatus('error');
      });
  }, [conversationId, userId]);

  React.useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const loadOlder = React.useCallback(() => {
    const oldest = messagesRef.current[0];
    if (!oldest) return;
    setLoadingOlder(true);
    setOlderError(false);
    listChatMessages(conversationId, { before: oldest.id, limit: PAGE })
      .then((page) => {
        setMessages((current) => mergeById(current, page.items));
        setHasOlder(page.hasMore);
      })
      .catch(() => setOlderError(true))
      .finally(() => setLoadingOlder(false));
  }, [conversationId]);

  // Eventos en tiempo real de esta conversación.
  React.useEffect(() => {
    if (!enabled) return;
    return subscribe((event: ChatStreamEvent) => {
      if (event.data && 'conversationId' in event.data && event.data.conversationId !== conversationId) return;
      switch (event.event) {
        case 'message.created': {
          const incoming = event.data.message;
          setMessages((current) => mergeById(current, [incoming]));
          if (incoming.authorUserId !== null && incoming.authorUserId === userId) {
            setPending((current) => {
              const index = current.findIndex((p) => p.state === 'sending' && p.body === incoming.body);
              return index === -1 ? current : current.filter((_, i) => i !== index);
            });
          }
          break;
        }
        case 'message.updated':
          setMessages((current) => mergeById(current, [event.data.message]));
          break;
        case 'message.deleted':
          setMessages((current) =>
            current.map((m) => (m.id === event.data.messageId ? { ...m, deleted: true, body: '' } : m)),
          );
          break;
        case 'conversation.updated':
          reloadDetail();
          break;
        case 'conversation.read': {
          const { userId: reader, messageId } = event.data;
          setDetail((current) =>
            current
              ? {
                  ...current,
                  members: current.members.map((m) =>
                    m.id === reader ? { ...m, lastReadMessageId: messageId } : m,
                  ),
                }
              : current,
          );
          break;
        }
        default:
          break;
      }
    });
  }, [enabled, subscribe, conversationId, userId, reloadDetail]);

  // Recuperación tras reconectar: lo posterior al último mensaje y la última página (ediciones y borrados).
  const firstEpoch = React.useRef(epoch);
  React.useEffect(() => {
    if (epoch === firstEpoch.current || !enabled || status !== 'ready') return;
    let cancelled = false;
    void (async () => {
      try {
        let cursor = messagesRef.current[messagesRef.current.length - 1]?.id;
        let collected: ChatMessage[] = [];
        for (let i = 0; i < MAX_RECOVERY_PAGES; i += 1) {
          const page = await listChatMessages(
            conversationId,
            cursor ? { after: cursor, limit: PAGE } : { limit: PAGE },
          );
          collected = collected.concat(page.items);
          if (!page.hasMore || page.items.length === 0 || !cursor) break;
          cursor = page.items[page.items.length - 1].id;
        }
        const latest = await listChatMessages(conversationId, { limit: PAGE });
        if (!cancelled) setMessages((current) => mergeById(mergeById(current, latest.items), collected));
        const fresh = await getChatConversation(conversationId);
        if (!cancelled) setDetail(fresh);
      } catch {
        // Se reintenta con la siguiente recuperación o evento.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [epoch, enabled, status, conversationId]);

  const doSend = React.useCallback(
    async (item: PendingMessage): Promise<void> => {
      setSendFailure(null);
      try {
        const message = await sendChatMessage(conversationId, item.body, item.mentionIds);
        setMessages((current) => mergeById(current, [message]));
        setPending((current) => current.filter((p) => p.tempId !== item.tempId));
      } catch (err) {
        const failure: SendFailure =
          err instanceof ApiError
            ? { status: err.status, message: err.message }
            : { message: 'No se envió el mensaje.' };
        setSendFailure(failure);
        setPending((current) =>
          current.map((p) => (p.tempId === item.tempId ? { ...p, state: 'failed' } : p)),
        );
        if (failure.status === 403 || failure.status === 409) reloadDetail();
      }
    },
    [conversationId, reloadDetail],
  );

  const send = React.useCallback(
    (body: string, mentionIds: string[]): Promise<void> => {
      tempCounter += 1;
      const item: PendingMessage = {
        tempId: `pending-${Date.now()}-${tempCounter}`,
        body,
        mentionIds,
        state: 'sending',
        createdAt: new Date().toISOString(),
      };
      setPending((current) => [...current, item]);
      return doSend(item);
    },
    [doSend],
  );

  const retry = React.useCallback(
    (tempId: string) => {
      const item = pendingRef.current.find((p) => p.tempId === tempId);
      if (!item) return;
      setPending((current) => current.map((p) => (p.tempId === tempId ? { ...p, state: 'sending' } : p)));
      void doSend({ ...item, state: 'sending' });
    },
    [doSend],
  );

  const discard = React.useCallback((tempId: string) => {
    setPending((current) => current.filter((p) => p.tempId !== tempId));
  }, []);

  const edit = React.useCallback(async (messageId: string, body: string, mentionIds: string[]) => {
    const updated = await editChatMessage(messageId, body, mentionIds);
    setMessages((current) => mergeById(current, [updated]));
  }, []);

  const remove = React.useCallback(async (messageId: string) => {
    const deleted = await deleteChatMessage(messageId);
    setMessages((current) => mergeById(current, [deleted]));
  }, []);

  const markRead = React.useCallback(
    (messageId: string) => {
      if (lastMarked.current === messageId) return;
      lastMarked.current = messageId;
      setDetail((current) => (current ? { ...current, unreadCount: 0, mentionCount: 0 } : current));
      markChatRead(conversationId, messageId)
        .then(() => refreshUnread())
        .catch(() => {
          // Se reintenta con el siguiente evento o al volver el foco.
          lastMarked.current = null;
        });
    },
    [conversationId, refreshUnread],
  );

  return {
    status,
    error,
    detail,
    messages,
    pending,
    firstUnreadId,
    hasOlder,
    loadingOlder,
    olderError,
    sendFailure,
    reload: () => {
      setStatus('loading');
      load();
    },
    reloadDetail,
    loadOlder,
    send,
    retry,
    discard,
    edit,
    remove,
    markRead,
  };
}
