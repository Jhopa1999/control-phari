'use client';

import * as React from 'react';
import { useActor } from '@/lib/actor-context';
import { resolveCode, type CodeSearchResult } from '@/lib/code-search';
import {
  getChatUnread,
  openChatStream,
  type ChatStreamEvent,
  type ChatUnread,
} from '@/lib/chat';

/** Estado de la conexión en tiempo real (sección 9.4 de la especificación visual). */
export type ChatConnection = 'connecting' | 'live' | 'reconnecting' | 'polling' | 'offline';

type Listener = (event: ChatStreamEvent) => void;

interface ChatContextValue {
  /** Hay sesión y el módulo `chat` está permitido. */
  enabled: boolean;
  userId: string | null;
  /** Contadores de la cabecera; null mientras llega el primer valor. */
  unread: ChatUnread | null;
  connection: ChatConnection;
  /** `true` durante 3 s tras recuperar la conexión. */
  recovered: boolean;
  /** Sube con cada recuperación (o sondeo): las vistas piden lo posterior a lo que ya tienen. */
  epoch: number;
  subscribe: (listener: Listener) => () => void;
  refreshUnread: () => void;
  /** La conversación que la persona está viendo (para no anunciar sus mensajes). */
  setActiveConversation: (id: string | null) => void;
  retryNow: () => void;
  getDraft: (conversationId: string) => string;
  setDraft: (conversationId: string, text: string) => void;
  /** Resuelve un código PRY-xxxx con caché por sesión (una petición por código). */
  resolveCodeCached: (code: string) => Promise<CodeSearchResult>;
}

const ChatContext = React.createContext<ChatContextValue | null>(null);

const BACKOFF_SECONDS = [1, 2, 5, 10, 20];
/** Fallos seguidos del flujo antes de pasar al sondeo. */
const POLLING_AFTER_FAILURES = 5;
const POLL_MS = 20_000;
const RECOVERED_MS = 3_000;
const ANNOUNCE_DELAY_MS = 2_000;

/**
 * Proveedor del chat en el `AppShell`: abre un único flujo SSE por pestaña,
 * mantiene el contador de no leídos, reconecta con espera creciente, cae al
 * sondeo cada 20 s si el flujo falla de forma repetida y reparte los eventos a
 * las vistas. Los borradores viven solo en memoria (no hay almacenamiento del
 * navegador).
 */
