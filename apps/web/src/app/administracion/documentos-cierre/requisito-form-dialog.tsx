'use client';

import * as React from 'react';
import { Paperclip } from 'lucide-react';
import { useDialogReturnFocus } from '@/components/confirm-dialog';
import { Field, FormError, RequiredHint } from '@/components/field';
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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { ClosureRequirement } from '@/lib/api-client';
import { formatBytes } from '@/lib/closure-requirements-format';
import { useResetOnChange } from '@/lib/use-reset-on-change';

export interface RequisitoFormValues {
  name: string;
  instructions: string;
}

export type RequisitoScope =
  | { kind: 'BASE' }
  | { kind: 'PROCESO'; processId: string; processName: string };

interface RequisitoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: RequisitoScope;
  editing: ClosureRequirement | null;
  submitting: boolean;
  /** Error general de la API (se muestra sobre los botones). */
  error: string | null;
  /** La API respondió 409: ya existe un documento con ese nombre en el alcance. */
  duplicate: boolean;
  onSubmit: (values: RequisitoFormValues, guideFile: File | null, removeGuide: boolean) => void;
}

const FORM_ID = 'requisito-form';
const NAME_MAX = 150;
const INSTRUCTIONS_MAX = 2000;

function dialogTitle(scope: RequisitoScope, editing: ClosureRequirement | null): string {
  if (editing) return 'Editar documento';
  return scope.kind === 'BASE' ? 'Nuevo documento base' : `Nuevo documento de ${scope.processName}`;
}

function dialogDescription(scope: RequisitoScope): string {
  return scope.kind === 'BASE'
    ? 'Todos los proyectos lo deberán cargar y aprobar antes de pedir el cierre, salvo en los procesos que lo excluyan.'
    : `Los proyectos de ${scope.processName} lo deberán cargar y aprobar antes de pedir el cierre.`;
}

/** Alta y edición de un documento requerido para el cierre, con archivo guía opcional. */
export function RequisitoFormDialog({
  open,
  onOpenChange,
  scope,
  editing,
  submitting,
  error,
  duplicate,
  onSubmit,
}: RequisitoFormDialogProps): React.ReactElement {
  const [name, setName] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [instructionsError, setInstructionsError] = React.useState<string | null>(null);
  const [guideFile, setGuideFile] = React.useState<File | null>(null);
  const [removeGuide, setRemoveGuide] = React.useState(false);
  const [duplicateDismissed, setDuplicateDismissed] = React.useState(false);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const { captureTrigger, handleCloseAutoFocus } = useDialogReturnFocus();

  useResetOnChange([open, editing], () => {
    if (!open) return;
    setName(editing?.name ?? '');
    setInstructions(editing?.instructions ?? '');
    setNameError(null);
    setInstructionsError(null);
    setGuideFile(null);
    setRemoveGuide(false);
  });
  // Un error nuevo del servidor vuelve a mostrarse aunque el anterior se hubiera descartado.
  useResetOnChange([error, duplicate], () => setDuplicateDismissed(false));

  const showDuplicate = duplicate && !duplicateDismissed;
  React.useEffect(() => {
    if (showDuplicate) nameRef.current?.focus();
  }, [showDuplicate]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = name.trim();
    const nErr =
      trimmed === ''
        ? 'Escribe el nombre del documento.'
        : trimmed.length > NAME_MAX
          ? `El nombre admite hasta ${NAME_MAX} caracteres.`
          : null;
    const iErr =
      instructions.length > INSTRUCTIONS_MAX
        ? `Las instrucciones admiten hasta ${INSTRUCTIONS_MAX} caracteres.`
        : null;
    setNameError(nErr);
    setInstructionsError(iErr);
    if (nErr) {
      nameRef.current?.focus();
      return;
    }
    if (iErr) return;
    onSubmit({ name: trimmed, instructions: instructions.trim() }, guideFile, removeGuide);
  }

  const existingGuide = editing?.hasGuide && !removeGuide && !guideFile ? editing : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" onOpenAutoFocus={captureTrigger} onCloseAutoFocus={handleCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{dialogTitle(scope, editing)}</DialogTitle>
          <DialogDescription>{dialogDescription(scope)}</DialogDescription>
        </DialogHeader>
        <form id={FORM_ID} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="grid gap-4">
            <RequiredHint />
            <Field
              id="requisito-name"
              label="Nombre"
              required
              error={
                nameError ??
                (showDuplicate ? 'Ya existe un documento con ese nombre en este alcance.' : null)
              }
              errorRole="alert"
            >
              <Input
                ref={nameRef}
                autoFocus
                value={name}
                maxLength={NAME_MAX + 20}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(null);
                  setDuplicateDismissed(true);
                }}
              />
            </Field>

            <Field
              id="requisito-instructions"
              label="Instrucciones para quien lo carga"
              error={instructionsError}
              help={`${instructions.length} de ${INSTRUCTIONS_MAX} caracteres`}
            >
              <Textarea
                rows={4}
                value={instructions}
                onChange={(e) => {
                  setInstructions(e.target.value);
                  setInstructionsError(null);
                }}
              />
            </Field>

            <div className="grid gap-1.5">
              <span id="requisito-guide-label" className="text-sm font-medium">
                Archivo guía o plantilla (opcional)
              </span>
              <div className="flex flex-wrap items-center gap-2" aria-labelledby="requisito-guide-label" role="group">
                <input
                  ref={fileRef}
                  id="requisito-guide-file"
                  type="file"
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Archivo guía"
                  onChange={(e) => {
                    setGuideFile(e.target.files?.[0] ?? null);
                    setRemoveGuide(false);
                    e.target.value = '';
                  }}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  <Paperclip aria-hidden="true" />
                  {existingGuide || guideFile ? 'Reemplazar' : 'Elegir archivo'}
                </Button>
                {guideFile ? (
                  <>
                    <span className="min-w-0 break-all text-sm">{`${guideFile.name} · ${formatBytes(guideFile.size)}`}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setGuideFile(null)}>
                      Quitar
                    </Button>
                  </>
                ) : existingGuide ? (
                  <>
                    <span className="min-w-0 break-all text-sm">{existingGuide.guideFileName}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveGuide(true)}>
                      Quitar
                    </Button>
                  </>
                ) : removeGuide ? (
                  <>
                    <span className="text-sm text-muted-foreground">La guía se quitará al guardar.</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveGuide(false)}>
                      Conservar
                    </Button>
                  </>
                ) : null}
              </div>
              <p className="text-meta text-muted-foreground">
                Se aceptan los tipos y el tamaño configurados en Maestras.
              </p>
            </div>

            <FormError id={FORM_ID} message={duplicate ? null : error} />
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
