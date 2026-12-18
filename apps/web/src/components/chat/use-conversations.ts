'use client';

import * as React from 'react';
import { useChat } from '@/components/chat/chat-provider';
import { isProjectStreamEvent, listChatConversations, type ChatConversation } from '@/lib/chat';

export type ListStatus = 'loading' | 'ready' | 'error';

/**
 * Lista de conversaciones de la persona. La API es la fuente de verdad: cada
 * evento relevante pide la lista de nuevo (con espera de 300 ms para juntar
 * ráfagas). Mientras la persona tiene el puntero o el foco sobre la lista, la
 * reordenación se pospone hasta que salga, para no mover el objetivo.
 */
export function useConversations(archived: boolean): {
  items: ChatConversation[];
  status: ListStatus;
  error: unknown;
  reload: () => void;
  setFrozen: (frozen: boolean) => void;
} {
  const { subscribe, epoch, enabled } = useChat();
  const [items, setItems] = React.useState<ChatConversation[]>([]);
  const [status, setStatus] = React.useState<ListStatus>('loading');
  const [error, setError] = React.useState<unknown>(null);
  const frozen = React.useRef(false);
  const pending = React.useRef<ChatConversation[] | null>(null);
  const requestId = React.useRef(0);

  const fetchList = React.useCallback(
    (initial: boolean) => {
      const id = ++requestId.current;
      listChatConversations(archived)
        .then((data) => {
          if (id !== requestId.current) return;
          setError(null);
          setStatus('ready');
          if (frozen.current && !initial) pending.current = data;
          else {
            pending.current = null;
            setItems(data);
          }
        })
        .catch((err: unknown) => {
          if (id !== requestId.current) return;
          setError(err);
          setStatus((current) => (current === 'ready' && !initial ? 'ready' : 'error'));
        });
    },
    [archived],
  );

  React.useEffect(() => {
    if (!enabled) return;
    fetchList(true);
  }, [enabled, fetchList]);


  // Recuperación tras reconectar o sondeo.
  const firstEpoch = React.useRef(epoch);
  React.useEffect(() => {
    if (epoch === firstEpoch.current || !enabled) return;
    fetchList(false);
  }, [epoch, enabled, fetchList]);

  React.useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    const off = subscribe((event) => {
      if (event.event === 'conversation.read' || isProjectStreamEvent(event)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fetchList(false), 300);
    });
    return () => {
      window.clearTimeout(timer);
      off();
    };
  }, [enabled, subscribe, fetchList]);

  const setFrozen = React.useCallback((value: boolean) => {
    frozen.current = value;
    if (!value && pending.current) {
      setItems(pending.current);
      pending.current = null;
    }
  }, []);

  const reload = React.useCallback(() => {
    setStatus('loading');
    fetchList(true);
  }, [fetchList]);

  return { items, status, error, reload, setFrozen };
}
