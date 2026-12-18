'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';
import { avatarOf, conversationName } from '@/components/chat/conversation-list';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ChatConversationDetail } from '@/lib/chat';
import { threadSubtitle } from '@/lib/chat-view';
import { cn } from '@/lib/utils';

/** Encabezado del hilo: volver (móvil), avatar, nombre (h2), subtítulo y botón de detalles. */
export function ThreadHeader({
  headingId,
  headingRef,
  detail,
  detailsOpen,
  detailsAsPanel,
  onToggleDetails,
}: {
  headingId: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  detail: ChatConversationDetail | null;
  detailsOpen: boolean;
  /** `true` en ≥ 1280 px: el botón abre y cierra una columna (aria-pressed); si no, un cajón. */
  detailsAsPanel: boolean;
  onToggleDetails: () => void;
}): React.ReactElement {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border/60 bg-card px-3">
      <Link
        href="/chat"
        aria-label="Volver a conversaciones"
        className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'md:hidden pointer-coarse:size-11')}
      >
        <ArrowLeft aria-hidden="true" />
      </Link>
      {detail ? (
        <>
          {avatarOf(detail)}
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 id={headingId} ref={headingRef} tabIndex={-1} className="truncate text-sm font-semibold focus:outline-none">
              {conversationName(detail)}
            </h2>
            <p className="truncate text-meta text-muted-foreground">{threadSubtitle(detail)}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Detalles de la conversación"
            aria-pressed={detailsAsPanel ? detailsOpen : undefined}
            aria-haspopup={detailsAsPanel ? undefined : 'dialog'}
            onClick={onToggleDetails}
            className="pointer-coarse:size-11"
          >
            <Info aria-hidden="true" />
          </Button>
        </>
      ) : (
        <div className="flex flex-1 flex-col gap-1.5" aria-hidden="true">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      )}
    </header>
  );
}
