'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CircleCheck, ListChecks, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { InlineNotice } from '@/components/inline-notice';
import { MultiSelectFilter } from '@/components/multi-select-filter';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { ResultCount } from '@/components/data-table';
import { StatStrip, StatTile } from '@/components/stat-tile';
import { FilterField, SearchInput, Toolbar } from '@/components/toolbar';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SegmentedRadio } from '@/components/ui/segmented-radio';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import type { MyWorkItem, Task, TaskStatus } from '@/lib/api-client';
import { classifyError } from '@/lib/api-error';
import { useActor } from '@/lib/actor-context';
import { canApproveTasks } from '@/lib/task-transitions';
import { formatPercent } from '@/lib/format';
import { createLocalPrefStore } from '@/lib/local-pref-store';
import {
  countMyWork,
  groupMyWork,
  isProjectClosed,
  MY_WORK_GROUP_ORDER,
  type MyWorkGroupKey,
} from '@/lib/my-work-groups';
import { boardColumns } from '@/lib/my-work-board';
import { listMyWork } from '@/lib/my-work';
import { matchCode, matchesSearch } from '@/lib/table-sort';
import { TASK_STATUSES, taskStatusLabel } from '@/lib/tasks';
import { useMyWorkView, type MyWorkView } from '@/lib/use-my-work-view';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { useTodayLocal } from '@/lib/use-today-local';
import { BlockReasonDialog } from '../seguimiento/plan/block-reason-dialog';
import { SubmitReviewDialog, type SubmitReviewExtra } from '../seguimiento/plan/submit-review-dialog';
import { useInlineTaskActions } from '../seguimiento/plan/use-inline-task-actions';
import { TaskDetail } from '../seguimiento/tareas/task-detail';
import { CLOSED_PROJECT_REASON } from './mi-trabajo-chips';
import {
  COUNTERS,
  GROUP_META,
  GroupSection,
  type CounterKey,
  type RowActions,
} from './mi-trabajo-parts';
import { findControl, focusControl, restoreFocus, type FocusTarget } from './mi-trabajo-focus';
import { boardHeadingId, boardTabId, columnLabel, MyWorkBoard } from './my-work-board';
import { PendingReviewSection, PENDING_REVIEW_ANCHOR } from './pending-review-section';
import { QueueFold } from './queue-fold';
import { ClosureDocsSection } from './closure-docs-section';
import { CommitmentsSection } from './commitments-section';
import { RecurringSection } from './recurring-section';

/** Texto del aviso de recarga según el tipo de fallo (oleada 3, §5.3). */
function refreshErrorText(err: unknown): string {
  const { kind, message } = classifyError(err);
  const detail = message.trim();
  if (kind === 'forbidden') return `No tienes permiso para ver estos datos. ${detail}`.trim();
  if (kind === 'network') return 'No se pudo actualizar. Revisa tu conexión e inténtalo de nuevo.';
  return detail !== ''
    ? `No se pudo actualizar. ${detail}`
    : 'No se pudo actualizar. Inténtalo de nuevo; si continúa, avisa al administrador.';
}
type LoadState = 'loading' | 'success' | 'error';

/** Centinela de «Todos» en el filtro de estado. */
const ALL = 'ALL';
const NOUN = { one: 'tarea', other: 'tareas' };
/** Identificador de tarea admitido en ?taskId= (cualquier otra cosa se ignora). */
const VALID_TASK_ID = /^[A-Za-z0-9_-]{1,64}$/;
const PENDING_GROUPS = MY_WORK_GROUP_ORDER.filter((key) => key !== 'done' && key !== 'closed');
/** Vistas del conmutador. */
const VIEW_OPTIONS: { value: MyWorkView; label: string }[] = [
  { value: 'lista', label: 'Lista' },
  { value: 'tablero', label: 'Tablero' },
];

// Pliegue de «Terminadas»: colapsada por defecto, se recuerda en localStorage.
const DONE_PREF_KEY = 'miTrabajoTerminadasAbierto';
type DonePref = 'abierto' | 'cerrado';
const donePrefStore = createLocalPrefStore<DonePref>(
  () => {
    try {
      return window.localStorage.getItem(DONE_PREF_KEY) === 'abierto' ? 'abierto' : 'cerrado';
    } catch {
      return 'cerrado';
    }
  },
  (value) => {
    try {
      window.localStorage.setItem(DONE_PREF_KEY, value);
    } catch {
      // Sin almacenamiento: la elección vive en memoria hasta recargar.
    }
  },
  'cerrado',
);

