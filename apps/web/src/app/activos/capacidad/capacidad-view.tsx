'use client';

import { ModuleGate } from '@/components/module-gate';
import { NO_ACCESS_COPY } from '@/components/no-access-notice';
import * as React from 'react';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { CalendarClock, ChevronLeft, ChevronRight, Plus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DataCardList } from '@/components/data-card-list';
import { DataTablePagination, SortableTableHead } from '@/components/data-table';
import { DataView, type DataViewState } from '@/components/data-view';
import { IdChip } from '@/components/id-chip';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { RowActions, RowActionsCell } from '@/components/row-actions';
import { Section } from '@/components/section';
import { StatusBadge } from '@/components/status-badge';
import { Toolbar } from '@/components/toolbar';
import { UtilizationBar } from '@/components/utilization-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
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
  Assignment,
  Availability,
  CapacityPerson,
  CapacitySummaryRow,
  Process,
  Request,
} from '@/lib/api-client';
import { useActor } from '@/lib/actor-context';
import { formatHours, formatMonth, localMonthInputValue, orDash } from '@/lib/format';
import {
  CapacityError,
  createAssignment,
  createAvailability,
  deleteAssignment,
  listAssignments,
  listAvailability,
  listCapacityPeople,
  listCapacitySummary,
  updateAssignment,
  updateAvailability,
} from '@/lib/capacity';
import { listProcesses } from '@/lib/team';
import { listRequests } from '@/lib/requests';
import { compareNumber, compareText, type Comparator } from '@/lib/table-sort';
import { useClientTable } from '@/lib/use-client-table';
import { cn } from '@/lib/utils';
import {
  DisponibilidadFormDialog,
  type DisponibilidadFormValues,
} from './disponibilidad-form-dialog';
import {
  AsignacionFormDialog,
  type AsignacionFormValues,
} from './asignacion-form-dialog';
import { CapacidadVistasNav } from './capacidad-vistas-nav';

type LoadState = 'loading' | 'success' | 'error';
type SummarySortKey = 'person' | 'utilization' | 'planUtilization';

const PERSON_NOUN = { one: 'persona', other: 'personas' };
const AVAILABILITY_NOUN = { one: 'registro de disponibilidad', other: 'registros de disponibilidad' };
const ASSIGNMENT_NOUN = { one: 'asignación', other: 'asignaciones' };

const AVAILABILITY_COMPARATORS: Record<'hours', Comparator<Availability>> = {
  hours: (a, b, d) => compareNumber(a.availableHours, b.availableHours, d),
};
const ASSIGNMENT_COMPARATORS: Record<'hours', Comparator<Assignment>> = {
  hours: (a, b, d) => compareNumber(a.committedHours, b.committedHours, d),
};

const SUMMARY_COMPARATORS: Record<SummarySortKey, Comparator<CapacitySummaryRow>> = {
  person: (a, b, direction) => compareText(a.userName, b.userName, direction),
  utilization: (a, b, direction) => compareNumber(a.utilizacion, b.utilizacion, direction),
  planUtilization: (a, b, direction) =>
    compareNumber(a.utilizacionPlan, b.utilizacionPlan, direction),
};

/** Explicación de la señal para lectores de pantalla (Carga parcial ya la muestra visible). */
const SIGNAL_DESCRIPTIONS: Record<CapacitySummaryRow['estado'], string | undefined> = {
  OK: 'la carga comprometida está dentro de lo disponible',
  SOBRECARGA: 'hay más horas asignadas que disponibles',
  SIN_DISPONIBILIDAD: 'no hay disponibilidad registrada este mes',
  CARGA_PARCIAL: undefined,
};

function messageOf(err: unknown): string {
  return err instanceof CapacityError ? err.message : 'Ocurrió un error inesperado.';
}

