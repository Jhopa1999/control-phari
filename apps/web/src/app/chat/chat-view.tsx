'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessagesSquare } from 'lucide-react';
import { ChatThread } from '@/components/chat/chat-thread';
import { ConnectionBanner } from '@/components/chat/connection-banner';
import { ConversationList } from '@/components/chat/conversation-list';
import { ExploreChannelsDialog } from '@/components/chat/explore-channels-dialog';
import { NewConversationDialog } from '@/components/chat/new-conversation-dialog';
import { EmptyState } from '@/components/empty-state';
import { ModuleGate } from '@/components/module-gate';
import { Button } from '@/components/ui/button';
import type { ChatConversationDetail } from '@/lib/chat';
import { cn } from '@/lib/utils';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ChatScreen(): React.ReactElement {
  const router = useRouter();
  const params = useSearchParams();
  const rawC = params.get('c');
  const rawM = params.get('m');
  const conversationId = rawC && UUID.test(rawC) ? rawC : null;
  const jumpToId = rawM && UUID.test(rawM) ? rawM : null;
  const archived = params.get('archivadas') === '1';
  const [newOpen, setNewOpen] = React.useState(false);
  const [exploreOpen, setExploreOpen] = React.useState(false);

  const open = (conversation: ChatConversationDetail): void => {
    router.push(`/chat?c=${conversation.id}`);
  };

  return (
    <div
      className={cn(
        'flex h-[calc(100dvh-3.5rem)] min-h-0 overflow-hidden bg-card',
        '-mx-4 -my-4 md:mx-0 md:my-0 md:h-[calc(100dvh-5.5rem)] md:min-h-[32rem] md:rounded-xl md:shadow-card lg:h-[calc(100dvh-5rem)]',
      )}
    >
      <ConversationList
        selectedId={conversationId}
        archived={archived}
        onNewConversation={() => setNewOpen(true)}
        onExploreChannels={() => setExploreOpen(true)}
        banner={conversationId ? undefined : <ConnectionBanner className="rounded-md" />}
        className={cn(
          'w-full shrink-0 md:w-72 md:border-r md:border-border/60 xl:w-80',
          conversationId ? 'hidden md:flex' : 'flex',
        )}
      />
      {conversationId ? (
        <ChatThread key={conversationId} conversationId={conversationId} jumpToId={jumpToId} />
      ) : (
        <div className="hidden min-w-0 flex-1 items-center justify-center bg-background md:flex">
          <EmptyState
            icon={MessagesSquare}
            title="Elige una conversación"
            description="Selecciona una de la lista o empieza una nueva."
            action={
              <Button type="button" onClick={() => setNewOpen(true)} className="pointer-coarse:min-h-11">
                Nueva conversación
              </Button>
            }
          />
        </div>
      )}
      <NewConversationDialog open={newOpen} onOpenChange={setNewOpen} onCreated={open} />
      <ExploreChannelsDialog open={exploreOpen} onOpenChange={setExploreOpen} onJoined={open} />
    </div>
  );
}

/** Pantalla `/chat`: lista, hilo y detalles; la conversación abierta vive en `?c=`. */
export function ChatView(): React.ReactElement {
  return (
    <ModuleGate
      moduleKey="chat"
      title="Chat"
      copy={{
        title: 'No tienes acceso al chat.',
        children: 'El chat está disponible para el jefe de área, el líder de proceso y el integrante.',
      }}
    >
      <ChatScreen />
    </ModuleGate>
  );
}
