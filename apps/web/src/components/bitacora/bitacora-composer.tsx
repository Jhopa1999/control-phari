'use client';

import * as React from 'react';
import { IdChip } from '@/components/id-chip';
import { InlineNotice } from '@/components/inline-notice';
import { RichText } from '@/components/rich-text';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SegmentedRadio } from '@/components/ui/segmented-radio';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ProjectNoteType } from '@/lib/bitacora';
import {
  missingMentionsNotice,
  NOTE_MAX_CHARS_DEFAULT,
  NOTE_TYPE_LABEL,
  NOTE_TYPE_ORDER,
  unmatchedMentions,
} from '@/lib/bitacora-format';
import { formatThousands } from '@/lib/chat-format';
import { useMediaQuery } from '@/lib/use-media-query';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { cn } from '@/lib/utils';
import { BitacoraTextarea, type BitacoraTextareaHandle } from './bitacora-textarea';
import type { BitacoraController } from './use-bitacora';

export interface ComposerPreset {
  type: ProjectNoteType;
  /** Cambia en cada petición para que repetir el mismo tipo vuelva a enfocar la caja. */
  nonce: number;
}

function messageOf(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'No fue posible publicar la nota.';
}

/**
 * Caja de escritura de la nota nueva: tipo, texto con `@` y `#`, vista previa y
 * publicar. Enter agrega una línea; Ctrl+Enter publica. El borrador vive en el
 * estado del panel (sobrevive al cambio de pestaña, no a recargar).
 */
