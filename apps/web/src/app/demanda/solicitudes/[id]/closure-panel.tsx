'use client';

import * as React from 'react';
import { CircleCheck, CircleDashed, Lock, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DisabledReason } from '@/components/disabled-reason';
import { IdChip } from '@/components/id-chip';
import { InlineNotice } from '@/components/inline-notice';
import { ReasonDialog } from '@/components/reason-dialog';
import { Section } from '@/components/section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useActor } from '@/lib/actor-context';
import type { ClosureStatus, Request } from '@/lib/api-client';
import {
  ApiError,
  CLOSURE_PHASE_LABELS,
  CLOSURE_RECORD_LABELS,
  decideClosure,
  getClosureStatus,
  reopenProject,
  requestClosure,
} from '@/lib/closure';
import { DocumentError } from '@/lib/documents';
import { formatDateTime } from '@/lib/format';
import { approvedSummary } from '@/lib/closure-requirements-format';
import { ClosureDocuments } from './closure-documents';

function messageOf(err: unknown): string {
  if (err instanceof ApiError || err instanceof DocumentError) return err.message;
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}

/**
 * Cierre formal del proyecto (CIE-01) dentro de la ficha de la solicitud:
 * muestra el estado funcional, las validaciones (tareas y documentación de
 * cierre), permite cargar y enviar a aprobación la documentación, solicitar el
 * cierre, decidirlo (jefe) y reabrir (jefe). El backend valida todo.
 */
