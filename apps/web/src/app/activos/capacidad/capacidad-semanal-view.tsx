'use client';

import * as React from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { DataView, type DataViewState } from '@/components/data-view';
import { InlineNotice } from '@/components/inline-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { Section } from '@/components/section';
import { StatStrip, StatTile } from '@/components/stat-tile';
import { StatusBadge } from '@/components/status-badge';
import { FilterField, Toolbar } from '@/components/toolbar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CapacityWeeklyPerson } from '@/lib/api-client';
import { classifyError } from '@/lib/api-error';
import {
  formatHoursUnit,
  formatLongDate,
  formatShortList,
} from '@/lib/capacity-format';
import { getWeekly, listDataGaps } from '@/lib/capacity-weekly';
import { localWeekMondayInputValue } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import { summarizeAlerts } from './alertas-data';
import { AlertasCapacidad } from './alertas-capacidad';
import { CapacidadVistasNav } from './capacidad-vistas-nav';
import { ComoSeCalcula } from './como-se-calcula';
import { DetalleSemanaSheet } from './detalle-semana-sheet';
import { MatrizSemanal } from './matriz-semanal';
import { SelectorSemana } from './selector-semana';
import { TarjetasSemanal } from './tarjetas-semanal';
import { useCapacityRole } from './use-capacity-role';
import { useHorarioEditor } from './use-horario-editor';

type Order = 'nombre' | 'utilizacion';

interface Selected {
  userId: string;
  userName: string;
  weekStart: string;
}

const LEGEND_STATES = ['HOLGURA', 'NORMAL', 'EN_LIMITE', 'SOBRECARGA', 'SIN_CAPACIDAD'] as const;

function worstUtilization(person: CapacityWeeklyPerson): number {
  return person.celdas.reduce((max, cell) => Math.max(max, cell.utilizacion ?? -1), -1);
}

function findCellElement(userId: string, weekStart: string): HTMLElement | null {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(`[data-cell="${userId}|${weekStart}"]`),
  );
  return nodes.find((node) => node.getClientRects().length > 0) ?? null;
}

export interface CapacidadSemanalViewProps {
  /** Lunes de la semana inicial de la matriz. */
  weekStart: string;
  onWeekChange: (weekStart: string) => void;
}

/**
 * Vista «Semanal» (UI §3): indicadores, matriz persona por semanas, detalle de
 * la celda y alertas. La web solo presenta lo que calcula la API.
 */
