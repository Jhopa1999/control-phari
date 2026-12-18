'use client';

import * as React from 'react';
import { useDialogReturnFocus } from '@/components/confirm-dialog';
import { ErrorState } from '@/components/error-state';
import { RichText } from '@/components/rich-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { listRevisions, type ProjectNote, type ProjectNoteRevision } from '@/lib/bitacora';
import { formatDateTime } from '@/lib/format';

type State =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; items: ProjectNoteRevision[] };

/**
 * Versiones de una nota editada: la actual primero y las anteriores de la más
 * reciente a la más antigua. No se pueden restaurar. Una nota eliminada no
 * ofrece este diálogo.
 */
export function NoteVersionsDialog({
  note,
  open,
  onOpenChange,
}: {
  note: ProjectNote;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): React.ReactElement {
  const [attempt, setAttempt] = React.useState(0);
  const [result, setResult] = React.useState<{ key: string; items?: ProjectNoteRevision[]; error?: unknown } | null>(null);
  const { captureTrigger, handleCloseAutoFocus } = useDialogReturnFocus();
  // Cada edición de la nota o cada reintento pide las versiones de nuevo.
  const key = `${note.id}|${note.editedAt ?? ''}|${attempt}`;

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listRevisions(note.id)
      .then((items) => {
        if (!cancelled) setResult({ key, items });
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ key, error });
      });
    return () => {
      cancelled = true;
    };
  }, [open, note.id, key]);

  const state: State =
    result && result.key === key
      ? result.items
        ? { status: 'ready', items: result.items }
        : { status: 'error', error: result.error }
      : { status: 'loading' };
  const load = (): void => setAttempt((value) => value + 1);
  const labels = note.mentions.map((m) => `@${m.name}`);
  const items = state.status === 'ready' ? state.items : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" onOpenAutoFocus={captureTrigger} onCloseAutoFocus={handleCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>Versiones de la nota</DialogTitle>
          <DialogDescription>{`Nota de ${note.author.name} · ${formatDateTime(note.createdAt)}.`}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {state.status === 'loading' ? (
            <div aria-busy="true" className="flex flex-col gap-3 pb-3">
              <span role="status" className="sr-only">
                Cargando las versiones…
              </span>
              <Skeleton className="h-20 rounded-lg" />
              <Skeleton className="h-20 rounded-lg" />
            </div>
          ) : state.status === 'error' ? (
            <ErrorState
              size="compact"
              title="No fue posible cargar las versiones."
              error={state.error}
              onRetry={load}
              retryLabel="Reintentar"
            />
          ) : (
            <ol className="flex flex-col divide-y pb-3">
              <li className="flex flex-col gap-1.5 py-3 first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">Versión actual</Badge>
                  <span className="text-meta text-muted-foreground">
                    {`Editada el ${formatDateTime(note.editedAt)} por ${note.author.name}`}
                  </span>
                </div>
                <RichText
                  body={note.body ?? ''}
                  mentionLabels={labels}
                  myLabel={null}
                  surface="plain"
                  resolveCodes={false}
                  className="text-sm wrap-break-word"
                />
              </li>
              {items.map((revision, index) => {
                // La versión se escribió cuando se reemplazó la anterior; la primera, al crear la nota.
                const writtenAt = items[index + 1]?.editedAt ?? note.createdAt;
                return (
                  <li key={revision.id} className="flex flex-col gap-1.5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral">
                        {items.length > 1 ? `Versión anterior ${index + 1}` : 'Versión anterior'}
                      </Badge>
                      <span className="text-meta text-muted-foreground">
                        {`Escrita el ${formatDateTime(writtenAt)} · reemplazada el ${formatDateTime(revision.editedAt)} por ${revision.editedBy.name}`}
                      </span>
                    </div>
                    <RichText
                      body={revision.body}
                      mentionLabels={labels}
                      myLabel={null}
                      surface="plain"
                      resolveCodes={false}
                      className="text-sm wrap-break-word"
                    />
                  </li>
                );
              })}
            </ol>
          )}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
