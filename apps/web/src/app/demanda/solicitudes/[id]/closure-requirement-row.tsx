'use client';

import * as React from 'react';
import Link from 'next/link';
import { CircleCheck, CircleDashed, CircleX, Clock, Download, FileText, Link2, Upload } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import type { ClosureRequirementItem } from '@/lib/api-client';
import { formatBytes, linkDomain } from '@/lib/closure-requirements-format';

const STATUS_ICON = {
  PENDIENTE: CircleDashed,
  CARGADO: Upload,
  EN_APROBACION: Clock,
  RECHAZADO: CircleX,
  APROBADO: CircleCheck,
} as const;

const STATUS_ICON_TONE: Record<string, string> = {
  PENDIENTE: 'text-muted-foreground',
  CARGADO: 'text-info',
  EN_APROBACION: 'text-warning',
  RECHAZADO: 'text-danger',
  APROBADO: 'text-success',
};

export interface ClosureRequirementRowProps {
  requirement: ClosureRequirementItem;
  /** Quien consulta puede cargar y enviar a aprobación (la API manda con 403). */
  canAct: boolean;
  /** El proyecto está cerrado: solo lectura. */
  closed: boolean;
  /** Acción en curso sobre esta fila. */
  busy: boolean;
  onUpload: (requirement: ClosureRequirementItem, mode: 'ARCHIVO' | 'ENLACE') => void;
  onSubmitForApproval: (requirement: ClosureRequirementItem) => void;
  onDownload: (requirement: ClosureRequirementItem) => void;
  onDownloadGuide: (requirement: ClosureRequirementItem) => void;
}

/** Id del botón «Enviar a aprobación» de una fila, para devolverle el foco tras cargar. */
export function submitButtonId(requirementId: string): string {
  return `closure-submit-${requirementId}`;
}

/** Fila de un documento requerido: estado, documento ligado y acción siguiente. */
export function ClosureRequirementRow({
  requirement,
  canAct,
  closed,
  busy,
  onUpload,
  onSubmitForApproval,
  onDownload,
  onDownloadGuide,
}: ClosureRequirementRowProps): React.ReactElement {
  const doc = requirement.document;
  const Icon = STATUS_ICON[requirement.status as keyof typeof STATUS_ICON] ?? CircleDashed;
  const name = requirement.name;
  const acts = canAct && !closed;
  const status = requirement.status;

  let docLine: React.ReactNode = null;
  if (doc) {
    const version = doc.versionNumber ? ` · v${doc.versionNumber}` : '';
    if (doc.kind === 'ENLACE' && doc.linkUrl) {
      docLine = (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <Link2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <a
            href={doc.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {linkDomain(doc.linkUrl)}
            <span className="sr-only"> (abre en una pestaña nueva)</span>
          </a>
          <span className="text-meta text-muted-foreground">{`Enlace${version}`}</span>
        </span>
      );
    } else if (doc.kind === 'ARCHIVO') {
      docLine = (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <button
            type="button"
            onClick={() => onDownload(requirement)}
            className="break-all text-left text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {doc.fileName ?? doc.title}
            <span className="sr-only"> (descarga el archivo)</span>
          </button>
          <span className="text-meta text-muted-foreground">
            {`${doc.sizeBytes !== null ? `${formatBytes(doc.sizeBytes)}` : ''}${version}`.replace(/^ · /, '')}
          </span>
        </span>
      );
    } else {
      docLine = <span className="text-sm">{doc.title}</span>;
    }
  }

  const actions: React.ReactNode[] = [];
  if (acts) {
    if (status === 'PENDIENTE') {
      actions.push(
        <Button key="file" type="button" size="sm" disabled={busy} aria-label={`Cargar archivo para ${name}`} onClick={() => onUpload(requirement, 'ARCHIVO')}>
          Cargar archivo
        </Button>,
        <Button key="link" type="button" size="sm" variant="outline" disabled={busy} aria-label={`Agregar enlace para ${name}`} onClick={() => onUpload(requirement, 'ENLACE')}>
          Agregar enlace
        </Button>,
      );
    } else if (status === 'CARGADO') {
      actions.push(
        <Button key="replace" type="button" size="sm" variant="outline" disabled={busy} aria-label={`Reemplazar ${name}`} onClick={() => onUpload(requirement, 'ARCHIVO')}>
          Reemplazar
        </Button>,
        <Button key="submit" id={submitButtonId(requirement.requirementId)} type="button" size="sm" loading={busy} aria-label={`Enviar a aprobación ${name}`} onClick={() => onSubmitForApproval(requirement)}>
          Enviar a aprobación
        </Button>,
      );
    } else if (status === 'RECHAZADO') {
      actions.push(
        <Button key="new" type="button" size="sm" variant="outline" disabled={busy} aria-label={`Cargar versión nueva de ${name}`} onClick={() => onUpload(requirement, 'ARCHIVO')}>
          Cargar versión nueva
        </Button>,
        <Button key="submit" id={submitButtonId(requirement.requirementId)} type="button" size="sm" loading={busy} aria-label={`Enviar a aprobación ${name}`} onClick={() => onSubmitForApproval(requirement)}>
          Enviar a aprobación
        </Button>,
      );
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3" aria-busy={busy || undefined}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 items-start gap-2">
          <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${STATUS_ICON_TONE[status] ?? ''}`} />
          <span className="font-medium wrap-break-word">{name}</span>
        </span>
        <StatusBadge kind="closureRequirement" value={status} />
      </div>

      {docLine ? <div className="pl-6">{docLine}</div> : null}
      {!doc ? (
        <div className="flex flex-col gap-0.5 pl-6 text-sm">
          {requirement.instructions ? <span className="wrap-break-word">{requirement.instructions}</span> : null}
          <span className="text-muted-foreground">Aún no se carga.</span>
        </div>
      ) : null}

      {requirement.hasGuide ? (
        <div className="pl-6 text-sm">
          <button
            type="button"
            onClick={() => onDownloadGuide(requirement)}
            className="inline-flex items-start gap-1 rounded-sm text-left text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Download aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span className="break-all">{`Archivo guía: ${requirement.guideFileName ?? name}`}</span>
          </button>
        </div>
      ) : null}

      {status === 'RECHAZADO' && doc?.reviewReason ? (
        <p className="pl-6 text-sm text-danger">{`Motivo del rechazo: ${doc.reviewReason}`}</p>
      ) : null}

      {status === 'EN_APROBACION' && !closed ? (
        <p className="pl-6 text-meta text-muted-foreground">Espera la decisión del jefe de área.</p>
      ) : null}

      {doc ? (
        <div className="pl-6 text-meta">
          <Link
            href={`/activos/documentos?documentId=${encodeURIComponent(doc.id)}`}
            className="rounded-sm text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {`Ver en Documentos`}
            <span className="sr-only">{` ${doc.code}`}</span>
          </Link>
        </div>
      ) : null}

      {actions.length > 0 ? (
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:justify-end [&>button]:pointer-coarse:h-11 max-sm:[&>button]:h-11 max-sm:[&>button]:w-full">
          {actions}
        </div>
      ) : null}
    </li>
  );
}
