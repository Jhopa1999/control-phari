'use client';

import * as React from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, Compass, MessagesSquare, Search, SquarePen, X } from 'lucide-react';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { useConversations } from '@/components/chat/use-conversations';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SegmentedRadio } from '@/components/ui/segmented-radio';
import { Skeleton } from '@/components/ui/skeleton';
import { LabelTooltip } from '@/components/ui/tooltip';
import { useActor } from '@/lib/actor-context';
import type { ChatConversation } from '@/lib/chat';
import { formatBadge, normalizeSearch, rowTime } from '@/lib/chat-format';
import { personLabel, previewOf, typeLabel } from '@/lib/chat-view';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'DIRECTO' | 'GRUPO' | 'CANAL';

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'DIRECTO', label: 'Directos' },
  { value: 'GRUPO', label: 'Grupos' },
  { value: 'CANAL', label: 'Canales' },
];

/** Nombre mostrado de la conversación (el de la API; «(inactivo)» en un directo). */
export function conversationName(c: ChatConversation): string {
  if (c.type === 'DIRECTO' && c.otherUser) return personLabel(c.name, c.otherUser.active);
  return c.name;
}

export function avatarOf(c: ChatConversation): React.ReactElement {
  if (c.type === 'DIRECTO') return <ChatAvatar kind="person" name={c.name} />;
  if (c.type === 'GRUPO') return <ChatAvatar kind="group" />;
  return <ChatAvatar kind="channel" announceOnly={c.announceOnly} isPrivate={c.visibility === 'PRIVADO'} />;
}

