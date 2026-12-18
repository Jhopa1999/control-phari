'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, Hash, Megaphone, MessagesSquare, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useChat } from '@/components/chat/chat-provider';
import { Composer } from '@/components/chat/composer';
import { ConnectionBanner } from '@/components/chat/connection-banner';
import { DetailsPanel } from '@/components/chat/details-panel';
import { MessageList } from '@/components/chat/message-list';
import { ThreadHeader } from '@/components/chat/thread-header';
import { useThread } from '@/components/chat/use-thread';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { InlineNotice } from '@/components/inline-notice';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useActor } from '@/lib/actor-context';
import { classifyError } from '@/lib/api-error';
import { joinChatChannel, updateChatConversation } from '@/lib/chat';
import { affordancesOf, postBlockOf, type PostBlock } from '@/lib/chat-view';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';

const SKELETON_BUBBLES = [
  { side: 'left', width: 'w-3/5' },
  { side: 'right', width: 'w-2/5' },
  { side: 'left', width: 'w-1/2' },
  { side: 'right', width: 'w-3/5' },
  { side: 'left', width: 'w-2/5' },
] as const;

function BlockNotice({
  block,
  canUnarchive,
  onJoin,
  onUnarchive,
  joining,
}: {
  block: Exclude<PostBlock, null>;
  canUnarchive: boolean;
  onJoin: () => void;
  onUnarchive: () => void;
  joining: boolean;
}): React.ReactElement {
  const body = {
    ARCHIVED: { tone: 'neutral', icon: Archive, text: 'Esta conversación está archivada. Solo puedes leerla.' },
    ANNOUNCE_ONLY: {
      tone: 'info',
      icon: Megaphone,
      text: 'Solo el dueño y las jefaturas pueden publicar en este canal.',
    },
    NOT_MEMBER: { tone: 'info', icon: Hash, text: 'Estás viendo este canal sin ser miembro.' },
    PEER_INACTIVE: { tone: 'neutral', icon: UserX, text: 'Esta persona está inactiva. Ya no puedes escribirle.' },
  } as const;
  const item = body[block];
  return (
    <div className="border-t border-border/60 bg-card px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-6">
      <InlineNotice
        tone={item.tone}
        icon={item.icon}
        action={
          block === 'NOT_MEMBER' ? (
            <Button type="button" size="sm" onClick={onJoin} loading={joining} className="pointer-coarse:min-h-11">
              Unirme al canal
            </Button>
          ) : block === 'ARCHIVED' && canUnarchive ? (
            <Button type="button" size="sm" variant="outline" onClick={onUnarchive} className="pointer-coarse:min-h-11">
              Desarchivar
            </Button>
          ) : undefined
        }
      >
        {item.text}
      </InlineNotice>
    </div>
  );
}

/**
 * Columna del hilo: encabezado, aviso de conexión, mensajes, compositor (o el
 * aviso que lo sustituye) y los detalles (columna en ≥ 1280 px, cajón debajo).
 * Se monta con `key={conversationId}`.
 */
