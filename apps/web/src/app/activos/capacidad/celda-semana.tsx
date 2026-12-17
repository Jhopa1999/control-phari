'use client';

import * as React from 'react';
import { CalendarOff, CalendarRange } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import type { CapacityParams, CapacityWeekCell } from '@/lib/api-client';
import {
  formatHoursNumber,
  formatHoursUnit,
  formatOverDays,
  formatUtilization,
  weekLabelSpoken,
} from '@/lib/capacity-format';
import { cn } from '@/lib/utils';

/** Énfasis de la celda (UI §4.3): borde izquierdo y fondo tenue, además del texto y el icono. */
const EMPHASIS: Record<string, string> = {
  EN_LIMITE: 'border-l-4 border-l-warning bg-warning-subtle/50',
  SOBRECARGA: 'border-l-4 border-l-danger bg-danger-subtle/50',
  SIN_CAPACIDAD: 'border-l-4 border-l-neutral bg-neutral-subtle/50',
};

export interface CeldaSemanaProps {
  cell: CapacityWeekCell;
  personName: string;
  userId: string;
  /** Posición `fila-columna` dentro de la cuadrícula (navegación con flechas). */
  position: string;
  parametros: Pick<CapacityParams, 'umbralHolgura' | 'umbralLimite'>;
  /** El panel de detalle está abierto sobre esta celda. */
  active: boolean;
  tabIndex: 0 | -1;
  onOpen: (origin: HTMLElement) => void;
  onFocusCell: () => void;
}

/**
 * Celda de la matriz (UI §4.2): utilización, estado, horas y días sobre
 * capacidad. Es un botón que abre el detalle de la semana.
 */
export function CeldaSemana({
  cell,
  personName,
  userId,
  position,
  parametros,
  active,
  tabIndex,
  onOpen,
  onFocusCell,
}: CeldaSemanaProps): React.ReactElement {
  const spoken = weekLabelSpoken(cell.weekStart);
  const noJourney = cell.estado === null;
  const hoursVisible = `${formatHoursUnit(cell.planificado)} de ${formatHoursUnit(cell.capacidad)}`;
  const hoursSpoken = `${formatHoursNumber(cell.planificado)} horas planificadas de ${formatHoursNumber(cell.capacidad)} horas de capacidad`;
  return (
    <button
      type="button"
      data-pos={position}
      data-cell={`${userId}|${cell.weekStart}`}
      aria-haspopup="dialog"
      tabIndex={tabIndex}
      onFocus={onFocusCell}
      onClick={(event) => onOpen(event.currentTarget)}
      className={cn(
        'flex min-h-[5.5rem] w-full flex-col items-start gap-1 px-3 py-2 text-left text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
        cell.estado ? EMPHASIS[cell.estado] : undefined,
        active && 'bg-primary-subtle hover:bg-primary-subtle',
      )}
    >
      <span className="sr-only">{`${personName}, ${spoken}. `}</span>
      {noJourney ? (
        <>
          <span className="text-sm font-semibold tabular-nums text-muted-foreground" aria-hidden="true">
            {'\u2014'}
          </span>
          <span className="text-meta text-muted-foreground">Sin jornada</span>
          <span className="sr-only">, sin horas planificadas.</span>
        </>
      ) : (
        <>
          <span className="text-sm font-semibold tabular-nums">
            {formatUtilization(cell.utilizacion, cell.estado, parametros)}
          </span>
          <StatusBadge kind="capacityWeek" value={cell.estado} />
          <span className="sr-only">, </span>
          <span className="inline-flex items-center gap-1 text-meta tabular-nums">
            <span aria-hidden="true">{hoursVisible}</span>
            <span className="sr-only">{hoursSpoken}</span>
            {cell.semanaTieneExcepcion ? (
              <>
                <CalendarOff className="size-3.5 shrink-0" aria-hidden="true">
                  <title>Incluye festivos o medios días.</title>
                </CalendarOff>
                <span className="sr-only">, incluye festivos o medios días</span>
              </>
            ) : null}
          </span>
          {cell.diasSobreCapacidad > 0 ? (
            <span className="inline-flex items-center gap-1 text-meta">
              <CalendarRange className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="sr-only">, </span>
              {formatOverDays(cell.diasSobreCapacidad)}
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}
