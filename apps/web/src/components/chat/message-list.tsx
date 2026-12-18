'use client';

import * as React from 'react';
import { ArrowDown } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { InlineNotice } from '@/components/inline-notice';
import { MessageItem, PendingItem } from '@/components/chat/message-item';
import type { PendingMessage } from '@/components/chat/use-thread';
import { Button } from '@/components/ui/button';
import type { ChatConversationDetail, ChatMessage } from '@/lib/chat';
import { dayKey, dayLabel } from '@/lib/chat-format';
import { cn } from '@/lib/utils';

const BOTTOM_THRESHOLD = 80;
const GROUP_MINUTES = 5;
const HIGHLIGHT_MS = 2_000;

export interface MessageListProps {
  detail: ChatConversationDetail;
  messages: ChatMessage[];
  pending: PendingMessage[];
  myUserId: string | null;
  firstUnreadId: string | null;
  jumpToId: string | null;
  hasOlder: boolean;
  loadingOlder: boolean;
  olderError: boolean;
  /** `true` mientras llegan los primeros mensajes o una página anterior. */
  busy: boolean;
  onLoadOlder: () => void;
  onEdit: (messageId: string, body: string, mentionIds: string[]) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onRetry: (tempId: string) => void;
  onDiscard: (tempId: string) => void;
  onMarkRead: (messageId: string) => void;
}

function startText(detail: ChatConversationDetail): string {
  if (detail.type === 'DIRECTO') return `Aquí empieza tu conversación con ${detail.name}.`;
  if (detail.type === 'CANAL') return `Aquí empieza el canal ${detail.name.startsWith('#') ? '' : '#'}${detail.name}.`;
  return 'Aquí empieza la conversación.';
}

