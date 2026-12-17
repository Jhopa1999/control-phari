'use client';

import * as React from 'react';
import { AlarmClock } from 'lucide-react';
import { DataCardList } from '@/components/data-card-list';
import { DataTablePagination } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import type {
  CapacityParams,
  CapacityWeekCell,
  CapacityWeekRange,
  CapacityWeeklyPerson,
} from '@/lib/api-client';
import {
  formatHoursUnit,
  formatOverDays,
  formatUtilization,
  weekLabelSpoken,
  weekRangeShort,
} from '@/lib/capacity-format';
import { compareText, type Comparator } from '@/lib/table-sort';
import { useClientTable } from '@/lib/use-client-table';
import { cn } from '@/lib/utils';
import type { ActiveCell } from './matriz-semanal';
import { PlantillaBadge } from './matriz-semanal';

const COMPARATORS: Record<'name', Comparator<CapacityWeeklyPerson>> = {
  name: (a, b, direction) => compareText(a.userName, b.userName, direction),
};

const PERSON_NOUN = { one: 'persona', other: 'personas' };

const EMPHASIS: Record<string, string> = {
  EN_LIMITE: 'border-l-4 border-l-warning bg-warning-subtle/50',
  SOBRECARGA: 'border-l-4 border-l-danger bg-danger-subtle/50',
  SIN_CAPACIDAD: 'border-l-4 border-l-neutral bg-neutral-subtle/50',
};

export interface TarjetasSemanalProps {
  weeks: readonly CapacityWeekRange[];
  rows: readonly CapacityWeeklyPerson[];
  parametros: CapacityParams;
  currentWeekStart: string;
  selfUserId: string | null;
  activeCell?: ActiveCell | null;
  onOpenCell: (userId: string, weekStart: string, origin: HTMLElement) => void;
}

function WeekButton({
  person,
  cell,
  currentWeekStart,
  parametros,
  active,
  onOpen,
}: {
  person: CapacityWeeklyPerson;
  cell: CapacityWeekCell;
  currentWeekStart: string;
  parametros: CapacityParams;
  active: boolean;
  onOpen: (origin: HTMLElement) => void;
}): React.ReactElement {
  const noJourney = cell.estado === null;
  return (
    <button
      type="button"
      data-cell={`${person.userId}|${cell.weekStart}`}
      aria-haspopup="dialog"
      onClick={(event) => onOpen(event.currentTarget)}
      className={cn(
        'flex min-h-11 w-full flex-col items-start gap-0.5 rounded-md px-2 py-1.5 text-left text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring',
        cell.estado ? EMPHASIS[cell.estado] : undefined,
        active && 'bg-primary-subtle',
      )}
    >
      <span className="sr-only">{`${person.userName}, ${weekLabelSpoken(cell.weekStart)}. `}</span>
      <span className="text-meta font-medium">
        {weekRangeShort(cell.weekStart)}
        {cell.weekStart === currentWeekStart ? ' \u00b7 Esta semana' : ''}
      </span>
      {noJourney ? (
        <span className="text-meta text-muted-foreground">
          {'\u2014'} Sin jornada<span className="sr-only">, sin horas planificadas.</span>
        </span>
      ) : (
        <>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold tabular-nums">
              {formatUtilization(cell.utilizacion, cell.estado, parametros)}
            </span>
            <StatusBadge kind="capacityWeek" value={cell.estado} />
          </span>
          <span className="text-meta tabular-nums">
            {`${formatHoursUnit(cell.planificado)} de ${formatHoursUnit(cell.capacidad)}`}
            {cell.diasSobreCapacidad > 0 ? ` \u00b7 ${formatOverDays(cell.diasSobreCapacidad)}` : ''}
          </span>
        </>
      )}
    </button>
  );
}

/**
 * Variante móvil de la matriz (UI §10.2): una tarjeta por persona con todas las
 * semanas en lista, para que ningún estado quede oculto tras un «ver más».
 */
export function TarjetasSemanal({
  weeks,
  rows,
  parametros,
  currentWeekStart,
  selfUserId,
  activeCell,
  onOpenCell,
}: TarjetasSemanalProps): React.ReactElement {
  const table = useClientTable({
    rows,
    comparators: COMPARATORS,
    defaultSort: null,
    pageSize: 25,
  });
  return (
    <>
      <DataCardList
        label="Capacidad semanal por persona"
        rows={table.pageRows}
        getKey={(person) => person.userId}
        card={(person) => ({
          title: (
            <span className="font-medium">
              {person.userName}
              {person.userId === selfUserId ? (
                <span className="font-normal text-muted-foreground"> (tú)</span>
              ) : null}
            </span>
          ),
          badges: person.usaPlantillaPorDefecto
            ? [<PlantillaBadge key="plantilla" total={person.horasSemanales} />]
            : [],
          note:
            person.atrasado.tareas > 0 ? (
              <span className="inline-flex items-center gap-1 text-warning">
                <AlarmClock className="size-4 shrink-0" aria-hidden="true" />
                {`Atrasado: ${formatHoursUnit(person.atrasado.horas)} \u00b7 ${
                  person.atrasado.tareas === 1 ? '1 tarea' : `${person.atrasado.tareas} tareas`
                }`}
              </span>
            ) : undefined,
          tone: person.celdas.some((cell) => cell.estado === 'SOBRECARGA') ? 'danger' : 'default',
          body: (
            <ul aria-label={`Semanas de ${person.userName}`} className="flex flex-col gap-1">
              {weeks.map((week, index) => {
                const cell = person.celdas[index];
                if (!cell) return null;
                return (
                  <li key={week.weekStart}>
                    <WeekButton
                      person={person}
                      cell={cell}
                      currentWeekStart={currentWeekStart}
                      parametros={parametros}
                      active={
                        activeCell?.userId === person.userId &&
                        activeCell.weekStart === cell.weekStart
                      }
                      onOpen={(origin) => onOpenCell(person.userId, cell.weekStart, origin)}
                    />
                  </li>
                );
              })}
            </ul>
          ),
        })}
      />
      <div className="md:hidden">
        <DataTablePagination
          id="capacidad-semanal-paginacion"
          page={table.page}
          pageCount={table.pageCount}
          from={table.from}
          to={table.to}
          filtered={table.filtered}
          pageSize={table.pageSize ?? 25}
          onPageChange={table.setPage}
          onPageSizeChange={table.setPageSize}
          noun={PERSON_NOUN}
        />
      </div>
    </>
  );
}
