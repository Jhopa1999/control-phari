'use client';

import * as React from 'react';
import Link from 'next/link';
import { OctagonAlert } from 'lucide-react';
import { DisabledReason } from '@/components/disabled-reason';
import { IdChip } from '@/components/id-chip';
import { RichText } from '@/components/rich-text';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import type { RestrictionPeriod } from '@/lib/bitacora';
import { followUpSummary, formatRestrictionDays, periodAriaLabel, periodRangeLabel } from '@/lib/bitacora-format';
import { formatDateOnlyWithWeekday, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

function Safe({ body }: { body: string }): React.ReactElement {
  return (
    <RichText
      body={body}
      mentionLabels={[]}
      myLabel={null}
      surface="plain"
      resolveCodes={false}
      className="text-sm wrap-break-word"
    />
  );
}

/** Objeto del periodo cuando el bloque está en la solicitud: la tarea o toda la solicitud. */
function PeriodObject({ period, showObject }: { period: RestrictionPeriod; showObject: boolean }): React.ReactElement | null {
  if (!showObject) return null;
  if (!period.taskId || !period.taskCode) {
    return <p className="text-sm font-medium">Toda la solicitud</p>;
  }
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-sm">
      <IdChip code={period.taskCode} variant="full" copyable={false} />
      <span className="min-w-0 wrap-break-word font-medium">
        {period.taskDeleted ? `${period.taskTitle ?? ''} (eliminada del plan)`.trim() : (period.taskTitle ?? '')}
      </span>
    </p>
  );
}

/** Periodo abierto: tarjeta destacada con motivo completo y la acción de seguimiento. */
export function OpenPeriodCard({
  period,
  showObject,
  writeBlockedReason,
  taskHref,
  onAddFollowUp,
  onGoSummary,
}: {
  period: RestrictionPeriod;
  showObject: boolean;
  writeBlockedReason: string | null;
  taskHref: ((taskId: string) => string) | null;
  onAddFollowUp: (period: RestrictionPeriod) => void;
  /** En la tarea: lleva a «Resumen», donde se cambia el estado para cerrar la restricción. */
  onGoSummary: (() => void) | null;
}): React.ReactElement {
  const reasonId = React.useId();
  const blocked = writeBlockedReason !== null;
  return (
    <article
      aria-labelledby={`${reasonId}-titulo`}
      className="flex flex-col gap-2 rounded-xl border border-l-4 border-danger-border border-l-danger bg-danger-subtle p-4 text-foreground forced-colors:border-2"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 id={`${reasonId}-titulo`} className="flex items-center gap-2 font-heading text-base font-semibold text-danger">
          <OctagonAlert aria-hidden="true" className="size-4 shrink-0" />
          Restricción abierta
        </h3>
        <span title={formatDateTime(period.startedAt)} className="shrink-0 font-semibold tabular-nums">
          {formatRestrictionDays(period.durationDays)}
        </span>
      </div>
      <PeriodObject period={period} showObject={showObject} />
      <p className="flex flex-wrap items-center gap-x-2 text-sm">
        <span>
          {`Desde el ${formatDateOnlyWithWeekday(period.startedAt)}${period.startedBy ? ` · Bloqueada por ${period.startedBy.name}` : ''}`}
        </span>
        {period.origin === 'MIGRACION' ? <Badge variant="neutral">Inicio aproximado</Badge> : null}
      </p>
      <div className="flex flex-col gap-0.5">
        <span className="text-meta font-medium">Motivo</span>
        {period.reason.trim() === '' ? (
          <p className="text-sm">Sin motivo registrado.</p>
        ) : (
          <Safe body={period.reason} />
        )}
      </div>
      <p className="text-sm text-muted-foreground">{followUpSummary(period.notesCount, period.lastNoteAt)}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="max-sm:min-h-11"
          unavailable={blocked}
          aria-describedby={blocked ? `${reasonId}-motivo` : undefined}
          onClick={() => onAddFollowUp(period)}
        >
          Agregar nota de seguimiento
        </Button>
        {taskHref && period.taskId && !period.taskDeleted ? (
          <Link
            href={taskHref(period.taskId)}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'max-sm:min-h-11')}
          >
            Abrir la tarea
          </Link>
        ) : null}
      </div>
      {blocked ? <DisabledReason id={`${reasonId}-motivo`}>{writeBlockedReason}</DisabledReason> : null}
      {onGoSummary ? (
        <p className="text-meta text-muted-foreground">
          Para cerrar esta restricción, cambia el estado de la tarea en Resumen.{' '}
          <Button type="button" variant="link" size="sm" className="text-meta" onClick={onGoSummary}>
            Ir a Resumen
          </Button>
        </p>
      ) : null}
    </article>
  );
}

/** Periodo cerrado: fila plegable con fechas, duración, motivo y nota de cierre. */
export function ClosedPeriodRow({
  period,
  showObject,
}: {
  period: RestrictionPeriod;
  showObject: boolean;
}): React.ReactElement {
  const byStateChange = period.closedBy === 'CAMBIO_ESTADO';
  return (
    <li>
      <details className="group">
        <summary
          aria-label={periodAriaLabel(period)}
          className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]"
        >
          <span className="font-medium tabular-nums">{periodRangeLabel(period)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatRestrictionDays(period.durationDays)}</span>
          {showObject && period.taskCode ? <IdChip code={period.taskCode} variant="full" copyable={false} /> : null}
        </summary>
        <div className="flex flex-col gap-1.5 px-3 pb-3 text-sm">
          {period.origin === 'MIGRACION' ? <Badge variant="neutral" className="self-start">Inicio aproximado</Badge> : null}
          <p>
            {byStateChange
              ? (period.closingNote ?? 'Cerrada por cambio de estado.')
              : `Cerrada${period.endedBy ? ` por ${period.endedBy.name}` : ''}`}
          </p>
          <div className="flex flex-col gap-0.5">
            <span className="text-meta font-medium">Motivo</span>
            <Safe body={period.reason.trim() === '' ? 'Sin motivo registrado.' : period.reason} />
          </div>
          {!byStateChange ? (
            period.closingNote ? (
              <div className="flex flex-col gap-0.5">
                <span className="text-meta font-medium">Nota de cierre</span>
                <Safe body={period.closingNote} />
              </div>
            ) : (
              <p className="text-muted-foreground">Sin nota de cierre.</p>
            )
          ) : null}
          <p className="text-muted-foreground">
            {period.notesCount === 1 ? '1 nota de seguimiento' : `${period.notesCount} notas de seguimiento`}
          </p>
        </div>
      </details>
    </li>
  );
}
