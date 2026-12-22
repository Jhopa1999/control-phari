'use client';

import * as React from 'react';
import Link from 'next/link';
import { CircleCheck } from 'lucide-react';
import { toast } from 'sonner';
import { InlineNotice } from '@/components/inline-notice';
import { StatusBadge } from '@/components/status-badge';
import type { ClosureRequirementItem, ClosureStatus, Request } from '@/lib/api-client';
import {
  ApiError,
  openClosureDocumentFile,
  openClosureGuide,
  uploadClosureDocument,
  type ClosureUploadInput,
} from '@/lib/closure-requirements';
import { approvedSummary } from '@/lib/closure-requirements-format';
import { DocumentError, submitDocumentForApproval } from '@/lib/documents';
import { ClosureRequirementRow, submitButtonId } from './closure-requirement-row';
import { ClosureUploadDialog } from './closure-upload-dialog';

function messageOf(err: unknown): string {
  if (err instanceof ApiError || err instanceof DocumentError) return err.message;
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}

/** Barra de progreso con valor accesible; el texto «n de m aprobados» va aparte. */
function ProgressBar({ approved, total }: { approved: number; total: number }): React.ReactElement {
  const percent = total === 0 ? 0 : Math.round((approved / total) * 100);
  return (
    <div
      role="progressbar"
      aria-label="Documentos de cierre aprobados"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={approved}
      aria-valuetext={`${approved} de ${total} documentos aprobados`}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full rounded-full bg-success" style={{ width: `${percent}%` }} />
    </div>
  );
}

interface UploadState {
  requirement: ClosureRequirementItem;
  mode: 'ARCHIVO' | 'ENLACE';
}

/**
 * Bloque «Documentos de cierre» del panel de cierre: progreso y lista de
 * documentos requeridos del proyecto con su estado y la acción siguiente. Los
 * estados, el progreso y las reglas los entrega la API; aquí solo se presentan y
 * se disparan la carga y el envío a aprobación.
 */
export function ClosureDocuments({
  request,
  status,
  canAct,
  closed,
  onChanged,
}: {
  request: Request;
  status: ClosureStatus;
  canAct: boolean;
  closed: boolean;
  /** Recarga el estado del cierre. */
  onChanged: () => Promise<void> | void;
}): React.ReactElement {
  const [upload, setUpload] = React.useState<UploadState | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [announcement, setAnnouncement] = React.useState('');

  const { requirements, requirementsProgress: progress } = status;
  const total = progress.total;
  const complete = total > 0 && progress.approved === total;

  // Documentos de cierre anteriores a la entrega, sin requisito ligado.
  const linkedIds = new Set(requirements.map((r) => r.document?.id).filter(Boolean));
  const otherDocuments = status.documents.filter((d) => !linkedIds.has(d.id));

  if (status.documentationRule === 'ANTERIOR') {
    return (
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Documentos de cierre</h3>
        <InlineNotice tone="info">
          Este cierre se solicitó antes del cambio de reglas. Se evalúa con la regla anterior: basta un
          documento de cierre aprobado.
        </InlineNotice>
        {status.documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no hay documentos de cierre.</p>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Documentos de cierre">
            {status.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <Link
                  href={`/activos/documentos?documentId=${encodeURIComponent(d.id)}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {d.title}
                </Link>
                <StatusBadge kind="document" value={d.status} />
                {d.status === 'RECHAZADO' && d.reviewReason ? (
                  <span className="text-meta text-muted-foreground">{`Motivo: ${d.reviewReason}`}</span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  async function handleUpload(input: ClosureUploadInput): Promise<void> {
    if (!upload) return;
    if (!request.assetId) {
      setUploadError(
        'La solicitud no tiene un activo base asociado. Asócialo en el triage para cargar documentación.',
      );
      return;
    }
    const target = upload.requirement;
    setUploading(true);
    setUploadError(null);
    try {
      await uploadClosureDocument(
        {
          requestId: request.id,
          assetId: request.assetId,
          requirement: { requirementId: target.requirementId, name: target.name },
        },
        input,
        target.document?.id ?? null,
      );
      setUpload(null);
      toast.success('Documento cargado. Envíalo a aprobación cuando esté listo.');
      setAnnouncement(`${target.name} cargado. Falta enviarlo a aprobación.`);
      await onChanged();
      requestAnimationFrame(() => {
        document.getElementById(submitButtonId(target.requirementId))?.focus();
      });
    } catch (err) {
      setUploadError(messageOf(err));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(requirement: ClosureRequirementItem): Promise<void> {
    const docId = requirement.document?.id;
    if (!docId) return;
    setBusyId(requirement.requirementId);
    try {
      await submitDocumentForApproval(docId);
      toast.success('Documento enviado a aprobación.');
      setAnnouncement(
        `${requirement.name} enviada a aprobación. ${approvedSummary(progress.approved, total)}.`,
      );
      await onChanged();
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(requirement: ClosureRequirementItem): Promise<void> {
    const doc = requirement.document;
    if (!doc?.versionId) return;
    try {
      await openClosureDocumentFile(doc.id, doc.versionId);
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  async function handleGuide(requirement: ClosureRequirementItem): Promise<void> {
    try {
      await openClosureGuide(requirement.requirementId);
    } catch (err) {
      toast.error(messageOf(err));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Documentos de cierre</h3>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {total === 0 ? (
        <p className="text-sm text-muted-foreground">Este proyecto no exige documentos de cierre.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{approvedSummary(progress.approved, total)}</span>
            {complete ? (
              <span className="inline-flex items-center gap-1 text-sm text-success">
                <CircleCheck aria-hidden="true" className="size-4" />
                Completo
              </span>
            ) : null}
          </div>
          <ProgressBar approved={progress.approved} total={total} />
        </div>
      )}

      {requirements.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Documentos de cierre requeridos">
          {requirements.map((requirement) => (
            <ClosureRequirementRow
              key={requirement.requirementId}
              requirement={requirement}
              canAct={canAct}
              closed={closed}
              busy={busyId === requirement.requirementId}
              onUpload={(r, mode) => {
                setUploadError(null);
                setUpload({ requirement: r, mode });
              }}
              onSubmitForApproval={(r) => void handleSubmit(r)}
              onDownload={(r) => void handleDownload(r)}
              onDownloadGuide={(r) => void handleGuide(r)}
            />
          ))}
        </ul>
      ) : null}

      {otherDocuments.length > 0 ? (
        <details className="rounded-md border px-3 py-2 text-sm">
          <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {`Otros documentos de cierre (${otherDocuments.length})`}
          </summary>
          <ul className="mt-2 flex flex-col gap-2">
            {otherDocuments.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/activos/documentos?documentId=${encodeURIComponent(d.id)}`}
                  className="text-link underline-offset-4 hover:underline"
                >
                  {d.title}
                </Link>
                <StatusBadge kind="document" value={d.status} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <ClosureUploadDialog
        open={upload !== null}
        onOpenChange={(open) => {
          if (!open) setUpload(null);
        }}
        requirement={{
          name: upload?.requirement.name ?? '',
          instructions: upload?.requirement.instructions ?? null,
        }}
        initialMode={upload?.mode ?? 'ARCHIVO'}
        replacing={Boolean(upload?.requirement.document)}
        submitting={uploading}
        error={uploadError}
        onSubmit={(input) => void handleUpload(input)}
      />
    </div>
  );
}
