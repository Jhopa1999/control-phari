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
import { SegmentedRadio } from '@/components/ui/segmented-radio';
import type { ClosureUploadInput } from '@/lib/closure-requirements';
import { formatBytes, isWebLink } from '@/lib/closure-requirements-format';
import { useResetOnChange } from '@/lib/use-reset-on-change';

export interface ClosureUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requirement: { name: string; instructions: string | null };
  initialMode: 'ARCHIVO' | 'ENLACE';
  /** Ya hay un documento: lo que se carga es una versión nueva. */
  replacing: boolean;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: ClosureUploadInput) => void;
}

const FORM_ID = 'closure-upload-form';
const MODE_LABEL_ID = 'closure-upload-mode-label';

/** Carga el documento de un requisito: un archivo o un enlace. */
export function ClosureUploadDialog({
  open,
  onOpenChange,
  requirement,
  initialMode,
  replacing,
  submitting,
  error,
  onSubmit,
}: ClosureUploadDialogProps): React.ReactElement {
  const [mode, setMode] = React.useState<'ARCHIVO' | 'ENLACE'>(initialMode);
  const [file, setFile] = React.useState<File | null>(null);
  const [url, setUrl] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const urlRef = React.useRef<HTMLInputElement>(null);
  const { captureTrigger, handleCloseAutoFocus } = useDialogReturnFocus();

  useResetOnChange([open, initialMode], () => {
    if (!open) return;
    setMode(initialMode);
    setFile(null);
    setUrl('');
    setFieldError(null);
  });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (mode === 'ARCHIVO') {
      if (!file) {
        setFieldError('Elige un archivo.');
        return;
      }
      onSubmit({ mode: 'ARCHIVO', file });
      return;
    }
    const trimmed = url.trim();
    if (trimmed === '') {
      setFieldError('Escribe el enlace.');
      urlRef.current?.focus();
      return;
    }
    if (!isWebLink(trimmed)) {
      setFieldError('Escribe un enlace que empiece por http:// o https://.');
      urlRef.current?.focus();
      return;
    }
    onSubmit({ mode: 'ENLACE', url: trimmed });
  }

  function pickFile(next: File | null): void {
    setFile(next);
    setFieldError(null);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (submitting ? undefined : onOpenChange(next))}>
      <DialogContent
        size="md"
        onOpenAutoFocus={(event) => {
          captureTrigger();
          event.preventDefault();
          (mode === 'ARCHIVO' ? fileRef.current : urlRef.current)?.focus();
        }}
        onCloseAutoFocus={handleCloseAutoFocus}
        onInteractOutside={(event) => {
          if (submitting) event.preventDefault();
        }}
        onEscapeKeyDown={(event) => {
          if (submitting) event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {replacing ? `Cargar versión nueva: ${requirement.name}` : `Cargar documento: ${requirement.name}`}
          </DialogTitle>
          <DialogDescription>
            {[
              requirement.instructions,
              replacing
                ? 'Se guardará como una versión nueva y tendrás que enviarla otra vez a aprobación.'
                : null,
            ]
              .filter(Boolean)
              .join(' ') || 'Elige un archivo o indica un enlace.'}
          </DialogDescription>
        </DialogHeader>
        <form id={FORM_ID} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="grid gap-4">
            <RequiredHint />
            <div className="grid gap-1.5">
              <span id={MODE_LABEL_ID} className="text-sm font-medium">
                ¿Qué vas a cargar?<span aria-hidden="true"> *</span>
              </span>
              <SegmentedRadio
                id="closure-upload-mode"
                name="closure-upload-mode"
                labelledBy={MODE_LABEL_ID}
                disabled={submitting}
                optionClassName="h-10 px-4 pointer-coarse:h-11"
                options={[
                  { value: 'ARCHIVO', label: 'Archivo' },
                  { value: 'ENLACE', label: 'Enlace' },
                ]}
                value={mode}
                onValueChange={(value) => {
                  setMode(value === 'ENLACE' ? 'ENLACE' : 'ARCHIVO');
                  setFieldError(null);
                }}
              />
            </div>

            {mode === 'ARCHIVO' ? (
              <Field
                id="closure-upload-file-button"
                label="Archivo"
                required
                error={fieldError}
                help="Se aceptan los tipos y el tamaño configurados en Maestras."
              >
                {(control) => (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      pickFile(e.dataTransfer.files?.[0] ?? null);
                    }}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border-strong p-3"
                  >
                    <input
                      ref={fileRef}
                      type="file"
                      className="sr-only"
                      aria-label="Archivo"
                      aria-required={control['aria-required']}
                      aria-invalid={control['aria-invalid']}
                      aria-describedby={control['aria-describedby']}
                      onChange={(e) => {
                        pickFile(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      // aria-required y aria-invalid no se permiten en un botón: van en el input de archivo.
                      id={control.id}
                      aria-describedby={control['aria-describedby']}
                      disabled={submitting}
                      onClick={() => fileRef.current?.click()}
                    >
                      <Paperclip aria-hidden="true" />
                      Elegir archivo
                    </Button>
                    {file ? (
                      <>
                        <span className="min-w-0 break-all text-sm">{`${file.name} · ${formatBytes(file.size)}`}</span>
                        <Button type="button" variant="ghost" size="sm" disabled={submitting} onClick={() => pickFile(null)}>
                          Quitar
                        </Button>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">o suéltalo aquí</span>
                    )}
                    {submitting ? (
                      <span role="status" aria-live="polite" className="w-full text-sm text-muted-foreground">
                        Cargando el archivo…
                      </span>
                    ) : null}
                  </div>
                )}
              </Field>
            ) : (
              <Field
                id="closure-upload-url"
                label="Enlace"
                required
                error={fieldError}
                help="Debe empezar por http:// o https://."
              >
                <Input
                  ref={urlRef}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://"
                  maxLength={2000}
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setFieldError(null);
                  }}
                />
              </Field>
            )}

            <FormError id={FORM_ID} message={error} />
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? 'Cargando…' : replacing ? 'Cargar versión' : 'Cargar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
