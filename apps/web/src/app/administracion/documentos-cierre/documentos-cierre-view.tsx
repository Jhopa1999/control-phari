'use client';

import * as React from 'react';
import { FileCheck2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { InlineNotice } from '@/components/inline-notice';
import { NoAccessNotice } from '@/components/no-access-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useActor } from '@/lib/actor-context';
import type { ClosureRequirement, Process } from '@/lib/api-client';
import {
  ApiError,
  createClosureRequirement,
  listClosureRequirements,
  openClosureGuide,
  removeClosureGuide,
  setClosureRequirementExclusions,
  updateClosureRequirement,
  uploadClosureGuide,
} from '@/lib/closure-requirements';
import { countLabel } from '@/lib/closure-requirements-format';
import { listProcesses } from '@/lib/procesos';
import { ExclusionesBaseList } from './exclusiones-base-list';
import {
  RequisitoFormDialog,
  type RequisitoFormValues,
  type RequisitoScope,
} from './requisito-form-dialog';
import { RequisitosTable, moveButtonId } from './requisitos-table';

type LoadState = 'loading' | 'success' | 'error' | 'forbidden';

interface ProcessEntry {
  id: string;
  name: string;
}

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.';
}

/** Mensaje de un fallo de escritura; el 403 tiene un texto propio. */
function writeMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 403) {
    return 'Solo el jefe de área puede cambiar los documentos de cierre.';
  }
  return messageOf(err);
}

/** Orden de presentación: sortOrder y, a igualdad, nombre. */
function byOrder(a: ClosureRequirement, b: ClosureRequirement): number {
  return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'es');
}

/**
 * «Documentos de cierre» de Administración: los documentos base que se piden a
 * todo proyecto y los que pide cada proceso. Los tres roles de área consultan;
 * solo el jefe de área crea, edita, ordena, activa, excluye y adjunta la guía.
 * La API decide qué exige cada proyecto (esta vista solo configura y presenta).
 */
