'use client';

import * as React from 'react';
import Link from 'next/link';
import { AtSign, Ban, CornerDownRight, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { IdChip } from '@/components/id-chip';
import { RichText } from '@/components/rich-text';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ProjectNote, RestrictionPeriod } from '@/lib/bitacora';
import { NOTE_TYPE_LABEL, notePeriodLabel } from '@/lib/bitacora-format';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { NoteEditor } from './note-editor';
import { NoteTypeBadge } from './note-type-badge';
import { NoteVersionsDialog } from './note-versions-dialog';
import { ReplyComposer } from './reply-composer';
import type { BitacoraController } from './use-bitacora';

/** Qué necesita una nota de su entorno (todo lo decide el panel; nada se deduce aquí). */
export interface NoteContext {
  controller: BitacoraController;
  myUserId: string | null;
  myName: string | null;
  /** En la solicitud con alcance «Proyecto y tareas»: muestra de qué tarea es cada nota. */
  showObjectContext: boolean;
  taskTitles: ReadonlyMap<string, string | null>;
  periodsById: ReadonlyMap<string, RestrictionPeriod>;
  writeBlockedReason: string | null;
  highlightedId: string | null;
  taskLink: (taskId: string) => string;
  /** Enlace a la bitácora del objeto que cita (nota «Mencionada desde»). */
  originLink: (note: ProjectNote) => string | null;
}

const REPLIES_COLLAPSE_AT = 3;

function shortDateTime(iso: string): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Ancla `id="n-…"` para enlaces y resaltado. */
export function noteDomId(id: string): string {
  return `n-${id}`;
}

function deletedLabel(note: ProjectNote, myName: string | null): string {
  const who = note.deletedByName && note.deletedByName === myName ? 'ti' : (note.deletedByName ?? 'alguien');
  return `Nota eliminada por ${who} el ${formatDateTime(note.deletedAt)}`;
}

function ActionsMenu({
  note,
  onEdit,
  onDelete,
}: {
  note: ProjectNote;
  onEdit: () => void;
  onDelete: () => void;
}): React.ReactElement | null {
  if (!note.canEdit && !note.canDelete) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Acciones de la nota"
          className="relative pointer-coarse:size-11"
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {note.canEdit ? <DropdownMenuItem onSelect={onEdit}>Editar</DropdownMenuItem> : null}
        {note.canDelete ? (
          <DropdownMenuItem onSelect={onDelete} className="text-danger focus:text-danger">
            Eliminar
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Nota eliminada: solo queda el aviso. */
function DeletedNote({ note, ctx, reply }: { note: ProjectNote; ctx: NoteContext; reply?: boolean }): React.ReactElement {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-xl border border-dashed border-border-strong bg-transparent px-3 py-2 text-sm italic text-muted-foreground',
        reply && 'rounded-lg',
      )}
    >
      <Ban aria-hidden="true" className="size-4 shrink-0" />
      <span>{deletedLabel(note, ctx.myName)}</span>
    </div>
  );
}

/** Cuerpo de una nota o de una respuesta: texto, edición, versiones y eliminación. */
function useNoteState(note: ProjectNote, ctx: NoteContext) {
  // editBaseline guarda la fecha de edición con la que se abrió el editor: si cambia, otra persona la editó mientras tanto.
  const [editBaseline, setEditBaseline] = React.useState<{ at: string | null } | null>(null);
  const [versionsOpen, setVersionsOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const editing = editBaseline !== null;
  const changed = editBaseline !== null && note.editedAt !== editBaseline.at;
  const setEditing = (value: boolean): void => setEditBaseline(value ? { at: note.editedAt } : null);

  async function confirmDelete(): Promise<void> {
    try {
      await ctx.controller.remove(note.id);
      ctx.controller.announce('Nota eliminada.');
      window.setTimeout(() => document.getElementById(noteDomId(note.id))?.focus(), 0);
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : 'No fue posible eliminar la nota.');
    }
  }

  return { editing, setEditing, versionsOpen, setVersionsOpen, deleteOpen, setDeleteOpen, changed, confirmDelete };
}

function NoteText({ note, ctx }: { note: ProjectNote; ctx: NoteContext }): React.ReactElement {
  const labels = React.useMemo(() => note.mentions.map((m) => `@${m.name}`), [note.mentions]);
  const mineMention = note.mentions.find((m) => m.id === ctx.myUserId);
  return (
    <RichText
      body={note.body ?? ''}
      mentionLabels={labels}
      myLabel={mineMention ? `@${mineMention.name}` : null}
      surface="plain"
      className="max-w-prose text-sm wrap-break-word"
    />
  );
}

