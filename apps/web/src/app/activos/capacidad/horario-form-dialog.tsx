'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ErrorState } from '@/components/error-state';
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
import { Skeleton } from '@/components/ui/skeleton';
import type { UpsertWorkSchedule, WorkSchedules } from '@/lib/api-client';
import {
  formatHoursNumber,
  formatLongDate,
  formatShortList,
  isIsoDate,
  isoWeekday,
} from '@/lib/capacity-format';
import { scheduleSaveMessage, upsertSchedule } from '@/lib/capacity-weekly';
import type { Resource } from '@/lib/use-resource';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { cn } from '@/lib/utils';
import { DAY_ROW_GRID, HorarioDiaRow } from './horario-dia-row';
import {
  DEFAULT_DAY,
  WEEKDAYS,
  draftFromVersion,
  prefilledDays,
  toUpsertDays,
  validateDays,
  type DayDraft,
  type DaysDraft,
  type HorarioTarget,
} from './horario-form-utils';

const FORM_ID = 'horario-form';

type Mode = 'own' | 'default';

export interface HorarioFormDialogProps {
  /** A quién se edita; `null` cierra el diálogo. */
  target: HorarioTarget | null;
  /** Horarios vigentes (de la API), que dan el valor inicial y la plantilla. */
  schedules: Resource<WorkSchedules>;
  onClose: () => void;
  /** Tras guardar: la vista recarga lo que corresponda. */
  onSaved: () => void;
}

const EMPTY_DAYS: DaysDraft = draftFromVersion(null);

/**
 * Diálogo «Editar horario» de una persona y «Editar plantilla por defecto» (UI
 * §8.2 y §8.3). Las reglas de validación son las mismas que repite la API al
 * guardar; el total semanal en vivo es solo presentación.
 */