/** Desplaza un mes `YYYY-MM` por aritmética de enteros (sin zonas horarias). */
function shiftMonth(value: string, delta: number): string {
  const [year, month] = value.split('-').map(Number);
  if (!year || !month) return value;
  const index = year * 12 + (month - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/**
 * Umbral de visualización para marcar «holgura» (persona poco cargada): tiene
 * disponibilidad registrada y usa la mitad o menos de sus horas. Es un criterio
 * de PRESENTACIÓN del front (ayuda a detectar a quién se le puede asignar más),
 * NO un estado de dominio: el backend solo decide OK/SOBRECARGA/etc.
 */
const HOLGURA_UTILIZACION_MAX = 50;

interface CapacitySignals {
  sobrecargados: number;
  holgura: number;
  sinDisponibilidad: number;
  total: number;
}

/** Cuenta las señales del resumen para la tira de un vistazo (opción de usabilidad). */
function countSignals(rows: CapacitySummaryRow[]): CapacitySignals {
  let sobrecargados = 0;
  let holgura = 0;
  let sinDisponibilidad = 0;
  for (const row of rows) {
    if (row.sobrecargado || row.estado === 'SOBRECARGA') {
      sobrecargados += 1;
    } else if (row.estado === 'SIN_DISPONIBILIDAD') {
      sinDisponibilidad += 1;
    } else if (row.utilizacion !== null && row.utilizacion <= HOLGURA_UTILIZACION_MAX) {
      holgura += 1;
    }
  }
  return { sobrecargados, holgura, sinDisponibilidad, total: rows.length };
}

/** ¿La persona está poco cargada? (mismo criterio de presentación que la tira). */
function tieneHolgura(row: CapacitySummaryRow): boolean {
  return (
    !row.sobrecargado &&
    row.estado !== 'SOBRECARGA' &&
    row.estado !== 'SIN_DISPONIBILIDAD' &&
    row.utilizacion !== null &&
    row.utilizacion <= HOLGURA_UTILIZACION_MAX
  );
}

/** Persona con carga (comprometida o planificada) o sin disponibilidad registrada. */
function isRelevant(row: CapacitySummaryRow): boolean {
  return row.comprometido > 0 || row.planificado > 0 || row.estado === 'SIN_DISPONIBILIDAD';
}

function trimOrUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function hoursOrDash(value: number | null): string {
  return value === null ? orDash(value) : formatHours(value);
}

function assignmentActionId(id: string): string {
  return `asig-editar-${id}`;
}

function CapacidadViewContent(): React.ReactElement {
  const { permissions } = useActor();

  // Un integrante "puro" solo tiene grants INTEGRANTE: puede registrar su
  // propia capacidad y nada más (el backend reconfirma el alcance; design D8).
  const selfUserId = permissions?.userId ?? null;
  const lockPerson = React.useMemo(() => {
    const grants = permissions?.grants ?? [];
    if (grants.length === 0) return false;
    return grants.every((g) => g.roleCode === 'INTEGRANTE');
  }, [permissions]);

  // Mes local del usuario (design §7.9, regla 2), calculado tras el montaje: el
  // inicializador de useState también corre al prerenderizar en el servidor y
  // dejaría el mes del build y la zona del servidor. Mientras vale '' no se
  // carga nada y el campo muestra un Skeleton.
  const [month, setMonth] = React.useState<string>('');
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- valor por defecto con la fecha local del navegador; se fija tras montar para no desajustar la hidratación (el servidor no conoce la zona horaria del usuario).
    setMonth((v) => v || localMonthInputValue());
  }, []);

  const [summary, setSummary] = React.useState<CapacitySummaryRow[]>([]);
  const [availability, setAvailability] = React.useState<Availability[]>([]);
  const [assignments, setAssignments] = React.useState<Assignment[]>([]);
  const [people, setPeople] = React.useState<CapacityPerson[]>([]);
  const [processes, setProcesses] = React.useState<Process[]>([]);
  const [requests, setRequests] = React.useState<Request[]>([]);
  const [state, setState] = React.useState<LoadState>('loading');

  // Diálogos de disponibilidad.
  const [dispOpen, setDispOpen] = React.useState(false);
  const [dispEditing, setDispEditing] = React.useState<Availability | null>(null);
  const [dispSubmitting, setDispSubmitting] = React.useState(false);
  const [dispError, setDispError] = React.useState<string | null>(null);

  // Diálogos de asignación.
  const [asigOpen, setAsigOpen] = React.useState(false);
  const [asigEditing, setAsigEditing] = React.useState<Assignment | null>(null);
  const [asigSubmitting, setAsigSubmitting] = React.useState(false);
  const [asigError, setAsigError] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Confirmación de «Eliminar» y destino del foco si la fila desaparece (NIT 4).
  // El destino se conserva al cerrar para que el título no se vacíe durante la
  // animación de salida.
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirmTarget, setConfirmTarget] = React.useState<Assignment | null>(null);
  const focusAfterDeleteRef = React.useRef<string | null>(null);
  const assignmentsHeadingRef = React.useRef<HTMLHeadingElement>(null);

  const fetchCapacity = React.useCallback((targetMonth: string) => {
    return Promise.all([
      listCapacitySummary(targetMonth),
      listAvailability(targetMonth),
      listAssignments(targetMonth),
      listCapacityPeople().catch(() => [] as CapacityPerson[]),
      listProcesses().catch(() => [] as Process[]),
      listRequests().catch(() => [] as Request[]),
    ])
      .then(([sum, avail, asig, ppl, procs, reqs]) => {
        setSummary(sum);
        setAvailability(avail);
        setAssignments(asig);
        setPeople(ppl);
        setProcesses(procs);
        setRequests(reqs);
        setState('success');
      })
      .catch(() => {
        setState('error');
      });
  }, []);
  const load = React.useCallback((targetMonth: string) => {
    setState('loading');
    return fetchCapacity(targetMonth);
  }, [fetchCapacity]);

  // Al cambiar el mes se vuelve a mostrar la carga.
  useResetOnChange([month], () => {
    if (month) setState('loading');
  });
  React.useEffect(() => {
    if (!month) return;
    void fetchCapacity(month);
  }, [month, fetchCapacity]);

  // D7: el resumen lista a todas las personas con asignación activa; por defecto
  // se muestran solo las que tienen carga o no tienen disponibilidad registrada.
  // Es presentación: la casilla no se persiste y no cambia el estado de la API.
  const [onlyRelevant, setOnlyRelevant] = React.useState(true);
  const relevantFilter = React.useCallback(
    (row: CapacitySummaryRow) => !onlyRelevant || isRelevant(row),
    [onlyRelevant],
  );
  const filterRef = React.useRef<HTMLInputElement>(null);

  // Resumen: orden de la API por defecto y 25 personas por página (design §3.6).
  const summaryTable = useClientTable({
    rows: summary,
    filter: relevantFilter,
    comparators: SUMMARY_COMPARATORS,
    defaultSort: null,
    pageSize: 25,
  });
  // Disponibilidad y asignaciones: orden de la API; el comparador solo habilita la paginación.
  const availabilityTable = useClientTable({
    rows: availability,
    comparators: AVAILABILITY_COMPARATORS,
    defaultSort: null,
    pageSize: 25,
  });
  const assignmentsTable = useClientTable({
    rows: assignments,
    comparators: ASSIGNMENT_COMPARATORS,
    defaultSort: null,
    pageSize: 25,
  });

  const signals = React.useMemo(() => countSignals(summary), [summary]);

  const processName = React.useCallback(
    (id: string) => processes.find((p) => p.id === id)?.name ?? id,
    [processes],
  );
  const personName = React.useCallback(
    (id: string) => people.find((p) => p.id === id)?.name ?? id,
    [people],
  );
  const requestTitle = React.useCallback(
    (id: string | null) => (id ? (requests.find((r) => r.id === id)?.title ?? id) : orDash(id)),
    [requests],
  );

  // --- Disponibilidad ---
  function openCreateDisp() {
    setDispEditing(null);
    setDispError(null);
    setDispOpen(true);
  }
  function openEditDisp(row: Availability) {
    setDispEditing(row);
    setDispError(null);
    setDispOpen(true);
  }

  async function handleDispSubmit(values: DisponibilidadFormValues) {
    setDispSubmitting(true);
    setDispError(null);
    try {
      if (dispEditing) {
        await updateAvailability(dispEditing.id, {
          availableHours: Number(values.availableHours),
        });
        toast.success('Disponibilidad actualizada.');
      } else {
        await createAvailability({
          userId: values.userId,
          month,
          availableHours: Number(values.availableHours),
        });
        toast.success('Disponibilidad registrada.');
      }
      // Reset solo en el camino de éxito (AC-031).
      setDispOpen(false);
      setDispEditing(null);
      await load(month);
    } catch (err) {
      // Fallo: conserva el diálogo abierto y los valores (AC-031).
      const message = messageOf(err);
      setDispError(message);
      toast.error(message);
      // Ante 409, ofrecer editar la existente (SCR-17). Se cierra el diálogo de
      // alta: su overlay modal taparía la acción del toast y dos diálogos a la
      // vez rompen la reconciliación. El toast explica el motivo y la acción
      // reabre el diálogo ya en modo edición.
      if (err instanceof CapacityError && err.status === 409 && !dispEditing) {
        const existing = availability.find((a) => a.userId === values.userId);
        if (existing) {
          setDispOpen(false);
          setDispEditing(null);
          toast('Ya hay disponibilidad para esa persona y mes.', {
            action: {
              label: 'Editar la existente',
              onClick: () => openEditDisp(existing),
            },
          });
        }
      }
    } finally {
      setDispSubmitting(false);
    }
  }

  // --- Asignación ---
  function openCreateAsig() {
    setAsigEditing(null);
    setAsigError(null);
    setAsigOpen(true);
  }
  function openEditAsig(row: Assignment) {
    setAsigEditing(row);
    setAsigError(null);
    setAsigOpen(true);
  }

  async function handleAsigSubmit(values: AsignacionFormValues) {
    setAsigSubmitting(true);
    setAsigError(null);
    try {
      if (asigEditing) {
        await updateAssignment(asigEditing.id, {
          processId: values.processId,
          // Al editar, "Sin solicitud" (vacío) envía null para DESLIGAR la
          // solicitud actual (design §2.2 set/clear), no undefined (que se omite).
          requestId: trimOrUndefined(values.requestId) ?? null,
          committedHours: Number(values.committedHours),
          description: trimOrUndefined(values.description),
        });
        toast.success('Asignación actualizada.');
      } else {
        await createAssignment({
          userId: values.userId,
          month,
          processId: values.processId,
          requestId: trimOrUndefined(values.requestId),
          committedHours: Number(values.committedHours),
          description: trimOrUndefined(values.description),
        });
        toast.success('Asignación creada.');
      }
      // Reset solo en el camino de éxito (AC-031).
      setAsigOpen(false);
      setAsigEditing(null);
      await load(month);
    } catch (err) {
      // Fallo: conserva el diálogo abierto y los valores (AC-031).
      const message = messageOf(err);
      setAsigError(message);
      toast.error(message);
    } finally {
      setAsigSubmitting(false);
    }
  }

  function requestDeleteAsig(row: Assignment) {
    // Si la fila desaparece, el foco pasa a la fila siguiente (o a la anterior
    // si era la última) y, sin filas, al encabezado de la sección (NIT 4).
    const index = assignments.findIndex((a) => a.id === row.id);
    const neighbour = assignments[index + 1] ?? assignments[index - 1] ?? null;
    focusAfterDeleteRef.current = neighbour?.id ?? null;
    setConfirmTarget(row);
    setConfirmOpen(true);
  }

  async function handleDeleteAsig(row: Assignment) {
    setDeletingId(row.id);
    try {
      await deleteAssignment(row.id);
      toast.success('Asignación eliminada.');
      await load(month);
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setDeletingId(null);
    }
  }

  const returnFocusAfterDelete = React.useCallback((): HTMLElement | null => {
    const neighbourId = focusAfterDeleteRef.current;
    const found = neighbourId ? document.getElementById(assignmentActionId(neighbourId)) : null;
    // Tabla y tarjetas conviven en el DOM: solo se enfoca el control que se ve.
    const neighbour = found && found.offsetParent !== null ? found : null;
    return neighbour ?? assignmentsHeadingRef.current;
  }, []);

  function sectionState(isEmpty: boolean): DataViewState {
    if (state === 'loading') return 'loading';
    if (state === 'error') return 'error';
    return isEmpty ? 'empty' : 'ready';
  }

  const retry = () => void load(month);

  return (
    <PageLayout>
      <PageHeader
        title="Capacidad"
        description="Disponibilidad y carga del equipo por mes, dentro de tu alcance."
      />
      <CapacidadVistasNav actual="mensual" />

      <Toolbar
        label="Mes de capacidad"
        end={
          state === 'success' && summary.length > 0 ? (
            <span role="status" className="text-meta tabular-nums text-muted-foreground">
              {onlyRelevant
                ? `Mostrando ${summaryTable.filtered} de ${summaryTable.total} personas`
                : `${summaryTable.total} ${summaryTable.total === 1 ? 'persona' : 'personas'}`}
            </span>
          ) : undefined
        }
      >
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Label htmlFor="capacidad-month">Mes</Label>
          {month ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Mes anterior"
                onClick={() => setMonth((v) => shiftMonth(v, -1))}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Input
                id="capacidad-month"
                type="month"
                className="w-full sm:w-44"
                value={month}
                onChange={(e) => {
                  if (e.target.value) setMonth(e.target.value);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Mes siguiente"
                onClick={() => setMonth((v) => shiftMonth(v, 1))}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={month === localMonthInputValue()}
                onClick={() => setMonth(localMonthInputValue())}
              >
                Mes actual
              </Button>
            </div>
          ) : (
            <Skeleton className="h-9 w-full sm:w-44" />
          )}
        </div>
        <label
          htmlFor="capacidad-solo-relevantes"
          className="flex min-h-9 w-full cursor-pointer items-center gap-2 text-sm pointer-coarse:min-h-10 sm:w-auto"
        >
          <Checkbox
            id="capacidad-solo-relevantes"
            ref={filterRef}
            checked={onlyRelevant}
            onChange={(event) => setOnlyRelevant(event.target.checked)}
          />
          Solo con carga o sin disponibilidad registrada
        </label>
      </Toolbar>

      {/* Explicación en lenguaje llano (design §11.11), cerrada por defecto. */}
      <details className="group rounded-lg border bg-card text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <ChevronRight
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
            aria-hidden="true"
          />
          ¿Cómo se calcula?
        </summary>
        <div className="flex max-w-prose flex-col gap-2 px-4 pb-4 text-muted-foreground">
          <p>
            La <strong className="text-foreground">disponibilidad</strong> son las horas que una
            persona tiene en el mes y se registra una sola vez por persona y mes. Las{' '}
            <strong className="text-foreground">asignaciones</strong> de distintos procesos se
            suman: eso es lo <strong className="text-foreground">comprometido</strong>. La{' '}
            <strong className="text-foreground">utilización</strong> es el porcentaje de las horas
            disponibles que ya están comprometidas; más de 100&nbsp;% significa que hay más horas
            asignadas que disponibles (sobrecarga). Lo{' '}
            <strong className="text-foreground">libre</strong> es lo que queda sin comprometer.
          </p>
          <p>
            Lo <strong className="text-foreground">planificado</strong> es una estimación
            distinta: suma las horas estimadas de las tareas asignadas a la persona ese mes, solo
            de planes autorizados y de solicitudes que siguen vivas (no cuentan borradores, planes
            en autorización, ni solicitudes eliminadas, rechazadas, retiradas o cerradas). No es lo
            mismo que lo <strong className="text-foreground">comprometido</strong> (horas que se
            registran a mano en asignaciones) y no cambia la señal de sobrecarga; es solo una
            referencia de la carga que proyecta el plan.
          </p>
        </div>
      </details>

      <Section title="Resumen de carga">
        {/* Tira de señales de un vistazo: cuántas personas están sobrecargadas,
            con holgura (poco cargadas) o sin disponibilidad este mes. Ayuda a
            detectar a quién redistribuir sin recorrer toda la tabla. */}
        {state === 'success' && summary.length > 0 ? (
          <div
            aria-label="Resumen de señales de carga del equipo"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            <span className="inline-flex items-center gap-1.5 rounded-md border border-danger-border bg-danger-subtle px-2.5 py-1 text-danger">
              <span className="font-semibold tabular-nums">{signals.sobrecargados}</span>
              {signals.sobrecargados === 1 ? 'persona sobrecargada' : 'personas sobrecargadas'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{signals.holgura}</span>
              {signals.holgura === 1 ? 'persona con holgura' : 'personas con holgura'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">
                {signals.sinDisponibilidad}
              </span>
              sin disponibilidad
            </span>
            <span className="text-meta text-muted-foreground">
              {`de ${signals.total} ${signals.total === 1 ? 'persona con asignación activa' : 'personas con asignación activa'} en tu alcance`}
            </span>
          </div>
        ) : null}
        <DataView
          state={sectionState(summaryTable.filtered === 0)}
          loading={{ rows: 4, columns: 8 }}
          error={{
            title: 'No fue posible cargar el resumen de capacidad.',
            onRetry: retry,
          }}
          empty={
            summary.length > 0
              ? {
                  icon: Users,
                  size: 'inline',
                  title: 'Ninguna persona tiene carga ni falta disponibilidad este mes.',
                  description:
                    'Desmarca el filtro para ver a todas las personas con asignación activa.',
                  action: (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setOnlyRelevant(false);
                        filterRef.current?.focus();
                      }}
                    >
                      Mostrar a todas las personas
                    </Button>
                  ),
                }
              : {
                  icon: Users,
                  title: 'No hay personas con asignación activa en tu alcance.',
                  description: 'Asigna a alguien a un proceso para verlo aquí.',
                }
          }
        >
          <div className="hidden md:block">
          <Table scrollLabel="Tabla del resumen de carga" regionClassName="max-h-[calc(100dvh-25rem)]">
            <TableCaption>
              {`Resumen de carga por persona para ${month ? formatMonth(month) : 'el mes elegido'}. Incluye las horas comprometidas (asignaciones registradas a mano) y las horas planificadas (estimación de las tareas de planes autorizados en solicitudes vivas).`}
            </TableCaption>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  label="Persona"
                  sortKey="person"
                  sort={summaryTable.sort}
                  onSort={summaryTable.toggleSort}
                />
                <TableHead scope="col" className="text-right tabular-nums">
                  Disponible
                </TableHead>
                <TableHead scope="col" className="text-right tabular-nums">
                  Comprometido
                </TableHead>
                <SortableTableHead
                  label="Utilización"
                  sortKey="utilization"
                  sort={summaryTable.sort}
                  onSort={summaryTable.toggleSort}
                />
                <TableHead scope="col" className="text-right tabular-nums">
                  Libre
                </TableHead>
                <TableHead scope="col" className="text-right tabular-nums">
                  Planificado
                  <span className="block text-meta font-normal text-muted-foreground">
                    planes autorizados
                  </span>
                </TableHead>
                <SortableTableHead
                  label="Utilización plan"
                  sortKey="planUtilization"
                  sort={summaryTable.sort}
                  onSort={summaryTable.toggleSort}
                />
                <TableHead scope="col">Señal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summaryTable.pageRows.map((row) => {
                const sobrecargada = row.sobrecargado || row.estado === 'SOBRECARGA';
                return (
                <TableRow
                  key={row.userId}
                  className={cn(sobrecargada && 'bg-danger-subtle/50')}
                >
                  <TableCell className="min-w-40 font-medium">
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      {row.userName}
                      {tieneHolgura(row) ? (
                        <Badge variant="outline">Holgura</Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {hoursOrDash(row.disponible)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {formatHours(row.comprometido)}
                  </TableCell>
                  <TableCell>
                    <UtilizationBar
                      value={row.utilizacion}
                      tone={row.sobrecargado ? 'danger' : 'default'}
                      label="Utilización"
                    />
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right whitespace-nowrap tabular-nums',
                      row.libre !== null && row.libre < 0 && 'text-danger',
                    )}
                  >
                    {hoursOrDash(row.libre)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    <span className="inline-flex items-center justify-end gap-2">
                      {formatHours(row.planificado)}
                      {row.planSobreDisponible ? (
                        <>
                          <Badge variant="warning">Plan supera lo disponible</Badge>
                          <span className="sr-only">
                            : la carga planificada supera las horas disponibles de esta persona
                            este mes; es informativo y no implica sobrecarga comprometida
                          </span>
                        </>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <UtilizationBar
                      value={row.utilizacionPlan}
                      tone={row.planSobreDisponible ? 'warning' : 'default'}
                      label="Utilización plan"
                    />
                  </TableCell>
                  <TableCell className="min-w-36">
                    {row.estado === 'CARGA_PARCIAL' ? (
                      <span className="flex flex-col items-start gap-1 py-1">
                        <StatusBadge kind="capacity" value={row.estado} />
                        <span className="max-w-64 text-meta text-muted-foreground">
                          Esta persona tiene asignaciones en procesos fuera de tu alcance; la
                          carga total la ve el jefe de área.
                        </span>
                      </span>
                    ) : (
                      <StatusBadge
                        kind="capacity"
                        value={row.estado}
                        srDescription={SIGNAL_DESCRIPTIONS[row.estado]}
                      />
                    )}
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
          <DataCardList
            label="Resumen de carga por persona"
            rows={summaryTable.pageRows}
            getKey={(row) => row.userId}
            sort={{
              value: summaryTable.sort,
              onChange: summaryTable.setSort,
              options: [
                { key: 'person', label: 'Persona' },
                { key: 'utilization', label: 'Utilización' },
                { key: 'planUtilization', label: 'Utilización plan' },
              ],
            }}
            card={(row) => {
              const sobrecargada = row.sobrecargado || row.estado === 'SOBRECARGA';
              const libreNegativo = row.libre !== null && row.libre < 0;
              return {
                tone: sobrecargada ? 'danger' : 'default',
                title: <span className="inline-flex min-h-11 items-center font-medium">{row.userName}</span>,
                badges: [
                  row.estado === 'CARGA_PARCIAL' ? (
                    <StatusBadge key="state" kind="capacity" value={row.estado} />
                  ) : (
                    <StatusBadge
                      key="state"
                      kind="capacity"
                      value={row.estado}
                      srDescription={SIGNAL_DESCRIPTIONS[row.estado]}
                    />
                  ),
                  tieneHolgura(row) ? (
                    <Badge key="slack" variant="outline">
                      Holgura
                    </Badge>
                  ) : null,
                  row.planSobreDisponible ? (
                    <Badge key="plan" variant="warning">
                      Plan supera lo disponible
                    </Badge>
                  ) : null,
                ],
                note:
                  row.estado === 'CARGA_PARCIAL'
                    ? 'Esta persona tiene asignaciones en procesos fuera de tu alcance; la carga total la ve el jefe de área.'
                    : undefined,
                meta: [
                  { label: 'Disponible', value: hoursOrDash(row.disponible) },
                  { label: 'Comprometido', value: formatHours(row.comprometido) },
                  {
                    label: 'Libre',
                    value: (
                      <span className={cn(libreNegativo && 'text-danger')}>
                        {hoursOrDash(row.libre)}
                        {libreNegativo ? (
                          <span className="block text-meta text-muted-foreground">
                            (sobre lo disponible)
                          </span>
                        ) : null}
                      </span>
                    ),
                  },
                  { label: 'Planificado', value: formatHours(row.planificado) },
                  {
                    label: 'Utilización',
                    wide: true,
                    value: (
                      <UtilizationBar
                        value={row.utilizacion}
                        tone={row.sobrecargado ? 'danger' : 'default'}
                        label="Utilización"
                      />
                    ),
                  },
                  {
                    label: 'Utilización plan',
                    wide: true,
                    value: (
                      <UtilizationBar
                        value={row.utilizacionPlan}
                        tone={row.planSobreDisponible ? 'warning' : 'default'}
                        label="Utilización plan"
                      />
                    ),
                  },
                ],
              };
            }}
          />
          <DataTablePagination
            id="cap-resumen-paginacion"
            page={summaryTable.page}
            pageCount={summaryTable.pageCount}
            from={summaryTable.from}
            to={summaryTable.to}
            filtered={summaryTable.filtered}
            pageSize={summaryTable.pageSize ?? 25}
            onPageChange={summaryTable.setPage}
            onPageSizeChange={summaryTable.setPageSize}
            noun={PERSON_NOUN}
          />
        </DataView>
      </Section>

      <Section
        title="Disponibilidad"
        actions={
          <Button size="sm" onClick={openCreateDisp} disabled={state === 'loading'}>
            <Plus aria-hidden="true" />
            Registrar disponibilidad
          </Button>
        }
      >
        <DataView
          state={sectionState(availability.length === 0)}
          loading={{ rows: 2, columns: 3 }}
          error={{
            title: 'No fue posible cargar la disponibilidad.',
            onRetry: retry,
            size: 'compact',
          }}
          empty={{
            icon: CalendarClock,
            title: 'Aún no hay disponibilidad este mes.',
            description: 'Usa «Registrar disponibilidad» para indicar las horas de cada persona.',
            size: 'inline',
          }}
        >
          <div className="hidden md:block">
          <Table density="compact" scrollLabel="Tabla de disponibilidad">
            <TableCaption>
              {`Disponibilidad registrada para ${month ? formatMonth(month) : 'el mes elegido'}.`}
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Persona</TableHead>
                <TableHead scope="col" className="text-right tabular-nums">
                  Horas disponibles
                </TableHead>
                <TableHead scope="col" className="text-right">
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {availabilityTable.pageRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="min-w-40 font-medium">{personName(row.userId)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {formatHours(row.availableHours)}
                  </TableCell>
                  <RowActionsCell>
                    <RowActions
                      rowLabel={personName(row.userId)}
                      actions={[
                        { key: 'edit', label: 'Editar', onSelect: () => openEditDisp(row) },
                      ]}
                    />
                  </RowActionsCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
          <DataCardList
            label="Disponibilidad del mes"
            rows={availabilityTable.pageRows}
            getKey={(row) => row.id}
            card={(row) => ({
              title: <span className="inline-flex min-h-11 items-center font-medium">{personName(row.userId)}</span>,
              meta: [{ label: 'Horas disponibles', value: formatHours(row.availableHours) }],
              actions: (
                <RowActions
                  menuOnly
                  rowLabel={personName(row.userId)}
                  actions={[{ key: 'edit', label: 'Editar', onSelect: () => openEditDisp(row) }]}
                />
              ),
            })}
          />
          <DataTablePagination
            id="cap-disp-paginacion"
            page={availabilityTable.page}
            pageCount={availabilityTable.pageCount}
            from={availabilityTable.from}
            to={availabilityTable.to}
            filtered={availabilityTable.filtered}
            pageSize={availabilityTable.pageSize ?? 25}
            onPageChange={availabilityTable.setPage}
            onPageSizeChange={availabilityTable.setPageSize}
            noun={AVAILABILITY_NOUN}
          />
        </DataView>
      </Section>

      <Section
        title="Asignaciones"
        headingRef={assignmentsHeadingRef}
        actions={
          <Button size="sm" onClick={openCreateAsig} disabled={state === 'loading'}>
            <Plus aria-hidden="true" />
            Nueva asignación
          </Button>
        }
      >
        <DataView
          state={sectionState(assignments.length === 0)}
          loading={{ rows: 3, columns: 6 }}
          error={{
            title: 'No fue posible cargar las asignaciones.',
            onRetry: retry,
            size: 'compact',
          }}
          empty={{
            icon: CalendarClock,
            title: 'Aún no hay asignaciones este mes.',
            description: 'Usa «Nueva asignación» para asignar horas a un proceso o a una solicitud.',
            size: 'inline',
          }}
        >
          <div className="hidden md:block">
          <Table density="compact" scrollLabel="Tabla de asignaciones">
            <TableCaption>
              {`Asignaciones de horas para ${month ? formatMonth(month) : 'el mes elegido'}.`}
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Persona</TableHead>
                <TableHead scope="col" className="hidden @4xl:table-cell">Proceso</TableHead>
                <TableHead scope="col">Solicitud</TableHead>
                <TableHead scope="col" className="text-right tabular-nums">
                  Horas
                </TableHead>
                <TableHead scope="col" className="hidden @[1200px]:table-cell">Descripción</TableHead>
                <TableHead scope="col" className="text-right">
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignmentsTable.pageRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="min-w-40 font-medium">{personName(row.userId)}</TableCell>
                  <TableCell className="hidden @4xl:table-cell min-w-32">{processName(row.processId)}</TableCell>
                  <TableCell className="min-w-48 max-w-[24rem]">
                    <span className="flex items-center gap-2">
                      <IdChip code={row.requestCode} />
                      <span className="line-clamp-1" title={row.requestTitle ?? requestTitle(row.requestId)}>
                        {row.requestTitle ?? requestTitle(row.requestId)}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {formatHours(row.committedHours)}
                  </TableCell>
                  <TableCell className="hidden @[1200px]:table-cell max-w-xs truncate text-muted-foreground">
                    <span title={row.description ?? undefined}>{orDash(row.description)}</span>
                  </TableCell>
                  <RowActionsCell>
                    <RowActions
                      rowLabel={personName(row.userId)}
                      actions={[
                        {
                          key: 'edit',
                          id: assignmentActionId(row.id),
                          label: 'Editar',
                          onSelect: () => openEditAsig(row),
                        },
                        {
                          key: 'delete',
                          label: 'Eliminar',
                          tone: 'danger',
                          busy: deletingId === row.id,
                          busyLabel: 'Eliminando…',
                          onSelect: () => requestDeleteAsig(row),
                        },
                      ]}
                    />
                  </RowActionsCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
          <DataCardList
            label="Asignaciones del mes"
            rows={assignmentsTable.pageRows}
            getKey={(row) => row.id}
            card={(row) => {
              const solicitud = row.requestTitle ?? requestTitle(row.requestId);
              return {
                code: <IdChip code={row.requestCode} />,
                title: <span className="inline-flex min-h-11 items-center font-medium">{personName(row.userId)}</span>,
                busy: deletingId === row.id,
                meta: [
                  { label: 'Proceso', value: processName(row.processId) },
                  { label: 'Horas', value: formatHours(row.committedHours) },
                  {
                    label: 'Solicitud',
                    wide: true,
                    value: (
                      <span className="line-clamp-2" title={solicitud}>
                        {solicitud}
                      </span>
                    ),
                  },
                  {
                    label: 'Descripción',
                    wide: true,
                    value: row.description ? (
                      <span className="line-clamp-2" title={row.description}>
                        {row.description}
                      </span>
                    ) : null,
                  },
                ],
                actions: (
                  <RowActions
                    menuOnly
                    rowLabel={personName(row.userId)}
                    actions={[
                      { key: 'edit', label: 'Editar', onSelect: () => openEditAsig(row) },
                      {
                        key: 'delete',
                        label: 'Eliminar',
                        tone: 'danger',
                        busy: deletingId === row.id,
                        busyLabel: 'Eliminando…',
                        onSelect: () => requestDeleteAsig(row),
                      },
                    ]}
                  />
                ),
              };
            }}
          />
          <DataTablePagination
            id="cap-asig-paginacion"
            page={assignmentsTable.page}
            pageCount={assignmentsTable.pageCount}
            from={assignmentsTable.from}
            to={assignmentsTable.to}
            filtered={assignmentsTable.filtered}
            pageSize={assignmentsTable.pageSize ?? 25}
            onPageChange={assignmentsTable.setPage}
            onPageSizeChange={assignmentsTable.setPageSize}
            noun={ASSIGNMENT_NOUN}
          />
        </DataView>
      </Section>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={
          confirmTarget
            ? `¿Eliminar la asignación de ${personName(confirmTarget.userId)} (${formatHours(confirmTarget.committedHours)})?`
            : ''
        }
        description="Esta acción no se puede deshacer."
        confirmLabel="Eliminar asignación"
        busy={confirmTarget !== null && deletingId === confirmTarget.id}
        onConfirm={async () => {
          if (confirmTarget) await handleDeleteAsig(confirmTarget);
        }}
        returnFocusTo={returnFocusAfterDelete}
      />

      <DisponibilidadFormDialog
        open={dispOpen}
        onOpenChange={(open) => {
          setDispOpen(open);
          if (!open) {
            setDispEditing(null);
            setDispError(null);
          }
        }}
        month={month}
        editing={dispEditing}
        people={people}
        lockPerson={lockPerson}
        selfUserId={selfUserId}
        submitting={dispSubmitting}
        errorMessage={dispError}
        onSubmit={handleDispSubmit}
      />

      <AsignacionFormDialog
        open={asigOpen}
        onOpenChange={(open) => {
          setAsigOpen(open);
          if (!open) {
            setAsigEditing(null);
            setAsigError(null);
          }
        }}
        month={month}
        editing={asigEditing}
        people={people}
        processes={processes}
        requests={requests}
        lockPerson={lockPerson}
        selfUserId={selfUserId}
        submitting={asigSubmitting}
        errorMessage={asigError}
        onSubmit={handleAsigSubmit}
      />
    </PageLayout>
  );
}

export function CapacidadView(): React.ReactElement {
  return (
    <ModuleGate
      moduleKey="capacity"
      title="Capacidad"
      description="Disponibilidad y carga del equipo por mes, dentro de tu alcance."
      copy={NO_ACCESS_COPY.capacity}
    >
      <CapacidadViewContent />
    </ModuleGate>
  );
}