function ReplyRow({ reply, ctx }: { reply: ProjectNote; ctx: NoteContext }): React.ReactElement {
  const s = useNoteState(reply, ctx);
  const highlighted = ctx.highlightedId === reply.id;
  return (
    <li
      id={noteDomId(reply.id)}
      tabIndex={-1}
      className={cn(
        'flex flex-col gap-1 rounded-md focus-visible:outline-offset-[-2px]',
        highlighted && 'ring-2 ring-primary forced-colors:outline-2',
      )}
    >
      {reply.deleted ? (
        <DeletedNote note={reply} ctx={ctx} reply />
      ) : (
        <>
          <span className="sr-only">{`${reply.author.name}, ${shortDateTime(reply.createdAt)}:`}</span>
          <div className="flex items-center gap-2">
            <ChatAvatar kind="person" name={reply.author.name} size="xs" />
            <span className="text-sm font-semibold">{reply.author.name}</span>
            <time dateTime={reply.createdAt} title={formatDateTime(reply.createdAt)} className="text-meta text-muted-foreground">
              {shortDateTime(reply.createdAt)}
            </time>
            {reply.edited ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                aria-label="Nota editada, ver versiones"
                className="text-meta"
                onClick={() => s.setVersionsOpen(true)}
              >
                · editada
              </Button>
            ) : null}
            <span className="ml-auto">
              <ActionsMenu note={reply} onEdit={() => s.setEditing(true)} onDelete={() => s.setDeleteOpen(true)} />
            </span>
          </div>
          {s.editing ? (
            <NoteEditor
              note={reply}
              controller={ctx.controller}
              changedWhileEditing={s.changed}
              onClose={() => s.setEditing(false)}
            />
          ) : (
            <NoteText note={reply} ctx={ctx} />
          )}
        </>
      )}
      {reply.edited && !reply.deleted ? (
        <NoteVersionsDialog note={reply} open={s.versionsOpen} onOpenChange={s.setVersionsOpen} />
      ) : null}
      <ConfirmDialog
        open={s.deleteOpen}
        onOpenChange={s.setDeleteOpen}
        tone="danger"
        title="¿Eliminar esta nota?"
        description={`Quedará el aviso «Nota eliminada por ${ctx.myName ?? 'ti'} el ${formatDateTime(new Date().toISOString())}» y el texto dejará de mostrarse. La acción queda en la auditoría.`}
        confirmLabel="Eliminar nota"
        onConfirm={s.confirmDelete}
      />
    </li>
  );
}

/**
 * Nota raíz con sus respuestas. Una nota de otro objeto que cita este se pinta
 * como «Mencionada desde…» (borde discontinuo, sin respuestas ni menú).
 */