export function DocumentosCierreView(): React.ReactElement {
  const { permissions, allowedModules } = useActor();
  const permissionsLoaded = permissions !== null;
  const allowed = allowedModules.has('closureRequirements');
  const canEdit = React.useMemo(
    () => (permissions?.grants ?? []).some((g) => g.roleCode === 'JEFE_AREA'),
    [permissions],
  );

  const [requirements, setRequirements] = React.useState<ClosureRequirement[]>([]);
  const [processes, setProcesses] = React.useState<ProcessEntry[]>([]);
  const [loadedState, setState] = React.useState<LoadState>('loading');
  const state: LoadState = permissionsLoaded && !allowed ? 'forbidden' : loadedState;
  const [loadError, setLoadError] = React.useState<unknown>(null);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [dialogScope, setDialogScope] = React.useState<RequisitoScope>({ kind: 'BASE' });
  const [editing, setEditing] = React.useState<ClosureRequirement | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [duplicate, setDuplicate] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [toDeactivate, setToDeactivate] = React.useState<ClosureRequirement | null>(null);
  const [announcement, setAnnouncement] = React.useState('');

  const load = React.useCallback((): Promise<void> => {
    return Promise.all([
      listClosureRequirements(),
      listProcesses({ active: true }).catch((): Process[] => []),
    ])
      .then(([list, procs]) => {
      setRequirements(list);
      const entries = new Map<string, ProcessEntry>();
      for (const p of procs) entries.set(p.id, { id: p.id, name: p.name });
      // Si la lista de procesos no está disponible, se derivan de los requisitos.
      for (const r of list) {
        if (r.processId && !entries.has(r.processId)) {
          entries.set(r.processId, { id: r.processId, name: r.processName ?? 'Proceso' });
        }
      }
      setProcesses([...entries.values()]);
      setState('success');
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 403) {
          setState('forbidden');
          return;
        }
        setLoadError(err);
        setState('error');
      });
  }, []);

  React.useEffect(() => {
    if (!permissionsLoaded || !allowed) return;
    void load();
  }, [permissionsLoaded, allowed, load]);

  const baseAll = React.useMemo(
    () => requirements.filter((r) => r.scope === 'BASE').sort(byOrder),
    [requirements],
  );
  const baseActive = React.useMemo(() => baseAll.filter((r) => r.active), [baseAll]);
  const ownByProcess = React.useMemo(() => {
    const map = new Map<string, ClosureRequirement[]>();
    for (const r of requirements) {
      if (r.scope !== 'PROCESO' || !r.processId) continue;
      const list = map.get(r.processId) ?? [];
      list.push(r);
      map.set(r.processId, list);
    }
    for (const list of map.values()) list.sort(byOrder);
    return map;
  }, [requirements]);
  const processNames = React.useMemo(
    () => new Map(processes.map((p) => [p.id, p.name] as const)),
    [processes],
  );

  function openCreate(scope: RequisitoScope): void {
    setEditing(null);
    setDialogScope(scope);
    setFormError(null);
    setDuplicate(false);
    setDialogOpen(true);
  }

  function openEdit(requirement: ClosureRequirement): void {
    setEditing(requirement);
    setDialogScope(
      requirement.scope === 'BASE' || !requirement.processId
        ? { kind: 'BASE' }
        : {
            kind: 'PROCESO',
            processId: requirement.processId,
            processName: requirement.processName ?? 'Proceso',
          },
    );
    setFormError(null);
    setDuplicate(false);
    setDialogOpen(true);
  }

  async function handleSubmit(
    values: RequisitoFormValues,
    guideFile: File | null,
    removeGuide: boolean,
  ): Promise<void> {
    setSubmitting(true);
    setFormError(null);
    setDuplicate(false);
    try {
      let saved: ClosureRequirement;
      if (editing) {
        saved = await updateClosureRequirement(editing.id, {
          name: values.name,
          instructions: values.instructions,
        });
      } else {
        saved = await createClosureRequirement({
          scope: dialogScope.kind,
          ...(dialogScope.kind === 'PROCESO' ? { processId: dialogScope.processId } : {}),
          name: values.name,
          ...(values.instructions ? { instructions: values.instructions } : {}),
        });
      }
      let guideFailure: string | null = null;
      try {
        if (guideFile) await uploadClosureGuide(saved.id, guideFile);
        else if (removeGuide && editing?.hasGuide) await removeClosureGuide(saved.id);
      } catch (err) {
        guideFailure = messageOf(err);
      }
      toast.success(editing ? 'Documento actualizado.' : 'Documento creado.');
      if (guideFailure) {
        toast.error(`El documento se guardó, pero la guía no: ${guideFailure}`);
      }
      setDialogOpen(false);
      setEditing(null);
      setAnnouncement(editing ? 'Documento actualizado.' : 'Documento creado.');
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDuplicate(true);
      } else {
        const message = writeMessage(err);
        setFormError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function setActive(requirement: ClosureRequirement, active: boolean): Promise<void> {
    setBusyId(requirement.id);
    try {
      await updateClosureRequirement(requirement.id, { active });
      const text = active ? 'Documento activado.' : 'Documento desactivado.';
      toast.success(text);
      setAnnouncement(`${requirement.name}: ${text}`);
      await load();
    } catch (err) {
      toast.error(writeMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function toggleActive(requirement: ClosureRequirement): void {
    if (requirement.active) setToDeactivate(requirement);
    else void setActive(requirement, true);
  }

  async function move(
    requirement: ClosureRequirement,
    direction: 'up' | 'down',
    siblings: readonly ClosureRequirement[],
  ): Promise<void> {
    const index = siblings.findIndex((r) => r.id === requirement.id);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= siblings.length) return;
    const next = [...siblings];
    [next[index], next[target]] = [next[target], next[index]];
    setBusyId(requirement.id);
    try {
      // Se renumera la lista completa: el orden queda explícito aunque hubiera empates.
      for (const [position, item] of next.entries()) {
        const wanted = position + 1;
        if (item.sortOrder !== wanted) {
          await updateClosureRequirement(item.id, { sortOrder: wanted });
        }
      }
      toast.success('Orden actualizado.');
      setAnnouncement(`${requirement.name} ahora en la posición ${target + 1}.`);
      await load();
      requestAnimationFrame(() => {
        const wanted = document.getElementById(moveButtonId(requirement.id, direction));
        const other = document.getElementById(
          moveButtonId(requirement.id, direction === 'up' ? 'down' : 'up'),
        );
        (wanted ?? other)?.focus();
      });
    } catch (err) {
      toast.error(writeMessage(err));
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function toggleExclusion(
    requirement: ClosureRequirement,
    process: ProcessEntry,
    required: boolean,
  ): Promise<void> {
    setBusyId(requirement.id);
    const current = new Set(requirement.excludedProcessIds);
    if (required) current.delete(process.id);
    else current.add(process.id);
    try {
      await setClosureRequirementExclusions(requirement.id, [...current]);
      const text = required
        ? `${requirement.name} se exige en ${process.name}.`
        : `${requirement.name} ya no se exige en ${process.name}.`;
      toast.success(text);
      setAnnouncement(text);
      await load();
    } catch (err) {
      toast.error(writeMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function openGuide(requirement: ClosureRequirement): Promise<void> {
    try {
      await openClosureGuide(requirement.id);
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  const header = (
    <PageHeader
      title="Documentos de cierre"
      description="Documentos que debe entregar cada proyecto antes de pedir su cierre."
    />
  );

  if (state === 'forbidden') {
    return (
      <PageLayout>
        {header}
        <NoAccessNotice>
          Esta pantalla está disponible para el jefe de área, el líder de proceso y el integrante.
        </NoAccessNotice>
      </PageLayout>
    );
  }

  if (state === 'loading') {
    return (
      <PageLayout>
        {header}
        <div aria-busy="true" className="flex flex-col gap-6">
          <Skeleton className="h-48 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
        </div>
      </PageLayout>
    );
  }

  if (state === 'error') {
    return (
      <PageLayout>
        {header}
        <div className="rounded-lg border bg-card">
          <ErrorState
            title="No fue posible cargar los documentos de cierre."
            error={loadError}
            onRetry={() => {
              setState('loading');
              void load();
            }}
          />
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      {header}
      <p className="sr-only" aria-live="polite" role="status">
        {announcement}
      </p>

      {!canEdit ? (
        <InlineNotice tone="info">
          Solo el jefe de área define los documentos de cierre. Aquí puedes consultar qué se pide a cada
          proceso.
        </InlineNotice>
      ) : null}

      <details className="rounded-lg border bg-card px-4 py-3 text-sm">
        <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          ¿Cómo se calcula?
        </summary>
        <div className="mt-3 flex flex-col gap-2 text-muted-foreground">
          <p>
            <strong className="text-foreground">Documentos base</strong>: se piden a todo proyecto. Un documento
            base deja de pedirse solo si todos los procesos del proyecto (el principal y los participantes) lo
            excluyen.
          </p>
          <p>
            <strong className="text-foreground">Documentos propios</strong>: los pide un proceso a los proyectos
            donde participa, como principal o como participante.
          </p>
          <p>
            <strong className="text-foreground">Proyecto con varios procesos</strong>: pide la unión de los
            documentos de todos sus procesos, sin repetir.
          </p>
          <p>
            <strong className="text-foreground">Aprobación</strong>: un documento cuenta cuando está aprobado en
            Documentos. Un proyecto no puede solicitar su cierre mientras falte alguno.
          </p>
          <p>
            <strong className="text-foreground">Los cambios</strong> afectan a los proyectos en ejecución cuando
            vayan a cerrarse. Los proyectos ya cerrados y los cierres ya solicitados no cambian.
          </p>
        </div>
      </details>

      <Section
        title="Documentos base"
        count={baseAll.length}
        description="Se piden a todos los proyectos, salvo donde un proceso los excluya."
        actions={
          canEdit ? (
            <Button type="button" onClick={() => openCreate({ kind: 'BASE' })}>
              <Plus aria-hidden="true" />
              Nuevo documento base
            </Button>
          ) : undefined
        }
      >
        <div className="overflow-hidden rounded-lg border bg-card">
          {baseAll.length === 0 ? (
            <EmptyState
              icon={FileCheck2}
              title="No hay documentos base."
              action={
                canEdit ? (
                  <Button type="button" onClick={() => openCreate({ kind: 'BASE' })}>
                    <Plus aria-hidden="true" />
                    Nuevo documento base
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <RequisitosTable
              requirements={baseAll}
              canEdit={canEdit}
              scopeLabel="base"
              showExclusions
              processNames={processNames}
              busyId={busyId}
              onEdit={openEdit}
              onMove={(r, direction) => void move(r, direction, baseAll)}
              onToggleActive={toggleActive}
              onOpenGuide={(r) => void openGuide(r)}
            />
          )}
        </div>
      </Section>

      <Section title="Procesos" count={processes.length}>
        {processes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay procesos activos.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {processes.map((process) => {
              const own = ownByProcess.get(process.id) ?? [];
              const ownActive = own.filter((r) => r.active).length;
              const exigidos = baseActive.filter((r) => !r.excludedProcessIds.includes(process.id)).length;
              const excluidos = baseActive.length - exigidos;
              const summary = `${countLabel(ownActive, 'propio', 'propios')} · ${countLabel(
                exigidos,
                'base exigido',
                'base exigidos',
              )}${excluidos > 0 ? ` · ${countLabel(excluidos, 'excluido', 'excluidos')}` : ''}`;
              return (
                <div key={process.id} className="rounded-xl bg-card p-4 shadow-card">
                  <Section title={process.name} headingLevel={3} description={summary} collapsible>
                    <p className="text-sm text-muted-foreground">
                      {`Un proyecto con ${process.name} como único proceso pide ${ownActive + exigidos} ${
                        ownActive + exigidos === 1 ? 'documento' : 'documentos'
                      }.`}
                    </p>
                    <ExclusionesBaseList
                      baseRequirements={baseActive}
                      processId={process.id}
                      processName={process.name}
                      canEdit={canEdit}
                      busyId={busyId}
                      onToggle={(r, required) => void toggleExclusion(r, process, required)}
                    />
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">{`Documentos propios de ${process.name}`}</h4>
                        {canEdit ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              openCreate({ kind: 'PROCESO', processId: process.id, processName: process.name })
                            }
                          >
                            <Plus aria-hidden="true" />
                            {`Documento de ${process.name}`}
                          </Button>
                        ) : null}
                      </div>
                      {own.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {`${process.name} no tiene documentos propios. Sus proyectos piden solo los documentos base.`}
                        </p>
                      ) : (
                        <div className="overflow-hidden rounded-lg border">
                          <RequisitosTable
                            requirements={own}
                            canEdit={canEdit}
                            scopeLabel={`de ${process.name}`}
                            busyId={busyId}
                            onEdit={openEdit}
                            onMove={(r, direction) => void move(r, direction, own)}
                            onToggleActive={toggleActive}
                            onOpenGuide={(r) => void openGuide(r)}
                          />
                        </div>
                      )}
                    </div>
                  </Section>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <RequisitoFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
            setFormError(null);
            setDuplicate(false);
          }
        }}
        scope={dialogScope}
        editing={editing}
        submitting={submitting}
        error={formError}
        duplicate={duplicate}
        onSubmit={(values, file, remove) => void handleSubmit(values, file, remove)}
      />

      <ConfirmDialog
        open={toDeactivate !== null}
        onOpenChange={(open) => {
          if (!open) setToDeactivate(null);
        }}
        tone="default"
        title={`¿Desactivar «${toDeactivate?.name ?? ''}»?`}
        description="Los proyectos dejarán de pedirlo. Los documentos ya cargados se conservan."
        confirmLabel="Desactivar"
        onConfirm={async () => {
          if (toDeactivate) await setActive(toDeactivate, false);
        }}
      />
    </PageLayout>
  );
}
