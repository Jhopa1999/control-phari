'use client';

import * as React from 'react';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { RestrictionPeriod } from '@/lib/bitacora';
import { ClosedPeriodRow, OpenPeriodCard } from './restriction-period-card';
import type { BitacoraController } from './use-bitacora';

/** Orden de los abiertos: primero el de la propia solicitud y luego el más antiguo. */
function sortOpen(periods: RestrictionPeriod[]): RestrictionPeriod[] {
  return [...periods].sort((a, b) => {
    if ((a.taskId === null) !== (b.taskId === null)) return a.taskId === null ? -1 : 1;
    return new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime();
  });
}

/**
 * Bloque «Restricciones»: periodos abiertos arriba (destacados) y cerrados
 * plegados, del más reciente al más antiguo. Se escribe una nota de seguimiento
 * desde la tarjeta del periodo abierto.
 */
export function RestrictionsBlock({
  controller,
  showObject,
  headingId,
  taskHref,
  onAddFollowUp,
  onGoSummary,
}: {
  controller: BitacoraController;
  /** true cuando el bloque está en la solicitud (se nombra la tarea de cada periodo). */
  showObject: boolean;
  headingId: string;
  taskHref: ((taskId: string) => string) | null;
  onAddFollowUp: (period: RestrictionPeriod) => void;
  onGoSummary: (() => void) | null;
}): React.ReactElement {
  const state = controller.restrictions;
  const periods = state.status === 'ready' ? state.items : [];
  const open = sortOpen(periods.filter((p) => p.open));
  const closed = periods.filter((p) => !p.open);

  return (
    <div className="flex flex-col gap-3">
      <h2 id={headingId} className="font-heading text-lg font-semibold">
        Restricciones
        {state.status === 'ready' ? (
          <span className="ml-2 text-sm font-normal text-muted-foreground tabular-nums">{periods.length}</span>
        ) : null}
      </h2>
      {state.status === 'loading' ? (
        <Skeleton aria-hidden="true" className="h-44 rounded-xl" />
      ) : state.status === 'error' ? (
        <InlineNotice
          tone="danger"
          role="alert"
          title="No fue posible cargar las restricciones."
          action={
            <Button type="button" variant="outline" size="sm" onClick={controller.reloadRestrictions}>
              Reintentar
            </Button>
          }
        />
      ) : periods.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin restricciones registradas.</p>
      ) : (
        <>
          {open.map((period) => (
            <OpenPeriodCard
              key={period.id}
              period={period}
              showObject={showObject}
              writeBlockedReason={controller.writeBlockedReason}
              taskHref={taskHref}
              onAddFollowUp={onAddFollowUp}
              onGoSummary={onGoSummary}
            />
          ))}
          {closed.length > 0 ? (
            <details className="rounded-xl bg-card shadow-card forced-colors:border">
              <summary className="flex min-h-11 cursor-pointer items-center rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]">
                {`Restricciones cerradas (${closed.length})`}
              </summary>
              <ul className="divide-y">
                {closed.map((period) => (
                  <ClosedPeriodRow key={period.id} period={period} showObject={showObject} />
                ))}
              </ul>
            </details>
          ) : null}
        </>
      )}
    </div>
  );
}