// Pliegue de «De proyectos cerrados»: plegado por defecto, se recuerda en localStorage.
const CLOSED_PREF_KEY = 'miTrabajoCerradosAbierto';
const closedPrefStore = createLocalPrefStore<DonePref>(
  () => {
    try {
      return window.localStorage.getItem(CLOSED_PREF_KEY) === 'abierto' ? 'abierto' : 'cerrado';
    } catch {
      return 'cerrado';
    }
  },
  (value) => {
    try {
      window.localStorage.setItem(CLOSED_PREF_KEY, value);
    } catch {
      // Sin almacenamiento: la elección vive en memoria hasta recargar.
    }
  },
  'cerrado',
);

// Pliegue de «Sin fecha»: plegado por defecto (suelen ser tareas sin planificar), se recuerda en localStorage.
const NODATE_PREF_KEY = 'miTrabajoSinFechaAbierto';
const noDatePrefStore = createLocalPrefStore<DonePref>(
  () => {
    try {
      return window.localStorage.getItem(NODATE_PREF_KEY) === 'abierto' ? 'abierto' : 'cerrado';
    } catch {
      return 'cerrado';
    }
  },
  (value) => {
    try {
      window.localStorage.setItem(NODATE_PREF_KEY, value);
    } catch {
      // Sin almacenamiento: la elección vive en memoria hasta recargar.
    }
  },
  'cerrado',
);

/** Cómo queda un elemento de Mi trabajo tras cambiar estado o avance (incluye el motivo). */
function mergeMyWork(item: MyWorkItem, updated: Task): MyWorkItem {
  return {
    ...item,
    status: updated.status,
    progress: updated.progress,
    blockedReason: updated.blockedReason,
    evidenceRequired: updated.evidenceRequired,
    hasEvidence: updated.hasEvidence,
  };
}

/**
 * Mi trabajo, «Mi día»: tareas del actor agrupadas por urgencia (función pura
 * `groupMyWork`), contadores-interruptor, terminadas plegadas y estado/avance
 * editables en la propia fila (hook compartido con Planificación). El agrupamiento
 * es presentación; el backend manda en permisos y transiciones (403/409).
 */