export function ClosurePanel({
  request,
  onChanged,
}: {
  request: Request;
  onChanged: () => void;
}): React.ReactElement | null {
  const { permissions } = useActor();
  const roles = React.useMemo(
    () => new Set((permissions?.grants ?? []).map((g) => g.roleCode)),
    [permissions],
  );
  const isJefe = roles.has('JEFE_AREA');
  const isManager = isJefe || roles.has('LIDER_PROCESO');

  const [status, setStatus] = React.useState<ClosureStatus | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [reopenOpen, setReopenOpen] = React.useState(false);
  const [dialogError, setDialogError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    return getClosureStatus(request.id)
      .then((next) => {
        setStatus(next);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        setLoadError(messageOf(err));
      });
  }, [request.id]);

  React.useEffect(() => {
    void load();
  }, [load]);

  // Enlace «…#cierre» (Mi trabajo, notificaciones): la ficha y este bloque cargan por cliente, así
  // que el navegador no encuentra el ancla al llegar. Se desplaza una vez, cuando el bloque ya tiene contenido.
  const hashScrolled = React.useRef(false);
  React.useEffect(() => {
    if (!status || hashScrolled.current || window.location.hash !== '#cierre') return;
    hashScrolled.current = true;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('cierre')?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [status]);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      await load();
      onChanged();
      return true;
    } catch (err) {
      const message = messageOf(err);
      setDialogError(message);
      toast.error(message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <Section title="Cierre del proyecto">
        <InlineNotice tone="warning">{loadError}</InlineNotice>
      </Section>
    );
  }
  if (!status) {
    return (
      <Section title="Cierre del proyecto">
        <Skeleton className="h-32 rounded-lg" />
      </Section>
    );
  }
  if (status.phase === 'NO_APLICA') return null;

  const closed = status.phase === 'CERRADO';
  const allTasksDone = status.tasksTotal > 0 && status.tasksCompleted === status.tasksTotal;
  const legacyRule = status.documentationRule === 'ANTERIOR';
  const docApproved = status.documents.some((d) => d.status === 'VIGENTE');
  const docPending = status.documents.some((d) => d.status === 'PENDIENTE_APROBACION');
  const progress = status.requirementsProgress;
  const pending = status.pending;

  const docsCheck = legacyRule
    ? {
        ok: docApproved && !docPending,
        label:
          status.documents.length === 0
            ? 'Documentación de cierre: no cargada'
            : docPending
              ? 'Documentación de cierre: pendiente de aprobación'
              : docApproved
                ? 'Documentación de cierre: aprobada'
                : 'Documentación de cierre: sin aprobar',
      }
    : progress.total === 0
      ? { ok: true, label: 'Documentos de cierre: este proyecto no exige ninguno' }
      : {
          ok: progress.approved === progress.total,
          label: `Documentos de cierre: ${approvedSummary(progress.approved, progress.total)}`,
        };

  const checks = [
    {
      ok: allTasksDone,
      label: `Tareas terminadas: ${status.tasksCompleted} de ${status.tasksTotal}`,
    },
    docsCheck,
  ];

  return (
    <Section
      title="Cierre del proyecto"
      actions={
          <span className="flex flex-wrap items-center gap-2">
            <IdChip code={status.requestCode} />
            <Badge variant={closed ? 'success' : 'outline'}>{CLOSURE_PHASE_LABELS[status.phase] ?? status.phase}</Badge>
          </span>
        }
    >
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-4">
        {closed ? (
          <InlineNotice tone="success" title="Proyecto cerrado">
            <p>
              {`Cerrado el ${formatDateTime(status.closedAt)}${status.closedByName ? ` por ${status.closedByName}` : ''}. `}
              La documentación y las aprobaciones se conservan como evidencia; el plan, las tareas y la ficha ya no se pueden modificar.
            </p>
          </InlineNotice>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Condiciones para el cierre">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2 text-sm">
                {c.ok ? (
                  <CircleCheck aria-hidden="true" className="size-4 text-success" />
                ) : (
                  <CircleDashed aria-hidden="true" className="size-4 text-muted-foreground" />
                )}
                <span>{c.label}</span>
                <span className="sr-only">{c.ok ? '(cumplida)' : '(pendiente)'}</span>
              </li>
            ))}
          </ul>
        )}

        <ClosureDocuments
          request={request}
          status={status}
          canAct={isManager}
          closed={closed}
          onChanged={async () => {
            await load();
            onChanged();
          }}
        />

        {pending ? (
          <InlineNotice tone="info" title="Cierre pendiente de aprobación">
            <p>
              {`Solicitado el ${formatDateTime(pending.requestedAt)}${pending.requestedByName ? ` por ${pending.requestedByName}` : ''}.`}
            </p>
          </InlineNotice>
        ) : null}

        <div className="flex flex-wrap items-start gap-2">
          {!closed && !pending && isManager ? (
            <div className="flex flex-col items-start gap-1">
              <Button
                type="button"
                unavailable={!status.canRequestClosure}
                disabled={status.canRequestClosure && busy}
                aria-describedby={!status.canRequestClosure ? 'closure-blockers' : undefined}
                onClick={() => setConfirmOpen(true)}
              >
                <Lock aria-hidden="true" />
                Solicitar cierre
              </Button>
              {!status.canRequestClosure ? (
                <DisabledReason id="closure-blockers">{status.blockers.join(' ')}</DisabledReason>
              ) : null}
            </div>
          ) : null}
          {pending && isJefe ? (
            <>
              <Button
                type="button"
                loading={busy}
                onClick={() =>
                  void run(
                    () => decideClosure(request.id, { decision: 'APROBAR' }),
                    'Cierre aprobado. El proyecto quedó cerrado.',
                  )
                }
              >
                Aprobar cierre
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDialogError(null);
                  setRejectOpen(true);
                }}
              >
                Rechazar cierre
              </Button>
            </>
          ) : null}
          {closed && isJefe ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setDialogError(null);
                setReopenOpen(true);
              }}
            >
              <RotateCcw aria-hidden="true" />
              Reabrir proyecto
            </Button>
          ) : null}
        </div>

        {status.history.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Historial de cierre</h3>
            <ul className="flex flex-col gap-2">
              {status.history.map((h) => (
                <li key={h.id} className="flex flex-col gap-0.5 rounded-md border px-3 py-2 text-sm">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant={h.status === 'APROBADO' ? 'success' : h.status === 'RECHAZADO' ? 'warning' : 'neutral'}>
                      {CLOSURE_RECORD_LABELS[h.status] ?? h.status}
                    </Badge>
                    <span className="text-meta text-muted-foreground">
                      {`Solicitado ${formatDateTime(h.requestedAt)}${h.requestedByName ? ` por ${h.requestedByName}` : ''}`}
                    </span>
                    {h.decidedAt ? (
                      <span className="text-meta text-muted-foreground">
                        {`· Decidido ${formatDateTime(h.decidedAt)}${h.decidedByName ? ` por ${h.decidedByName}` : ''}`}
                      </span>
                    ) : null}
                  </span>
                  {h.decisionReason ? (
                    <span className="wrap-break-word">{`Observaciones: ${h.decisionReason}`}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {!isManager && !closed ? (
          <p className="text-meta text-muted-foreground">
            El cierre lo solicita el líder del proceso o el jefe de área, y lo aprueba el jefe de área.
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="default"
        title="¿Solicitar el cierre del proyecto?"
        description="Se enviará la solicitud de cierre al jefe de área para su aprobación."
        confirmLabel="Solicitar cierre"
        onConfirm={async () => {
          await run(() => requestClosure(request.id), 'Cierre solicitado. Se notificó al jefe de área.');
        }}
      />

      <ReasonDialog
        open={rejectOpen}
        onOpenChange={(open) => {
          setRejectOpen(open);
          if (!open) setDialogError(null);
        }}
        title="¿Rechazar el cierre?"
        description="Indica qué debe subsanarse. El responsable podrá corregirlo y solicitar el cierre de nuevo."
        fieldId="closure-reject-reason"
        fieldLabel="Observaciones"
        confirmLabel="Rechazar cierre"
        busyLabel="Rechazando…"
        tone="danger"
        submitting={busy}
        errorMessage={dialogError}
        requiredMessage="Indica las observaciones del rechazo."
        onConfirm={(reason) =>
          void run(
            () => decideClosure(request.id, { decision: 'RECHAZAR', reason }),
            'Cierre rechazado. Se notificó al solicitante.',
          ).then((ok) => ok && setRejectOpen(false))
        }
      />

      <ReasonDialog
        open={reopenOpen}
        onOpenChange={(open) => {
          setReopenOpen(open);
          if (!open) setDialogError(null);
        }}
        title="¿Reabrir el proyecto?"
        description="El proyecto vuelve a En ejecución y se podrán modificar su plan y tareas. Queda registrado en el historial."
        fieldId="closure-reopen-reason"
        fieldLabel="Motivo de la reapertura"
        confirmLabel="Reabrir proyecto"
        busyLabel="Reabriendo…"
        submitting={busy}
        errorMessage={dialogError}
        requiredMessage="Indica el motivo de la reapertura."
        onConfirm={(reason) =>
          void run(() => reopenProject(request.id, reason), 'Proyecto reabierto.').then(
            (ok) => ok && setReopenOpen(false),
          )
        }
      />

    </Section>
  );
}
