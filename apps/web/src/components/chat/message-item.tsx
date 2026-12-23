'use client';

import * as React from 'react';
import { AtSign, Ban, CheckCheck, CircleAlert, Clock, Info, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { MessageBody } from '@/components/chat/message-body';
import { MessageEditor } from '@/components/chat/message-editor';
import type { PendingMessage } from '@/components/chat/use-thread';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ChatMessage } from '@/lib/chat';
import { formatClock, pickedMentionIds } from '@/lib/chat-format';
import { personLabel } from '@/lib/chat-view';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const BUBBLE =
  // token-exception: porcentaje del ancho de la conversación
  'max-w-[85%] rounded-xl px-3 py-2 text-sm wrap-break-word sm:max-w-[75%] xl:max-w-xl forced-colors:border';

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Texto copiado');
  } catch {
    toast.error('No se pudo copiar el texto.');
  }
}

export interface MessageItemProps {
  message: ChatMessage;
  mine: boolean;
  myUserId: string | null;
  /** Primer mensaje del grupo: muestra autor (grupos y canales). */
  showAuthor: boolean;
  /** Hay avatar o hueco de avatar (grupos y canales, mensajes ajenos). */
  withAvatarSlot: boolean;
  showAvatar: boolean;
  isFirstInGroup: boolean;
  /** «Leído» bajo el último mensaje propio de un directo. */
  showRead: boolean;
  editing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (body: string, mentionIds: string[]) => Promise<void>;
  onRequestDelete: () => void;
  highlighted: boolean;
}

/** Un mensaje del hilo: burbuja propia o ajena, del sistema o eliminado. */
export function MessageItem(props: MessageItemProps): React.ReactElement {
  const { message: m, mine, myUserId } = props;
  const time = formatClock(m.createdAt);

  if (m.kind === 'SISTEMA') {
    return (
      <li id={`m-${m.id}`} tabIndex={-1} className="flex justify-center py-1 focus:outline-none">
        <p className="flex items-center gap-1.5 text-center text-meta text-muted-foreground">
          <Info aria-hidden="true" className="size-3.5 shrink-0" />
          {m.body}
          <time dateTime={m.createdAt} className="sr-only">
            {time}
          </time>
        </p>
      </li>
    );
  }

  const authorName = m.authorName ? personLabel(m.authorName, m.authorActive) : 'Alguien';
  const mentionsMe =
    !mine && m.mentions.some((mention) => mention.userId === myUserId && !m.deleted);
  const hasMenu = mine && !m.deleted;

  return (
    <li
      id={`m-${m.id}`}
      tabIndex={-1}
      className={cn(
        'group flex gap-2 focus:outline-none',
        mine ? 'justify-end' : 'justify-start',
        props.isFirstInGroup ? 'mt-3' : 'mt-0.5',
      )}
    >
      {!mine && props.withAvatarSlot ? (
        props.showAvatar ? (
          <ChatAvatar kind="person" name={m.authorName ?? '?'} size="sm" />
        ) : (
          <span aria-hidden="true" className="size-8 shrink-0" />
        )
      ) : null}
      <div className={cn('flex min-w-0 flex-col', mine ? 'items-end' : 'items-start', 'max-w-full')}>
        {props.showAuthor && !mine ? (
          <span className="mb-0.5 text-xs font-semibold text-foreground" aria-hidden="true">
            {authorName}
          </span>
        ) : null}
        <div className={cn('flex items-start gap-1', mine && 'flex-row-reverse')}>
          <div
            className={cn(
              BUBBLE,
              m.deleted
                ? 'border border-dashed border-border-strong bg-transparent'
                : mine
                  ? 'bg-primary-subtle text-foreground'
                  : 'bg-card text-card-foreground shadow-card',
              props.highlighted && 'ring-2 ring-primary',
              mentionsMe && 'ring-1 ring-primary',
            )}
          >
            <span className="sr-only">{mine ? 'Tú dices:' : `${authorName} dice:`}</span>
            {mentionsMe ? (
              <span className="mb-1 flex items-center gap-1 text-xs font-medium text-link">
                <AtSign aria-hidden="true" className="size-3" />
                Te mencionó
              </span>
            ) : null}
            {m.deleted ? (
              <p className="flex items-center gap-1.5 text-muted-foreground italic">
                <Ban aria-hidden="true" className="size-3.5 shrink-0" />
                Mensaje eliminado
              </p>
            ) : props.editing ? (
              <MessageEditor
                initial={m.body}
                onCancel={props.onCancelEdit}
                onSave={(body) =>
                  props.onSaveEdit(
                    body,
                    pickedMentionIds(
                      body,
                      m.mentions.filter((x) => x.kind === 'PERSONA').map((x) => ({ id: x.userId, label: x.name })),
                    ),
                  )
                }
              />
            ) : (
              <MessageBody body={m.body} mentions={m.mentions} myUserId={myUserId} mine={mine} />
            )}
            {!m.deleted && !props.editing ? (
              <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">
                <time dateTime={m.createdAt} title={formatDateTime(m.createdAt)}>
                  {time}
                </time>
                {m.editedAt ? (
                  <span title={`Editado ${formatDateTime(m.editedAt)}`}> · editado</span>
                ) : null}
              </p>
            ) : null}
          </div>
          {hasMenu && !props.editing ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Acciones del mensaje"
                  className="relative opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100 pointer-coarse:after:absolute pointer-coarse:after:-inset-2"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align={mine ? 'end' : 'start'}>
                <DropdownMenuItem onSelect={() => void copyText(m.body)}>Copiar texto</DropdownMenuItem>
                {m.canEdit ? <DropdownMenuItem onSelect={props.onStartEdit}>Editar</DropdownMenuItem> : null}
                {m.canDelete ? <DropdownMenuItem onSelect={props.onRequestDelete}>Eliminar</DropdownMenuItem> : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
        {props.showRead ? (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <CheckCheck aria-hidden="true" className="size-3.5" />
            Leído
          </p>
        ) : null}
      </div>
    </li>
  );
}

/** Mensaje propio aún sin confirmar: «Enviando…» o «No se envió.» con reintento. */
export function PendingItem({
  item,
  onRetry,
  onDiscard,
}: {
  item: PendingMessage;
  onRetry: () => void;
  onDiscard: () => void;
}): React.ReactElement {
  return (
    <li className="mt-3 flex justify-end">
      {/* token-exception: porcentaje del ancho de la conversación */}
      <div className="flex max-w-[85%] flex-col items-end sm:max-w-[75%] xl:max-w-xl">
        <div className="rounded-xl bg-primary-subtle px-3 py-2 text-sm text-foreground wrap-break-word whitespace-pre-wrap forced-colors:border">
          <span className="sr-only">Tú dices:</span>
          {item.body}
        </div>
        {item.state === 'sending' ? (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <Clock aria-hidden="true" className="size-3.5" />
            Enviando…
          </p>
        ) : (
          <p role="alert" className="mt-0.5 flex flex-wrap items-center justify-end gap-x-2 text-xs text-danger">
            <span className="flex items-center gap-1">
              <CircleAlert aria-hidden="true" className="size-3.5" />
              No se envió.
            </span>
            <Button type="button" variant="link" size="sm" onClick={onRetry} className="pointer-coarse:min-h-11 text-xs">
              Reintentar
            </Button>
            <Button type="button" variant="link" size="sm" onClick={onDiscard} className="pointer-coarse:min-h-11 text-xs">
              Descartar
            </Button>
          </p>
        )}
      </div>
    </li>
  );
}