export function BitacoraComposer({
  controller,
  code: projectCode,
  openPeriodId: projectPeriodId,
  preset,
  boxRef,
  follow,
  onClearFollow,
}: {
  controller: BitacoraController;
  /** ID visible del objeto: PRY-0042 o PRY-0042-T07. */
  code: string;
  /** Periodo de restricción abierto del objeto, si lo hay. */
  openPeriodId: string | null;
  preset: ComposerPreset | null;
  boxRef?: React.Ref<HTMLElement>;
  /** Seguimiento de la restricción de una tarea desde la solicitud: la nota se escribe en esa tarea. */
  follow: { taskId: string; code: string; periodId: string } | null;
  onClearFollow: () => void;
}): React.ReactElement {
  const code = follow ? follow.code : projectCode;
  const openPeriodId = follow ? follow.periodId : projectPeriodId;
  const baseId = React.useId();
  const typeLabelId = `${baseId}-tipo-etiqueta`;
  const fieldId = `${baseId}-texto`;
  const errorId = `${baseId}-error`;
  const helpId = `${baseId}-ayuda`;
  const handle = React.useRef<BitacoraTextareaHandle>(null);
  const wide = useMediaQuery('(min-width: 640px)');
  const coarse = useMediaQuery('(pointer: coarse)');
  const [text, setText] = React.useState('');
  const [type, setType] = React.useState<ProjectNoteType>(openPeriodId ? 'RESTRICCION' : 'COMENTARIO');
  const [preview, setPreview] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [labels, setLabels] = React.useState<string[]>([]);
  const [published, setPublished] = React.useState('');
  const [mentionWarning, setMentionWarning] = React.useState<string | null>(null);
  const max = NOTE_MAX_CHARS_DEFAULT;

  // El tipo «Seguimiento de la restricción» solo existe con un periodo abierto: al abrirse se preselecciona y al cerrarse se abandona.
  useResetOnChange([openPeriodId], () => setType(openPeriodId ? 'RESTRICCION' : 'COMENTARIO'));

  // «Agregar nota de seguimiento» fija el tipo y lleva el foco a la caja.
  const presetNonce = preset?.nonce ?? null;
  useResetOnChange([presetNonce], () => {
    if (preset) setType(preset.type);
  });
  React.useEffect(() => {
    if (presetNonce === null) return;
    const frame = window.requestAnimationFrame(() => handle.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [presetNonce]);

  const options = React.useMemo(
    () =>
      NOTE_TYPE_ORDER.filter((value) => value !== 'RESTRICCION' || openPeriodId !== null).map((value) => ({
        value,
        label: NOTE_TYPE_LABEL[value],
      })),
    [openPeriodId],
  );

  const over = text.length - max;
  const unknownMentions = unmatchedMentions(text, labels);

  async function publish(): Promise<void> {
    if (publishing) return;
    const body = text.trim();
    setApiError(null);
    if (body === '') {
      setFieldError('Escribe la nota antes de publicarla.');
      handle.current?.focus();
      return;
    }
    setFieldError(null);
    setMentionWarning(null);
    setPublishing(true);
    try {
      const sent = handle.current?.mentionPeople(body) ?? [];
      const note = await controller.publish(
        {
          body,
          type,
          mentionUserIds: sent.map((p) => p.id),
          ...(openPeriodId ? { restrictionPeriodId: openPeriodId } : {}),
        },
        follow ? { kind: 'task', id: follow.taskId } : undefined,
      );
      if (follow) onClearFollow();
      setText('');
      handle.current?.reset();
      setPreview(false);
      setType(openPeriodId ? 'RESTRICCION' : 'COMENTARIO');
      const notice = missingMentionsNotice(sent, note);
      setMentionWarning(notice);
      setPublished(notice ?? 'Nota publicada.');
      window.setTimeout(() => setPublished(''), 4000);
      handle.current?.focus();
    } catch (err) {
      // Lo escrito se conserva.
      setApiError(messageOf(err));
    } finally {
      setPublishing(false);
    }
  }

  const describedBy = [fieldError ? errorId : null, !coarse && wide ? helpId : null]
    .filter(Boolean)
    .join(' ');
  const showCounter = text.length > max * 0.8;

  return (
    <section
      ref={boxRef}
      aria-labelledby={`${baseId}-titulo`}
      className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-card forced-colors:border"
    >
      <h3 id={`${baseId}-titulo`} className="flex flex-wrap items-center gap-2 font-heading text-base font-semibold">
        Nueva nota en
        <IdChip code={code} variant="full" copyable={false} />
        {follow ? (
          <Button type="button" variant="link" size="sm" className="text-meta" onClick={onClearFollow}>
            Escribir en el proyecto
          </Button>
        ) : null}
      </h3>

      <div className="flex flex-col gap-1.5">
        <Label id={typeLabelId}>Tipo</Label>
        {wide ? (
          <SegmentedRadio
            id={`${baseId}-tipo`}
            name={`${baseId}-tipo`}
            labelledBy={typeLabelId}
            options={options}
            value={type}
            onValueChange={(value) => setType(value as ProjectNoteType)}
          />
        ) : (
          <Select value={type} onValueChange={(value) => setType(value as ProjectNoteType)}>
            <SelectTrigger aria-labelledby={typeLabelId} className="min-h-11 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {openPeriodId ? (
          <p className="text-meta text-muted-foreground">La nota queda asociada a la restricción abierta.</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={fieldId}>Nota</Label>
        <BitacoraTextarea
          ref={handle}
          id={fieldId}
          value={text}
          onChange={(next) => {
            setText(next);
            if (fieldError) setFieldError(null);
          }}
          onPickedChange={setLabels}
          onSubmit={() => void publish()}
          rows={3}
          placeholder="Qué pasó, qué se decidió o qué sigue. Usa @ para mencionar y # para citar una tarea."
          invalid={Boolean(fieldError)}
          describedBy={describedBy || undefined}
        />
        {unknownMentions.length > 0 ? (
          <p className="text-meta text-muted-foreground">
            {`${unknownMentions[0]} no es una persona de la lista: no recibirá aviso.`}
          </p>
        ) : null}
        {fieldError ? (
          <p id={errorId} role="alert" className="text-meta text-danger">
            {fieldError}
          </p>
        ) : null}
        {over > 0 ? (
          <p className="text-meta text-muted-foreground">
            {`La nota supera los ${formatThousands(max)} caracteres habituales. Si el límite vigente no lo permite, el servidor lo indicará al publicar.`}
          </p>
        ) : null}
      </div>

      {preview ? (
        <div className="rounded-lg bg-muted/40 p-3 text-sm">
          <h4 className="sr-only">Vista previa de la nota</h4>
          {text.trim() === '' ? (
            <p className="text-muted-foreground">No hay nada que mostrar todavía.</p>
          ) : (
            <RichText
              body={text}
              mentionLabels={labels.map((label) => `@${label}`)}
              myLabel={null}
              surface="plain"
              resolveCodes={false}
              className="wrap-break-word"
            />
          )}
        </div>
      ) : null}

      {mentionWarning ? (
        <InlineNotice tone="warning" role="status">
          {mentionWarning}
        </InlineNotice>
      ) : null}
      {apiError ? (
        <InlineNotice tone="danger" role="alert">
          {apiError}
        </InlineNotice>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="max-sm:min-h-11"
          onClick={() => handle.current?.insertTrigger('@')}
        >
          @ Mencionar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="max-sm:min-h-11"
          onClick={() => handle.current?.insertTrigger('#')}
        >
          # Citar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={preview}
          className="max-sm:min-h-11"
          onClick={() => setPreview((value) => !value)}
        >
          Vista previa
        </Button>
        {showCounter ? (
          <span className={cn('text-xs tabular-nums', over > 0 ? 'text-danger' : 'text-muted-foreground')}>
            {`${formatThousands(text.length)} / ${formatThousands(max)}`}
          </span>
        ) : null}
        <Button
          type="button"
          className="max-sm:min-h-11 max-sm:w-full sm:ml-auto"
          loading={publishing}
          onClick={() => void publish()}
        >
          {publishing ? 'Publicando…' : 'Publicar nota'}
        </Button>
      </div>

      {!coarse && wide ? (
        <p id={helpId} className="text-meta text-muted-foreground">
          Ctrl+Enter publica. Enter agrega una línea.
        </p>
      ) : null}
      <span role="status" aria-live="polite" className="sr-only">
        {published}
      </span>
    </section>
  );
}
