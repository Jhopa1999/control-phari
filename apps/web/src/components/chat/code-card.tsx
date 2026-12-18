'use client';

import * as React from 'react';
import Link from 'next/link';
import { useChat } from '@/components/chat/chat-provider';
import { IdChip } from '@/components/id-chip';
import { StatusBadge } from '@/components/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useActor } from '@/lib/actor-context';
import { resolveDestination, type CodeResolution } from '@/lib/code-search';
import { cn } from '@/lib/utils';

type CardState = { kind: 'idle' } | { kind: 'loading' } | { kind: 'found'; resolution: CodeResolution } | { kind: 'none' };

/**
 * Ficha de un código vivo (PRY-xxxx). Se resuelve solo cuando entra en pantalla
 * y se cachea por código. Sin permiso, sin existir o con error no hay ficha ni
 * mensaje: solo queda el chip del texto, para no revelar si el código existe.
 */
export function CodeCard({ code, onOwnBubble }: { code: string; onOwnBubble: boolean }): React.ReactElement | null {
  const { resolveCodeCached } = useChat();
  const { allowedModules } = useActor();
  const ref = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<CardState>({ kind: 'idle' });

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setState({ kind: 'loading' });
        void resolveCodeCached(code).then((result) => {
          if (cancelled) return;
          setState(result.kind === 'found' ? { kind: 'found', resolution: result.resolution } : { kind: 'none' });
        });
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [code, resolveCodeCached]);

  if (state.kind === 'none') return null;
  if (state.kind === 'found') {
    const { resolution } = state;
    const href = resolveDestination(resolution, allowedModules);
    const badgeKind = resolution.type === 'TASK' ? 'task' : 'request';
    const badgeValue = resolution.type === 'TASK' ? resolution.status : resolution.requestStatus;
    const body = (
      <>
        <IdChip code={resolution.code} copyable={false} />
        <span className="min-w-0 flex-1 truncate font-medium text-foreground">{resolution.title}</span>
        <StatusBadge kind={badgeKind} value={badgeValue} />
      </>
    );
    const cardClass = cn(
      'flex items-center gap-2 rounded-lg border border-border/60 px-2.5 py-1.5 text-meta',
      onOwnBubble ? 'bg-card/70' : 'bg-muted/40',
    );
    return href ? (
      <Link
        href={href}
        className={cn(cardClass, 'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring')}
      >
        {body}
      </Link>
    ) : (
      <div className={cardClass}>{body}</div>
    );
  }
  return (
    <div ref={ref}>
      {state.kind === 'loading' ? <Skeleton aria-hidden="true" className="h-10 w-full rounded-lg" /> : <div className="h-px" />}
    </div>
  );
}
