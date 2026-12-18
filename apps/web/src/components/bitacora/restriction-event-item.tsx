import * as React from 'react';
import { CircleCheck, OctagonAlert } from 'lucide-react';
import { IdChip } from '@/components/id-chip';
import { RichText } from '@/components/rich-text';
import { Badge } from '@/components/ui/badge';
import type { RestrictionPeriod } from '@/lib/bitacora';
import { formatRestrictionDays } from '@/lib/bitacora-format';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Texto plano con el render seguro (motivo y nota de cierre). */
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

/**
 * Apertura o cierre de un periodo de restricción dentro de la línea de tiempo.
 * Se distinguen sin depender del color: icono, título y tarjeta.
 */
export function RestrictionEventItem({
  kind,
  period,
  at,
  showTaskTitle,
}: {
  kind: 'OPENED' | 'CLOSED';
  period: RestrictionPeriod;
  at: string;
  /** En la solicitud con alcance «Proyecto y tareas»: se nombra la tarea. */
  showTaskTitle: boolean;
}): React.ReactElement {
  const opened = kind === 'OPENED';
  const Icon = opened ? OctagonAlert : CircleCheck;
  const code = period.taskCode ?? period.requestCode;
  const byStateChange = period.closedBy === 'CAMBIO_ESTADO';
  return (
    <li
      className={cn(
        'flex flex-col gap-1 rounded-xl border p-3 forced-colors:border-2',
        opened
          ? 'border-danger-border bg-danger-subtle text-foreground'
          : 'border-success-border bg-success-subtle text-foreground',
      )}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Icon aria-hidden="true" className={cn('size-4 shrink-0', opened ? 'text-danger' : 'text-success')} />
        <span className={cn('font-semibold', opened ? 'text-danger' : 'text-success')}>
          {opened ? 'Restricción abierta' : 'Restricción cerrada'}
        </span>
        <IdChip code={code} variant="full" copyable={false} />
        {showTaskTitle && period.taskTitle ? <span className="min-w-0 truncate">{period.taskTitle}</span> : null}
        <span aria-hidden="true">·</span>
        <time dateTime={at} title={formatDateTime(at)} className="tabular-nums">
          {formatDateTime(at)}
        </time>
        {!opened ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-medium tabular-nums">{formatRestrictionDays(period.durationDays)}</span>
          </>
        ) : null}
        {opened && period.origin === 'MIGRACION' ? <Badge variant="neutral">Inicio aproximado</Badge> : null}
      </p>
      {opened ? (
        <>
          <p className="text-sm">
            {`${period.taskId ? 'Tarea bloqueada' : 'Solicitud bloqueada'}${period.startedBy ? ` por ${period.startedBy.name}` : ''}.`}
          </p>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Motivo:</span>
            <Safe body={period.reason} />
          </div>
          {period.origin === 'MIGRACION' ? (
            <p className="text-meta text-muted-foreground">
              Periodo creado al activar la bitácora; la fecha de inicio es aproximada.
            </p>
          ) : null}
        </>
      ) : byStateChange ? (
        <p className="text-sm">{period.closingNote ?? 'Cerrada por cambio de estado.'}</p>
      ) : (
        <>
          <p className="text-sm">{`Desbloqueada${period.endedBy ? ` por ${period.endedBy.name}` : ''}.`}</p>
          {period.closingNote ? (
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">Nota de cierre:</span>
              <Safe body={period.closingNote} />
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}
