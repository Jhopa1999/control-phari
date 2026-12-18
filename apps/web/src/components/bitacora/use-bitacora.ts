'use client';

import * as React from 'react';
import { useChat } from '@/components/chat/chat-provider';
import {
  createNote,
  deleteNote,
  editNote,
  getRestrictions,
  getTimeline,
  type BitacoraTarget,
  type NoteInput,
  type ProjectNote,
  type ProjectNoteType,
  type RestrictionPeriod,
  type TimelineItem,
  type TimelinePage,
  type TimelineQuery,
  type TimelineScope,
} from '@/lib/bitacora';
import { hasNote, taskOptionsFrom } from '@/lib/bitacora-format';
import { isProjectStreamEvent } from '@/lib/chat';

export interface BitacoraFilters {
  notes: boolean;
  system: boolean;
  restrictions: boolean;
  type: ProjectNoteType | 'ALL';
  scope: TimelineScope;
  taskId: string | 'ALL';
}

export const DEFAULT_FILTERS: BitacoraFilters = {
  notes: true,
  system: true,
  restrictions: true,
  type: 'ALL',
  scope: 'project+tasks',
  taskId: 'ALL',
};

/** Número de filtros distintos del valor por defecto (el botón «Filtros (n)» del móvil). */
/** El objeto se recrea en cada render: se compara por tipo e id, no por identidad. */
function sameTarget(a: BitacoraTarget, b: BitacoraTarget): boolean {
  return a.kind === b.kind && a.id === b.id;
}

export function activeFilterCount(filters: BitacoraFilters, kind: BitacoraTarget['kind']): number {
  let count = 0;
  if (!filters.notes) count += 1;
  if (!filters.system) count += 1;
  if (!filters.restrictions) count += 1;
  if (filters.type !== 'ALL') count += 1;
  if (kind === 'request' && filters.scope !== DEFAULT_FILTERS.scope) count += 1;
  if (kind === 'request' && filters.taskId !== 'ALL') count += 1;
  return count;
}

function queryFrom(filters: BitacoraFilters, kind: BitacoraTarget['kind']): TimelineQuery {
  const include = (['notes', 'system', 'restrictions'] as const).filter((name) => filters[name]);
  return {
    include,
    ...(filters.type !== 'ALL' ? { type: filters.type } : {}),
    ...(kind === 'request'
      ? {
          scope: filters.scope,
          ...(filters.scope === 'project+tasks' && filters.taskId !== 'ALL' ? { taskId: filters.taskId } : {}),
        }
      : {}),
  };
}

const POLL_MS = 30_000;
const EVENT_DEBOUNCE_MS = 400;
const MAX_HIGHLIGHT_PAGES = 5;

type ListStatus = 'loading' | 'ready' | 'error';
type RestrictionsState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; items: RestrictionPeriod[]; openCount: number };

/** Sustituye una nota (raíz o respuesta) por su versión nueva, conservando las respuestas si la nueva no las trae. */
function replaceNote(items: TimelineItem[], note: ProjectNote): TimelineItem[] {
  return items.map((item) => {
    if (item.kind !== 'NOTE' || !item.note) return item;
    if (item.note.id === note.id) {
      const replies = note.replies.length > 0 ? note.replies : item.note.replies;
      return { ...item, note: { ...note, replies } };
    }
    if (item.note.replies.some((reply) => reply.id === note.id)) {
      return {
        ...item,
        note: { ...item.note, replies: item.note.replies.map((reply) => (reply.id === note.id ? note : reply)) },
      };
    }
    return item;
  });
}

function dedupe(items: TimelineItem[]): TimelineItem[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.key) ? false : (seen.add(item.key), true)));
}

export interface TaskOption {
  id: string;
  code: string;
  title: string | null;
}

/** Une las tareas nuevas a las ya vistas (conserva el título si antes se conocía). */
function mergeTaskOptions(current: Map<string, TaskOption>, found: TaskOption[]): Map<string, TaskOption> {
  let changed = false;
  const next = new Map(current);
  for (const option of found) {
    const previous = next.get(option.id);
    const merged = { ...option, title: option.title ?? previous?.title ?? null };
    if (!previous || previous.title !== merged.title || previous.code !== merged.code) {
      next.set(option.id, merged);
      changed = true;
    }
  }
  return changed ? next : current;
}

