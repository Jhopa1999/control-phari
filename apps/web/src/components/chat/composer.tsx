'use client';

import * as React from 'react';
import { SendHorizontal } from 'lucide-react';
import { useChat } from '@/components/chat/chat-provider';
import { MentionListbox, type MentionOption } from '@/components/chat/mention-listbox';
import type { SendFailure } from '@/components/chat/use-thread';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { ChatConversationDetail } from '@/lib/chat';
import {
  formatThousands,
  mentionQueryAt,
  normalizeSearch,
  pickedMentionIds,
} from '@/lib/chat-format';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';

const MAX_OPTIONS = 12;

export interface ComposerProps {
  detail: ChatConversationDetail;
  onSend: (body: string, mentionIds: string[]) => Promise<void>;
  failure: SendFailure | null;
  /** Foco en el campo al montar (escritorio). */
  focusOnMount: boolean;
}

/**
 * Compositor del hilo: texto plano, menciones con patrón combobox, borrador por
 * conversación en memoria, envío optimista y foco que se queda en el campo.
 */
export function Composer({ detail, onSend, failure, focusOnMount }: ComposerProps): React.ReactElement {
  const { userId, connection, getDraft, setDraft } = useChat();
  const coarse = useMediaQuery('(pointer: coarse)');
  const wide = useMediaQuery('(min-width: 768px)');
  const baseId = React.useId();
  const listId = `${baseId}-menciones`;
  const helpId = `${baseId}-ayuda`;
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState(() => getDraft(detail.id));
  const [caret, setCaret] = React.useState(0);
  const [picked, setPicked] = React.useState<Array<{ id: string; label: string }>>([]);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [mentionClosed, setMentionClosed] = React.useState(false);
  const maxLength = detail.limits.maxMessageLength;
  const offline = connection === 'offline';

  React.useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);

  const trimmed = text.trim();
  const over = text.length - maxLength;
  const disabled = trimmed === '' || over > 0 || offline;

  const mention = mentionClosed ? null : mentionQueryAt(text, caret);
  const options = React.useMemo<MentionOption[]>(() => {
    if (!mention) return [];
    const needle = normalizeSearch(mention.query);
    const out: MentionOption[] = [];
    if (detail.type !== 'DIRECTO') {
      if (detail.permissions.canMentionChannel && 'canal'.startsWith(needle)) {
        out.push({ kind: 'canal', id: 'canal', label: 'canal', description: `Avisar a los ${detail.memberCount} miembros` });
      }
      if ('aqui'.startsWith(needle)) {
        out.push({ kind: 'aqui', id: 'aqui', label: 'aqui', description: 'Avisar a quienes tienen el chat abierto' });
      }
    }
    const people = detail.members
      .filter((m) => m.active && m.id !== userId && normalizeSearch(m.name).includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
      .map<MentionOption>((m) => ({ kind: 'persona', id: m.id, label: m.name }));
    return [...out, ...people].slice(0, MAX_OPTIONS);
  }, [mention, detail.type, detail.memberCount, detail.members, detail.permissions.canMentionChannel, userId]);

  const open = mention !== null && (options.length > 0 || mention.query.length > 0);
  const safeIndex = options.length === 0 ? 0 : Math.min(activeIndex, options.length - 1);
  const activeOption = open && options.length > 0 ? options[safeIndex] : null;

  function update(next: string, nextCaret: number): void {
    setText(next);
    setCaret(nextCaret);
    setDraft(detail.id, next);
    setActiveIndex(0);
    setMentionClosed(false);
  }

  function choose(option: MentionOption): void {
    if (!mention) return;
    const insert = option.kind === 'persona' ? `@${option.label} ` : `@${option.label} `;
    const next = `${text.slice(0, mention.start)}${insert}${text.slice(caret)}`;
    const position = mention.start + insert.length;
    if (option.kind === 'persona') {
      setPicked((current) => [...current.filter((p) => p.id !== option.id), { id: option.id, label: option.label }]);
    }
    update(next, position);
    window.requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(position, position);
    });
  }

  async function send(): Promise<void> {
    if (disabled) return;
    const body = trimmed;
    const ids = pickedMentionIds(body, picked);
    setText('');
    setPicked([]);
    setCaret(0);
    setDraft(detail.id, '');
    ref.current?.focus();
    await onSend(body, ids);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.nativeEvent.isComposing) return;
    if (open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (options.length === 0) return;
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((safeIndex + step + options.length) % options.length);
        return;
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && activeOption) {
        event.preventDefault();
        choose(activeOption);
        return;
      }
      if (event.key === 'Enter') {
        // Con el listado abierto, Enter no envía.
        event.preventDefault();
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setMentionClosed(true);
        return;
      }
    }
    if (event.key === 'Enter' && !event.shiftKey && !coarse) {
      event.preventDefault();
      void send();
    }
  }

  const name = detail.name;
  const rateLimited = failure?.status === 429;
  const fieldError = failure && failure.status === 400 ? failure.message : null;
  const showCounter = text.length > maxLength * 0.8;

  return (
    <div className="relative border-t border-border/60 bg-card px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-6">
      {open ? (
        <MentionListbox
          id={listId}
          options={options}
          activeId={activeOption?.id ?? null}
          query={mention?.query ?? ''}
          onSelect={choose}
        />
      ) : null}
      <span role="status" aria-live="polite" className="sr-only">
        {open ? (options.length > 0 ? `${options.length} sugerencias` : 'Sin coincidencias') : ''}
      </span>
      {rateLimited ? (
        <InlineNotice tone="warning" role="alert" className="mb-2">
          Estás enviando demasiado rápido. Espera unos segundos.
        </InlineNotice>
      ) : null}
      <div className="flex items-end gap-2">
        <Textarea
          ref={ref}
          value={text}
          onChange={(event) => update(event.target.value, event.target.selectionStart)}
          onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
          onBlur={() => setMentionClosed(true)}
          aria-label={`Mensaje para ${name}`}
          placeholder="Escribe un mensaje…"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? `${listId}-${activeOption.id}` : undefined}
          aria-describedby={wide && !coarse ? helpId : undefined}
          aria-invalid={over > 0 || undefined}
          rows={1}
          className="max-h-36 min-h-11 resize-none"
        />
        <Button
          type="button"
          size="icon"
          aria-label="Enviar mensaje"
          aria-disabled={disabled}
          onClick={() => void send()}
          className="size-11 shrink-0"
        >
          <SendHorizontal aria-hidden="true" />
        </Button>
      </div>
      {wide && !coarse ? (
        <p id={helpId} className="mt-1 text-xs text-muted-foreground">
          Enter envía, Mayús+Enter agrega una línea. Usa @ para mencionar.
        </p>
      ) : null}
      {showCounter ? (
        <p
          className={cn('mt-1 text-right text-xs tabular-nums', over > 0 ? 'text-danger' : 'text-muted-foreground')}
        >
          {formatThousands(text.length)} / {formatThousands(maxLength)}
        </p>
      ) : null}
      {over > 0 ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {`El mensaje supera el límite de ${formatThousands(maxLength)} caracteres por ${formatThousands(over)}.`}
        </p>
      ) : null}
      {fieldError ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {fieldError}
        </p>
      ) : null}
    </div>
  );
}
