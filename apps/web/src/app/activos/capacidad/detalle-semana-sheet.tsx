'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { addDaysIso, weekLabelFull } from '@/lib/capacity-format';
import { DetalleSemana } from './detalle-semana';

export interface DetalleSemanaSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** UUID de la persona. */
  userId: string;
  personName: string;
  /** Lunes de la semana que muestra el panel. */
  weekStart: string;
  onWeekChange: (weekStart: string) => void;
  canEditSchedule: boolean;
  onEditSchedule: (userId: string) => void;
  /** Cambia para volver a pedir el detalle tras guardar un horario. */
  reloadKey: number;
  /** Devuelve el foco a la celda de origen (o al encabezado de la matriz) al cerrar. */
  onCloseAutoFocus: (event: Event) => void;
}

/**
 * Panel lateral con el detalle de una celda (UI §5.1). Es modal: atrapa el foco,
 * se cierra con Escape o «Cerrar» y permite pasar a la semana anterior o
 * siguiente sin cerrarlo. En móvil ocupa toda la pantalla.
 */
export function DetalleSemanaSheet({
  open,
  onOpenChange,
  userId,
  personName,
  weekStart,
  onWeekChange,
  canEditSchedule,
  onEditSchedule,
  reloadKey,
  onCloseAutoFocus,
}: DetalleSemanaSheetProps): React.ReactElement {
  const previous = (
    <Button
      type="button"
      variant="outline"
      className="max-sm:h-11 max-sm:flex-1"
      onClick={() => onWeekChange(addDaysIso(weekStart, -7))}
    >
      <ChevronLeft aria-hidden="true" />
      Semana anterior
    </Button>
  );
  const next = (
    <Button
      type="button"
      variant="outline"
      className="max-sm:h-11 max-sm:flex-1"
      onClick={() => onWeekChange(addDaysIso(weekStart, 7))}
    >
      Semana siguiente
      <ChevronRight aria-hidden="true" />
    </Button>
  );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel="Cerrar"
        closeClassName="max-sm:size-11"
        className="w-full max-w-none gap-0 bg-card p-0 sm:max-w-[560px]"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <header className="flex flex-col gap-1 border-b px-5 pb-3 pt-4 pr-14">
          <SheetTitle>Detalle de la semana</SheetTitle>
          <SheetDescription className="flex flex-col">
            <span className="text-sm font-medium text-foreground">{personName}</span>
            <span>{weekLabelFull(weekStart)}</span>
          </SheetDescription>
          <div className="mt-2 hidden items-center justify-between gap-2 sm:flex">
            {previous}
            {next}
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <DetalleSemana
            userId={userId}
            weekStart={weekStart}
            layout="panel"
            reloadKey={reloadKey}
            canEditSchedule={canEditSchedule}
            onEditSchedule={onEditSchedule}
          />
        </div>
        <div className="flex items-center gap-2 border-t bg-card p-3 sm:hidden">
          {previous}
          {next}
        </div>
      </SheetContent>
    </Sheet>
  );
}
