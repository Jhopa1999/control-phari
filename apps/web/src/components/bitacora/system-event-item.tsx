import * as React from 'react';
import { ArrowRightLeft, Info, OctagonAlert, type LucideIcon } from 'lucide-react';
import { IdChip } from '@/components/id-chip';
import type { TimelineEvent } from '@/lib/bitacora';
import { formatDateTime } from '@/lib/format';

const CATEGORY_ICON: Record<string, LucideIcon> = {
  TAREA: ArrowRightLeft,
  BLOQUEO: OctagonAlert,
};

/**
 * Evento del sistema de la línea de tiempo (una línea, sin tarjeta). El texto lo
 * entrega la API en español, tomado de la auditoría; la web no lo compone.
 */
export function SystemEventItem({
  event,
  at,
  shortTaskCode,
}: {
  event: TimelineEvent;
  at: string;
  /** En la ficha de la tarea el proyecto ya está a la vista: se usa la forma corta (T07). */
  shortTaskCode: boolean;
}): React.ReactElement {
  const Icon = CATEGORY_ICON[event.category] ?? Info;
  const code = event.taskCode ?? event.requestCode;
  return (
    <li className="flex items-start gap-2 py-1">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon aria-hidden="true" className="size-3.5" />
      </span>
      <p className="min-w-0 flex-1 text-meta text-muted-foreground wrap-break-word">
        <span className="text-foreground">{event.text}</span>
        {event.actorName ? ` · ${event.actorName}` : ''}
        {' · '}
        <time dateTime={at} title={formatDateTime(at)} className="tabular-nums">
          {formatDateTime(at)}
        </time>{' '}
        <IdChip code={code} variant={shortTaskCode && event.taskCode ? 'short' : 'full'} copyable={false} />
      </p>
    </li>
  );
}
