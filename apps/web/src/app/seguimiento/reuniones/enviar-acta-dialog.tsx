'use client';

import * as React from 'react';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { useDialogReturnFocus } from '@/components/confirm-dialog';
import { Field, FormError } from '@/components/field';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Skeleton } from '@/components/ui/skeleton';
import type { MinutesMailPreview, SendMinutes } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';

const FORM_ID = 'reu-enviar-acta-form';

/** Mensaje del botón cuando el SMTP no está configurado. */
export const MAIL_DISABLED_MESSAGE =
  'El envío de correos no está configurado; pídelo al administrador.';

const ROLE_LABEL: Record<string, string> = {
  PARTICIPANTE: 'Participante',
  RESPONSABLE: 'Responsable',
  REMITENTE: 'Tú',
};

/** Separa por comas, punto y coma, espacios o saltos de línea. */
function splitEmails(text: string): string[] {
  return text
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter((e) => e !== '');
}

/** Validación de forma (la API vuelve a validar). */
function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export interface EnviarActaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preview: MinutesMailPreview | null;
  loading: boolean;
  submitting: boolean;
  /** Error de la API; se conserva ante fallo. */
  errorMessage: string | null;
  onSubmit: (input: SendMinutes) => void;
}

/**
 * Confirma el envío del acta cerrada por correo: destinatarios marcados por
 * defecto, correos externos solo para este envío, asunto y omitidos con su motivo.
 */
export function EnviarActaDialog({
  open,
  onOpenChange,
  preview,
  loading,
  submitting,
  errorMessage,
  onSubmit,
}: EnviarActaDialogProps): React.ReactElement {
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [externalText, setExternalText] = React.useState('');
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [confirmResend, setConfirmResend] = React.useState(false);
  const { captureTrigger, handleCloseAutoFocus } = useDialogReturnFocus();

  useResetOnChange([open, preview], () => {
    if (!open) return;
    setSelected(new Set(preview?.recipients.map((r) => r.userId) ?? []));
    setExternalText('');
    setFieldError(null);
    setConfirmResend(false);
  });

  const externals = splitEmails(externalText);
  const total = selected.size + new Set(externals.map((e) => e.toLowerCase())).size;
  const max = preview?.maxRecipients ?? 0;

  function toggle(userId: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(userId);
      else next.delete(userId);
      return next;
    });
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!preview) return;
    const invalid = externals.filter((e) => !looksLikeEmail(e));
    if (invalid.length > 0) {
      setFieldError(`Estos correos no son válidos: ${invalid.join(', ')}.`);
      return;
    }
    if (total === 0) {
      setFieldError('Elige al menos un destinatario.');
      return;
    }
    if (total > max) {
      setFieldError(`Un envío admite como máximo ${max} destinatarios.`);
      return;
    }
    if (preview.lastSentAt && !confirmResend) {
      setConfirmResend(true);
      return;
    }
    onSubmit({ recipientUserIds: [...selected], externalEmails: externals });
  }

  const resendText = preview?.lastSentAt
    ? `Ya se envió el ${formatDateTime(preview.lastSentAt)}${
        preview.lastSentCount ? ` a ${preview.lastSentCount} ${preview.lastSentCount === 1 ? 'persona' : 'personas'}` : ''
      }. ¿Enviar de nuevo?`
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="md"
        onOpenAutoFocus={captureTrigger}
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>Enviar acta por correo</DialogTitle>
          <DialogDescription>
            Cada persona recibe un correo con el acta en el cuerpo del mensaje.
          </DialogDescription>
        </DialogHeader>
        <form id={FORM_ID} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="grid gap-4">
            {loading || !preview ? (
              <div aria-hidden="true" className="grid gap-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (
              <>
                <div className="grid gap-1">
                  <p className="text-meta text-muted-foreground">Asunto</p>
                  <p className="text-sm font-medium wrap-break-word" data-testid="enviar-acta-asunto">
                    {preview.subject}
                  </p>
                </div>
                <fieldset className="grid gap-1">
                  <legend className="mb-1 text-sm font-semibold">
                    {`Destinatarios de GIBO (${selected.size} de ${preview.recipients.length})`}
                  </legend>
                  {preview.recipients.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No hay personas de GIBO con un correo válido en esta acta.
                    </p>
                  ) : (
                    preview.recipients.map((r) => (
                      <label key={r.userId} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
                        <Checkbox
                          checked={selected.has(r.userId)}
                          onChange={(e) => {
                            toggle(r.userId, e.target.checked);
                            setConfirmResend(false);
                          }}
                          disabled={submitting}
                        />
                        <span className="min-w-0 wrap-break-word">
                          {r.name}
                          <span className="text-muted-foreground">
                            {` · ${r.email} · ${r.roles.map((role) => ROLE_LABEL[role] ?? role).join(', ')}`}
                          </span>
                        </span>
                      </label>
                    ))
                  )}
                </fieldset>
                <Field
                  id="reu-enviar-acta-externos"
                  label="Correos externos (opcional)"
                  help="Sepáralos con comas. Solo se usan en este envío; no se guardan."
                  error={fieldError}
                >
                  <Input
                    value={externalText}
                    onChange={(e) => {
                      setExternalText(e.target.value);
                      setFieldError(null);
                      setConfirmResend(false);
                    }}
                    placeholder="persona@empresa.com, otra@empresa.com"
                    disabled={submitting}
                    autoComplete="off"
                  />
                </Field>
                {preview.skipped.length > 0 ? (
                  <section aria-labelledby="reu-enviar-acta-omitidos" className="grid gap-1">
                    <h3 id="reu-enviar-acta-omitidos" className="text-sm font-semibold">
                      {`No se enviará a (${preview.skipped.length})`}
                    </h3>
                    <ul className="grid gap-0.5 text-sm text-muted-foreground">
                      {preview.skipped.map((s) => (
                        <li key={`${s.name}-${s.reason}`}>{`${s.name}: ${s.reason}`}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                <p className="text-meta text-muted-foreground">
                  {`${total} ${total === 1 ? 'destinatario' : 'destinatarios'} (máximo ${max} por envío).`}
                </p>
                {confirmResend && resendText ? (
                  <InlineNotice tone="warning" role="status">
                    {resendText}
                  </InlineNotice>
                ) : null}
              </>
            )}
            <FormError id={FORM_ID} message={errorMessage} />
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting} disabled={loading || !preview}>
              {submitting ? 'Enviando…' : confirmResend ? 'Enviar de nuevo' : 'Enviar acta'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
