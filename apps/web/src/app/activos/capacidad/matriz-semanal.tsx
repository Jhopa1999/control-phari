'use client';

import * as React from 'react';
import { AlarmClock, CalendarClock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  CapacityParams,
  CapacityWeekRange,
  CapacityWeeklyPerson,
} from '@/lib/api-client';
import { formatHoursUnit, weekLabelFull, weekRangeShort } from '@/lib/capacity-format';
import { cn } from '@/lib/utils';
import { CeldaSemana } from './celda-semana';

export interface ActiveCell {
  userId: string;
  weekStart: string;
}

export interface MatrizSemanalProps {
  weeks: readonly CapacityWeekRange[];
  rows: readonly CapacityWeeklyPerson[];
  parametros: CapacityParams;
  /** Lunes de la semana actual (marca la columna con «Esta semana»). */
  currentWeekStart: string;
  /** Id de la persona que consulta, para el «(tú)». */
  selfUserId: string | null;
  activeCell?: ActiveCell | null;
  onOpenCell: (userId: string, weekStart: string, origin: HTMLElement) => void;
}

/** Insignia de la persona que usa la plantilla por defecto (UI §3.5). */
export function PlantillaBadge({ total }: { total: number }): React.ReactElement {
  return (
    <Badge
      variant="outline"
      title={`Esta persona no tiene horario propio. Se usa la plantilla por defecto (${formatHoursUnit(total)} por semana).`}
    >
      <CalendarClock aria-hidden="true" />
      Plantilla por defecto
    </Badge>
  );
}

/**
 * Matriz persona por semanas (UI §4 y §11.1): cuadrícula accesible con una sola
 * parada de tabulación y navegación con flechas, Inicio, Fin y Ctrl+Inicio/Fin.
 * Las columnas son las semanas que devuelve la API.
 */
export function MatrizSemanal({
  weeks,
  rows,
  parametros,
  currentWeekStart,
  selfUserId,
  activeCell,
  onOpenCell,
}: MatrizSemanalProps): React.ReactElement {
  const tableRef = React.useRef<HTMLTableElement>(null);
  const [focused, setFocused] = React.useState({ row: 0, col: 0 });
  const rowCount = rows.length;
  const colCount = weeks.length;
  const row = Math.min(focused.row, Math.max(rowCount - 1, 0));
  const col = Math.min(focused.col, Math.max(colCount - 1, 0));

  function moveTo(nextRow: number, nextCol: number): void {
    setFocused({ row: nextRow, col: nextCol });
    const target = tableRef.current?.querySelector<HTMLElement>(`[data-pos="${nextRow}-${nextCol}"]`);
    target?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTableElement>): void {
    const origin = (event.target as HTMLElement).closest<HTMLElement>('[data-pos]');
    if (!origin) return;
    const [r, c] = (origin.dataset.pos ?? '0-0').split('-').map(Number);
    let nextRow = r;
    let nextCol = c;
    switch (event.key) {
      case 'ArrowRight':
        nextCol = Math.min(c + 1, colCount - 1);
        break;
      case 'ArrowLeft':
        nextCol = Math.max(c - 1, 0);
        break;
      case 'ArrowDown':
        nextRow = Math.min(r + 1, rowCount - 1);
        break;
      case 'ArrowUp':
        nextRow = Math.max(r - 1, 0);
        break;
      case 'Home':
        nextCol = 0;
        if (event.ctrlKey) nextRow = 0;
        break;
      case 'End':
        nextCol = colCount - 1;
        if (event.ctrlKey) nextRow = rowCount - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    moveTo(nextRow, nextCol);
  }

  return (
    // token-exception: E-3, cuadrícula de capacidad (role=grid) que no es una tabla estándar; pasa a la ola 6a (H-024)
    <Table
      ref={tableRef}
      role="grid"
      aria-label="Capacidad semanal por persona"
      onKeyDown={handleKeyDown}
    >
      <TableCaption>
        Capacidad semanal por persona. Cada celda indica utilización, estado, horas planificadas
        frente a capacidad y días sobre capacidad. Pulsa Intro en una celda para ver el detalle de
        la semana.
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="sticky left-0 z-20 min-w-44 bg-surface-subtle">
            Persona
          </TableHead>
          <TableHead
            scope="col"
            className="min-w-28"
            title="Tareas sin terminar con fecha de fin anterior a esta semana. No se suman a ninguna semana."
          >
            Atrasado
            <span className="sr-only">
              : tareas sin terminar con fecha de fin anterior a esta semana. No se suman a ninguna
              semana.
            </span>
          </TableHead>
          {weeks.map((week) => {
            const isCurrent = week.weekStart === currentWeekStart;
            return (
              <TableHead
                key={week.weekStart}
                scope="col"
                aria-current={isCurrent ? 'date' : undefined}
                className={cn(
                  'min-w-36 whitespace-normal',
                  isCurrent && 'border-t-2 border-t-primary bg-primary-subtle/40',
                )}
              >
                <span aria-hidden="true">{weekRangeShort(week.weekStart)}</span>
                <span className="sr-only">{weekLabelFull(week.weekStart)}</span>
                {isCurrent ? <span className="block text-meta font-normal">Esta semana</span> : null}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((person, rowIndex) => (
          <TableRow key={person.userId} className="h-auto">
            <TableHead
              scope="row"
              className="sticky left-0 z-10 h-auto min-w-44 bg-card py-2 text-sm font-medium whitespace-normal text-foreground"
            >
              <span className="block">
                {person.userName}
                {person.userId === selfUserId ? (
                  <span className="font-normal text-muted-foreground"> (tú)</span>
                ) : null}
              </span>
              {person.usaPlantillaPorDefecto ? (
                <span className="mt-1 block">
                  <PlantillaBadge total={person.horasSemanales} />
                </span>
              ) : null}
            </TableHead>
            <TableCell role="gridcell" className="min-w-28 text-sm">
              {person.atrasado.tareas > 0 ? (
                <span className="flex flex-col text-warning">
                  <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                    <AlarmClock className="size-4 shrink-0" aria-hidden="true" />
                    {formatHoursUnit(person.atrasado.horas)}
                  </span>
                  <span className="text-meta">
                    {person.atrasado.tareas === 1 ? '1 tarea' : `${person.atrasado.tareas} tareas`}
                    <span className="sr-only"> atrasadas</span>
                  </span>
                </span>
              ) : (
                <span className="text-meta text-muted-foreground">Sin atrasos</span>
              )}
            </TableCell>
            {person.celdas.map((cell, colIndex) => (
              <TableCell key={cell.weekStart} role="gridcell" className="p-0 align-top">
                <CeldaSemana
                  cell={cell}
                  personName={person.userName}
                  userId={person.userId}
                  position={`${rowIndex}-${colIndex}`}
                  parametros={parametros}
                  active={
                    activeCell?.userId === person.userId && activeCell.weekStart === cell.weekStart
                  }
                  tabIndex={rowIndex === row && colIndex === col ? 0 : -1}
                  onOpen={(origin) => onOpenCell(person.userId, cell.weekStart, origin)}
                  onFocusCell={() => setFocused({ row: rowIndex, col: colIndex })}
                />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
