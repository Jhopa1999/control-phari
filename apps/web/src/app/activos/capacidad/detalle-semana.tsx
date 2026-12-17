'use client';

import * as React from 'react';
import { StatusBadge } from '@/components/status-badge';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { CapacityWeekDetail } from '@/lib/api-client';
import {
  formatHoursUnit,
  formatOverDays,
  formatUtilization,
  weekLabelSpoken,
} from '@/lib/capacity-format';
import { getWeeklyDetail } from '@/lib/capacity-weekly';
import { classifyError } from '@/lib/api-error';
import { getStatus } from '@/lib/status-presentation';
import { useResource } from '@/lib/use-resource';
import { cn } from '@/lib/utils';
import { DiasSemanaLista } from './dias-semana-lista';
import { TareasSemanaLista } from './tareas-semana-lista';

export interface DetalleSemanaProps {
  /** UUID de la persona o «me». */
  userId: string;
  /** Lunes de la semana (AAAA-MM-DD). */
  weekStart: string;
  layout: 'panel' | 'page';
  /** Cambia para volver a pedir el detalle (p. ej. tras guardar un horario). */
  reloadKey?: number;
  /** Con permiso de definir horarios, el panel ofrece «Editar horario de {nombre}». */
  canEditSchedule?: boolean;
  onEditSchedule?: (userId: string) => void;
  /** Texto del vacío de las tareas (en «Mi semana» habla en segunda persona). */
  emptyCopy?: { title: string; description: string };
}

function SectionTitle({ children }: { children: React.ReactNode }): React.ReactElement {
  // En el panel cuelga del título del Sheet (h2); en «Mi semana», de la sección «Tu semana» (h2).
  return <h3 className="text-base font-semibold">{children}</h3>;
}

function DetailSkeleton(): React.ReactElement {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex flex-col gap-1.5">
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}

/**
 * Detalle de una persona en una semana (UI §5): resumen, los siete días y las
 * tareas con sus horas. Lo usan el panel lateral de la matriz y «Mi semana».
 * La suma de las horas de las tareas es igual al planificado de la celda, que
 * viene calculado por la API.
 */
export function DetalleSemana({
  userId,
  weekStart,
  layout,
  reloadKey = 0,
  canEditSchedule = false,
  onEditSchedule,
  emptyCopy,
}: DetalleSemanaProps): React.ReactElement {
  const load = React.useCallback(
    () => getWeeklyDetail(userId, weekStart).then((detail) => ({ detail, reloadKey })),
    [userId, weekStart, reloadKey],
  );
  const resource = useResource(load);
  const gap = layout === 'panel' ? 'gap-5' : 'gap-6';

  if (resource.status === 'loading') return <DetailSkeleton />;
  if (resource.status === 'error' || resource.data === null) {
    const status = classifyError(resource.error).status;
    if (status === 403 || status === 404) {
      return (
        <ErrorState
          size="compact"
          error={resource.error}
          title="No tienes acceso al detalle de esta persona."
          message="Si lo necesitas, pídelo al jefe de área o al líder del proceso."
        />
      );
    }
    return <ErrorState size="compact" error={resource.error} onRetry={resource.reload} />;
  }
  const detail: CapacityWeekDetail = resource.data.detail;
  const cell = detail.celda;
  const stateLabel = getStatus('capacityWeek', cell.estado).label;
  const util = formatUtilization(cell.utilizacion, cell.estado);
  const spoken = weekLabelSpoken(weekStart);
  const announcement = `${spoken.charAt(0).toUpperCase()}${spoken.slice(1)}: ${
    cell.estado === null ? 'sin jornada' : `${util}, ${stateLabel}`
  }.`;

  return (
    <div className={cn('flex flex-col', gap)}>
      {layout === 'panel' ? (
        <p role="status" className="sr-only">
          {announcement}
        </p>
      ) : null}
      <div className="flex flex-col gap-1.5">
        {cell.estado === null ? (
          <p className="text-sm font-medium text-muted-foreground">
            Sin jornada: no hay horas de trabajo ni tareas planificadas esta semana.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xl font-semibold tabular-nums">{util}</span>
            <StatusBadge kind="capacityWeek" value={cell.estado} />
          </div>
        )}
        <p className="text-sm tabular-nums">
          {`${formatHoursUnit(cell.planificado)} planificadas de ${formatHoursUnit(cell.capacidad)} de capacidad`}
        </p>
        {cell.diasSobreCapacidad > 0 ? (
          <p className="text-sm text-muted-foreground">{formatOverDays(cell.diasSobreCapacidad)}</p>
        ) : null}
      </div>

      <section aria-label="Días de la semana" className="flex flex-col gap-2">
        <SectionTitle>Días de la semana</SectionTitle>
        <DiasSemanaLista
          days={detail.dias}
          totalCapacity={cell.capacidad}
          totalPlanned={cell.planificado}
        />
      </section>

      <section aria-label="Tareas de la semana" className="flex flex-col gap-2">
        <SectionTitle>{`Tareas de la semana (${detail.tareas.length})`}</SectionTitle>
        <TareasSemanaLista
          tasks={detail.tareas}
          plannedTotal={cell.planificado}
          emptyCopy={emptyCopy}
        />
      </section>

      {layout === 'panel' && canEditSchedule && onEditSchedule ? (
        <div>
          <Button
            type="button"
            variant="outline"
            className="w-full max-sm:h-11 sm:w-auto"
            onClick={() => onEditSchedule(detail.userId)}
          >
            {`Editar horario de ${detail.userName}`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
