'use client';

import * as React from 'react';
import { CalendarClock, CalendarOff, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CapacityWeekDay } from '@/lib/api-client';
import { formatDayLabel, formatHoursUnit } from '@/lib/capacity-format';

/** Estado de un día en texto e icono, nunca solo color (UI §5.3). */
function DayState({ day }: { day: CapacityWeekDay }): React.ReactElement {
  const exception = day.excepcion;
  const items: React.ReactNode[] = [];
  if (!day.laborable) {
    items.push(
      <span key="no-laborable" className="text-muted-foreground">
        No laborable
      </span>,
    );
  } else if (exception && exception.workPercent === 0) {
    items.push(
      <span key="festivo" className="inline-flex items-center gap-1">
        <CalendarOff className="size-3.5 shrink-0" aria-hidden="true" />
        {`Festivo \u00b7 ${exception.motivo}`}
      </span>,
    );
  }
  if (day.laborable && exception && exception.workPercent > 0 && exception.workPercent < 100) {
    items.push(
      <Badge key="medio-dia" variant="outline">
        <CalendarClock aria-hidden="true" />
        Medio día
      </Badge>,
    );
  }
  if (day.sobreCapacidad) {
    items.push(
      <span key="sobre" className="inline-flex items-center gap-1 text-danger">
        <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
        Sobre capacidad
        <span className="font-semibold tabular-nums">
          {` +${formatHoursUnit(day.planificado - day.capacidad)}`}
        </span>
      </span>,
    );
  }
  if (items.length === 0) items.push(<span key="dentro">Dentro de la capacidad</span>);
  return <span className="flex flex-wrap items-center gap-x-2 gap-y-1">{items}</span>;
}

function capacityText(day: CapacityWeekDay): string {
  return day.laborable ? formatHoursUnit(day.capacidad) : '\u2014';
}

export interface DiasSemanaListaProps {
  days: readonly CapacityWeekDay[];
  /** Capacidad y planificado de la semana: son los de la celda. */
  totalCapacity: number;
  totalPlanned: number;
}

/** Los siete días de la semana: tabla desde sm y tarjetas de dos líneas debajo (UI §5.3). */
export function DiasSemanaLista({
  days,
  totalCapacity,
  totalPlanned,
}: DiasSemanaListaProps): React.ReactElement {
  return (
    <>
      <div className="hidden sm:block">
        {/* token-exception: E-1, dimensión fija (7 días y un total), sin estados, filtro ni paginación que aporte DataTable */}
        <Table density="compact" aria-label="Días de la semana">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Día</TableHead>
              <TableHead scope="col" className="text-right">
                Capacidad
              </TableHead>
              <TableHead scope="col" className="text-right">
                Planificado
              </TableHead>
              <TableHead scope="col">Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {days.map((day) => (
              <TableRow key={day.fecha} className="h-auto">
                <TableHead scope="row" className="h-auto py-1.5 font-medium text-foreground">
                  {formatDayLabel(day.fecha)}
                </TableHead>
                <TableCell className="text-right tabular-nums">{capacityText(day)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatHoursUnit(day.planificado)}</TableCell>
                <TableCell className="text-sm">
                  <DayState day={day} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <tfoot className="border-t bg-surface-subtle">
            <TableRow className="h-auto">
              <TableHead scope="row" className="h-auto py-1.5 font-semibold text-foreground">
                Total
              </TableHead>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatHoursUnit(totalCapacity)}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {formatHoursUnit(totalPlanned)}
              </TableCell>
              <TableCell />
            </TableRow>
          </tfoot>
        </Table>
      </div>
      <div className="sm:hidden">
        <ul aria-label="Días de la semana" className="flex flex-col divide-y rounded-lg border bg-card">
          {days.map((day) => (
            <li key={day.fecha} className="flex flex-col gap-0.5 px-3 py-2 text-sm">
              <span className="font-medium">{formatDayLabel(day.fecha)}</span>
              <span className="text-meta tabular-nums text-muted-foreground">
                {`Capacidad ${capacityText(day)} \u00b7 Planificado ${formatHoursUnit(day.planificado)}`}
              </span>
              <DayState day={day} />
            </li>
          ))}
          <li className="flex items-center justify-between px-3 py-2 text-sm font-semibold tabular-nums">
            <span>Total</span>
            <span>{`${formatHoursUnit(totalCapacity)} \u00b7 ${formatHoursUnit(totalPlanned)}`}</span>
          </li>
        </ul>
      </div>
    </>
  );
}
