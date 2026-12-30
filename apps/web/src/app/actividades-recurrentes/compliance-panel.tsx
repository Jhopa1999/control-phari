'use client';

import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { clientTablePagination, DataTable, type CountNoun } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Section } from '@/components/section';
import { StatStrip, StatTile } from '@/components/stat-tile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  Area,
  RecurringCompliance,
  RecurringComplianceMetrics,
  User,
} from '@/lib/api-client';
import { formatHours, formatPercent, orDash } from '@/lib/format';
import { getCompliance } from '@/lib/recurring-activities';
import { signedHours } from '@/lib/recurring-format';
import { recurrenceLabel, responsibleKindLabel } from '@/lib/status-labels';
import { useClientTable } from '@/lib/use-client-table';
import { cn } from '@/lib/utils';

type LoadState = 'idle' | 'loading' | 'success' | 'error';

interface CompliancePanelProps {
  /** Usuarios para resolver nombres de responsables USER. */
  readonly users: User[];
  /** Áreas para resolver nombres de responsables AREA. */
  readonly areas: Area[];
}

/** Diferencia real − estimada con signo explícito (nunca solo color). */
function HoursDifference({ metrics }: { metrics: RecurringComplianceMetrics }): React.ReactElement {
  const diff = metrics.actualHours - metrics.estimatedHours;
  const rounded = Math.round(diff * 10) / 10;
  return (
    <span className={cn('tabular-nums', rounded > 0 && 'text-warning', rounded < 0 && 'text-success')}>
      {signedHours(diff)}
    </span>
  );
}

/** Celdas de métricas reutilizadas por las tres tablas. */
function MetricCells({ metrics }: { metrics: RecurringComplianceMetrics }): React.ReactElement {
  return (
    <>
      <TableCell className="text-right tabular-nums">{metrics.onTime}</TableCell>
      <TableCell className="text-right tabular-nums">{metrics.late}</TableCell>
      <TableCell className="text-right tabular-nums">{metrics.overdue}</TableCell>
      <TableCell className="text-right tabular-nums">{metrics.pending}</TableCell>
      <TableCell className="text-right tabular-nums font-medium">{metrics.total}</TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">{formatHours(metrics.estimatedHours)}</TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">{formatHours(metrics.actualHours)}</TableCell>
      <TableCell className="whitespace-nowrap text-right">
        <HoursDifference metrics={metrics} />
      </TableCell>
    </>
  );
}

function MetricHeads(): React.ReactElement {
  return (
    <>
      <TableHead className="text-right">A tiempo</TableHead>
      <TableHead className="text-right">A destiempo</TableHead>
      <TableHead className="text-right">Vencidas</TableHead>
      <TableHead className="text-right">Pendientes</TableHead>
      <TableHead className="text-right">Total</TableHead>
      <TableHead className="text-right">Est. (h)</TableHead>
      <TableHead className="text-right">Real (h)</TableHead>
      <TableHead className="text-right">Diferencia</TableHead>
    </>
  );
}

const NO_COMPARATORS = {};

/**
 * Tabla de un desglose del panel: la carga, el error y el rango vacío son del
 * panel; aquí solo se pagina si hay más de 25 filas (un subcomponente por tabla
 * porque useClientTable no puede ir dentro de condicionales).
 */
function ComplianceTable<T>({
  rows,
  getKey,
  scrollLabel,
  paginationId,
  noun,
  head,
  renderRow,
}: {
  rows: readonly T[];
  getKey: (row: T) => string;
  scrollLabel: string;
  paginationId: string;
  noun: CountNoun;
  head: React.ReactNode;
  renderRow: (row: T) => React.ReactNode;
}): React.ReactElement {
  const table = useClientTable({
    rows,
    comparators: NO_COMPARATORS,
    defaultSort: null,
    pageSize: rows.length > 25 ? 25 : null,
  });
  return (
    <DataTable
      state={rows.length === 0 ? 'empty' : 'ready'}
      density="default"
      scrollLabel={scrollLabel}
      bordered={false}
      surface="card"
      regionClassName={table.pageSize === null ? 'rounded-xl' : 'rounded-t-xl'}
      empty={{ title: 'Sin datos en este desglose.' }}
      pagination={clientTablePagination(table, paginationId, noun)}
    >
      <TableHeader>
        <TableRow>{head}</TableRow>
      </TableHeader>
      <TableBody>
        {table.pageRows.map((row) => (
          <TableRow key={getKey(row)}>{renderRow(row)}</TableRow>
        ))}
      </TableBody>
    </DataTable>
  );
}
/**
 * Panel de cumplimiento. Consume GET /recurring-activities/compliance (jefe/área
 * o admin; el backend acota el alcance). Filtra por rango de días objetivo y
 * muestra totales, horas estimadas frente a reales y desgloses por actividad,
 * responsable y persona. El estado se comunica con texto además de números.
 */
