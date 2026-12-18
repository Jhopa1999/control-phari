'use client';

import * as React from 'react';
import { Check, ListFilter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ProjectNoteType, TimelineScope } from '@/lib/bitacora';
import { NOTE_TYPE_LABEL } from '@/lib/bitacora-format';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';
import {
  DEFAULT_FILTERS,
  activeFilterCount,
  type BitacoraController,
  type BitacoraFilters as Filters,
} from './use-bitacora';

type ToggleKey = 'notes' | 'system' | 'restrictions';

const TOGGLES: Array<{ key: ToggleKey; label: string }> = [
  { key: 'notes', label: 'Notas' },
  { key: 'system', label: 'Eventos del sistema' },
  { key: 'restrictions', label: 'Restricciones' },
];

const TYPE_OPTIONS: ProjectNoteType[] = ['COMENTARIO', 'DECISION', 'AVANCE', 'RESTRICCION'];

/**
 * Barra de filtros de la línea de tiempo. Por defecto todo visible (los eventos
 * del sistema se pueden ocultar). En móvil se pliega tras «Filtros (n)».
 */
export function BitacoraFilters({
  controller,
  taskOptions,
  entries,
}: {
  controller: BitacoraController;
  taskOptions: Array<{ id: string; code: string; title: string | null }>;
  entries: number;
}): React.ReactElement {
  const { filters, setFilters, target } = controller;
  const baseId = React.useId();
  const wide = useMediaQuery('(min-width: 640px)');
  const [open, setOpen] = React.useState(false);
  const [notice, setNotice] = React.useState('');
  const firstFilter = React.useRef<HTMLButtonElement>(null);
  const isRequest = target.kind === 'request';
  const count = activeFilterCount(filters, target.kind);

  function toggle(key: ToggleKey): void {
    const next: Filters = { ...filters, [key]: !filters[key] };
    if (!next.notes && !next.system && !next.restrictions) {
      setNotice('Debe quedar al menos un tipo de entrada.');
      return;
    }
    setNotice('');
    setFilters(next);
  }

  function clear(): void {
    setNotice('');
    setFilters(DEFAULT_FILTERS);
    window.requestAnimationFrame(() => firstFilter.current?.focus());
  }

  const showBar = wide || open;
  return (
    <div className="flex flex-col gap-2">
      {!wide ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 self-start"
          aria-expanded={open}
          aria-controls={`${baseId}-barra`}
          onClick={() => setOpen((value) => !value)}
        >
          <ListFilter aria-hidden="true" />
          {`Filtros (${count})`}
        </Button>
      ) : null}
      {showBar ? (
        <div id={`${baseId}-barra`} className="flex flex-col gap-3">
          <div role="group" aria-label="Mostrar" className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Mostrar</span>
            {TOGGLES.map((toggleItem, index) => {
              const on = filters[toggleItem.key];
              return (
                <Button
                  key={toggleItem.key}
                  ref={index === 0 ? firstFilter : undefined}
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={on}
                  className={cn('pointer-coarse:min-h-11', on && 'border-primary')}
                  onClick={() => toggle(toggleItem.key)}
                >
                  {on ? <Check aria-hidden="true" /> : null}
                  {toggleItem.label}
                </Button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-40 flex-col gap-1 max-sm:w-full">
              <Label htmlFor={`${baseId}-tipo`}>Tipo</Label>
              <Select
                value={filters.type}
                onValueChange={(value) => setFilters({ ...filters, type: value as ProjectNoteType | 'ALL' })}
              >
                <SelectTrigger id={`${baseId}-tipo`} className="w-full max-sm:min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {TYPE_OPTIONS.map((type) => (
                    <SelectItem key={type} value={type}>
                      {NOTE_TYPE_LABEL[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isRequest ? (
              <div className="flex min-w-44 flex-col gap-1 max-sm:w-full">
                <Label htmlFor={`${baseId}-alcance`}>Alcance</Label>
                <Select
                  value={filters.scope}
                  onValueChange={(value) =>
                    setFilters({
                      ...filters,
                      scope: value as TimelineScope,
                      taskId: value === 'project' ? 'ALL' : filters.taskId,
                    })
                  }
                >
                  <SelectTrigger id={`${baseId}-alcance`} className="w-full max-sm:min-h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="project+tasks">Proyecto y tareas</SelectItem>
                    <SelectItem value="project">Solo el proyecto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {isRequest && filters.scope === 'project+tasks' ? (
              <div className="flex min-w-48 flex-col gap-1 max-sm:w-full">
                <Label htmlFor={`${baseId}-tarea`}>Tarea</Label>
                <Select value={filters.taskId} onValueChange={(value) => setFilters({ ...filters, taskId: value })}>
                  <SelectTrigger id={`${baseId}-tarea`} className="w-full max-sm:min-h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todas</SelectItem>
                    {taskOptions.map((task) => (
                      <SelectItem key={task.id} value={task.id}>
                        {task.title ? `${task.code} · ${task.title}` : task.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {count > 0 ? (
              <Button type="button" variant="link" size="sm" className="pointer-coarse:min-h-11" onClick={clear}>
                Limpiar filtros
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      <span role="status" className="sr-only">
        {notice || `Mostrando ${entries} entradas.`}
      </span>
      {notice ? <p className="text-meta text-muted-foreground">{notice}</p> : null}
    </div>
  );
}