export function CapacidadSemanalView({
  weekStart,
  onWeekChange,
}: CapacidadSemanalViewProps): React.ReactElement {
  const role = useCapacityRole();
  const currentWeekStart = React.useMemo(() => localWeekMondayInputValue(), []);

  const loadMatrix = React.useCallback(() => getWeekly({ weekStart }), [weekStart]);
  const matrix = useResource(loadMatrix);
  // Indicadores y alertas cuentan desde la semana actual, no desde la que muestra la matriz.
  const loadSummary = React.useCallback(
    () => getWeekly({ weekStart: currentWeekStart }),
    [currentWeekStart],
  );
  const summary = useResource(loadSummary);
  const loadGaps = React.useCallback(() => listDataGaps(), []);
  const gaps = useResource(loadGaps);

  const [order, setOrder] = React.useState<Order>('nombre');
  const [selected, setSelected] = React.useState<Selected | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [detailKey, setDetailKey] = React.useState(0);
  const originRef = React.useRef<{ element: HTMLElement; weekStart: string } | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const reloadMatrix = matrix.reload;
  const reloadSummary = summary.reload;
  const reloadAll = React.useCallback(() => {
    reloadMatrix();
    reloadSummary();
    setDetailKey((value) => value + 1);
  }, [reloadMatrix, reloadSummary]);
  const editor = useHorarioEditor(reloadAll);

  const matrixData = matrix.status === 'ready' ? matrix.data : null;
  const rows = React.useMemo(() => {
    const list = [...(matrixData?.personas ?? [])];
    if (order === 'utilizacion') {
      list.sort(
        (a, b) =>
          worstUtilization(b) - worstUtilization(a) || a.userName.localeCompare(b.userName, 'es'),
      );
    } else {
      list.sort((a, b) => a.userName.localeCompare(b.userName, 'es'));
    }
    return list;
  }, [matrixData, order]);

  const alerts = React.useMemo(
    () => (summary.status === 'ready' && summary.data ? summarizeAlerts(summary.data) : null),
    [summary.status, summary.data],
  );
  const parametros = matrixData?.parametros ?? summary.data?.parametros ?? null;
  const weeksInRange = summary.data?.parametros.semanasVista ?? parametros?.semanasVista ?? 6;

  const templateNames = rows.filter((p) => p.usaPlantillaPorDefecto).map((p) => p.userName);

  let matrixState: DataViewState = 'loading';
  if (matrix.status === 'error') matrixState = 'error';
  else if (matrixData) matrixState = rows.length === 0 ? 'empty' : 'ready';
  const matrixErrorStatus = matrix.status === 'error' ? classifyError(matrix.error).status : undefined;

  function openCell(userId: string, cellWeek: string, origin: HTMLElement): void {
    const person =
      matrixData?.personas.find((p) => p.userId === userId) ??
      summary.data?.personas.find((p) => p.userId === userId);
    originRef.current = { element: origin, weekStart: cellWeek };
    setSelected({ userId, userName: person?.userName ?? '', weekStart: cellWeek });
    setSheetOpen(true);
  }

  function handleCloseAutoFocus(event: Event): void {
    event.preventDefault();
    const origin = originRef.current;
    let target: HTMLElement | null = null;
    if (origin && selected && origin.weekStart === selected.weekStart && origin.element.isConnected) {
      target = origin.element;
    } else if (selected) {
      target = findCellElement(selected.userId, selected.weekStart);
    }
    (target ?? headingRef.current)?.focus();
  }

  const activeCell = sheetOpen && selected ? { userId: selected.userId, weekStart: selected.weekStart } : null;
  const summaryStrip = (() => {
    if (summary.status === 'loading') {
      return (
        <div aria-busy="true" className="grid grid-cols-2 gap-px lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      );
    }
    if (!alerts) return null;
    const gapsCount = gaps.status === 'ready' && gaps.data ? gaps.data.length : null;
    return (
      <StatStrip label="Resumen de capacidad">
        <StatTile
          label="Sobrecarga"
          value={alerts.overloadedPeople}
          hint={`${alerts.overloadedPeople === 1 ? 'persona' : 'personas'} en las próximas ${weeksInRange} semanas`}
          tone={alerts.overloadedPeople > 0 ? 'danger' : 'success'}
          href="#alertas-sobrecarga"
        />
        <StatTile
          label="En el límite"
          value={alerts.limitPeople}
          hint={`${alerts.limitPeople === 1 ? 'persona' : 'personas'} en las próximas ${weeksInRange} semanas`}
          tone={alerts.limitPeople > 0 ? 'warning' : 'success'}
          href="#alertas-sobrecarga"
        />
        <StatTile
          label="Atrasado"
          value={alerts.overdue.length}
          hint={`${alerts.overdue.length === 1 ? 'persona' : 'personas'} \u00b7 ${formatHoursUnit(alerts.overdueHours)} en total`}
          tone={alerts.overdue.length > 0 ? 'warning' : 'success'}
          href="#alertas-atrasado"
        />
        <StatTile
          label="Datos faltantes"
          value={gapsCount ?? '\u2014'}
          hint={
            gapsCount === null && gaps.status !== 'loading'
              ? 'no se pudo cargar'
              : 'tareas sin responsable, fechas u horas'
          }
          tone={gapsCount !== null && gapsCount > 0 ? 'warning' : 'success'}
          href="#alertas-datos-faltantes"
        />
      </StatStrip>
    );
  })();

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Capacidad"
        description="Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance."
      />
      <CapacidadVistasNav actual="semanal" />

      {summaryStrip}

      {templateNames.length > 0 ? (
        <InlineNotice
          tone="info"
          action={
            <Button asChild variant="outline" size="sm" className="max-md:h-11">
              <Link href="/activos/capacidad?vista=horarios">Ir a Horarios</Link>
            </Button>
          }
        >
          {templateNames.length === 1
            ? `${templateNames[0]} usa la plantilla por defecto. Su capacidad es una estimación hasta que se le defina un horario propio.`
            : `${templateNames.length} personas usan la plantilla por defecto: ${formatShortList(templateNames)}. Su capacidad es una estimación hasta que se les defina un horario propio.`}
        </InlineNotice>
      ) : null}

      <Toolbar
        label="Semana de capacidad"
        end={
          matrixData && rows.length > 0 ? (
            <p role="status" className="text-meta tabular-nums text-muted-foreground">
              {`Mostrando ${rows.length === 1 ? '1 persona' : `${rows.length} personas`} \u00b7 ${matrixData.semanas.length} semanas desde el ${formatLongDate(weekStart)}`}
            </p>
          ) : undefined
        }
      >
        <SelectorSemana
          weekStart={weekStart}
          currentWeekStart={currentWeekStart}
          onChange={onWeekChange}
        />
        <FilterField id="capacidad-orden" label="Ordenar personas" className="sm:w-80">
          <Select value={order} onValueChange={(value) => setOrder(value as Order)}>
            <SelectTrigger id="capacidad-orden">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="nombre">Nombre (A–Z)</SelectItem>
              <SelectItem value="utilizacion">Mayor utilización primero</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </Toolbar>

      <ComoSeCalcula
        parametros={parametros}
        partes={['capacidad', 'planificado', 'utilizacion', 'dias', 'atrasado']}
      />

      <Section title="Matriz de capacidad semanal" headingRef={headingRef}>
        <DataView
          state={matrixState}
          loading={{ rows: 4, columns: 8 }}
          mobileCards
          error={{
            error: matrix.error,
            title:
              matrixErrorStatus === 403
                ? 'No tienes acceso a la capacidad de este equipo.'
                : 'No fue posible cargar la matriz de capacidad.',
            onRetry: matrix.reload,
          }}
          empty={{
            icon: Users,
            title: 'No hay personas en tu alcance.',
            description: 'Asigna a alguien a un proceso para verlo aquí.',
          }}
        >
          {matrixData ? (
            <>
              <div className="hidden md:block">
                <MatrizSemanal
                  weeks={matrixData.semanas}
                  rows={rows}
                  parametros={matrixData.parametros}
                  currentWeekStart={matrixData.semanaActual}
                  selfUserId={role.userId}
                  activeCell={activeCell}
                  onOpenCell={openCell}
                />
              </div>
              <TarjetasSemanal
                weeks={matrixData.semanas}
                rows={rows}
                parametros={matrixData.parametros}
                currentWeekStart={matrixData.semanaActual}
                selfUserId={role.userId}
                activeCell={activeCell}
                onOpenCell={openCell}
              />
              <ul
                aria-label="Leyenda de estados"
                className="flex flex-col gap-2 border-t px-3 py-2 text-meta text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4"
              >
                {LEGEND_STATES.map((state) => (
                  <li key={state} className="inline-flex flex-wrap items-center gap-1.5">
                    <StatusBadge kind="capacityWeek" value={state} />
                    {legendRange(state, matrixData.parametros)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </DataView>
      </Section>

      <AlertasCapacidad
        summary={summary}
        gaps={gaps}
        canSeeDataGaps={role.isManager}
        onViewDetail={openCell}
      />

      {selected ? (
        <DetalleSemanaSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          userId={selected.userId}
          personName={selected.userName}
          weekStart={selected.weekStart}
          onWeekChange={(next) => setSelected((prev) => (prev ? { ...prev, weekStart: next } : prev))}
          canEditSchedule={role.canEditSchedule}
          onEditSchedule={(userId) => editor.edit(userId, selected.userName)}
          reloadKey={detailKey}
          onCloseAutoFocus={handleCloseAutoFocus}
        />
      ) : null}
      {editor.dialog}
    </PageLayout>
  );
}

function legendRange(
  state: (typeof LEGEND_STATES)[number],
  parametros: { umbralHolgura: number; umbralLimite: number },
): string {
  const holgura = `${parametros.umbralHolgura}\u00a0%`;
  const limite = `${parametros.umbralLimite}\u00a0%`;
  switch (state) {
    case 'HOLGURA':
      return `hasta ${holgura}`;
    case 'NORMAL':
      return `entre ${holgura} y ${limite}`;
    case 'EN_LIMITE':
      return `desde ${limite} hasta 100\u00a0%`;
    case 'SOBRECARGA':
      return 'más de 100\u00a0%';
    case 'SIN_CAPACIDAD':
      return 'hay horas planificadas y la persona no trabaja esa semana';
  }
}
