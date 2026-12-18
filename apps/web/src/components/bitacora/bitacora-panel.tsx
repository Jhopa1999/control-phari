'use client';

import * as React from 'react';
import { ErrorState } from '@/components/error-state';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useActor } from '@/lib/actor-context';
import { ApiError, type BitacoraTarget, type RestrictionPeriod } from '@/lib/bitacora';
import { BitacoraComposer, type ComposerPreset } from './bitacora-composer';
import { BitacoraFeed } from './bitacora-feed';
import { BitacoraFilters } from './bitacora-filters';
import type { NoteContext } from './note-item';
import { RestrictionsBlock } from './restrictions-block';
import { useBitacora, type BitacoraController } from './use-bitacora';

const HIGHLIGHT_MS = 4000;

function taskLink(taskId: string): string {
  return `/seguimiento/tareas?taskId=${encodeURIComponent(taskId)}`;
}

/** Controlador de la bitácora de una tarea; el detalle de la tarea lo crea al montar para el contador. */
export function useTaskBitacora(options: {
  taskId: string;
  requestId: string | null;
  active: boolean;
}): BitacoraController {
  const { permissions } = useActor();
  return useBitacora({
    target: { kind: 'task', id: options.taskId },
    requestId: options.requestId,
    active: options.active,
    myUserId: permissions?.userId ?? null,
  });
}

/**
 * Pestaña Bitácora de una solicitud: se monta la primera vez que se abre y queda
 * montada (el borrador y la posición sobreviven al cambio de pestaña).
 */
export function RequestBitacoraPanel({
  requestId,
  code,
  active,
  highlightNoteId,
  onClearHighlight,
  onOpenCountChange,
}: {
  requestId: string;
  code: string;
  active: boolean;
  highlightNoteId: string | null;
  onClearHighlight: () => void;
  /** Avisa el número de restricciones abiertas para la insignia de la pestaña. */
  onOpenCountChange?: (count: number) => void;
}): React.ReactElement {
  const { permissions } = useActor();
  const controller = useBitacora({
    target: { kind: 'request', id: requestId },
    requestId,
    active,
    myUserId: permissions?.userId ?? null,
  });
  const restrictions = controller.restrictions;
  React.useEffect(() => {
    if (restrictions.status === 'ready') onOpenCountChange?.(restrictions.openCount);
  }, [restrictions, onOpenCountChange]);
  return (
    <BitacoraPanel
      controller={controller}
      code={code}
      highlightNoteId={highlightNoteId}
      onClearHighlight={onClearHighlight}
      onGoSummary={null}
    />
  );
}

/**
 * Contenido de la pestaña Bitácora (solicitud y tarea): caja de escritura,
 * filtros, línea de tiempo y bloque «Restricciones». En escritorio de la ficha
 * van en dos columnas; en la tarea y en móvil, apiladas.
 */