export function HorarioFormDialog({
  target,
  schedules,
  onClose,
  onSaved,
}: HorarioFormDialogProps): React.ReactElement {
  // Se conserva el último destino para que el contenido no se vacíe durante la animación de cierre.
  const [shown, setShown] = React.useState<HorarioTarget | null>(target);
  if (target !== null && target !== shown) setShown(target);
  const current = target ?? shown;
  const open = target !== null;
  const isTemplate = current?.userId === 'default';
  const data = schedules.status === 'ready' ? schedules.data : null;
  const template = data?.plantilla ?? null;

  const [effectiveFrom, setEffectiveFrom] = React.useState('');
  const [mode, setMode] = React.useState<Mode>('own');
  const [days, setDays] = React.useState<DaysDraft>(EMPTY_DAYS);
  const [snapshot, setSnapshot] = React.useState('');
  const [showErrors, setShowErrors] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const errorRef = React.useRef<HTMLDivElement>(null);

  // Valores iniciales al abrir o cuando llegan los horarios.
  useResetOnChange([target, data], () => {
    if (target === null || data === null) return;
    const person = data.personas.find((p) => p.userId === target.userId) ?? null;
    const version = target.userId === 'default' ? data.plantilla : (person?.horario ?? null);
    const initialDays = version && version.days.length > 0 ? draftFromVersion(version) : prefilledDays();
    setDays(initialDays);
    setMode('own');
    setEffectiveFrom(target.defaultFrom);
    setShowErrors(false);
    setSubmitting(false);
    setApiError(null);
    setSnapshot(JSON.stringify({ from: target.defaultFrom, mode: 'own', days: initialDays }));
  });

  React.useEffect(() => {
    if (apiError) errorRef.current?.focus();
  }, [apiError]);

  const templateDays = React.useMemo(() => draftFromVersion(template), [template]);
  const shownDays = mode === 'default' ? templateDays : days;
  const validation = validateDays(shownDays);
  const dirty = JSON.stringify({ from: effectiveFrom, mode, days }) !== snapshot;

  const fromError = !showErrors
    ? null
    : effectiveFrom === ''
      ? 'Indica desde qué fecha rige el horario.'
      : !isIsoDate(effectiveFrom)
        ? 'Escribe una fecha válida.'
        : null;
  const pastDate =
    current !== null && isIsoDate(effectiveFrom) && effectiveFrom < current.currentMonday;
  const midWeek = isIsoDate(effectiveFrom) && isoWeekday(effectiveFrom) !== 1;
  const mondayValue = days[1];
  const mondayErrors = validation.errors[1];
  const canCopyMonday =
    mode === 'own' &&
    mondayValue.works &&
    mondayValue.start !== '' &&
    mondayValue.end !== '' &&
    !mondayErrors;

  const usersOnTemplate = (data?.personas ?? [])
    .filter((p) => p.usaPlantillaPorDefecto)
    .map((p) => p.userName);

  function patchDay(weekday: number, patch: Partial<DayDraft>): void {
    setDays((prev) => {
      const day = { ...prev[weekday], ...patch };
      if (patch.works === true && !day.start && !day.end && !day.breakMinutes) {
        const monday = prev[1];
        Object.assign(day, monday.works && monday.start ? { ...monday } : DEFAULT_DAY, { works: true });
      }
      return { ...prev, [weekday]: day };
    });
  }

  function copyMonday(): void {
    setDays((prev) => {
      const next = { ...prev };
      const monday = prev[1];
      for (const weekday of WEEKDAYS) {
        if (weekday !== 1 && prev[weekday].works) {
          next[weekday] = {
            ...prev[weekday],
            start: monday.start,
            end: monday.end,
            breakMinutes: monday.breakMinutes,
          };
        }
      }
      return next;
    });
  }

  function handleOpenChange(next: boolean): void {
    if (next) return;
    if (submitting) return;
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (current === null || submitting) return;
    setShowErrors(true);
    setApiError(null);
    const dateInvalid = !isIsoDate(effectiveFrom);
    if (mode === 'own' && (validation.hasErrors || validation.tableError)) {
      if (dateInvalid) {
        document.getElementById(`${FORM_ID}-desde`)?.focus();
      } else if (validation.firstInvalid) {
        const { weekday, field } = validation.firstInvalid;
        document.getElementById(`${FORM_ID}-${weekday}-${field}`)?.focus();
      }
      return;
    }
    if (dateInvalid) {
      document.getElementById(`${FORM_ID}-desde`)?.focus();
      return;
    }
    const body: UpsertWorkSchedule =
      mode === 'default'
        ? { effectiveFrom, useDefault: true }
        : { effectiveFrom, useDefault: false, days: toUpsertDays(days) };
    setSubmitting(true);
    try {
      await upsertSchedule(current.userId, body);
      const when = formatLongDate(effectiveFrom);
      toast.success(
        isTemplate
          ? `Plantilla por defecto guardada. Rige desde el ${when}.`
          : `Horario de ${current.personName} guardado. Rige desde el ${when}.`,
      );
      onSaved();
      onClose();
    } catch (err) {
      const message = scheduleSaveMessage(err);
      setApiError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  const totalText = `Total semanal: ${formatHoursNumber(validation.total)} h${
    mode === 'own' && validation.hasErrors ? ' (hay días con errores)' : ''
  }`;
  const title = isTemplate
    ? template
      ? 'Editar plantilla por defecto'
      : 'Crear plantilla por defecto'
    : `Editar horario de ${current?.personName ?? ''}`;
  const submitLabel = submitting
    ? 'Guardando…'
    : isTemplate
      ? 'Guardar plantilla'
      : mode === 'default'
        ? 'Usar la plantilla'
        : 'Guardar horario';

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          size="lg"
          className="max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:border-0"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {isTemplate
                ? 'Se aplica a todas las personas que no tengan un horario propio.'
                : 'Define la hora de entrada, la de salida y el almuerzo de cada día. Lo que dejes sin marcar se cuenta como día sin trabajo.'}
            </DialogDescription>
          </DialogHeader>

          {schedules.status === 'loading' || (schedules.status === 'ready' && data === null) ? (
            <DialogBody aria-busy="true" className="grid gap-3 pb-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-40 w-full" />
            </DialogBody>
          ) : null}
          {schedules.status === 'error' ? (
            <DialogBody className="pb-4">
              <ErrorState size="compact" error={schedules.error} onRetry={schedules.reload} />
            </DialogBody>
          ) : null}

          {data !== null ? (
            <form
              id={FORM_ID}
              noValidate
              onSubmit={(event) => void handleSubmit(event)}
              className="flex min-h-0 flex-1 flex-col"
            >
              <DialogBody className="grid gap-4 pb-4">
                <RequiredHint />
                <Field
                  id={`${FORM_ID}-desde`}
                  label="Vigente desde"
                  required
                  error={fromError}
                  help={`Rige desde esa fecha. Los días anteriores conservan el horario previo.${
                    midWeek ? ' Los días anteriores de esa semana usan el horario previo.' : ''
                  }`}
                >
                  <Input
                    type="date"
                    className="max-md:h-11 md:w-48"
                    value={effectiveFrom}
                    disabled={submitting}
                    onChange={(event) => setEffectiveFrom(event.target.value)}
                  />
                </Field>
                {pastDate ? (
                  <InlineNotice tone="warning">
                    Esta fecha es anterior a esta semana y cambiaría la capacidad de semanas pasadas.
                  </InlineNotice>
                ) : null}

                {isTemplate ? (
                  <InlineNotice tone="info">
                    {usersOnTemplate.length === 0
                      ? 'Por ahora ninguna persona usa la plantilla.'
                      : `El cambio afecta a ${usersOnTemplate.length} ${
                          usersOnTemplate.length === 1 ? 'persona que usa' : 'personas que usan'
                        } la plantilla: ${formatShortList(usersOnTemplate)}.`}
                  </InlineNotice>
                ) : null}

                {!isTemplate && template ? (
                  <div className="grid gap-1.5">
                    <span id={`${FORM_ID}-tipo`} className="text-sm font-medium">
                      Tipo de horario
                    </span>
                    <SegmentedRadio
                      id={`${FORM_ID}-tipo-radio`}
                      name={`${FORM_ID}-tipo`}
                      labelledBy={`${FORM_ID}-tipo`}
                      value={mode}
                      disabled={submitting}
                      onValueChange={(value) => setMode(value === 'default' ? 'default' : 'own')}
                      options={[
                        { value: 'own', label: 'Horario propio' },
                        {
                          value: 'default',
                          label: `Usar la plantilla por defecto (${formatHoursNumber(template.weeklyHours)} h por semana)`,
                        },
                      ]}
                      className="flex w-full flex-col md:inline-flex md:w-auto md:flex-row"
                      optionClassName="h-auto min-h-11 justify-start text-left whitespace-normal py-1 md:min-h-8"
                    />
                  </div>
                ) : null}
                {!isTemplate && !template ? (
                  <InlineNotice tone="warning">
                    Todavía no hay una plantilla por defecto. Las personas sin horario propio
                    aparecerán como «Sin capacidad».
                  </InlineNotice>
                ) : null}
                {!isTemplate && template && mode === 'own' && isUsingTemplate(data, current?.userId) ? (
                  <InlineNotice tone="info">
                    Se crea un horario propio a partir de la plantilla por defecto.
                  </InlineNotice>
                ) : null}
                {mode === 'default' ? (
                  <InlineNotice tone="info">
                    La persona usará la plantilla por defecto y seguirá sus cambios.
                  </InlineNotice>
                ) : null}

                <div className="grid gap-2">
                  <div
                    aria-hidden="true"
                    className={cn(
                      'hidden gap-x-3 border-b pb-1 text-xs font-medium text-muted-foreground md:grid',
                      DAY_ROW_GRID,
                    )}
                  >
                    <span>Día</span>
                    <span>Trabaja</span>
                    <span>Entrada</span>
                    <span>Salida</span>
                    <span>Almuerzo (min)</span>
                    <span>Horas netas</span>
                  </div>
                  {WEEKDAYS.map((weekday) => (
                    <HorarioDiaRow
                      key={weekday}
                      weekday={weekday}
                      idPrefix={FORM_ID}
                      value={shownDays[weekday]}
                      errors={showErrors && mode === 'own' ? (validation.errors[weekday] ?? {}) : {}}
                      disabled={submitting || mode === 'default'}
                      onChange={(patch) => patchDay(weekday, patch)}
                    />
                  ))}
                  <p className="text-meta text-muted-foreground">60 min = 1 hora.</p>
                  {showErrors && mode === 'own' && validation.tableError ? (
                    <p role="alert" className="text-meta text-danger">
                      {validation.tableError}
                    </p>
                  ) : null}
                </div>

                {mode === 'own' ? (
                  <div className="grid gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full max-md:h-11 md:w-fit"
                      unavailable={!canCopyMonday}
                      aria-describedby={canCopyMonday ? undefined : `${FORM_ID}-copiar-ayuda`}
                      onClick={copyMonday}
                    >
                      Copiar el lunes a los demás días de trabajo
                    </Button>
                    {!canCopyMonday ? (
                      <p id={`${FORM_ID}-copiar-ayuda`} className="text-meta text-muted-foreground">
                        Completa primero el lunes.
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {apiError ? (
                  <div ref={errorRef} tabIndex={-1} className="rounded-md outline-none focus-visible:outline-2 focus-visible:outline-ring">
                    <FormError id={FORM_ID} message={apiError} />
                  </div>
                ) : null}
              </DialogBody>

              <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="border-t px-5 py-2 text-sm font-semibold tabular-nums"
              >
                {totalText}
              </p>
              <DialogFooter className="max-md:flex-row max-md:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="max-md:h-11 max-md:flex-1"
                  disabled={submitting}
                  onClick={() => handleOpenChange(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" className="max-md:h-11 max-md:flex-1" loading={submitting}>
                  {submitLabel}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="¿Descartar los cambios?"
        description="Los cambios en el horario no se han guardado."
        cancelLabel="Seguir editando"
        confirmLabel="Descartar cambios"
        onConfirm={() => {
          onClose();
        }}
      />
    </>
  );
}

/** ¿La persona usa hoy la plantilla (no tiene horario propio)? */
function isUsingTemplate(data: WorkSchedules, userId: string | undefined): boolean {
  return data.personas.find((p) => p.userId === userId)?.usaPlantillaPorDefecto ?? false;
}
