'use client';

import * as React from 'react';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import type { ProjectNote } from '@/lib/bitacora';
import { missingMentionsNotice, NOTE_MAX_CHARS_DEFAULT } from '@/lib/bitacora-format';
import { formatThousands } from '@/lib/chat-format';
import { BitacoraTextarea, type BitacoraTextareaHandle } from './bitacora-textarea';
import type { BitacoraController } from './use-bitacora';

/** Caja corta de respuesta a una nota raíz (sin tipo propio: hereda «Comentario»). */
export function ReplyComposer({
  note,
  controller,
  onDone,
}: {
  note: ProjectNote;
  controller: BitacoraController;
  /** Se cierra la caja; `published` indica si se publicó algo. */
  onDone: (published: boolean) => void;
}): React.ReactElement {
  const baseId = React.useId();
  const handle = React.useRef<BitacoraTextareaHandle>(null);
  const [text, setText] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mentionWarning, setMentionWarning] = React.useState<string | null>(null);
  const over = text.length - NOTE_MAX_CHARS_DEFAULT;

  React.useEffect(() => {
    handle.current?.focus();
  }, []);

  async function send(): Promise<void> {
    if (sending) return;
    const body = text.trim();
    if (body === '') {
      setError('Escribe la respuesta antes de publicarla.');
      handle.current?.focus();
      return;
    }
    setSending(true);
    setError(null);
    setMentionWarning(null);
    try {
      // La respuesta va al objeto de la nota (una nota de tarea vista desde la solicitud).
      const sent = handle.current?.mentionPeople(body) ?? [];
      const reply = await controller.publish(
        {
          body,
          parentId: note.id,
          mentionUserIds: sent.map((p) => p.id),
        },
        note.taskId ? { kind: 'task', id: note.taskId } : undefined,
      );
      const notice = missingMentionsNotice(sent, reply);
      if (notice) {
        setMentionWarning(notice);
        setText('');
        handle.current?.reset();
      } else onDone(true);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'No fue posible publicar la respuesta.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <BitacoraTextarea
        ref={handle}
        id={`${baseId}-respuesta`}
        ariaLabel={`Respuesta a la nota de ${note.author.name}`}
        value={text}
        onChange={(next) => {
          setText(next);
          if (error) setError(null);
        }}
        onSubmit={() => void send()}
        onCancel={() => onDone(false)}
        rows={2}
        invalid={Boolean(error)}
      />
      {over > 0 ? (
        <p className="text-meta text-muted-foreground">
          {`La respuesta supera los ${formatThousands(NOTE_MAX_CHARS_DEFAULT)} caracteres habituales. Si el límite vigente no lo permite, el servidor lo indicará al publicar.`}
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
        <Button type="button" size="sm" className="max-sm:min-h-11" loading={sending} onClick={() => void send()}>
          {sending ? 'Publicando…' : 'Responder'}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="max-sm:min-h-11" onClick={() => onDone(mentionWarning !== null)}>
          {mentionWarning ? 'Cerrar' : 'Cancelar'}
        </Button>
      </div>
    </div>
  );
}