export interface BitacoraController {
  target: BitacoraTarget;
  status: ListStatus;
  error: unknown;
  /** La lista se está recargando por un filtro o un refresco (se conserva lo anterior). */
  busy: boolean;
  items: TimelineItem[];
  nextCursor: string | null;
  loadingMore: boolean;
  moreError: unknown;
  /** Entradas nuevas de otras personas que aún no se muestran. */
  heldCount: number;
  writeBlockedReason: string | null;
  closingNoteRequired: boolean;
  restrictions: RestrictionsState;
  filters: BitacoraFilters;
  setFilters: (next: BitacoraFilters) => void;
  /** El panel indica si es seguro insertar entradas nuevas sin mover lo que se lee. */
  setInsertGuard: (guard: () => boolean) => void;
  /** Tareas vistas hasta ahora (opciones del filtro «Tarea»; no se encogen al filtrar). */
  taskOptions: TaskOption[];
  /** Texto para la región de estado accesible. */
  announcement: string;
  announce: (text: string) => void;
  reload: () => void;
  /** Refresco silencioso (no pierde lo leído). */
  refresh: () => Promise<void>;
  reloadRestrictions: () => void;
  loadMore: () => Promise<void>;
  reveal: () => void;
  /** Publica en el objeto de la pestaña o, con override, en una tarea del proyecto (seguimiento de su restricción). */
  publish: (input: NoteInput, override?: BitacoraTarget) => Promise<ProjectNote>;
  edit: (id: string, body: string, mentionUserIds: string[]) => Promise<ProjectNote>;
  remove: (id: string) => Promise<ProjectNote>;
  /** Carga páginas hasta encontrar la nota (máximo 5). Devuelve si la encontró. */
  ensureNote: (noteId: string) => Promise<boolean>;
}

/**
 * Estado de la pestaña Bitácora: líneas de tiempo paginadas por cursor, filtros,
 * restricciones, publicar, editar y eliminar. Se actualiza con el flujo SSE del
 * chat (si está abierto) y, siempre, al recuperar el foco y cada 30 s mientras
 * la pestaña está visible. Las entradas nuevas de otras personas no desplazan
 * lo que se está leyendo.
 */
