'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlarmClock, CalendarCheck, CircleCheck, ExternalLink, TriangleAlert } from 'lucide-react';
import { DataCardList } from '@/components/data-card-list';
import { DataTablePagination } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { IdChip } from '@/components/id-chip';
import { InlineNotice } from '@/components/inline-notice';
import { Section } from '@/components/section';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CapacityDataGap, CapacityWeekly } from '@/lib/api-client';
import {
  formatHoursUnit,
  formatUtilization,
  weekLabelSpoken,
  weekRangeShort,
} from '@/lib/capacity-format';
import { compareText, type Comparator } from '@/lib/table-sort';
import { useClientTable } from '@/lib/use-client-table';
import type { Resource } from '@/lib/use-resource';
import { MOTIVE_LABELS, sortDataGaps, summarizeAlerts } from './alertas-data';

const VISIBLE_ATTENTION = 8;
const TASK_NOUN = { one: 'tarea', other: 'tareas' };
const GAP_COMPARATORS: Record<'code', Comparator<CapacityDataGap>> = {
  code: (a, b, direction) => compareText(a.taskCode, b.taskCode, direction),
};

function BlockSkeleton(): React.ReactElement {
  return (
    <div aria-busy="true" className="flex flex-col gap-2">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

function Block({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div id={id} className={`scroll-mt-20 rounded-xl border bg-card p-4 shadow-card ${className ?? ''}`}>
      {children}
    </div>
  );
}

function planLink(gap: CapacityDataGap): string {
  return `/seguimiento/plan?requestId=${gap.requestId}&phaseId=${gap.phaseId}`;
}

function MotiveBadges({ gap }: { gap: CapacityDataGap }): React.ReactElement {
  return (
    <span className="flex flex-wrap gap-1.5">
      {gap.motivos.map((motive) => (
        <Badge key={motive} variant="warning">
          <TriangleAlert aria-hidden="true" />
          {MOTIVE_LABELS[motive]}
        </Badge>
      ))}
    </span>
  );
}

function PlanLink({ gap, outline = false }: { gap: CapacityDataGap; outline?: boolean }): React.ReactElement {
  if (outline) {
    return (
      <Button asChild variant="outline">
        <Link href={planLink(gap)} aria-label={`Abrir ${gap.taskCode} en Planificación`}>
          Abrir en Planificación
          <ExternalLink aria-hidden="true" />
        </Link>
      </Button>
    );
  }
  return (
    <Link
      href={planLink(gap)}
      aria-label={`Abrir ${gap.taskCode} en Planificación`}
      className="inline-flex items-center gap-1 rounded-sm text-sm text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      Abrir en Planificación
      <ExternalLink className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

function DataGapsBlock({ gaps }: { gaps: Resource<CapacityDataGap[]> }): React.ReactElement {
  const rows = React.useMemo(() => sortDataGaps(gaps.data ?? []), [gaps.data]);
  const table = useClientTable({
    rows,
    comparators: GAP_COMPARATORS,
    defaultSort: null,
    pageSize: 25,
  });
  const ready = gaps.status === 'ready' && gaps.data !== null;
  return (
    <Block id="alertas-datos-faltantes" className="xl:col-span-2">
      <Section
        headingLevel={3}
        title={`Tareas con datos faltantes (${ready ? rows.length : '\u2026'})`}
        description="Estas tareas no pesan en la capacidad hasta que se completen."
      >
        {gaps.status === 'loading' ? <BlockSkeleton /> : null}
        {gaps.status === 'error' ? (
          <ErrorState size="compact" error={gaps.error} onRetry={gaps.reload} />
        ) : null}
        {ready && rows.length === 0 ? (
          <EmptyState
            size="inline"
            icon={CircleCheck}
            title="Todas las tareas tienen responsable, fechas y horas."
          />
        ) : null}
        {ready && rows.length > 0 ? (
          <>
            <div className="hidden md:block">
              <Table density="compact" aria-label="Tareas con datos faltantes">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Tarea</TableHead>
                    <TableHead scope="col">Título</TableHead>
                    <TableHead scope="col">Solicitud</TableHead>
                    <TableHead scope="col">Motivo</TableHead>
                    <TableHead scope="col">Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {table.pageRows.map((gap) => (
                    <TableRow key={gap.taskId} className="h-auto">
                      <TableCell>
                        <IdChip code={gap.taskCode} />
                      </TableCell>
                      <TableCell className="max-w-72 text-sm">
                        <span className="line-clamp-2" title={gap.title}>
                          {gap.title}
                        </span>
                      </TableCell>
                      <TableCell>
                        <IdChip code={gap.requestCode} />
                      </TableCell>
                      <TableCell>
                        <MotiveBadges gap={gap} />
                      </TableCell>
                      <TableCell>
                        <PlanLink gap={gap} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DataCardList
              label="Tareas con datos faltantes"
              rows={table.pageRows}
              getKey={(gap) => gap.taskId}
              card={(gap) => ({
                code: (
                  <>
                    <IdChip code={gap.taskCode} />
                    <IdChip code={gap.requestCode} />
                  </>
                ),
                title: <span className="font-medium">{gap.title}</span>,
                badges: gap.motivos.map((motive) => (
                  <Badge key={motive} variant="warning">
                    <TriangleAlert aria-hidden="true" />
                    {MOTIVE_LABELS[motive]}
                  </Badge>
                )),
                footer: <PlanLink gap={gap} outline />,
              })}
            />
            <DataTablePagination
              id="capacidad-datos-faltantes-paginacion"
              page={table.page}
              pageCount={table.pageCount}
              from={table.from}
              to={table.to}
              filtered={table.filtered}
              pageSize={table.pageSize ?? 25}
              onPageChange={table.setPage}
              onPageSizeChange={table.setPageSize}
              noun={TASK_NOUN}
            />
          </>
        ) : null}
      </Section>
    </Block>
  );
}

export interface AlertasCapacidadProps {
  /** Semanas desde la semana actual (no desde la que muestra la matriz). */
  summary: Resource<CapacityWeekly>;
  gaps: Resource<CapacityDataGap[]>;
  canSeeDataGaps: boolean;
  onViewDetail: (userId: string, weekStart: string, origin: HTMLElement) => void;
}

/**
 * Panel de alertas (UI §6): personas por atender, atrasado por persona y tareas
 * con datos faltantes. Cada bloque carga y falla por separado.
 */
export function AlertasCapacidad({
  summary,
  gaps,
  canSeeDataGaps,
  onViewDetail,
}: AlertasCapacidadProps): React.ReactElement {
  const [expanded, setExpanded] = React.useState(false);
  const alerts = React.useMemo(
    () => (summary.status === 'ready' && summary.data ? summarizeAlerts(summary.data) : null),
    [summary.status, summary.data],
  );
  const weeksCount = summary.data?.parametros.semanasVista ?? 6;
  const currentWeek = summary.data?.semanaActual;
  const gapsReady = gaps.status === 'ready' && gaps.data !== null;
  const allClear =
    alerts !== null &&
    alerts.attention.length === 0 &&
    alerts.overdue.length === 0 &&
    (!canSeeDataGaps || (gapsReady && (gaps.data ?? []).length === 0));

  if (allClear) {
    return (
      <Section title="Alertas">
        <div id="alertas-sobrecarga" className="scroll-mt-20">
          <InlineNotice tone="success" role="status" title="Todo en orden">
            {`Nadie supera su capacidad en las próximas ${weeksCount} semanas, no hay tareas atrasadas y todas las tareas tienen responsable, fechas y horas.`}
          </InlineNotice>
        </div>
        <span id="alertas-atrasado" />
        <span id="alertas-datos-faltantes" />
      </Section>
    );
  }

  const attention = alerts?.attention ?? [];
  const shown = expanded ? attention : attention.slice(0, VISIBLE_ATTENTION);
  const rest = attention.length - VISIBLE_ATTENTION;

  return (
    <Section title="Alertas">
      <div className="grid gap-4 xl:grid-cols-2">
        <Block id="alertas-sobrecarga">
          <Section
            headingLevel={3}
            title={`Personas por atender (${alerts ? attention.length : '\u2026'})`}
            description={`Próximas ${weeksCount} semanas, desde esta semana.`}
          >
            {summary.status === 'loading' ? <BlockSkeleton /> : null}
            {summary.status === 'error' ? (
              <ErrorState size="compact" error={summary.error} onRetry={summary.reload} />
            ) : null}
            {alerts && attention.length === 0 ? (
              <EmptyState
                size="inline"
                icon={CircleCheck}
                title={`Nadie supera su capacidad en las próximas ${weeksCount} semanas.`}
              />
            ) : null}
            {alerts && attention.length > 0 ? (
              <>
                <ul aria-label="Personas por atender" className="flex flex-col divide-y">
                  {shown.map((item) => (
                    <li
                      key={`${item.userId}-${item.weekStart}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          <StatusBadge kind="capacityWeek" value={item.estado} />
                          {item.userName}
                        </span>
                        <span className="text-meta text-muted-foreground tabular-nums">
                          {`${weekRangeShort(item.weekStart)}${item.weekStart === currentWeek ? ' (esta semana)' : ''} \u00b7 ${formatUtilization(item.utilizacion, item.estado)} \u00b7 ${formatHoursUnit(item.planificado)} de ${formatHoursUnit(item.capacidad)}`}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="max-md:h-11"
                        aria-label={`Ver detalle de ${item.userName}, ${weekLabelSpoken(item.weekStart)}`}
                        onClick={(event) => onViewDetail(item.userId, item.weekStart, event.currentTarget)}
                      >
                        Ver detalle
                      </Button>
                    </li>
                  ))}
                </ul>
                {rest > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="self-start max-md:h-11"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((value) => !value)}
                  >
                    {expanded ? 'Ver menos' : `Ver las ${rest} restantes`}
                  </Button>
                ) : null}
              </>
            ) : null}
          </Section>
        </Block>

        <Block id="alertas-atrasado">
          <Section
            headingLevel={3}
            title={`Atrasado por persona (${alerts ? alerts.overdue.length : '\u2026'})`}
            description="Tareas sin terminar con fecha fin anterior a esta semana."
          >
            {summary.status === 'loading' ? <BlockSkeleton /> : null}
            {summary.status === 'error' ? (
              <ErrorState size="compact" error={summary.error} onRetry={summary.reload} />
            ) : null}
            {alerts && alerts.overdue.length === 0 ? (
              <EmptyState size="inline" icon={CalendarCheck} title="Nadie tiene tareas atrasadas." />
            ) : null}
            {alerts && alerts.overdue.length > 0 ? (
              <>
                <ul aria-label="Atrasado por persona" className="flex flex-col divide-y">
                  {alerts.overdue.map((item) => (
                    <li key={item.userId} className="flex items-center justify-between gap-2 py-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <AlarmClock className="size-4 shrink-0 text-warning" aria-hidden="true" />
                        {item.userName}
                        <span className="sr-only"> atrasado</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {`${formatHoursUnit(item.horas)} \u00b7 ${item.tareas === 1 ? '1 tarea' : `${item.tareas} tareas`}`}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm font-semibold tabular-nums">
                  {`Total: ${formatHoursUnit(alerts.overdueHours)} en ${alerts.overdueTasks === 1 ? '1 tarea' : `${alerts.overdueTasks} tareas`}`}
                </p>
              </>
            ) : null}
          </Section>
        </Block>

        {canSeeDataGaps ? <DataGapsBlock gaps={gaps} /> : null}
      </div>
    </Section>
  );
}