function ConversationRow({
  conversation: c,
  selected,
  myName,
}: {
  conversation: ChatConversation;
  selected: boolean;
  myName: string | null;
}): React.ReactElement {
  const name = conversationName(c);
  const preview = previewOf(c, myName);
  const time = c.lastMessageAt ? rowTime(c.lastMessageAt) : '';
  // El nombre accesible sale del texto visible (WCAG 2.5.3); este resumen solo
  // añade lo que la fila comunica con iconos o números sueltos.
  const summary = [
    typeLabel(c),
    c.unreadCount > 0 ? `${formatBadge(c.unreadCount)} sin leer` : '',
    c.mentionCount > 0 ? `${formatBadge(c.mentionCount)} con mención` : '',
    c.archivedAt ? 'archivada' : '',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <li>
      <Link
        href={`/chat?c=${c.id}${c.archivedAt ? '&archivadas=1' : ''}`}
        aria-current={selected ? 'true' : undefined}
        data-conversation-id={c.id}
        className={cn(
          'relative flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring forced-colors:focus-visible:outline-[Highlight]',
          selected &&
            'bg-primary-subtle before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r before:bg-primary forced-colors:outline forced-colors:before:bg-[Highlight]',
        )}
      >
        {avatarOf(c)}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn('truncate text-sm', c.unreadCount > 0 ? 'font-semibold' : 'font-medium')}>
              {name}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{time}</span>
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground">
              {c.archivedAt ? (
                <>
                  <Archive className="size-3.5 shrink-0" />
                  <span className="shrink-0">Archivada ·</span>
                </>
              ) : null}
              <span className="truncate">{preview}</span>
            </span>
            <span className="sr-only">{`, ${summary}`}</span>
            <span aria-hidden="true" className="flex shrink-0 items-center gap-1">
              {c.mentionCount > 0 ? (
                <span className="rounded-full bg-destructive px-1.5 text-[11px] font-semibold leading-[1.125rem] text-destructive-foreground tabular-nums">
                  @ {formatBadge(c.mentionCount)}
                </span>
              ) : null}
              {c.unreadCount > 0 ? (
                <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-[1.125rem] text-primary-foreground tabular-nums">
                  {formatBadge(c.unreadCount)}
                </span>
              ) : null}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

const ROW_SKELETONS = [0, 1, 2, 3, 4, 5];

export interface ConversationListProps {
  selectedId: string | null;
  archived: boolean;
  onNewConversation: () => void;
  onExploreChannels: () => void;
  /** Aviso de conexión bajo el encabezado (móvil, sin hilo abierto). */
  banner?: React.ReactNode;
  className?: string;
}

function ConversationListInner({
  selectedId,
  archived,
  onNewConversation,
  onExploreChannels,
  banner,
  className,
}: ConversationListProps): React.ReactElement {
  const { permissions } = useActor();
  const myName = permissions?.name ?? null;
  const { items, status, error, reload, setFrozen } = useConversations(archived);
  const [filter, setFilter] = React.useState<Filter>('all');
  const [query, setQuery] = React.useState('');

  const visible = React.useMemo(() => {
    const needle = normalizeSearch(query);
    return items.filter(
      (c) =>
        (filter === 'all' || c.type === filter) &&
        (needle === '' || normalizeSearch(conversationName(c)).includes(needle)),
    );
  }, [items, filter, query]);

  const emptyBody = ((): React.ReactElement | null => {
    if (status !== 'ready' || visible.length > 0) return null;
    if (archived) return <EmptyState size="compact" title="No tienes conversaciones archivadas." />;
    if (items.length === 0) {
      return (
        <EmptyState
          icon={MessagesSquare}
          title="Aún no tienes conversaciones."
          description="Escribe a alguien de tu equipo o únete a un canal para empezar."
          action={
            <Button type="button" size="sm" onClick={onNewConversation} className="pointer-coarse:min-h-11">
              Nueva conversación
            </Button>
          }
          secondaryAction={
            <Button type="button" size="sm" variant="outline" onClick={onExploreChannels} className="pointer-coarse:min-h-11">
              Explorar canales
            </Button>
          }
        />
      );
    }
    if (query.trim() !== '') {
      return (
        <EmptyState
          size="compact"
          title={`Ninguna conversación coincide con «${query.trim()}».`}
          action={
            <Button type="button" variant="link" size="sm" onClick={() => setQuery('')}>
              Borrar búsqueda
            </Button>
          }
        />
      );
    }
    return (
      <EmptyState
        size="compact"
        title="No hay conversaciones en esta categoría."
        action={
          <Button type="button" variant="link" size="sm" onClick={() => setFilter('all')}>
            Ver todas
          </Button>
        }
      />
    );
  })();

  return (
    <nav aria-label="Conversaciones" className={cn('flex min-h-0 flex-col bg-card', className)}>
      <div className="flex flex-col gap-2 px-3 pt-3 pb-2">
        <div className="flex items-center justify-between gap-2">
          {archived ? (
            <Link
              href="/chat"
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'pointer-coarse:min-h-11 -ml-2')}
            >
              <ArrowLeft aria-hidden="true" />
              Volver a conversaciones
            </Link>
          ) : null}
          <h1 className={cn('font-heading text-base font-bold', archived && 'sr-only')}>Chat</h1>
          <div className="flex items-center gap-1">
            <LabelTooltip label="Nueva conversación" side="bottom">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Nueva conversación"
                onClick={onNewConversation}
                className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <SquarePen aria-hidden="true" />
              </Button>
            </LabelTooltip>
            <LabelTooltip label="Explorar canales" side="bottom">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Explorar canales"
                onClick={onExploreChannels}
                className="pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                <Compass aria-hidden="true" />
              </Button>
            </LabelTooltip>
          </div>
        </div>
        {archived ? <h2 className="text-sm font-semibold">Archivadas</h2> : null}
        {banner}
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Buscar conversaciones"
            placeholder="Buscar conversaciones"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pr-9 pl-8 [&::-webkit-search-cancel-button]:hidden"
          />
          {query !== '' ? (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-9"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          ) : null}
        </div>
        <span id="chat-filtro-etiqueta" className="sr-only">
          Tipo de conversación
        </span>
        <SegmentedRadio
          id="chat-filtro"
          name="chat-filtro"
          labelledBy="chat-filtro-etiqueta"
          options={FILTER_OPTIONS}
          value={filter}
          onValueChange={(value) => setFilter(value as Filter)}
          optionClassName="pointer-coarse:min-h-11 flex-1"
          className="w-full"
        />
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto border-t border-border/60"
        onPointerEnter={() => setFrozen(true)}
        onPointerLeave={() => setFrozen(false)}
        onFocus={() => setFrozen(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFrozen(false);
        }}
      >
        {status === 'loading' ? (
          <>
            <p role="status" className="sr-only">
              Cargando conversaciones…
            </p>
            <ul aria-busy="true" aria-hidden="true">
              {ROW_SKELETONS.map((key) => (
                <li key={key} className="flex min-h-16 items-center gap-3 px-3 py-2">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {status === 'error' ? <ErrorState size="compact" error={error} onRetry={reload} /> : null}
        {emptyBody}
        {status === 'ready' && visible.length > 0 ? (
          <ul aria-label="Conversaciones">
            {visible.map((c) => (
              <ConversationRow key={c.id} conversation={c} selected={c.id === selectedId} myName={myName} />
            ))}
          </ul>
        ) : null}
      </div>
      {!archived ? (
        <div className="border-t border-border/60 px-3 py-2">
          <Link
            href="/chat?archivadas=1"
            className={cn(buttonVariants({ variant: 'link', size: 'sm' }), 'pointer-coarse:min-h-11')}
          >
            Ver conversaciones archivadas
          </Link>
        </div>
      ) : null}
    </nav>
  );
}

/** Lista de conversaciones con filtro, búsqueda local por nombre y archivadas. */
export function ConversationList(props: ConversationListProps): React.ReactElement {
  // Al pasar de activas a archivadas se remonta para volver a cargar desde cero.
  return <ConversationListInner key={props.archived ? 'archivadas' : 'activas'} {...props} />;
}