export function useBitacora(options: {
  target: BitacoraTarget;
  /** Solicitud a la que pertenece el objeto (para filtrar los avisos en vivo). */
  requestId: string | null;
  /** La pestaña está a la vista: solo entonces se refresca. */
  active: boolean;
  /** Persona que mira (sus propias notas se insertan siempre). */
  myUserId: string | null;
}): BitacoraController {
  const { target, requestId, active, myUserId } = options;
  const { subscribe } = useChat();
  const targetKey = `${target.kind}:${target.id}`;
  const [filters, setFiltersState] = React.useState<BitacoraFilters>(DEFAULT_FILTERS);
  const [status, setStatus] = React.useState<ListStatus>('loading');
  const [error, setError] = React.useState<unknown>(null);
  const [busy, setBusy] = React.useState(false);
  const [items, setItems] = React.useState<TimelineItem[]>([]);
  const [held, setHeld] = React.useState<TimelineItem[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [moreError, setMoreError] = React.useState<unknown>(null);
  const [meta, setMeta] = React.useState<{ writeBlockedReason: string | null; closingNoteRequired: boolean }>({
    writeBlockedReason: null,
    closingNoteRequired: false,
  });
  const [restrictions, setRestrictions] = React.useState<RestrictionsState>({ status: 'loading' });
  const [announcement, setAnnouncement] = React.useState('');

  const insertGuard = React.useRef<() => boolean>(() => true);
  const [seenTasks, setSeenTasks] = React.useState<Map<string, TaskOption>>(new Map());
  const setInsertGuard = React.useCallback((guard: () => boolean) => {
    insertGuard.current = guard;
  }, []);
  const rememberTasks = React.useCallback((items: TimelineItem[], periods: RestrictionPeriod[]) => {
    const found = taskOptionsFrom(items, periods);
    if (found.length > 0) setSeenTasks((current) => mergeTaskOptions(current, found));
  }, []);
  const itemsRef = React.useRef<TimelineItem[]>([]);
  const nextCursorRef = React.useRef<string | null>(null);
  const pagesRef = React.useRef(1);
  const seqRef = React.useRef(0);
  const filtersRef = React.useRef(filters);
  const targetRef = React.useRef(target);
  itemsRef.current = items;
  nextCursorRef.current = nextCursor;
  filtersRef.current = filters;
  targetRef.current = target;

  const announce = React.useCallback((text: string) => {
    // Un cambio de texto garantiza que el lector de pantalla lo anuncie de nuevo.
    setAnnouncement((current) => (current === text ? `${text}\u200b` : text));
  }, []);

  /** Pide `count` páginas seguidas desde el principio con los filtros dados. */
  const fetchPages = React.useCallback(
    async (count: number): Promise<{ items: TimelineItem[]; page: TimelinePage }> => {
      const query = queryFrom(filtersRef.current, targetRef.current.kind);
      let cursor: string | undefined;
      let all: TimelineItem[] = [];
      let last: TimelinePage | null = null;
      for (let index = 0; index < count; index += 1) {
        const page = await getTimeline(targetRef.current, { ...query, ...(cursor ? { cursor } : {}) });
        all = all.concat(page.items);
        last = page;
        if (!page.nextCursor) break;
        cursor = page.nextCursor;
      }
      if (!last) throw new Error('Sin páginas.');
      return { items: dedupe(all), page: last };
    },
    [],
  );

  /** Carga inicial (o por cambio de filtros): reemplaza la lista. */
  const load = React.useCallback(
    async (initial: boolean): Promise<void> => {
      const seq = ++seqRef.current;
      if (initial) setStatus('loading');
      setBusy(true);
      try {
        const { items: fresh, page } = await fetchPages(1);
        if (seq !== seqRef.current) return;
        pagesRef.current = 1;
        rememberTasks(fresh, []);
        setItems(fresh);
        setHeld([]);
        setNextCursor(page.nextCursor);
        setMeta({ writeBlockedReason: page.writeBlockedReason, closingNoteRequired: page.closingNoteRequired });
        setError(null);
        setMoreError(null);
        setStatus('ready');
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(err);
        // Un refresco fallido no tira la lista que ya se tenía; solo la carga inicial pasa a error.
        if (initial || itemsRef.current.length === 0) setStatus('error');
      } finally {
        if (seq === seqRef.current) setBusy(false);
      }
    },
    [fetchPages, rememberTasks],
  );

  const loadRestrictions = React.useCallback(async (): Promise<void> => {
    const current = targetRef.current;
    try {
      const data = await getRestrictions(current, current.kind === 'request' ? { scope: 'project+tasks' } : {});
      if (sameTarget(targetRef.current, current) === false) return;
      rememberTasks([], data.items);
      setRestrictions({ status: 'ready', items: data.items, openCount: data.openCount });
    } catch (err) {
      if (sameTarget(targetRef.current, current) === false) return;
      setRestrictions((previous) => (previous.status === 'ready' ? previous : { status: 'error', error: err }));
    }
  }, [rememberTasks]);

  // Cambio de objeto o de filtros.
  const filtersKey = JSON.stringify(filters);
  const firstLoad = React.useRef<string | null>(null);
  React.useEffect(() => {
    const initial = firstLoad.current !== targetKey;
    firstLoad.current = targetKey;
    void load(initial);
  }, [targetKey, filtersKey, load]);
  React.useEffect(() => {
    setRestrictions({ status: 'loading' });
    void loadRestrictions();
  }, [targetKey, loadRestrictions]);

  /** Refresco silencioso: conserva lo leído y retiene las novedades ajenas si hace falta. */
  const refresh = React.useCallback(async (): Promise<void> => {
    if (seqRef.current === 0) return;
    const seq = ++seqRef.current;
    try {
      const pages = Math.min(pagesRef.current, MAX_HIGHLIGHT_PAGES);
      const { items: fresh, page } = await fetchPages(pages);
      if (seq !== seqRef.current) return;
      const known = new Set(itemsRef.current.map((item) => item.key));
      const insertNow = insertGuard.current();
      const visible: TimelineItem[] = [];
      const waiting: TimelineItem[] = [];
      let announced: string | null = null;
      for (const item of fresh) {
        const mine = item.kind === 'NOTE' && item.note !== undefined && item.note.author.id === myUserId;
        if (known.has(item.key) || mine || insertNow) {
          visible.push(item);
          if (!known.has(item.key) && !mine && item.kind === 'NOTE' && item.note) {
            announced = `Nota nueva de ${item.note.author.name}.`;
          }
        } else {
          waiting.push(item);
        }
      }
      // Lo ya cargado más allá de lo refrescado se conserva.
      const freshKeys = new Set(fresh.map((item) => item.key));
      const older = itemsRef.current.filter((item) => !freshKeys.has(item.key));
      rememberTasks(fresh, []);
      setItems(dedupe([...visible, ...older]));
      setHeld(waiting);
      if (pages >= pagesRef.current) setNextCursor(page.nextCursor);
      setMeta({ writeBlockedReason: page.writeBlockedReason, closingNoteRequired: page.closingNoteRequired });
      // Este refresco invalidó cualquier carga en vuelo: debe dejar el estado consistente.
      setStatus('ready');
      setError(null);
      setBusy(false);
      if (announced) announce(announced);
    } catch {
      // Un refresco silencioso que falla no molesta: el siguiente lo reintenta.
    }
    void loadRestrictions();
  }, [announce, fetchPages, loadRestrictions, myUserId, rememberTasks]);

  // Refresco al volver a tener foco, cada 30 s y al activarse la pestaña.
  React.useEffect(() => {
    if (!active) return;
    const visible = (): boolean => document.visibilityState === 'visible';
    const tick = (): void => {
      if (visible()) void refresh();
    };
    const timer = window.setInterval(tick, POLL_MS);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active, refresh]);
  const wasActive = React.useRef(active);
  React.useEffect(() => {
    if (active && !wasActive.current) void refresh();
    wasActive.current = active;
  }, [active, refresh]);

  // Avisos en vivo del flujo del chat (solo identificadores): se vuelve a pedir con el alcance propio.
  React.useEffect(() => {
    if (!active || requestId === null) return;
    let timer: number | undefined;
    const off = subscribe((event) => {
      if (!isProjectStreamEvent(event) || event.data.requestId !== requestId) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), EVENT_DEBOUNCE_MS);
    });
    return () => {
      window.clearTimeout(timer);
      off();
    };
  }, [active, requestId, subscribe, refresh]);

  const setFilters = React.useCallback((next: BitacoraFilters) => setFiltersState(next), []);
  const reload = React.useCallback(() => void load(true), [load]);
  const reloadRestrictions = React.useCallback(() => {
    setRestrictions({ status: 'loading' });
    void loadRestrictions();
  }, [loadRestrictions]);

  const loadMore = React.useCallback(async (): Promise<void> => {
    const cursor = nextCursorRef.current;
    if (!cursor) return;
    const seq = seqRef.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await getTimeline(targetRef.current, {
        ...queryFrom(filtersRef.current, targetRef.current.kind),
        cursor,
      });
      if (seq !== seqRef.current) return;
      pagesRef.current += 1;
      rememberTasks(page.items, []);
      setItems((current) => dedupe([...current, ...page.items]));
      setNextCursor(page.nextCursor);
      announce(`Se cargaron ${page.items.length} entradas más antiguas.`);
    } catch (err) {
      if (seq === seqRef.current) setMoreError(err);
    } finally {
      setLoadingMore(false);
    }
  }, [announce, rememberTasks]);

  const reveal = React.useCallback(() => {
    setItems((current) =>
      dedupe([...current, ...held]).sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
    );
    setHeld([]);
  }, [held]);

  const publish = React.useCallback(
    async (input: NoteInput, override?: BitacoraTarget): Promise<ProjectNote> => {
      const note = await createNote(override ?? targetRef.current, input);
      setItems((current) => {
        if (note.parentId) return replaceReplyParent(current, note);
        const entry: TimelineItem = { key: `note:${note.id}`, kind: 'NOTE', at: note.createdAt, note };
        return dedupe([entry, ...current]);
      });
      // El periodo y los contadores pueden haber cambiado con la nota.
      void loadRestrictions();
      return note;
    },
    [loadRestrictions],
  );

  const edit = React.useCallback(async (id: string, body: string, mentionUserIds: string[]): Promise<ProjectNote> => {
    const note = await editNote(id, body, mentionUserIds);
    setItems((current) => replaceNote(current, note));
    return note;
  }, []);

  const remove = React.useCallback(
    async (id: string): Promise<ProjectNote> => {
      const note = await deleteNote(id);
      setItems((current) => replaceNote(current, note));
      void loadRestrictions();
      return note;
    },
    [loadRestrictions],
  );

  const ensureNote = React.useCallback(
    async (noteId: string): Promise<boolean> => {
      let guard = 0;
      let list = itemsRef.current;
      let cursor = nextCursorRef.current;
      while (!hasNote(list, noteId) && cursor && guard < MAX_HIGHLIGHT_PAGES) {
        guard += 1;
        try {
          const page = await getTimeline(targetRef.current, {
            ...queryFrom(filtersRef.current, targetRef.current.kind),
            cursor,
          });
          pagesRef.current += 1;
          list = dedupe([...list, ...page.items]);
          cursor = page.nextCursor;
          setItems(list);
          setNextCursor(cursor);
        } catch {
          return false;
        }
      }
      return hasNote(list, noteId);
    },
    [],
  );

  return {
    target,
    status,
    error,
    busy,
    items,
    nextCursor,
    loadingMore,
    moreError,
    heldCount: held.length,
    writeBlockedReason: meta.writeBlockedReason,
    closingNoteRequired: meta.closingNoteRequired,
    restrictions,
    filters,
    setFilters,
    setInsertGuard,
    taskOptions: [...seenTasks.values()].sort((a, b) => a.code.localeCompare(b.code, 'es')),
    announcement,
    announce,
    reload,
    refresh,
    reloadRestrictions,
    loadMore,
    reveal,
    publish,
    edit,
    remove,
    ensureNote,
  };
}

/** Agrega una respuesta nueva bajo su nota raíz. */
function replaceReplyParent(items: TimelineItem[], reply: ProjectNote): TimelineItem[] {
  return items.map((item) =>
    item.kind === 'NOTE' && item.note && item.note.id === reply.parentId
      ? { ...item, note: { ...item.note, replies: [...item.note.replies.filter((r) => r.id !== reply.id), reply] } }
      : item,
  );
}