export function ChatThread({
  conversationId,
  jumpToId,
}: {
  conversationId: string;
  jumpToId: string | null;
}): React.ReactElement {
  const router = useRouter();
  const { permissions } = useActor();
  const { userId, refreshUnread } = useChat();
  const thread = useThread(conversationId);
  const { detail, status } = thread;
  const wideDetails = useMediaQuery('(min-width: 1280px)');
  const desktop = useMediaQuery('(min-width: 768px)');
  const [panelOpen, setPanelOpen] = React.useState(true);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [joining, setJoining] = React.useState(false);
  const headingId = `chat-hilo-${conversationId}`;
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const isJefe = permissions?.roleCodes.includes('JEFE_AREA') ?? false;
  const block = detail ? postBlockOf(detail) : null;
  const previousBlock = React.useRef<PostBlock>(null);

  // Si el compositor desaparece, el foco pasa al encabezado del hilo.
  React.useEffect(() => {
    if (previousBlock.current === null && block !== null && detail) headingRef.current?.focus();
    previousBlock.current = block;
  }, [block, detail]);

  // En móvil, abrir una conversación enfoca el encabezado (sin abrir el teclado).
  React.useEffect(() => {
    if (!desktop && status === 'ready') headingRef.current?.focus();
  }, [desktop, status]);

  const { reloadDetail } = thread;
  const afterChange = React.useCallback(() => {
    reloadDetail();
    refreshUnread();
  }, [reloadDetail, refreshUnread]);

  async function join(): Promise<void> {
    setJoining(true);
    try {
      await joinChatChannel(conversationId);
      toast.success(`Te uniste a #${(detail?.name ?? '').replace(/^#/, '')}`);
      thread.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No fue posible unirte al canal.');
    } finally {
      setJoining(false);
    }
  }

  async function unarchive(): Promise<void> {
    try {
      await updateChatConversation(conversationId, { archived: false });
      thread.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No fue posible desarchivar el canal.');
    }
  }

  const toggleDetails = (): void => {
    if (wideDetails) setPanelOpen((open) => !open);
    else setSheetOpen(true);
  };

  const classified = status === 'error' ? classifyError(thread.error) : null;
  const detailsPanel = detail ? (
    <DetailsPanel
      conversation={detail}
      myUserId={userId}
      isJefe={isJefe}
      onChanged={afterChange}
      onLeft={() => router.push('/chat')}
    />
  ) : null;

  const noMessages = status === 'ready' && thread.messages.length === 0 && thread.pending.length === 0;

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section aria-labelledby={headingId} aria-label={detail ? undefined : 'Conversación'} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ThreadHeader
          headingId={headingId}
          headingRef={headingRef}
          detail={detail}
          detailsOpen={wideDetails ? panelOpen : sheetOpen}
          detailsAsPanel={wideDetails}
          onToggleDetails={toggleDetails}
        />
        <ConnectionBanner className="rounded-none" />
        {status === 'loading' ? (
          <div aria-busy="true" className="flex min-h-0 flex-1 flex-col gap-3 bg-background p-4">
            <p role="status" className="sr-only">
              Cargando mensajes…
            </p>
            {SKELETON_BUBBLES.map((bubble, index) => (
              <Skeleton
                key={index}
                aria-hidden="true"
                className={cn('h-10 rounded-xl', bubble.width, bubble.side === 'right' && 'self-end')}
              />
            ))}
          </div>
        ) : null}
        {classified ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-background">
            {classified.kind === 'notFound' ? (
              <>
                <ErrorState
                  error={thread.error}
                  title="No se encontró esta conversación."
                  message="No existe o ya no formas parte de ella."
                />
                <Link href="/chat" className={cn(buttonVariants({ variant: 'outline' }), 'pointer-coarse:min-h-11')}>
                  Volver a la lista
                </Link>
              </>
            ) : (
              <ErrorState error={thread.error} onRetry={thread.reload} />
            )}
          </div>
        ) : null}
        {status === 'ready' && detail ? (
          <>
            {noMessages ? (
              <div className="flex min-h-0 flex-1 items-center justify-center bg-background">
                {block === 'ANNOUNCE_ONLY' ? (
                  <EmptyState size="compact" icon={MessagesSquare} title="Todavía no hay anuncios." />
                ) : (
                  <EmptyState
                    size="compact"
                    icon={MessagesSquare}
                    title="Todavía no hay mensajes."
                    description="Escribe el primero para empezar la conversación."
                  />
                )}
              </div>
            ) : (
              <MessageList
                detail={detail}
                messages={thread.messages}
                pending={thread.pending}
                myUserId={userId}
                firstUnreadId={thread.firstUnreadId}
                jumpToId={jumpToId}
                hasOlder={thread.hasOlder}
                loadingOlder={thread.loadingOlder}
                olderError={thread.olderError}
                busy={thread.loadingOlder}
                onLoadOlder={thread.loadOlder}
                onEdit={thread.edit}
                onDelete={thread.remove}
                onRetry={thread.retry}
                onDiscard={thread.discard}
                onMarkRead={thread.markRead}
              />
            )}
            {block === null ? (
              <Composer
                detail={detail}
                onSend={thread.send}
                failure={thread.sendFailure}
                focusOnMount={desktop}
              />
            ) : (
              <BlockNotice
                block={block}
                canUnarchive={affordancesOf(detail, isJefe).canArchive}
                onJoin={() => void join()}
                onUnarchive={() => void unarchive()}
                joining={joining}
              />
            )}
          </>
        ) : null}
      </section>
      {wideDetails && panelOpen && detailsPanel ? (
        <aside
          aria-label="Detalles de la conversación"
          className="hidden w-80 shrink-0 overflow-y-auto border-l border-border/60 bg-card xl:block"
        >
          <div className="flex h-14 items-center border-b border-border/60 px-4">
            <h3 className="text-sm font-semibold">Detalles de la conversación</h3>
          </div>
          {detailsPanel}
        </aside>
      ) : null}
      {!wideDetails && detailsPanel ? (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent
            side="right"
            closeLabel="Cerrar detalles"
            aria-describedby={undefined}
            className="w-full overflow-y-auto sm:w-[360px] sm:max-w-none"
          >
            <SheetTitle className="border-b border-border/60 px-4 py-4 pr-12">Detalles de la conversación</SheetTitle>
            {detailsPanel}
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  );
}
