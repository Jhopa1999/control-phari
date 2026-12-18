'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessagesSquare } from 'lucide-react';
import { useChatEnabled, useChatUnread } from '@/components/chat/chat-provider';
import { buttonVariants } from '@/components/ui/button';
import { LabelTooltip } from '@/components/ui/tooltip';
import { formatBadge } from '@/lib/chat-format';
import { cn } from '@/lib/utils';

/**
 * Icono del chat en la cabecera, junto a la campana, con el contador de no
 * leídos. Es un enlace a `/chat`. En `bg-primary` sin menciones y en
 * `bg-destructive` si hay menciones sin leer. El nombre accesible contiene el
 * texto visible de la insignia (WCAG 2.5.3).
 */
export function ChatTrigger({
  className,
  tooltip = true,
}: {
  className?: string;
  /** El tooltip solo se ofrece en escritorio. */
  tooltip?: boolean;
}): React.ReactElement | null {
  const enabled = useChatEnabled();
  const { total, mentions } = useChatUnread();
  const pathname = usePathname();
  if (!enabled) return null;

  const current = pathname === '/chat' || pathname.startsWith('/chat/');
  const label =
    total > 0
      ? `Chat, ${formatBadge(total)} sin leer${mentions > 0 ? `, ${formatBadge(mentions)} con mención` : ''}`
      : 'Chat';

  const link = (
    <Link
      href="/chat"
      aria-label={label}
      aria-current={current ? 'page' : undefined}
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        'relative',
        current && 'bg-accent',
        className,
      )}
    >
      <MessagesSquare aria-hidden="true" />
      {total > 0 ? (
        <span
          aria-hidden="true"
          className={cn(
            'absolute -right-1 -top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 text-[11px] font-semibold leading-none tabular-nums ring-2 ring-card',
            mentions > 0
              ? 'bg-destructive text-destructive-foreground'
              : 'bg-primary text-primary-foreground',
          )}
        >
          {formatBadge(total)}
        </span>
      ) : null}
    </Link>
  );

  return tooltip ? <LabelTooltip label="Chat" side="bottom">{link}</LabelTooltip> : link;
}
