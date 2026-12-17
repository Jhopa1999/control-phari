'use client';

import * as React from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatHoursUnit, weekdayLower, weekdayName } from '@/lib/capacity-format';
import { cn } from '@/lib/utils';
import { dayNetHours, type DayDraft, type DayErrors } from './horario-form-utils';

/** Columnas de escritorio: día, trabaja, entrada, salida, almuerzo y horas netas. */
export const DAY_ROW_GRID = 'md:grid-cols-[8rem_7rem_7.5rem_7.5rem_8.5rem_minmax(0,1fr)]';

export interface HorarioDiaRowProps {
  weekday: number;
  value: DayDraft;
  errors: DayErrors;
  /** Prefijo de los ids de los campos (varios diálogos no conviven, pero los ids deben ser únicos). */
  idPrefix: string;
  onChange: (patch: Partial<DayDraft>) => void;
  /** Solo lectura (se usa la plantilla por defecto). */
  disabled: boolean;
}

function FieldError({ id, message }: { id: string; message?: string }): React.ReactElement | null {
  if (!message) return null;
  return (
    <p id={id} className="text-meta text-danger">
      {message}
    </p>
  );
}

/**
 * Un día del formulario de horario (UI §8.2 y §10.5): fila de cuadrícula en
 * escritorio y tarjeta en móvil, con el mismo marcado (sin duplicar campos).
 */
export function HorarioDiaRow({
  weekday,
  value,
  errors,
  idPrefix,
  onChange,
  disabled,
}: HorarioDiaRowProps): React.ReactElement {
  const name = weekdayName(weekday);
  const id = (field: string): string => `${idPrefix}-${weekday}-${field}`;
  const net = dayNetHours(value);
  const lower = weekdayLower(weekday);
  return (
    <div
      role="group"
      aria-label={name}
      className={cn(
        'grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border p-3 md:items-start md:rounded-none md:border-0 md:border-b md:px-0 md:py-2',
        DAY_ROW_GRID,
      )}
    >
      <p className="flex min-h-11 items-center text-sm font-medium md:min-h-9">{name}</p>
      <label className="flex min-h-11 cursor-pointer items-center justify-end gap-2 text-sm md:min-h-9 md:justify-start">
        <Checkbox
          checked={value.works}
          disabled={disabled}
          onChange={(event) => onChange({ works: event.target.checked })}
        />
        <span className="md:sr-only">Trabaja</span>
        <span className="sr-only">{` el ${lower}`}</span>
      </label>
      {value.works ? (
        <>
          <div className="grid gap-1">
            <Label htmlFor={id('start')} className="md:sr-only">
              Entrada<span className="sr-only">{` del ${lower}`}</span>
            </Label>
            <Input
              id={id('start')}
              type="time"
              step={300}
              className="max-md:h-11"
              value={value.start}
              disabled={disabled}
              aria-invalid={errors.start ? true : undefined}
              aria-describedby={errors.start ? id('start-error') : undefined}
              onChange={(event) => onChange({ start: event.target.value })}
            />
            <FieldError id={id('start-error')} message={errors.start} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={id('end')} className="md:sr-only">
              Salida<span className="sr-only">{` del ${lower}`}</span>
            </Label>
            <Input
              id={id('end')}
              type="time"
              step={300}
              className="max-md:h-11"
              value={value.end}
              disabled={disabled}
              aria-invalid={errors.end ? true : undefined}
              aria-describedby={errors.end ? id('end-error') : undefined}
              onChange={(event) => onChange({ end: event.target.value })}
            />
            <FieldError id={id('end-error')} message={errors.end} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={id('break')} className="md:sr-only">
              Almuerzo (min)<span className="sr-only">{` del ${lower}`}</span>
            </Label>
            <div className="flex items-center gap-1.5">
              <Input
                id={id('break')}
                type="number"
                inputMode="numeric"
                min={0}
                step={5}
                className="max-md:h-11"
                value={value.breakMinutes}
                disabled={disabled}
                aria-invalid={errors.break ? true : undefined}
                aria-describedby={errors.break ? id('break-error') : undefined}
                onChange={(event) => onChange({ breakMinutes: event.target.value })}
              />
              <span aria-hidden="true" className="text-meta text-muted-foreground">
                min
              </span>
            </div>
            <FieldError id={id('break-error')} message={errors.break} />
          </div>
          <p className="col-span-2 flex min-h-9 items-center gap-1 text-sm tabular-nums md:col-span-1">
            <span className="text-muted-foreground md:sr-only">Horas netas</span>
            <span>{net === null ? '\u2014' : formatHoursUnit(net)}</span>
          </p>
        </>
      ) : (
        <p className="col-span-2 flex min-h-9 items-center text-sm text-muted-foreground md:col-span-4">
          No trabaja
        </p>
      )}
    </div>
  );
}