export function ChatProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const { permissions, allowedModules, state, actorId } = useActor();
  const userId = permissions?.userId ?? null;
  const enabled = state === 'success' && userId !== null && allowedModules.has('chat');

  const [unread, setUnread] = React.useState<ChatUnread | null>(null);
  const [connection, setConnection] = React.useState<ChatConnection>('connecting');
  const [recovered, setRecovered] = React.useState(false);
  const [epoch, setEpoch] = React.useState(0);
  const [announcement, setAnnouncement] = React.useState('');

  const listeners = React.useRef(new Set<Listener>());
  const drafts = React.useRef(new Map<string, string>());
  const activeConversation = React.useRef<string | null>(null);
  const codeCache = React.useRef(new Map<string, Promise<CodeSearchResult>>());
  const wake = React.useRef<(() => void) | null>(null);
  const connectionRef = React.useRef<ChatConnection>('connecting');

  const updateConnection = React.useCallback((next: ChatConnection) => {
    connectionRef.current = next;
    setConnection(next);
  }, []);

  const refreshUnread = React.useCallback(() => {
    getChatUnread()
      .then(setUnread)
      .catch(() => {
        // Sin valor nuevo: la insignia conserva el último y no se muestra error.
      });
  }, []);

  // Flujo SSE con reconexión.
  React.useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let controller: AbortController | null = null;
    let failures = 0;
    let connectedOnce = false;
    let recoveredTimer: number | undefined;

    const sleep = (ms: number): Promise<void> =>
      new Promise((resolve) => {
        const timer = window.setTimeout(resolve, ms);
        wake.current = () => {
          window.clearTimeout(timer);
          resolve();
        };
      });

    const handle = (event: ChatStreamEvent): void => {
      if (event.event === 'unread.changed') setUnread(event.data);
      listeners.current.forEach((listener) => listener(event));
    };

    const onOpen = (): void => {
      const wasDown = connectedOnce && (failures > 0 || connectionRef.current !== 'live');
      failures = 0;
      updateConnection('live');
      if (wasDown) {
        setEpoch((value) => value + 1);
        setRecovered(true);
        window.clearTimeout(recoveredTimer);
        recoveredTimer = window.setTimeout(() => setRecovered(false), RECOVERED_MS);
      }
      connectedOnce = true;
      refreshUnread();
    };

    const run = async (): Promise<void> => {
      while (!stopped) {
        controller = new AbortController();
        try {
          await openChatStream({ signal: controller.signal, onOpen, onEvent: handle });
        } catch {
          // Fallo de red o de estado HTTP: se reintenta abajo.
        }
        if (stopped) return;
        failures += 1;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          updateConnection('offline');
        } else if (failures >= POLLING_AFTER_FAILURES) {
          updateConnection('polling');
        } else {
          updateConnection('reconnecting');
        }
        const seconds = BACKOFF_SECONDS[Math.min(failures - 1, BACKOFF_SECONDS.length - 1)];
        await sleep(seconds * 1000);
      }
    };

    const onOffline = (): void => {
      updateConnection('offline');
      // Se corta el flujo para entrar en la ruta de reconexión y recuperación.
      controller?.abort();
    };
    const onOnline = (): void => {
      failures = 0;
      updateConnection('reconnecting');
      wake.current?.();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    void run();

    return () => {
      stopped = true;
      controller?.abort();
      wake.current?.();
      wake.current = null;
      window.clearTimeout(recoveredTimer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [enabled, actorId, refreshUnread, updateConnection]);

  // Sondeo de respaldo mientras el flujo no se recupera.
  React.useEffect(() => {
    if (!enabled || connection !== 'polling') return;
    const timer = window.setInterval(() => {
      refreshUnread();
      setEpoch((value) => value + 1);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [enabled, connection, refreshUnread]);

  // El contador se pide al iniciar y al volver a la pestaña.
  React.useEffect(() => {
    if (!enabled) return;
    refreshUnread();
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') refreshUnread();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled, actorId, refreshUnread]);

  // Anuncio para lectores de pantalla: solo al subir, sin conversación abierta y tras 2 s sin cambios.
  const lastAnnounced = React.useRef<ChatUnread | null>(null);
  React.useEffect(() => {
    if (unread === null) return;
    const previous = lastAnnounced.current;
    lastAnnounced.current = unread;
    if (previous === null) return;
    if (unread.total <= previous.total && unread.mentions <= previous.mentions) return;
    if (activeConversation.current !== null && document.visibilityState === 'visible') return;
    const timer = window.setTimeout(() => {
      setAnnouncement(
        unread.mentions > previous.mentions
          ? 'Te mencionaron en el chat.'
          : `Tienes ${unread.total} ${unread.total === 1 ? 'mensaje sin leer' : 'mensajes sin leer'} en el chat.`,
      );
    }, ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [unread]);

  const subscribe = React.useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);
  const setActiveConversation = React.useCallback((id: string | null) => {
    activeConversation.current = id;
  }, []);
  const retryNow = React.useCallback(() => {
    updateConnection('reconnecting');
    wake.current?.();
  }, [updateConnection]);
  const getDraft = React.useCallback((id: string) => drafts.current.get(id) ?? '', []);
  const setDraft = React.useCallback((id: string, text: string) => {
    if (text === '') drafts.current.delete(id);
    else drafts.current.set(id, text);
  }, []);

  const resolveCodeCached = React.useCallback((code: string): Promise<CodeSearchResult> => {
    const cached = codeCache.current.get(code);
    if (cached) return cached;
    const request = resolveCode(code, new AbortController().signal).then((result) => {
      // Los fallos de red no se guardan: se reintenta en la próxima ocasión.
      if (result.kind === 'error') codeCache.current.delete(code);
      return result;
    });
    codeCache.current.set(code, request);
    return request;
  }, []);

  // La caché depende de los permisos de la persona.
  React.useEffect(() => {
    codeCache.current.clear();
  }, [actorId]);

  const value = React.useMemo<ChatContextValue>(
    () => ({
      enabled,
      userId,
      unread: enabled ? unread : null,
      connection,
      recovered,
      epoch,
      subscribe,
      refreshUnread,
      setActiveConversation,
      retryNow,
      getDraft,
      setDraft,
      resolveCodeCached,
    }),
    [enabled, userId, unread, connection, recovered, epoch, subscribe, refreshUnread, setActiveConversation, retryNow, getDraft, setDraft, resolveCodeCached],
  );

  return (
    <ChatContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </ChatContext.Provider>
  );
}

/** Estado del chat; lanza si falta el proveedor (solo `/chat` lo necesita). */
export function useChat(): ChatContextValue {
  const context = React.useContext(ChatContext);
  if (!context) throw new Error('useChat requiere ChatProvider.');
  return context;
}

/** Contadores de no leídos; 0 sin proveedor o sin el módulo. */
export function useChatUnread(): { total: number; mentions: number } {
  const context = React.useContext(ChatContext);
  return { total: context?.unread?.total ?? 0, mentions: context?.unread?.mentions ?? 0 };
}

/** Existe el proveedor y el módulo está permitido (para pintar el icono de la cabecera). */
export function useChatEnabled(): boolean {
  return React.useContext(ChatContext)?.enabled ?? false;
}