export function NoteItem({
  note,
  viaReference,
  ctx,
}: {
  note: ProjectNote;
  viaReference: boolean;
  ctx: NoteContext;
}): React.ReactElement {
  const s = useNoteState(note, ctx);
  const replyButton = React.useRef<HTMLButtonElement>(null);
  const [replying, setReplying] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const highlighted = ctx.highlightedId === note.id;
  const period = note.restrictionPeriodId ? ctx.periodsById.get(note.restrictionPeriodId) : undefined;
  const mentionsMe = ctx.myUserId !== null && note.author.id !== ctx.myUserId && note.mentions.some((m) => m.id === ctx.myUserId);
  const hiddenReplies =
    note.replies.length > REPLIES_COLLAPSE_AT && !expanded ? note.replies.length - 2 : 0;
  const visibleReplies = hiddenReplies > 0 ? note.replies.slice(-2) : note.replies;
  const canReply = note.canReply && ctx.writeBlockedReason === null && !viaReference && !note.deleted;

  if (note.deleted) {
    return (
      <li id={noteDomId(note.id)} tabIndex={-1} className="flex flex-col gap-2 focus-visible:outline-offset-[-2px]">
        <DeletedNote note={note} ctx={ctx} />
        {note.replies.length > 0 ? (
          <ol className="ml-6 flex flex-col gap-3 border-l-2 border-border pl-3 max-sm:ml-3">
            {note.replies.map((reply) => (
              <ReplyRow key={reply.id} reply={reply} ctx={ctx} />
            ))}
          </ol>
        ) : null}
      </li>
    );
  }

  const origin = note.taskCode ?? note.requestCode;
  const originHref = viaReference ? ctx.originLink(note) : null;
  const taskTitle = note.taskId ? ctx.taskTitles.get(note.taskId) : null;

  return (
    <li
      id={noteDomId(note.id)}
      tabIndex={-1}
      className={cn(
        'flex flex-col gap-2 rounded-xl p-4 shadow-sm forced-colors:border focus-visible:outline-offset-[-2px]',
        viaReference
          ? 'border border-dashed border-border-strong bg-transparent shadow-none'
          : 'bg-card',
        note.type === 'RESTRICCION' && !viaReference && 'border-l-4 border-danger forced-colors:border-4',
        mentionsMe && 'ring-1 ring-primary',
        highlighted && 'ring-2 ring-primary forced-colors:outline-2',
      )}
    >
      {viaReference ? (
        <p className="flex flex-wrap items-center gap-1.5 text-meta text-muted-foreground">
          <CornerDownRight aria-hidden="true" className="size-3.5" />
          Mencionada desde
          <IdChip code={origin} variant="full" copyable={false} />
          {originHref ? (
            <Link href={originHref} className="text-link underline underline-offset-2">
              Abrir nota
            </Link>
          ) : null}
        </p>
      ) : null}
      {mentionsMe ? (
        <p className="flex items-center gap-1 text-xs font-medium text-link">
          <AtSign aria-hidden="true" className="size-3.5" />
          Te mencionó
        </p>
      ) : null}
      <span className="sr-only">{`${note.author.name}, ${NOTE_TYPE_LABEL[note.type]}, ${formatDateTime(note.createdAt)}:`}</span>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <ChatAvatar kind="person" name={note.author.name} size="sm" />
        <span className="font-semibold">{note.author.name}</span>
        <NoteTypeBadge type={note.type} />
        <span className="ml-auto flex items-center gap-1 text-meta text-muted-foreground max-sm:ml-0 max-sm:basis-full max-sm:pl-10">
          <time dateTime={note.createdAt} title={formatDateTime(note.createdAt)} className="tabular-nums">
            {formatDateTime(note.createdAt)}
          </time>
          {note.edited ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              aria-label="Nota editada, ver versiones"
              className="text-meta pointer-coarse:min-h-11"
              onClick={() => s.setVersionsOpen(true)}
            >
              · editada
            </Button>
          ) : null}
        </span>
      </div>

      {ctx.showObjectContext && note.taskId && !viaReference ? (
        <p className="flex flex-wrap items-center gap-1.5 text-meta text-muted-foreground">
          {note.taskDeleted || !note.taskCode ? (
            <>
              {`En la tarea ${note.taskCode ?? ''} (eliminada del plan)`}
            </>
          ) : (
            <>
              En la tarea
              <IdChip code={note.taskCode} variant="full" copyable={false} />
              <Link href={ctx.taskLink(note.taskId)} className="min-w-0 truncate text-link underline-offset-2 hover:underline">
                {taskTitle ?? 'Abrir la tarea'}
              </Link>
            </>
          )}
        </p>
      ) : null}

      {period ? <p className="text-meta text-muted-foreground">{notePeriodLabel(period)}</p> : null}

      {s.editing ? (
        <NoteEditor
          note={note}
          controller={ctx.controller}
          changedWhileEditing={s.changed}
          onClose={() => s.setEditing(false)}
        />
      ) : (
        <NoteText note={note} ctx={ctx} />
      )}

      {!viaReference ? (
        <div className="flex items-center gap-2">
          {canReply ? (
            <Button
              ref={replyButton}
              type="button"
              variant="ghost"
              size="sm"
              className="pointer-coarse:min-h-11"
              aria-expanded={replying}
              onClick={() => setReplying((value) => !value)}
            >
              {note.replies.length > 0 ? `Responder (${note.replies.length})` : 'Responder'}
            </Button>
          ) : null}
          <span className="ml-auto">
            <ActionsMenu note={note} onEdit={() => s.setEditing(true)} onDelete={() => s.setDeleteOpen(true)} />
          </span>
        </div>
      ) : null}

      {!viaReference && note.replies.length > 0 ? (
        <ol className="ml-6 flex flex-col gap-3 border-l-2 border-border pl-3 max-sm:ml-3">
          {hiddenReplies > 0 ? (
            <li>
              <Button
                type="button"
                variant="link"
                size="sm"
                aria-expanded={expanded}
                className="pointer-coarse:min-h-11"
                onClick={() => setExpanded(true)}
              >
                {`Ver las ${hiddenReplies} respuestas anteriores`}
              </Button>
            </li>
          ) : null}
          {visibleReplies.map((reply) => (
            <ReplyRow key={reply.id} reply={reply} ctx={ctx} />
          ))}
        </ol>
      ) : null}

      {replying && canReply ? (
        <ReplyComposer
          note={note}
          controller={ctx.controller}
          onDone={(published) => {
            setReplying(false);
            if (published) window.setTimeout(() => replyButton.current?.focus(), 0);
          }}
        />
      ) : null}

      {note.edited ? <NoteVersionsDialog note={note} open={s.versionsOpen} onOpenChange={s.setVersionsOpen} /> : null}
      <ConfirmDialog
        open={s.deleteOpen}
        onOpenChange={s.setDeleteOpen}
        tone="danger"
        title="¿Eliminar esta nota?"
        description={`Quedará el aviso «Nota eliminada por ${ctx.myName ?? 'ti'} el ${formatDateTime(new Date().toISOString())}» y el texto dejará de mostrarse. La acción queda en la auditoría.${
          note.replies.length > 0 ? ' Las respuestas se conservan.' : ''
        }`}
        confirmLabel="Eliminar nota"
        onConfirm={s.confirmDelete}
      />
    </li>
  );
}
