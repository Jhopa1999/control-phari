'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { Field, FormError, RequiredHint } from '@/components/field';
import { InlineNotice } from '@/components/inline-notice';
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
import type { CapacityException } from '@/lib/api-client';
import { diffDaysIso, isIsoDate } from '@/lib/capacity-format';
import { createException, exceptionSaveMessage, updateException } from '@/lib/capacity-weekly';
import { useResetOnChange } from '@/lib/use-reset-on-change';

const FORM_ID = 'excepcion-form';
const MAX_REASON = 120;

type Kind = 'festivo' | 'medio' | 'otro';

interface FieldErrors {
  dateFrom?: string;
  dateTo?: string;
  percent?: string;
  reason?: string;
}

export interface ExcepcionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Excepción en edición; sin ella, el diálogo crea una nueva. */
  initial?: CapacityException | null;
  onSaved: () => void;
}

function kindOf(percent: number): Kind {
  if (percent === 0) return 'festivo';
  if (percent === 50) return 'medio';
  return 'otro';
}

/** Reglas del formulario (UI §8.4); la API repite las mismas al guardar. */
function validate(values: {
  dateFrom: string;
  dateTo: string;
  kind: Kind;
  percent: string;
  reason: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!isIsoDate(values.dateFrom)) errors.dateFrom = 'Indica la fecha inicial.';
  if (!isIsoDate(values.dateTo)) errors.dateTo = 'Indica la fecha final.';
  if (!errors.dateFrom && !errors.dateTo && values.dateTo < values.dateFrom) {
    errors.dateTo = 'La fecha final no puede ser anterior a la inicial.';
  }
  if (values.kind === 'otro') {
    const text = values.percent.trim();
    const n = Number(text);
    if (!/^\d+$/.test(text) || !Number.isInteger(n) || n < 0 || n > 100) {
      errors.percent = 'El porcentaje debe ser un número entero entre 0 y 100.';
    }
  }
  const reason = values.reason.trim();
  if (reason === '') errors.reason = 'Indica el motivo, por ejemplo «Navidad».';
  else if (reason.length > MAX_REASON) errors.reason = 'El motivo no puede superar 120 caracteres.';
  return errors;
}