export function CompliancePanel({ users, areas }: CompliancePanelProps): React.ReactElement {
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [state, setState] = React.useState<LoadState>('idle');
  const [error, setError] = React.useState<unknown>(null);
  const [data, setData] = React.useState<RecurringCompliance | null>(null);

  const userNameById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const user of users) map.set(user.id, user.name);
    return map;
  }, [users]);
  const areaNameById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const area of areas) map.set(area.id, area.name);
    return map;
  }, [areas]);

  const loadData = React.useCallback(() => {
    const query: { from?: string; to?: string } = {};
    if (from !== '') query.from = from;
    if (to !== '') query.to = to;
    return getCompliance(query)
      .then((result) => {
        setData(result);
        setState('success');
      })
      .catch((err: unknown) => {
        setError(err);
        setState('error');
      });
  }, [from, to]);
  const load = React.useCallback(async () => {
    setState('loading');
    setError(null);
    await loadData();
  }, [loadData]);

  React.useEffect(() => {
    void loadData();
    // Carga inicial sin filtros; recargas posteriores son manuales.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function responsibleName(kind: string, userId: string | null, areaId: string | null): string {
    if (kind === 'USER') return orDash(userId ? userNameById.get(userId) : null);
    return orDash(areaId ? areaNameById.get(areaId) : null);
  }

  const filters = (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void load();
      }}
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor="compliance-from">Desde</Label>
        <Input id="compliance-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="compliance-to">Hasta</Label>
        <Input id="compliance-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
      </div>
      <Button type="submit" variant="outline">
        <RefreshCw aria-hidden="true" />
        Aplicar
      </Button>
    </form>
  );

  let body: React.ReactNode;
  if (state === 'loading' || state === 'idle') {
    body = (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  } else if (state === 'error') {
    body = (
      <div className="rounded-xl bg-card shadow-card">
        <ErrorState
          title="No fue posible cargar el panel de cumplimiento."
          error={error}
          onRetry={() => void load()}
        />
      </div>
    );
  } else if (data === null || data.totals.total === 0) {
    body = (
      <div className="overflow-hidden rounded-xl bg-card shadow-card">
        <EmptyState
          title="Sin ocurrencias en el rango seleccionado."
          description="Ajusta las fechas o espera a que se generen nuevas ocurrencias."
        />
      </div>
    );
  } else {
    const { totals } = data;
    // Presentación: de lo ya cerrado (a tiempo, tarde o vencida), cuánto fue a tiempo.
    const closed = totals.onTime + totals.late + totals.overdue;
    const ratio = closed === 0 ? '—' : formatPercent((totals.onTime / closed) * 100);
    body = (
      <div className="flex flex-col gap-6">
        <StatStrip label="Resumen de cumplimiento">
          <StatTile label="Cumplimiento" value={ratio} hint={`${totals.onTime} a tiempo de ${closed} cerradas`} />
          <StatTile label="Horas estimadas" value={formatHours(totals.estimatedHours)} />
          <StatTile label="Horas reales" value={formatHours(totals.actualHours)} />
          <StatTile
            label="Completadas tarde"
            value={totals.late}
            tone={totals.late > 0 ? 'warning' : 'default'}
            hint={`${totals.overdue} vencidas, ${totals.pending} pendientes`}
          />
        </StatStrip>

        <Section title="Por actividad" count={data.byActivity.length}>
          <ComplianceTable
            rows={data.byActivity}
            getKey={(row) => row.activityId}
            scrollLabel="Cumplimiento por actividad"
            paginationId="cumplimiento-actividad-paginacion"
            noun={{ one: 'actividad', other: 'actividades' }}
            head={
              <>
                <TableHead>Actividad</TableHead>
                <TableHead>Cadencia</TableHead>
                <TableHead>Responsable</TableHead>
                <MetricHeads />
              </>
            }
            renderRow={(row) => (
              <>
                <TableCell className="min-w-48 font-medium">{row.activityTitle}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {recurrenceLabel(row.cadence)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {responsibleKindLabel(row.responsibleKind)}
                  {': '}
                  {responsibleName(row.responsibleKind, row.responsibleUserId, row.responsibleAreaId)}
                </TableCell>
                <MetricCells metrics={row.metrics} />
              </>
            )}
          />
        </Section>

        <Section title="Por responsable" count={data.byResponsible.length}>
          <ComplianceTable
            rows={data.byResponsible}
            getKey={(row) => `${row.responsibleKind}:${row.responsibleUserId ?? ''}:${row.responsibleAreaId ?? ''}`}
            scrollLabel="Cumplimiento por responsable"
            paginationId="cumplimiento-responsable-paginacion"
            noun={{ one: 'responsable', other: 'responsables' }}
            head={
              <>
                <TableHead>Responsable</TableHead>
                <MetricHeads />
              </>
            }
            renderRow={(row) => (
              <>
                <TableCell className="min-w-48 font-medium">
                  {responsibleKindLabel(row.responsibleKind)}
                  {': '}
                  {responsibleName(row.responsibleKind, row.responsibleUserId, row.responsibleAreaId)}
                </TableCell>
                <MetricCells metrics={row.metrics} />
              </>
            )}
          />
        </Section>

        <Section
          title="Por persona que completó"
          count={data.byPerson.length}
          description="Quién realizó las actividades, sin importar a quién estaban asignadas."
        >
          <ComplianceTable
            rows={data.byPerson}
            getKey={(row) => row.userId}
            scrollLabel="Cumplimiento por persona que completó"
            paginationId="cumplimiento-persona-paginacion"
            noun={{ one: 'persona', other: 'personas' }}
            head={
              <>
                <TableHead>Persona</TableHead>
                <MetricHeads />
              </>
            }
            renderRow={(row) => (
              <>
                <TableCell className="min-w-48 font-medium">{row.userName}</TableCell>
                <MetricCells metrics={row.metrics} />
              </>
            )}
          />
        </Section>
        <p className="text-meta text-muted-foreground">Las canceladas no cuentan en el cumplimiento.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {filters}
      {body}
    </div>
  );
}
