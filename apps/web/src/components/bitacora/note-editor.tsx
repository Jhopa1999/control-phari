'use client';

import * as React from 'react';
import { DisabledReason } from '@/components/disabled-reason';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import type { ProjectNote } from '@/lib/bitacora';
import { missingMentionsNotice, NOTE_MAX_CHARS_DEFAULT } from '@/lib/bitacora-format';
import { formatThousands } from '@/lib/chat-format';
import { BitacoraTextarea, type BitacoraTextareaHandle } from './bitacora-textarea';
import type { BitacoraController } from './use-bitacora';

/**
 * Edición en el sitio de una nota. El tipo no se cambia. Si la API rechaza la
 * edición (por ejemplo, venció la ventana), el texto se conserva y se pide el
 * estado actual para que el menú pierda «Editar».
 */
export function NoteEditor({
  note,
  controller,
  changedWhileEditing,
  onClose,
}: {
  note: ProjectNote;
  controller: BitacoraController;
  /** La nota cambió en el servidor mientras se editaba. */
  changedWhileEditing: boolean;
  onClose: (saved: boolean) => void;
}): React.ReactElement {
  const baseId = React.useId();
  const original = note.body ?? '';
  const handle = React.useRef<BitacoraTextareaHandle>(null);
  const [text, setText] = React.useState(original);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mentionWarning, setMentionWarning] = React.useState<string | null>(null);
  const over = text.length - NOTE_MAX_CHARS_DEFAULT;
  const unchanged = text.trim() === original.trim();
  const initialMentions = React.useMemo(
    () => note.mentions.map((m) => ({ id: m.id, label: m.name })),
    [note.mentions],
  );

  React.useEffect(() => {
    handle.current?.focus();
  }, []);

  async function save(): Promise<void> {
    if (saving || unchanged || text.trim() === '') return;
    setSaving(true);
    setError(null);
    setMentionWarning(null);
    try {
      const sent = handle.current?.mentionPeople(text.trim()) ?? [];
      const saved = await controller.edit(
        note.id,
        text.trim(),
        sent.map((p) => p.id),
      );
      const notice = missingMentionsNotice(sent, saved);
      if (notice) setMentionWarning(notice.replace('Publicada.', 'Guardada.'));
      else onClose(true);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'No fue posible guardar los cambios.');
      void controller.refresh();
    } finally {
      setSaving(false);
    }
  }

  const reasonId = `${baseId}-motivo`;
  const blocked = unchanged || text.trim() === '';
  return (
    <div className="flex flex-col gap-2">
      {changedWhileEditing ? (
        <InlineNotice tone="warning" role="status">
          Esta nota cambió mientras la editabas.
        </InlineNotice>
      ) : null}
      <BitacoraTextarea
        ref={handle}
        id={`${baseId}-texto`}
        ariaLabel="Texto de la nota"
        value={text}
        onChange={setText}
        initialMentions={initialMentions}
        onSubmit={() => void save()}
        onCancel={() => onClose(false)}
        rows={3}
        invalid={Boolean(error)}
      />
      {over > 0 ? (
        <p className="text-meta text-muted-foreground">
          {`La nota supera los ${formatThousands(NOTE_MAX_CHARS_DEFAULT)} caracteres habituales. Si el límite vigente no lo permite, el servidor lo indicará al guardar.`}
        </p>
      ) : null}
      {mentionWarning ? (
        <InlineNotice tone="warning" role="status">
          {mentionWarning}
        </InlineNotice>
      ) : null}
      {error ? (
        <p role="alert" className="text-meta text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="max-sm:min-h-11"
          loading={saving}
          unavailable={blocked}
          aria-describedby={unchanged ? reasonId : undefined}
          onClick={() => void save()}
        >
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="max-sm:min-h-11" onClick={() => onClose(mentionWarning !== null)}>
          {mentionWarning ? 'Cerrar' : 'Cancelar'}
        </Button>
      </div>
      {unchanged ? <DisabledReason id={reasonId}>No hay cambios que guardar.</DisabledReason> : null}
    </div>
  );
}