/** Diálogo «Nueva excepción» / «Editar excepción» de calendario (solo el jefe de área). */
export function ExcepcionFormDialog({
  open,
  onOpenChange,
  initial,
  onSaved,
}: ExcepcionFormDialogProps): React.ReactElement {
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [kind, setKind] = React.useState<Kind>('festivo');
  const [percent, setPercent] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const isEdit = Boolean(initial);

  useResetOnChange([open, initial], () => {
    if (!open) return;
    setErrors({});
    setApiError(null);
    setSubmitting(false);
    if (initial) {
      setDateFrom(initial.dateFrom);
      setDateTo(initial.dateTo);
      setKind(kindOf(initial.workPercent));
      setPercent(String(initial.workPercent));
      setReason(initial.reason);
    } else {
      setDateFrom('');
      setDateTo('');
      setKind('festivo');
      setPercent('');
      setReason('');
    }
  });

  const rangeDays =
    isIsoDate(dateFrom) && isIsoDate(dateTo) && dateTo >= dateFrom ? diffDaysIso(dateFrom, dateTo) + 1 : 0;

  function clear(key: keyof FieldErrors): void {
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    const found = validate({ dateFrom, dateTo, kind, percent, reason });
    setErrors(found);
    const order: Array<[keyof FieldErrors, string]> = [
      ['dateFrom', `${FORM_ID}-desde`],
      ['dateTo', `${FORM_ID}-hasta`],
      ['percent', `${FORM_ID}-porcentaje`],
      ['reason', `${FORM_ID}-motivo`],
    ];
    const first = order.find(([key]) => found[key]);
    if (first) {
      document.getElementById(first[1])?.focus();
      return;
    }
    const workPercent = kind === 'festivo' ? 0 : kind === 'medio' ? 50 : Number(percent.trim());
    setSubmitting(true);
    setApiError(null);
    try {
      const body = { dateFrom, dateTo, workPercent, reason: reason.trim() };
      if (initial) await updateException(initial.id, body);
      else await createException(body);
      toast.success(`Excepción guardada: ${reason.trim()}.`);
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message = exceptionSaveMessage(err);
      setApiError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (submitting ? undefined : onOpenChange(next))}>
      <DialogContent
        size="md"
        className="max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0"
      >
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar excepción' : 'Nueva excepción'}</DialogTitle>
          <DialogDescription>Aplica a todas las personas del equipo.</DialogDescription>
        </DialogHeader>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogBody className="grid gap-4 pb-4">
            <RequiredHint />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id={`${FORM_ID}-desde`} label="Desde" required error={errors.dateFrom}>
                <Input
                  type="date"
                  className="max-md:h-11"
                  value={dateFrom}
                  disabled={submitting}
                  onChange={(event) => {
                    setDateFrom(event.target.value);
                    clear('dateFrom');
                  }}
                />
              </Field>
              <Field id={`${FORM_ID}-hasta`} label="Hasta" required error={errors.dateTo}>
                <Input
                  type="date"
                  className="max-md:h-11"
                  value={dateTo}
                  disabled={submitting}
                  onChange={(event) => {
                    setDateTo(event.target.value);
                    clear('dateTo');
                  }}
                />
              </Field>
            </div>
            <p className="-mt-2 text-meta text-muted-foreground">
              Para un solo día, deja la misma fecha en las dos.
            </p>
            {rangeDays > 31 ? (
              <InlineNotice tone="info">
                {`Es un rango largo (${rangeDays} días). Si es una ausencia de una persona, se registrará en la fase siguiente.`}
              </InlineNotice>
            ) : null}

            <div className="grid gap-1.5">
              <span id={`${FORM_ID}-trabajo`} className="text-sm font-medium">
                Trabajo ese día<span aria-hidden="true"> *</span>
              </span>
              <SegmentedRadio
                id={`${FORM_ID}-trabajo-radio`}
                name={`${FORM_ID}-trabajo`}
                labelledBy={`${FORM_ID}-trabajo`}
                value={kind}
                disabled={submitting}
                onValueChange={(value) => {
                  setKind(value as Kind);
                  clear('percent');
                }}
                options={[
                  { value: 'festivo', label: 'Festivo (no se trabaja)' },
                  { value: 'medio', label: 'Medio día (50\u00a0%)' },
                  { value: 'otro', label: 'Otro porcentaje' },
                ]}
                className="flex w-full flex-col md:inline-flex md:w-auto md:flex-row"
                optionClassName="h-auto min-h-11 justify-start whitespace-normal py-1 md:min-h-8"
              />
            </div>
            {kind === 'otro' ? (
              <Field
                id={`${FORM_ID}-porcentaje`}
                label="Porcentaje trabajado"
                required
                error={errors.percent}
              >
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    step={1}
                    className="max-md:h-11 md:w-28"
                    value={percent}
                    disabled={submitting}
                    onChange={(event) => {
                      setPercent(event.target.value);
                      clear('percent');
                    }}
                  />
                  <span aria-hidden="true" className="text-sm text-muted-foreground">
                    %
                  </span>
                </div>
              </Field>
            ) : null}

            <Field
              id={`${FORM_ID}-motivo`}
              label="Motivo"
              required
              error={errors.reason}
              help="Por ejemplo: «Navidad». Máximo 120 caracteres."
            >
              <Input
                className="max-md:h-11"
                value={reason}
                disabled={submitting}
                onChange={(event) => {
                  setReason(event.target.value);
                  clear('reason');
                }}
              />
            </Field>
            <p aria-hidden="true" className="-mt-2 text-right text-meta tabular-nums text-muted-foreground">
              {`${reason.length}/${MAX_REASON}`}
            </p>

            <FormError id={FORM_ID} message={apiError} />
          </DialogBody>
          <DialogFooter className="max-md:flex-row max-md:justify-end">
            <Button
              type="button"
              variant="outline"
              className="max-md:h-11 max-md:flex-1"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="max-md:h-11 max-md:flex-1" loading={submitting}>
              {submitting ? 'Guardando…' : 'Guardar excepción'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