/** Lista de mensajes con día, agrupación, «Mensajes nuevos», historial y botón de nuevos. */
export function MessageList(props: MessageListProps): React.ReactElement {
  const { detail, messages, pending, myUserId, firstUnreadId, jumpToId, hasOlder, onMarkRead } = props;
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = React.useState(false);
  const atBottomRef = React.useRef(false);
  const [newCount, setNewCount] = React.useState(0);
  const [tabVisible, setTabVisible] = React.useState(true);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [deleteId, setDeleteId] = React.useState<string | null>(null);
  const [highlightId, setHighlightId] = React.useState<string | null>(jumpToId);
  const initialised = React.useRef(false);
  const previousLastId = React.useRef<string | null>(null);
  const previousFirstId = React.useRef<string | null>(null);
  const heightBeforePrepend = React.useRef<number | null>(null);
  const [showSeparator, setShowSeparator] = React.useState(true);
  const lastMessage = messages[messages.length - 1];
  const lastId = lastMessage?.id ?? null;
  const firstId = messages[0]?.id ?? null;

  const scrollToBottom = React.useCallback((smooth: boolean) => {
    const node = containerRef.current;
    if (!node) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollTo({ top: node.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  }, []);

  // Posición inicial: mensaje enlazado, «Mensajes nuevos» o el final.
  React.useLayoutEffect(() => {
    if (initialised.current || messages.length === 0) return;
    initialised.current = true;
    const node = containerRef.current;
    if (!node) return;
    const target = jumpToId
      ? node.querySelector<HTMLElement>(`#m-${CSS.escape(jumpToId)}`)
      : firstUnreadId
        ? node.querySelector<HTMLElement>('[data-new-separator]')
        : null;
    if (target) {
      target.scrollIntoView({ block: jumpToId ? 'center' : 'start' });
      if (jumpToId) {
        target.focus({ preventScroll: true });
      }
      const dist = node.scrollHeight - node.scrollTop - node.clientHeight;
      atBottomRef.current = dist < BOTTOM_THRESHOLD;
      setAtBottom(atBottomRef.current);
    } else {
      node.scrollTop = node.scrollHeight;
      atBottomRef.current = true;
      setAtBottom(true);
    }
  }, [messages.length, jumpToId, firstUnreadId]);

  React.useEffect(() => {
    if (!highlightId) return;
    const timer = window.setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [highlightId]);

  // El separador «Mensajes nuevos» se quita tras 30 s de lectura al final.
  React.useEffect(() => {
    if (!firstUnreadId || !atBottom || !tabVisible) return;
    const timer = window.setTimeout(() => setShowSeparator(false), 30_000);
    return () => window.clearTimeout(timer);
  }, [firstUnreadId, atBottom, tabVisible]);

  // Mensajes nuevos al final: anclar abajo o contar para el botón flotante.
  React.useLayoutEffect(() => {
    if (!initialised.current) return;
    const previous = previousLastId.current;
    previousLastId.current = lastId;
    if (previous === null || previous === lastId) return;
    if (atBottomRef.current) {
      scrollToBottom(false);
    } else {
      const index = messages.findIndex((m) => m.id === previous);
      const added = index === -1 ? [] : messages.slice(index + 1);
      const fromOthers = added.filter((m) => m.kind === 'USUARIO' && m.authorUserId !== myUserId).length;
      if (fromOthers > 0) setNewCount((count) => count + fromOthers);
    }
  }, [lastId, messages, myUserId, scrollToBottom]);

  // Mensajes propios pendientes: siempre al final.
  React.useLayoutEffect(() => {
    if (pending.length > 0) scrollToBottom(false);
  }, [pending.length, scrollToBottom]);

  // Historial: conserva la posición de lectura al anteponer mensajes.
  React.useLayoutEffect(() => {
    const node = containerRef.current;
    if (previousFirstId.current !== null && firstId !== previousFirstId.current && heightBeforePrepend.current !== null && node) {
      node.scrollTop += node.scrollHeight - heightBeforePrepend.current;
      heightBeforePrepend.current = null;
    }
    previousFirstId.current = firstId;
  }, [firstId]);

  React.useEffect(() => {
    const onVisibility = (): void => setTabVisible(document.visibilityState === 'visible');
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Marcado de lectura: conversación abierta, pestaña visible y final a la vista.
  React.useEffect(() => {
    if (!detail.isMember || !lastId || !atBottom || !tabVisible) return;
    onMarkRead(lastId);
  }, [detail.isMember, lastId, atBottom, tabVisible, onMarkRead]);

  const requestOlder = (): void => {
    heightBeforePrepend.current = containerRef.current?.scrollHeight ?? null;
    props.onLoadOlder();
  };

  const handleScroll = (): void => {
    const node = containerRef.current;
    if (!node) return;
    const near = node.scrollHeight - node.scrollTop - node.clientHeight < BOTTOM_THRESHOLD;
    if (near !== atBottomRef.current) {
      atBottomRef.current = near;
      setAtBottom(near);
    }
    if (near) setNewCount(0);
    if (node.scrollTop < BOTTOM_THRESHOLD && hasOlder && !props.loadingOlder && !props.olderError) requestOlder();
  };

  const isDirect = detail.type === 'DIRECTO';
  const withAvatarSlot = !isDirect;
  const otherReadId = isDirect ? (detail.members.find((m) => m.id !== myUserId)?.lastReadMessageId ?? null) : null;
  const readIndex = otherReadId ? messages.findIndex((m) => m.id === otherReadId) : -1;
  let lastOwnIndex = -1;
  messages.forEach((m, i) => {
    if (m.authorUserId === myUserId && m.kind === 'USUARIO') lastOwnIndex = i;
  });
  const showReadAt = isDirect && readIndex !== -1 && lastOwnIndex !== -1 && lastOwnIndex <= readIndex ? lastOwnIndex : -1;

  const entries: React.ReactNode[] = [];
  messages.forEach((m, i) => {
    const prev = messages[i - 1];
    const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
    if (newDay) {
      entries.push(
        <li key={`day-${m.id}`} className="sticky top-2 z-10 flex justify-center py-1">
          <time
            dateTime={dayKey(m.createdAt)}
            className="rounded-full bg-muted px-3 py-0.5 text-xs font-medium text-muted-foreground"
          >
            {dayLabel(m.createdAt)}
          </time>
        </li>,
      );
    }
    const separated = showSeparator && firstUnreadId === m.id;
    if (separated) {
      entries.push(
        <li
          key={`new-${m.id}`}
          data-new-separator=""
          role="separator"
          aria-label="Mensajes nuevos"
          className="relative my-3 flex justify-center border-t border-primary"
        >
          <span className="-mt-3 h-6 rounded-full bg-primary-subtle px-3 text-xs leading-6 font-semibold text-link">
            Mensajes nuevos
          </span>
        </li>,
      );
    }
    const sameGroup =
      !!prev &&
      !newDay &&
      !separated &&
      prev.kind === 'USUARIO' &&
      m.kind === 'USUARIO' &&
      prev.authorUserId === m.authorUserId &&
      new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_MINUTES * 60_000;
    const mine = m.authorUserId !== null && m.authorUserId === myUserId;
    entries.push(
      <MessageItem
        key={m.id}
        message={m}
        mine={mine}
        myUserId={myUserId}
        showAuthor={!sameGroup && !isDirect}
        withAvatarSlot={withAvatarSlot}
        showAvatar={!sameGroup}
        isFirstInGroup={!sameGroup}
        showRead={i === showReadAt}
        editing={editingId === m.id}
        onStartEdit={() => setEditingId(m.id)}
        onCancelEdit={() => {
          setEditingId(null);
          focusMessage(m.id);
        }}
        onSaveEdit={async (body, mentionIds) => {
          await props.onEdit(m.id, body, mentionIds);
          setEditingId(null);
          focusMessage(m.id);
        }}
        onRequestDelete={() => setDeleteId(m.id)}
        highlighted={highlightId === m.id}
      />,
    );
  });

  function focusMessage(id: string): void {
    window.requestAnimationFrame(() => document.getElementById(`m-${id}`)?.focus());
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={containerRef}
        role="log"
        aria-live={props.busy ? 'off' : 'polite'}
        aria-relevant="additions"
        aria-busy={props.busy || undefined}
        aria-label={`Mensajes de ${detail.name}`}
        onScroll={handleScroll}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto bg-background px-3 py-4 focus:outline-none md:px-6"
      >
        <ol>
        {hasOlder ? (
          <li className="flex flex-col items-center gap-2 pb-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={requestOlder}
              loading={props.loadingOlder}
              className="pointer-coarse:min-h-11"
            >
              Cargar mensajes anteriores
            </Button>
            {props.olderError ? (
              <InlineNotice
                tone="danger"
                role="alert"
                action={
                  <Button type="button" variant="outline" size="sm" onClick={requestOlder}>
                    Reintentar
                  </Button>
                }
              >
                No fue posible cargar los mensajes anteriores.
              </InlineNotice>
            ) : null}
          </li>
        ) : (
          <li className="pb-2 text-center text-meta text-muted-foreground">{startText(detail)}</li>
        )}
        {entries}
        {props.pending.map((item) => (
          <PendingItem
            key={item.tempId}
            item={item}
            onRetry={() => props.onRetry(item.tempId)}
            onDiscard={() => props.onDiscard(item.tempId)}
          />
        ))}
        </ol>
      </div>
      {newCount > 0 ? (
        <Button
          type="button"
          size="sm"
          onClick={() => {
            scrollToBottom(true);
            setNewCount(0);
            containerRef.current?.focus();
          }}
          className={cn(
            'absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-card pointer-coarse:min-h-11',
          )}
        >
          <ArrowDown aria-hidden="true" />
          {newCount === 1 ? '1 mensaje nuevo' : `${newCount} mensajes nuevos`}
        </Button>
      ) : null}
      <ConfirmDialog
        open={deleteId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="¿Eliminar este mensaje?"
        description="Se mostrará «Mensaje eliminado» a todas las personas de la conversación. No se puede deshacer."
        confirmLabel="Eliminar"
        onConfirm={async () => {
          const id = deleteId;
          if (!id) return;
          try {
            await props.onDelete(id);
            setDeleteId(null);
            focusMessage(id);
          } catch (err) {
            setDeleteId(null);
            toast.error(err instanceof Error ? err.message : 'No fue posible eliminar el mensaje.');
          }
        }}
      />
    </div>
  );
}