export function MiTrabajoView(): React.ReactElement {
  const { actorId, allowedModules, permissions, state: permissionsState } = useActor();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const today = useTodayLocal();
  const canOpenRequest = allowedModules.has('requests');
  // Espejo de isPlanManager: guía la UI (Terminar, Reabrir, «Por aprobar»); el servidor decide. Sin permisos cargados: no.
  const canApprove = permissionsState === 'success' && canApproveTasks(permissions?.roleCodes);

  const [items, setItems] = React.useState<MyWorkItem[]>([]);
  const [state, setState] = React.useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = React.useState<unknown>(null);
  const [refreshFailed, setRefreshFailed] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState(ALL);
  // Proyectos (solicitudes) elegidos; vacío = todos.
  const [projects, setProjects] = React.useState<string[]>([]);
  const [counter, setCounter] = React.useState<CounterKey | null>(null);
  const [expandedGroups, setExpandedGroups] = React.useState<ReadonlySet<MyWorkGroupKey>>(new Set());
  const [keepVisibleId, setKeepVisibleId] = React.useState<string | null>(null);
  const [announcement, setAnnouncement] = React.useState('');
  // Total de actividades recurrentes con ventana abierta (null: cargando o con error).
  const [recurringTotal, setRecurringTotal] = React.useState<number | null>(null);
  // Total de compromisos abiertos de la persona (null: cargando o con error).
  const [commitmentsTotal, setCommitmentsTotal] = React.useState<number | null>(null);
  // Total de documentos de cierre pendientes de la persona (null: cargando o con error).
  const [closureDocsTotal, setClosureDocsTotal] = React.useState<number | null>(null);
  // Total real de la cola «Por aprobar» (null: cargando o con error).
  const [pendingTotal, setPendingTotal] = React.useState<number | null>(null);
  // Panel lateral: la URL (?taskId=) manda; estos estados solo recuerdan cómo se abrió.
  const [openedFromList, setOpenedFromList] = React.useState(false);
  const [returnFocusId, setReturnFocusId] = React.useState<string | null>(null);
  const hasLoadedRef = React.useRef(false);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const pendingFocus = React.useRef<FocusTarget | null>(null);
  // Destino del foco tras confirmar el diálogo de motivo (se aplica al cerrarse).
  const blockFocus = React.useRef<FocusTarget | null>(null);
  const [boardExpanded, setBoardExpanded] = React.useState<ReadonlySet<string>>(new Set());
  // Tarea que abrió el diálogo de motivo o el de requisitos (a ella vuelve el foco al cancelar).
  const [blockAnchorId, setBlockAnchorId] = React.useState<string | null>(null);
  const [panelTab, setPanelTab] = React.useState<'resumen' | 'evidencia'>('resumen');
  const { view, setView } = useMyWorkView();
  const boardMode = view === 'tablero';
  const donePref = React.useSyncExternalStore(
    donePrefStore.subscribe,
    donePrefStore.getSnapshot,
    donePrefStore.getServerSnapshot,
  );
  const closedPref = React.useSyncExternalStore(
    closedPrefStore.subscribe,
    closedPrefStore.getSnapshot,
    closedPrefStore.getServerSnapshot,
  );
  const noDatePref = React.useSyncExternalStore(
    noDatePrefStore.subscribe,
    noDatePrefStore.getSnapshot,
    noDatePrefStore.getServerSnapshot,
  );

  const fetchItems = React.useCallback(() => {
    return listMyWork()
      .then((data) => {
        setItems(data);
        hasLoadedRef.current = true;
        setState('success');
        setRefreshFailed(false);
      })
      .catch((err: unknown) => {
        setErrorMessage(err);
        setRefreshFailed(true);
        // Con datos ya cargados se conservan; sin ellos se muestra el error.
        setState((prev) => (prev === 'success' ? 'success' : 'error'));
        // Sin datos cargados el ErrorState ya muestra el fallo: no se repite en un aviso.
        if (hasLoadedRef.current) toast.error(refreshErrorText(err));
      });
  }, []);

  const refresh = React.useCallback(() => {
    if (state !== 'success') setState('loading');
    setRefreshing(true);
    void fetchItems().finally(() => setRefreshing(false));
  }, [fetchItems, state]);

  // Al cambiar de usuario se vuelve a mostrar la carga y se recarga.
  useResetOnChange([actorId], () => setState('loading'));
  React.useEffect(() => {
    void fetchItems();
  }, [fetchItems, actorId]);

  // --- Derivados (solo con «hoy» ya conocido: en servidor/hidratación es '') ---
  const ready = state === 'success' && today !== '';
  const allGroups = React.useMemo(
    () => (ready ? groupMyWork(items, today) : null),
    [ready, items, today],
  );
  const counts = React.useMemo(
    () => (ready ? countMyWork(items, today) : { overdue: 0, today: 0, inProgress: 0, blocked: 0 }),
    [ready, items, today],
  );

  // El contador activo se apaga solo cuando su propio conteo llega a 0.
  const counterEmpty = counter !== null && counts[counter] === 0;
  useResetOnChange([counterEmpty], () => {
    if (counterEmpty) setCounter(null);
  });

  const filteredItems = React.useMemo(() => {
    if (!allGroups) return [] as MyWorkItem[];
    const counterIds: Set<string> | null =
      counter === 'overdue'
        ? new Set(allGroups.overdue.map((i) => i.taskId))
        : counter === 'today'
          ? new Set(allGroups.today.map((i) => i.taskId))
          : null;
    const projectIds = projects.length > 0 ? new Set(projects) : null;
    return items.filter((item) => {
      if (!matchesSearch(item.title, query) && !matchCode(item.code, query)) return false;
      if (projectIds && !projectIds.has(item.requestId)) return false;
      if (status !== ALL && item.status !== status) return false;
      if (counterIds && !counterIds.has(item.taskId)) return false;
      if (counter === 'inProgress' && item.status !== 'EN_CURSO') return false;
      if (counter === 'blocked' && item.status !== 'BLOQUEADA') return false;
      return true;
    });
  }, [allGroups, items, query, status, counter, projects]);

  // Un proyecto por solicitud con tareas asignadas, ordenado por código (PRY-…).
  const projectOptions = React.useMemo(() => {
    const byId = new Map<string, { value: string; label: string; code: string }>();
    for (const item of items) {
      if (!byId.has(item.requestId)) {
        byId.set(item.requestId, {
          value: item.requestId,
          label: item.requestCode ? `${item.requestCode} · ${item.requestTitle}` : item.requestTitle,
          code: item.requestCode ?? '',
        });
      }
    }
    return [...byId.values()]
      .sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }))
      .map(({ value, label }) => ({ value, label }));
  }, [items]);

  // Si una recarga deja de traer un proyecto elegido, se suelta de la selección.
  const staleProject = projects.some((id) => !projectOptions.some((o) => o.value === id));
  useResetOnChange([staleProject], () => {
    if (staleProject) setProjects((prev) => prev.filter((id) => projectOptions.some((o) => o.value === id)));
  });

  const boardItems = React.useMemo(() => boardColumns(filteredItems), [filteredItems]);

  const groups = React.useMemo(
    () => (ready ? groupMyWork(filteredItems, today) : null),
    [ready, filteredItems, today],
  );

  const hasFilters = query.trim() !== '' || status !== ALL || counter !== null || projects.length > 0;
  const doneForcedOpen = query.trim() !== '' || status === 'TERMINADA';
  const doneOpen = doneForcedOpen || donePref === 'abierto';
  const closedForcedOpen = query.trim() !== '';
  const closedOpen = closedForcedOpen || closedPref === 'abierto';
  // Se abre con búsqueda, con un contador activo o si hay que mantener visible una tarea sin fecha.
  const noDateForcedOpen =
    query.trim() !== '' ||
    counter !== null ||
    (keepVisibleId !== null && (groups?.noDate.some((i) => i.taskId === keepVisibleId) ?? false));
  const noDateOpen = noDateForcedOpen || noDatePref === 'abierto';

  // --- Acciones en línea ---
  const announce = React.useCallback((message: string) => setAnnouncement(message), []);

  const inline = useInlineTaskActions<MyWorkItem>({
    setItems,
    getId: (item) => item.taskId,
    merge: mergeMyWork,
    reviewRequirements: 'dialog',
    onStatusError: (message) => {
      toast.error(message);
      announce(message);
    },
  });

  /** Grupo de una tarea ya actualizada, para decir dónde quedó. */
  function groupLabelOf(item: MyWorkItem): string {
    if (boardMode) return `la columna ${columnLabel(item.status)}`
    const g = groupMyWork([item], today);
    const key = MY_WORK_GROUP_ORDER.find((k) => g[k].length > 0) ?? 'noDate';
    return GROUP_META[key].title;
  }

  function focusTargetFor(item: MyWorkItem, control: string): FocusTarget | null {
    if (boardMode) {
      // Tablero: la columna de origen manda (en móvil, su pestaña).
      const list = boardItems.find((c) => c.key === item.status)?.items ?? [];
      const index = list.findIndex((i) => i.taskId === item.taskId);
      if (index < 0) return null;
      return {
        taskId: item.taskId,
        control,
        fallbackIds: list.slice(index + 1).map((i) => i.taskId),
        headingIds: [boardHeadingId(item.status), boardTabId(item.status)],
      };
    }
    if (!groups) return null;
    const originKey = MY_WORK_GROUP_ORDER.find((k) => groups[k].some((i) => i.taskId === item.taskId));
    if (!originKey) return null;
    const list = groups[originKey];
    const index = list.findIndex((i) => i.taskId === item.taskId);
    return {
      taskId: item.taskId,
      control,
      fallbackIds: list.slice(index + 1).map((i) => i.taskId),
      headingIds: [`mt-h-${originKey}`],
    };
  }

  /** Marca dónde debe quedar el foco al terminar la acción (regla única de foco). */
  function planFocus(item: MyWorkItem, control: string): void {
    pendingFocus.current = focusTargetFor(item, control);
  }

  /** Mensajes de éxito de un cambio de estado (toast y región viva). */
  function announceStatus(item: MyWorkItem, next: TaskStatus, merged: MyWorkItem): void {
    const title = item.title;
    if (next === 'TERMINADA') {
      toast.success(`“${title}” terminada.`, {
        duration: 8000,
        action: {
          label: 'Reabrir',
          // Solo envía el estado: quien puede terminar puede reabrir; el servidor decide.
          onClick: () => void runStatus(merged, 'EN_CURSO', 'title'),
        },
      });
    } else if (next === 'EN_REVISION') {
      toast.success(`“${title}” enviada a revisión. Queda a la espera de aprobación.`);
    } else if (item.status === 'TERMINADA' && next === 'EN_CURSO') {
      toast.success(`“${title}” vuelve a En curso.`);
    } else {
      toast.success(`Estado actualizado: ${taskStatusLabel(next)}.`);
    }
    announce(
      next === 'EN_REVISION'
        ? `“${title}” pasó a En revisión. Espera aprobación.`
        : `“${title}” pasó a ${taskStatusLabel(next)}. Ahora está en ${groupLabelOf(merged)}.`,
    );
  }

  async function runStatus(item: MyWorkItem, next: TaskStatus, control: string): Promise<void> {
    planFocus(item, control);
    const updated = await inline.changeStatus(item, next);
    if (!updated) return;
    announceStatus(item, next, { ...item, status: updated.status, progress: updated.progress });
    // Si el destino cae tras el corte de «Ver las N restantes», que siga visible.
    setKeepVisibleId(item.taskId);
  }

  async function runProgress(item: MyWorkItem, value: number): Promise<string | null> {
    const result = await inline.changeProgress(item, value);
    if ('error' in result) return result.error;
    toast.success(`Avance de “${item.title}” actualizado a ${formatPercent(result.task.progress)}.`);
    announce(`Avance de “${item.title}” actualizado a ${formatPercent(result.task.progress)}.`);
    return null;
  }

  // --- Panel lateral (la URL manda: ?taskId=) ---
  const rawTaskId = searchParams.get('taskId');
  const panelTaskId = rawTaskId !== null && VALID_TASK_ID.test(rawTaskId) ? rawTaskId : null;
  const panelItem = panelTaskId ? items.find((i) => i.taskId === panelTaskId) : undefined;

  function openPanel(taskId: string, tab: 'resumen' | 'evidencia' = 'resumen'): void {
    setPanelTab(tab);
    setOpenedFromList(true);
    setReturnFocusId(taskId);
    router.push(`${pathname}?taskId=${encodeURIComponent(taskId)}`, { scroll: false });
  }

  function closePanel(): void {
    if (openedFromList) {
      setOpenedFromList(false);
      router.back();
    } else {
      router.replace(pathname, { scroll: false });
    }
  }

  /** Refleja en la lista, sin recargar, el estado y avance cambiados desde el panel. */
  function handleDetailChanged(task: Task): void {
    setItems((prev) =>
      prev.map((i) =>
        i.taskId === task.id ? mergeMyWork(i, task) : i,
      ),
    );
    setKeepVisibleId(task.id);
  }

  function restoreFocusAfterPanel(event: Event): void {
    event.preventDefault();
    if (returnFocusId && focusControl(returnFocusId, 'title')) return;
    const heading = document.querySelector('h1');
    if (heading instanceof HTMLElement) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  const actions: RowActions = {
    busyId: inline.rowBusyId,
    canApprove,
    onOpen: (item) => openPanel(item.taskId),
    onStatus: (item, next) => {
      // «Marcar como bloqueada» y «Enviar a revisión» (con requisitos pendientes)
      // abren antes su diálogo (hook compartido).
      if (next === 'BLOQUEADA' || next === 'EN_REVISION') setBlockAnchorId(item.taskId);
      inline.requestStatus(item, next, (target, to) => {
        const control = to === 'EN_CURSO' || to === 'EN_REVISION' || to === 'TERMINADA' ? 'title' : 'status';
        void runStatus(target, to, control);
      });
    },
    onProgress: runProgress,
  };

  /** Confirma el diálogo de motivo: devuelve el error del servidor o null si salió bien. */
  async function confirmBlock(reason: string): Promise<string | null> {
    const item = inline.blockPrompt;
    if (!item) return 'La tarea ya no está disponible.';
    blockFocus.current = focusTargetFor(item, 'title');
    const result = await inline.tryChangeStatus(item, 'BLOQUEADA', { blockedReason: reason });
    if ('error' in result) return result.error;
    const merged = mergeMyWork(item, result.task);
    toast.success(`“${item.title}” marcada como bloqueada.`);
    announce(`“${item.title}” pasó a Bloqueada. Ahora está en ${groupLabelOf(merged)}.`);
    setKeepVisibleId(item.taskId);
    return null;
  }

  /**
   * Confirma «Antes de enviar a revisión»: el avance y la nota viajan en el mismo
   * PATCH de estado. Devuelve el error del servidor o null si salió bien.
   */
  async function confirmReview(extra: SubmitReviewExtra): Promise<string | null> {
    const item = inline.reviewPrompt;
    if (!item) return 'La tarea ya no está disponible.';
    blockFocus.current = focusTargetFor(item, 'title');
    const result = await inline.tryChangeStatus(item, 'EN_REVISION', extra);
    if ('error' in result) return result.error;
    announceStatus(item, 'EN_REVISION', mergeMyWork(item, result.task));
    setKeepVisibleId(item.taskId);
    return null;
  }

  /** Foco de regreso del diálogo si se cancela: el control que lo abrió, aún en pantalla. */
  function blockReturnFocus(): HTMLElement | null {
    if (!blockAnchorId) return null;
    return findControl(blockAnchorId, 'status') ?? findControl(blockAnchorId, 'title');
  }

  /** Tras cerrarse por éxito, el foco sigue a la tarea a su nuevo lugar. */
  function handleBlockClosed(): void {
    const target = blockFocus.current;
    blockFocus.current = null;
    if (target) restoreFocus(target);
  }

  // Restaura el foco si el navegador lo soltó al reordenar filas (regla única de foco).
  React.useEffect(() => {
    const target = pendingFocus.current;
    if (!target || inline.rowBusyId !== null) return;
    pendingFocus.current = null;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    restoreFocus(target);
  }, [groups, inline.rowBusyId]);

  /** Cambia entre Lista y Tablero: solo la presentación; en Tablero el filtro de estado no aplica. */
  function changeView(next: MyWorkView): void {
    if (next === view) return;
    const hadStatus = next === 'tablero' && status !== ALL;
    if (hadStatus) setStatus(ALL);
    setView(next);
    announce(
      next === 'lista'
        ? 'Vista Lista.'
        : hadStatus
          ? 'Vista Tablero. Se quitó el filtro de estado.'
          : `Vista Tablero: ${filteredItems.length} tareas en 5 columnas.`
    );
  }

  function clearFilters(): void {
    setQuery('');
    setStatus(ALL);
    setProjects([]);
    setCounter(null);
    // «Limpiar filtros» desaparece al no quedar filtros: el foco pasa a la
    // búsqueda en lugar de perderse (NIT 4, plan D9).
    searchRef.current?.focus();
  }

  function expandGroup(key: MyWorkGroupKey, firstHiddenId: string, hidden: number): void {
    setExpandedGroups((prev) => new Set(prev).add(key));
    announce(`Se muestran ${hidden} tareas más en ${GROUP_META[key].title}.`);
    pendingFocus.current = {
      taskId: firstHiddenId,
      control: 'title',
      fallbackIds: [],
      headingIds: [`mt-h-${key}`],
    };
  }

  function expandColumn(key: string, firstHiddenId: string, hidden: number): void {
    setBoardExpanded((prev) => new Set(prev).add(key));
    announce(`Se muestran ${hidden} tareas más en ${columnLabel(key)}.`);
    pendingFocus.current = {
      taskId: firstHiddenId,
      control: 'title',
      fallbackIds: [],
      headingIds: [boardHeadingId(key)],
    };
  }

  const allDone = ready && items.length > 0 && items.every((i) => i.status === 'TERMINADA');
  const noPending = groups ? PENDING_GROUPS.every((key) => groups[key].length === 0) : true;
  const noResults = ready && items.length > 0 && filteredItems.length === 0;
  const ownInReview = items.filter((i) => i.status === 'EN_REVISION').length;

  let body: React.ReactElement;
  if (state === 'error') {
    body = (
      <div className="rounded-xl bg-card shadow-card">
        <ErrorState title="No fue posible cargar tu trabajo." error={errorMessage} onRetry={refresh} />
      </div>
    );
  } else if (!ready || !groups) {
    body = <MyWorkSkeleton />;
  } else if (items.length === 0) {
    body = (
      <div className="rounded-xl bg-card shadow-card">
        <EmptyState
          icon={ListChecks}
          title="No tienes tareas asignadas."
          description={
            (recurringTotal ?? 0) > 0 || (commitmentsTotal ?? 0) > 0 || (closureDocsTotal ?? 0) > 0
              ? 'Tus documentos de cierre, actividades recurrentes y compromisos pendientes aparecen abajo, en sus secciones plegables.'
              : 'Las tareas de las que seas responsable aparecerán aquí.'
          }
        />
      </div>
    );
  } else {
    body = (
      <>
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="min-w-0 xl:flex-1">
            <StatStrip label="Resumen de tu trabajo">
              {COUNTERS.map((def) => (
                <StatTile
                  key={def.key}
                  label={def.label}
                  value={counts[def.key]}
                  hint={def.hint}
                  tone={def.tone}
                  pressed={counter === def.key}
                  disabled={counts[def.key] === 0}
                  onToggle={() => setCounter((prev) => (prev === def.key ? null : def.key))}
                />
              ))}
            </StatStrip>
            <p className="sr-only">Los conteos pueden solaparse.</p>
          </div>
          <div className="flex items-center gap-2 sm:justify-end">
            <span id="mt-vista-label" className="text-meta text-muted-foreground">
              Vista
            </span>
            <SegmentedRadio
              id="mt-vista"
              name="mt-vista"
              labelledBy="mt-vista-label"
              options={VIEW_OPTIONS}
              value={view}
              onValueChange={(value) => changeView(value as MyWorkView)}
              optionClassName="max-md:h-11 max-md:min-w-20 pointer-coarse:h-11 pointer-coarse:min-w-20"
            />
          </div>
        </div>

        {refreshFailed ? (
          <InlineNotice
            tone="warning"
            role="status"
            action={
              <Button type="button" variant="outline" size="sm" onClick={refresh}>
                Reintentar
              </Button>
            }
          >
            No se pudo actualizar. Mostrando los datos de la última carga.
          </InlineNotice>
        ) : null}

        <Toolbar
          label="Filtros de mi trabajo"
          collapseOnMobile
          end={
            <>
              <ResultCount loading={false} total={items.length} filtered={filteredItems.length} noun={NOUN} />
              {hasFilters ? (
                <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              ) : null}
            </>
          }
        >
          <SearchInput
            ref={searchRef}
            id="mt-buscar"
            placeholder="Título o ID de la tarea"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {projectOptions.length > 1 || projects.length > 0 ? (
            <MultiSelectFilter
              id="mt-filtro-proyecto"
              label="Proyecto"
              options={projectOptions}
              selected={projects}
              onChange={setProjects}
              className="sm:w-64"
            />
          ) : null}
          {boardMode ? null : (
          <FilterField id="mt-filtro-estado" label="Estado" className="sm:w-52">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="mt-filtro-estado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos</SelectItem>
                {TASK_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {taskStatusLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FilterField>
          )}
        </Toolbar>

        {noResults ? (
          <div className="rounded-xl bg-card shadow-card">
            <EmptyState
              icon={ListChecks}
              title="Ninguna tarea coincide con los filtros."
              description="Prueba con otra búsqueda o quita un filtro."
              action={
                <Button type="button" variant="outline" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {allDone && !hasFilters && noPending ? (
              <div className="rounded-xl bg-card shadow-card">
                <EmptyState
                  icon={CircleCheck}
                  size="compact"
                  title="Estás al día: no tienes tareas pendientes."
                />
              </div>
            ) : null}
            {boardMode ? (
              <MyWorkBoard
                items={filteredItems}
                today={today}
                actions={actions}
                filtered={hasFilters}
                keepVisibleId={keepVisibleId}
                expanded={boardExpanded}
                onExpand={expandColumn}
              />
            ) : null}
            {boardMode ? null : PENDING_GROUPS.map((key) =>
              groups[key].length > 0 ? (
                <GroupSection
                  key={key}
                  groupKey={key}
                  items={groups[key]}
                  today={today}
                  canOpenRequest={canOpenRequest}
                  actions={actions}
                  expanded={expandedGroups.has(key)}
                  keepVisibleId={keepVisibleId}
                  onExpand={expandGroup}
                  {...(key === 'noDate'
                    ? {
                        open: noDateOpen,
                        foldable: !noDateForcedOpen,
                        onToggleOpen: () => noDatePrefStore.set(noDatePref === 'abierto' ? 'cerrado' : 'abierto'),
                      }
                    : {})}
                />
              ) : null,
            )}
            {!boardMode && groups.done.length > 0 ? (
              <GroupSection
                groupKey="done"
                items={groups.done}
                today={today}
                canOpenRequest={canOpenRequest}
                actions={actions}
                expanded={expandedGroups.has('done')}
                keepVisibleId={keepVisibleId}
                onExpand={expandGroup}
                open={doneOpen}
                foldable={!doneForcedOpen}
                onToggleOpen={() => donePrefStore.set(donePref === 'abierto' ? 'cerrado' : 'abierto')}
              />
            ) : null}
            {!boardMode && groups.closed.length > 0 ? (
              <GroupSection
                groupKey="closed"
                items={groups.closed}
                today={today}
                canOpenRequest={canOpenRequest}
                actions={actions}
                expanded={expandedGroups.has('closed')}
                keepVisibleId={keepVisibleId}
                onExpand={expandGroup}
                open={closedOpen}
                foldable={!closedForcedOpen}
                onToggleOpen={() => closedPrefStore.set(closedPref === 'abierto' ? 'cerrado' : 'abierto')}
              />
            ) : null}
          </div>
        )}
      </>
    );
  }

  return (
    <PageLayout>
      <PageHeader
        title="Mi trabajo"
        description="Tus tareas ordenadas por urgencia: lo vencido y lo de hoy primero."
        actions={
          <Button type="button" variant="outline" loading={refreshing} onClick={refresh}>
            <RefreshCw aria-hidden="true" />
            Actualizar
          </Button>
        }
      />
      <p role="status" aria-live="polite" className="sr-only">
        {state === 'loading' || (state === 'success' && today === '') ? 'Cargando tus tareas…' : announcement}
      </p>
      <div className="@container flex flex-col gap-4" aria-busy={state === 'loading' || undefined}>
        {body}
        {canApprove ? (
          <QueueFold
            foldKey="por-aprobar"
            title="Por aprobar"
            count={pendingTotal}
            openOnHash={PENDING_REVIEW_ANCHOR}
          >
            <PendingReviewSection
              ownInReview={ownInReview}
              onOpen={(taskId) => openPanel(taskId)}
              announce={announce}
              onTotalChange={setPendingTotal}
            />
          </QueueFold>
        ) : null}
        <QueueFold
          foldKey="documentos-cierre"
          title="Documentos de cierre pendientes"
          count={closureDocsTotal}
          hideWhenEmpty
        >
          <ClosureDocsSection onTotalChange={setClosureDocsTotal} announce={announce} />
        </QueueFold>
        <QueueFold foldKey="recurrentes" title="Actividades recurrentes" count={recurringTotal} hideWhenEmpty>
          <RecurringSection onTotalChange={setRecurringTotal} announce={announce} />
        </QueueFold>
        <QueueFold foldKey="compromisos" title="Compromisos" count={commitmentsTotal} hideWhenEmpty>
          <CommitmentsSection onTotalChange={setCommitmentsTotal} announce={announce} />
        </QueueFold>
      </div>
      <Sheet open={panelTaskId !== null} onOpenChange={(open) => !open && closePanel()}>
        <SheetContent
          side="right"
          closeLabel="Cerrar detalle"
          closeClassName="max-md:min-h-11 max-md:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
          className="w-[40rem] max-w-full gap-4 overflow-y-auto bg-background p-5"
          onCloseAutoFocus={restoreFocusAfterPanel}
        >
          <SheetTitle className="pr-10">{panelItem?.title ?? 'Detalle de la tarea'}</SheetTitle>
          <SheetDescription className="sr-only">
            Detalle de la tarea: estado, avance, historial de cambios, predecesoras y evidencia.
          </SheetDescription>
          {panelTaskId ? (
            <TaskDetail
              key={panelTaskId}
              taskId={panelTaskId}
              initialTab={panelTab}
              embedded
              readOnlyReason={panelItem && isProjectClosed(panelItem) ? CLOSED_PROJECT_REASON : undefined}
              onSelectTask={(id) => {
                setPanelTab('resumen');
                router.replace(`${pathname}?taskId=${encodeURIComponent(id)}`, { scroll: false });
              }}
              onChanged={handleDetailChanged}
              onEvidenceChange={(taskId, hasEvidence) =>
                setItems((prev) => prev.map((i) => (i.taskId === taskId ? { ...i, hasEvidence } : i)))
              }
            />
          ) : null}
        </SheetContent>
      </Sheet>
      <BlockReasonDialog
        open={inline.blockPrompt !== null}
        taskTitle={inline.blockPrompt?.title ?? ''}
        onOpenChange={(open) => {
          if (!open) inline.closeBlockPrompt();
        }}
        onConfirm={confirmBlock}
        onClosedAfterSuccess={handleBlockClosed}
        returnFocusTo={blockReturnFocus}
      />
      <SubmitReviewDialog
        open={inline.reviewPrompt !== null}
        taskTitle={inline.reviewPrompt?.title ?? ''}
        progress={inline.reviewPrompt?.progress ?? 0}
        evidenceRequired={inline.reviewPrompt?.evidenceRequired === true}
        hasEvidence={inline.reviewPrompt?.hasEvidence === true}
        onOpenChange={(open) => {
          if (!open) inline.closeReviewPrompt();
        }}
        onConfirm={confirmReview}
        onClosedAfterSuccess={handleBlockClosed}
        returnFocusTo={blockReturnFocus}
        onUploadFile={() => {
          const item = inline.reviewPrompt;
          if (item) openPanel(item.taskId, 'evidencia');
        }}
      />
    </PageLayout>
  );
}

/** Esqueleto de carga: 4 contadores y dos grupos con tres filas. */
function MyWorkSkeleton(): React.ReactElement {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
      {[0, 1].map((g) => (
        <div key={g} className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-card">
          <Skeleton className="h-5 w-32" />
          {[0, 1, 2].map((r) => (
            <Skeleton key={r} className="h-14" />
          ))}
        </div>
      ))}
    </>
  );
}
