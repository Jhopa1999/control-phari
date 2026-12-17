'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarCheck, Clock } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { IdChip } from '@/components/id-chip';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import type { CapacityWeekTask } from '@/lib/api-client';
import { formatHoursUnit, formatTaskDates } from '@/lib/capacity-format';
import { compareText } from '@/lib/table-sort';

interface TaskGroup {
  requestId: string;
  requestCode: string;
  requestTitle: string;
  hours: number;
  tasks: CapacityWeekTask[];
}

/** Agrupa por solicitud: grupos y tareas con más horas primero, empates por código (UI §5.3). */
function groupTasks(tasks: readonly CapacityWeekTask[]): TaskGroup[] {
  const groups = new Map<string, TaskGroup>();
  for (const task of tasks) {
    const group = groups.get(task.requestId) ?? {
      requestId: task.requestId,
      requestCode: task.requestCode,
      requestTitle: task.requestTitle,
      hours: 0,
      tasks: [],
    };
    group.hours += task.horasEnSemana;
    group.tasks.push(task);
    groups.set(task.requestId, group);
  }
  const ordered = [...groups.values()];
  for (const group of ordered) {
    group.tasks.sort(
      (a, b) => b.horasEnSemana - a.horasEnSemana || compareText(a.code, b.code, 'asc'),
    );
  }
  return ordered.sort(
    (a, b) => b.hours - a.hours || compareText(a.requestCode, b.requestCode, 'asc'),
  );
}

export interface TareasSemanaListaProps {
  tasks: readonly CapacityWeekTask[];
  /** Planificado de la celda: es la cifra que se muestra como total. */
  plannedTotal: number;
  /** Texto del vacío; por defecto el del detalle de una persona ajena. */
  emptyCopy?: { title: string; description: string };
}

/** Tareas de la semana agrupadas por solicitud, con las horas que cuentan (UI §5.3). */
export function TareasSemanaLista({
  tasks,
  plannedTotal,
  emptyCopy = {
    title: 'No hay tareas planificadas esta semana.',
    description: 'Las horas de esta persona quedan libres.',
  },
}: TareasSemanaListaProps): React.ReactElement {
  const groups = React.useMemo(() => groupTasks(tasks), [tasks]);
  if (tasks.length === 0) {
    return (
      <EmptyState
        size="inline"
        icon={CalendarCheck}
        title={emptyCopy.title}
        description={emptyCopy.description}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => (
        <div key={group.requestId} className="rounded-lg border bg-card">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <IdChip code={group.requestCode} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium" title={group.requestTitle}>
              {group.requestTitle}
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {formatHoursUnit(group.hours)}
            </span>
          </div>
          <ul aria-label={`Tareas de ${group.requestCode}`} className="divide-y">
            {group.tasks.map((task) => (
              <li key={task.id} className="flex flex-col gap-1 px-3 py-2">
                <div className="flex items-start gap-2">
                  <IdChip code={task.code} variant="short" />
                  <Link
                    href={`/seguimiento/plan?requestId=${task.requestId}&phaseId=${task.phaseId}`}
                    title={`${task.title} \u00b7 Abrir en Planificación`}
                    className="line-clamp-2 min-w-0 flex-1 rounded-sm text-sm font-medium text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {task.title}
                  </Link>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatHoursUnit(task.horasEnSemana)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-0 text-meta text-muted-foreground">
                  <span>{formatTaskDates(task.startDate, task.endDate)}</span>
                  <span aria-hidden="true">{'\u00b7'}</span>
                  <span>{`Avance ${task.progress}\u00a0%`}</span>
                  <StatusBadge kind="task" value={task.status} />
                  {task.fueraDeHorario ? (
                    <Badge
                      variant="warning"
                      title="Las fechas de esta tarea caen en días sin trabajo. Sus horas se cargaron en el primer día laborable siguiente."
                    >
                      <Clock aria-hidden="true" />
                      Fuera de horario
                    </Badge>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="flex flex-col gap-0.5 px-1">
        <p className="flex items-center justify-between text-sm font-semibold">
          <span>Total de la semana</span>
          <span className="tabular-nums">{formatHoursUnit(plannedTotal)}</span>
        </p>
        <p className="text-meta text-muted-foreground">Es igual al planificado de la celda.</p>
      </div>
    </div>
  );
}
