'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addDaysIso, formatLongDate, isIsoDate, isoWeekday, mondayOfIso, weekLabelLong } from '@/lib/capacity-format';

export interface SelectorSemanaProps {
  /** Lunes de la semana inicial (AAAA-MM-DD). */
  weekStart: string;
  /** Lunes de la semana actual en el calendario local. */
  currentWeekStart: string;
  onChange: (weekStart: string) => void;
  /** Prefijo para los ids del campo de fecha (varias vistas, un solo selector por página). */
  idPrefix?: string;
}

/**
 * Selector de semana (UI §3.4): anterior, siguiente, «Esta semana» y un campo de
 * fecha que se ajusta al lunes. Va dentro de un `Toolbar`.
 */
export function SelectorSemana({
  weekStart,
  currentWeekStart,
  onChange,
  idPrefix = 'capacidad',
}: SelectorSemanaProps): React.ReactElement {
  const [note, setNote] = React.useState<string>('');
  const inputId = `${idPrefix}-ir-semana`;

  function go(next: string): void {
    setNote('');
    onChange(next);
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <div className="flex w-full items-center gap-1.5 sm:w-auto">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="max-md:size-11"
          aria-label="Semana anterior"
          onClick={() => go(addDaysIso(weekStart, -7))}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span className="min-w-0 flex-1 text-center text-sm font-medium tabular-nums sm:flex-none sm:px-2">
          {weekLabelLong(weekStart)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="max-md:size-11"
          aria-label="Semana siguiente"
          onClick={() => go(addDaysIso(weekStart, 7))}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full max-md:h-11 sm:w-auto"
        disabled={weekStart === currentWeekStart}
        onClick={() => go(currentWeekStart)}
      >
        Esta semana
      </Button>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <Label htmlFor={inputId} className="shrink-0 whitespace-nowrap">
          Ir a la semana del
        </Label>
        <Input
          id={inputId}
          type="date"
          className="w-full max-md:h-11 sm:w-44"
          value={weekStart}
          aria-describedby={note ? `${inputId}-nota` : undefined}
          onChange={(event) => {
            const value = event.target.value;
            if (!isIsoDate(value)) return;
            const monday = mondayOfIso(value);
            setNote(
              isoWeekday(value) === 1
                ? ''
                : `Se muestra la semana que empieza el lunes ${formatLongDate(monday)}.`,
            );
            onChange(monday);
          }}
        />
      </div>
      {note ? (
        <p id={`${inputId}-nota`} aria-live="polite" className="w-full text-meta text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  );
}
