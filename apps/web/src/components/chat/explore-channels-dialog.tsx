'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { joinChatChannel, listChatChannels, type ChatChannel, type ChatConversationDetail } from '@/lib/chat';
import { cn } from '@/lib/utils';

const DEBOUNCE_MS = 250;

type Status = 'loading' | 'ready' | 'error';

function Body({
  onJoined,
  onClose,
}: {
  onJoined: (conversation: ChatConversationDetail) => void;
  onClose: () => void;
}): React.ReactElement {
  const [query, setQuery] = React.useState('');
  const [items, setItems] = React.useState<ChatChannel[]>([]);
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(false);
  const [status, setStatus] = React.useState<Status>('loading');
  const [error, setError] = React.useState<unknown>(null);
  const [attempt, setAttempt] = React.useState(0);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [joining, setJoining] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setStatus('loading');
      listChatChannels(query, 1)
        .then((data) => {
          if (cancelled) return;
          setItems(data.items);
          setHasMore(data.hasMore);
          setPage(1);
          setStatus('ready');
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setError(err);
          setStatus('error');
        });
    }, query === '' && attempt === 0 ? 0 : DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, attempt]);

  function loadMore(): void {
    setLoadingMore(true);
    listChatChannels(query, page + 1)
      .then((data) => {
        setItems((current) => [...current, ...data.items]);
        setHasMore(data.hasMore);
        setPage(page + 1);
      })
      .catch((err: unknown) => toast.error(err instanceof Error ? err.message : 'No fue posible cargar más canales.'))
      .finally(() => setLoadingMore(false));
  }

  async function join(channel: ChatChannel): Promise<void> {
    setJoining(channel.id);
    try {
      const joined = await joinChatChannel(channel.id);
      toast.success(`Te uniste a #${channel.name.replace(/^#/, '')}`);
      onJoined(joined);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No fue posible unirte al canal.');
      setJoining(null);
    }
  }

  return (
    <DialogBody className="flex flex-col gap-3 py-2">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Buscar canales"
          placeholder="Buscar canales"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="pl-8"
        />
      </div>
      {status === 'loading' ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <p role="status" className="sr-only">
            Cargando canales…
          </p>
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} aria-hidden="true" className="h-16 rounded-md" />
          ))}
        </div>
      ) : null}
      {status === 'error' ? (
        <ErrorState size="compact" error={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : null}
      {status === 'ready' && items.length === 0 ? (
        query.trim() === '' ? (
          <EmptyState
            size="compact"
            title="No hay canales públicos todavía."
            description="Los jefes de área y los líderes de proceso pueden crearlos."
          />
        ) : (
          <EmptyState size="compact" title={`Ningún canal coincide con «${query.trim()}».`} />
        )
      ) : null}
      {status === 'ready' && items.length > 0 ? (
        <ul aria-label="Canales públicos" className="divide-y divide-border/60 rounded-md border border-border-strong">
          {items.map((channel) => (
            <li key={channel.id} className="flex items-start gap-3 p-3">
              <ChatAvatar kind="channel" announceOnly={channel.announceOnly} />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/chat?c=${channel.id}`}
                    onClick={onClose}
                    className="font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    aria-label={`Ver canal ${channel.name}`}
                  >
                    {channel.name}
                  </Link>
                  {channel.announceOnly ? <Badge variant="info">Solo anuncios</Badge> : null}
                </div>
                {channel.description ? (
                  <p className="line-clamp-2 text-meta text-muted-foreground">{channel.description}</p>
                ) : null}
                <p className="text-meta text-muted-foreground">
                  {channel.memberCount} {channel.memberCount === 1 ? 'miembro' : 'miembros'}
                </p>
              </div>
              {channel.isMember ? (
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden items-center gap-1 text-meta text-muted-foreground sm:flex">
                    <Check aria-hidden="true" className="size-3.5" />
                    Ya eres miembro
                  </span>
                  <Link
                    href={`/chat?c=${channel.id}`}
                    onClick={onClose}
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'pointer-coarse:min-h-11')}
                  >
                    Abrir
                    <span className="sr-only">{` ${channel.name}, ya eres miembro`}</span>
                  </Link>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={joining !== null}
                  onClick={() => void join(channel)}
                  className="shrink-0 pointer-coarse:min-h-11"
                  aria-label={`Unirme a ${channel.name}`}
                >
                  {joining === channel.id ? 'Uniéndote…' : 'Unirme'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {status === 'ready' && hasMore ? (
        <Button type="button" variant="outline" onClick={loadMore} loading={loadingMore} className="self-center">
          Cargar más
        </Button>
      ) : null}
    </DialogBody>
  );
}

/** Diálogo «Explorar canales»: canales públicos con búsqueda, paginación y «Unirme». */
export function ExploreChannelsDialog({
  open,
  onOpenChange,
  onJoined,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJoined: (conversation: ChatConversationDetail) => void;
}): React.ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Explorar canales</DialogTitle>
          <DialogDescription className="sr-only">Canales públicos a los que puedes unirte.</DialogDescription>
        </DialogHeader>
        <Body
          onClose={() => onOpenChange(false)}
          onJoined={(conversation) => {
            onOpenChange(false);
            onJoined(conversation);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
