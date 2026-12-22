'use client';

import * as React from 'react';
import Link from 'next/link';
import { CircleDashed, CircleX, Upload } from 'lucide-react';
import { IdChip } from '@/components/id-chip';
import { InlineNotice } from '@/components/inline-notice';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useActor } from '@/lib/actor-context';
import type { PendingClosureDocuments } from '@/lib/api-client';
import { loadPendingClosureDocuments } from '@/lib/closure-requirements';
import { approvedSummary } from '@/lib/closure-requirements-format';

type LoadState = 'loading' | 'success' | 'error';

/** Proyectos visibles antes de «Ver {k} más». */
const VISIBLE_LIMIT = 5;

const ICONS = { PENDIENTE: CircleDashed, CARGADO: Upload, RECHAZADO: CircleX } as const;

export interface ClosureDocsSectionProps {
  /** Informa el total de documentos pendientes (null mientras carga o si falló). */
  onTotalChange?: (total: number | null) => void;
  /** Mensaje para la región viva de la página. */
  announce: (message: string) => void;
}

/**
 * «Documentos de cierre pendientes» en Mi trabajo: por proyecto, los documentos
 * requeridos que a la persona le toca cargar o corregir (GET
 * /closure/pending-documents). La API calcula qué se lista y en qué orden; aquí
 * solo se presenta. Carga y error propios: un fallo no bloquea las tareas.
 */
export function ClosureDocsSection({
  onTotalChange,
  announce,
}: ClosureDocsSectionProps): React.ReactElement | null {
  const { actorId } = useActor();
  const [data, setData] = React.useState<PendingClosureDocuments | null>(null);
  const [state, setState] = React.useState<LoadState>('loading');
  const [expanded, setExpanded] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const onTotalRef = React.useRef(onTotalChange);
  const announceRef = React.useRef(announce);
  React.useEffect(() => {
    onTotalRef.current = onTotalChange;
    announceRef.current = announce;
  });

  React.useEffect(() => {
    let active = true;
    loadPendingClosureDocuments()
      .then((res) => {
        if (!active) return;
        if (!Array.isArray(res.projects)) throw new Error('Respuesta inválida.');
        setData(res);
        setState('success');
        onTotalRef.current?.(res.totalDocuments);
      })
      .catch(() => {
        if (!active) return;
        setState('error');
        onTotalRef.current?.(null);
      });
    return () => {
      active = false;
    };
  }, [actorId, attempt]);

  if (state === 'loading') {
    return (
      <div aria-busy="true" className="flex flex-col gap-2">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    );
  }
  if (state === 'error' || !data) {
    return (
      <InlineNotice
        tone="warning"
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setState('loading');
              setAttempt((n) => n + 1);
            }}
          >
            Reintentar
          </Button>
        }
      >
        No fue posible cargar tus documentos pendientes.
      </InlineNotice>
    );
  }
  if (data.projects.length === 0) return null;

  const visible = expanded ? data.projects : data.projects.slice(0, VISIBLE_LIMIT);
  const hidden = data.projects.length - visible.length;

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {visible.map((project) => (
          <li key={project.requestId} className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-card">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <IdChip code={project.requestCode} />
                <Link
                  href={`/demanda/solicitudes/${project.requestId}#cierre`}
                  className="min-w-0 font-medium text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {project.requestTitle}
                </Link>
              </span>
              <span className="shrink-0 text-meta text-muted-foreground">
                {approvedSummary(project.progress.approved, project.progress.total)}
              </span>
            </div>
            <ul aria-label={`Documentos pendientes de ${project.requestCode}`} className="flex flex-col gap-1.5">
              {project.items.map((item) => {
                const Icon = ICONS[item.status as keyof typeof ICONS] ?? CircleDashed;
                return (
                  <li key={item.requirementId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      <span className="wrap-break-word">{item.name}</span>
                    </span>
                    <StatusBadge kind="closureRequirement" value={item.status} />
                  </li>
                );
              })}
            </ul>
            <div className="flex sm:justify-end">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="max-sm:h-11 max-sm:w-full"
              >
                <Link
                  href={`/demanda/solicitudes/${project.requestId}#cierre`}
                  aria-label={`Abrir cierre de ${project.requestCode}`}
                >
                  Abrir cierre
                </Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setExpanded(true);
              announceRef.current(`Se muestran ${hidden} proyectos más con documentos de cierre pendientes.`);
            }}
          >
            {`Ver ${hidden} más`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