export function BitacoraPanel({
  controller,
  code,
  highlightNoteId,
  onClearHighlight,
  onGoSummary,
}: {
  controller: BitacoraController;
  /** ID visible del objeto (PRY-0042 o PRY-0042-T07). */
  code: string;
  highlightNoteId: string | null;
  onClearHighlight: () => void;
  /** En la tarea: cambia a la pestaña Resumen. */
  onGoSummary: (() => void) | null;
}): React.ReactElement {
  const { permissions, allowedModules } = useActor();
  const target: BitacoraTarget = controller.target;
  const isRequest = target.kind === 'request';
  const baseId = React.useId();
  const headingId = `${baseId}-bitacora`;
  const restrictionsId = `${baseId}-restricciones`;
  const feedRef = React.useRef<HTMLDivElement>(null);
  const composerRef = React.useRef<HTMLElement>(null);
  const [preset, setPreset] = React.useState<ComposerPreset | null>(null);
  const [follow, setFollow] = React.useState<{ taskId: string; code: string; periodId: string } | null>(null);
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null);
  const [missingNote, setMissingNote] = React.useState(false);
  const restrictionState = controller.restrictions;
  const periods = React.useMemo<RestrictionPeriod[]>(
    () => (restrictionState.status === 'ready' ? restrictionState.items : []),
    [restrictionState],
  );
  const periodsById = React.useMemo(() => new Map(periods.map((p) => [p.id, p])), [periods]);
  // El periodo abierto al que se asocian las notas: el de la tarea o el de la propia solicitud.
  const openPeriod = periods.find((p) => p.open && (isRequest ? p.taskId === null : true)) ?? null;

  const taskOptions = controller.taskOptions;
  const taskTitles = React.useMemo(
    () => new Map(taskOptions.map((option) => [option.id, option.title] as const)),
    [taskOptions],
  );

  // Las novedades de otras personas no mueven lo que se lee.
  const { setInsertGuard } = controller;
  React.useEffect(() => {
    setInsertGuard(() => {
      const feed = feedRef.current;
      if (!feed) return true;
      const atTop = feed.getBoundingClientRect().top > -80;
      const focusInside = feed.contains(document.activeElement);
      return atTop && !focusInside;
    });
  }, [setInsertGuard]);
  // Nota enlazada desde una notificación.
  const controllerRef = React.useRef(controller);
  React.useEffect(() => {
    controllerRef.current = controller;
  });
  const handledHighlight = React.useRef<string | null>(null);
  const ready = controller.status === 'ready';
  React.useEffect(() => {
    if (!highlightNoteId || !ready) return;
    if (handledHighlight.current === highlightNoteId) return;
    handledHighlight.current = highlightNoteId;
    void controllerRef.current.ensureNote(highlightNoteId).then((found) => {
      if (!found) {
        setMissingNote(true);
        return;
      }
      setMissingNote(false);
      window.setTimeout(() => {
        const element = document.getElementById(`n-${highlightNoteId}`);
        if (!element) {
          setMissingNote(true);
          return;
        }
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        element.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
        element.focus({ preventScroll: true });
        setHighlightedId(highlightNoteId);
        controllerRef.current.announce('Nota resaltada.');
        window.setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS);
      }, 50);
    });
  }, [highlightNoteId, ready]);
  function addFollowUp(period: RestrictionPeriod): void {
    if (isRequest && period.taskId && period.taskCode) {
      setFollow({ taskId: period.taskId, code: period.taskCode, periodId: period.id });
    } else {
      setFollow(null);
    }
    setPreset({ type: 'RESTRICCION', nonce: Date.now() });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    composerRef.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }

  const showObjectContext = isRequest && controller.filters.scope === 'project+tasks';
  const ctx: NoteContext = {
    controller,
    myUserId: permissions?.userId ?? null,
    myName: permissions?.name ?? null,
    showObjectContext,
    taskTitles,
    periodsById,
    writeBlockedReason: controller.writeBlockedReason,
    highlightedId,
    taskLink,
    originLink: (note) => {
      if (note.taskId) return `${taskLink(note.taskId)}&tab=bitacora&nota=${note.id}`;
      if (allowedModules.has('requests')) return `/demanda/solicitudes/${note.requestId}?tab=bitacora&nota=${note.id}`;
      if (allowedModules.has('portfolio')) return `/seguimiento/portafolio/${note.requestId}?tab=bitacora&nota=${note.id}`;
      return null;
    },
  };

  if (controller.status === 'loading') {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <span role="status" className="sr-only">
          Cargando la bitácora…
        </span>
        <Skeleton aria-hidden="true" className="h-40 rounded-xl" />
        <Skeleton aria-hidden="true" className="h-24 rounded-xl" />
        <Skeleton aria-hidden="true" className="h-24 rounded-xl" />
      </div>
    );
  }

  if (controller.status === 'error') {
    const notFound = controller.error instanceof ApiError && controller.error.status === 404;
    return (
      <div className="rounded-xl border bg-card">
        <ErrorState
          title={notFound ? 'No encontramos esta bitácora.' : 'No fue posible cargar la bitácora.'}
          message={notFound ? 'Puede que ya no exista o que no tengas acceso.' : undefined}
          error={controller.error}
          onRetry={notFound ? undefined : controller.reload}
          retryLabel="Reintentar"
        />
      </div>
    );
  }

  const restrictionsBlock = (
    <RestrictionsBlock
      controller={controller}
      showObject={isRequest}
      headingId={restrictionsId}
      taskHref={isRequest ? taskLink : null}
      onAddFollowUp={addFollowUp}
      onGoSummary={onGoSummary}
    />
  );

  const writeBlocked = controller.writeBlockedReason;
  const left = (
    <div className="flex min-w-0 flex-col gap-4">
      {writeBlocked !== null ? (
        <InlineNotice tone="info" role="status">
          {writeBlocked || 'La bitácora es de solo lectura.'}
        </InlineNotice>
      ) : (
        <BitacoraComposer
          controller={controller}
          code={code}
          openPeriodId={openPeriod?.id ?? null}
          preset={preset}
          boxRef={composerRef}
          follow={follow}
          onClearFollow={() => setFollow(null)}
        />
      )}
      {missingNote ? (
        <InlineNotice
          tone="info"
          role="status"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setMissingNote(false);
                onClearHighlight();
              }}
            >
              Quitar el aviso
            </Button>
          }
        >
          La nota que buscabas ya no está disponible en esta lista.
        </InlineNotice>
      ) : null}
      <BitacoraFilters controller={controller} taskOptions={taskOptions} entries={controller.items.length} />
      <BitacoraFeed
        controller={controller}
        ctx={ctx}
        shortTaskCode={!isRequest}
        emptyTitle={isRequest ? 'La bitácora está vacía' : 'Esta tarea aún no tiene notas'}
        emptyDescription={
          isRequest
            ? 'Aquí queda lo que se dice y se decide en este proyecto, con fecha y firma. Escribe la primera nota.'
            : 'Deja aquí lo que haga falta recordar o decidir sobre la tarea.'
        }
        canWrite={writeBlocked === null}
        listRef={feedRef}
      />
    </div>
  );

  if (!isRequest) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <h2 id={headingId} className="sr-only">
          Bitácora
        </h2>
        <section aria-labelledby={restrictionsId}>{restrictionsBlock}</section>
        <section aria-labelledby={headingId}>{left}</section>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-x-6 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4 max-lg:order-2">
        <div>
          <h2 id={headingId} className="font-heading text-lg font-semibold">
            Bitácora
          </h2>
          <p className="text-sm text-muted-foreground">
            Notas, decisiones y avances del proyecto y de sus tareas, junto con lo que ocurre en el sistema.
          </p>
        </div>
        {left}
      </section>
      <aside
        aria-label="Restricciones del proyecto"
        className="flex flex-col gap-4 max-lg:order-1 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto"
      >
        {restrictionsBlock}
      </aside>
    </div>
  );
}
