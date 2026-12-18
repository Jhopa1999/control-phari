'use client';

import * as React from 'react';
import { MentionListbox, type MentionOption } from '@/components/chat/mention-listbox';
import { Textarea } from '@/components/ui/textarea';
import { ReferenceListbox, type ReferenceOption } from './reference-listbox';
import { listChatPeople } from '@/lib/chat';
import { mentionQueryAt, pickedMentionIds } from '@/lib/chat-format';
import { refQueryAt } from '@/lib/bitacora-format';
import { searchText } from '@/lib/code-search';
import { cn } from '@/lib/utils';

export interface BitacoraTextareaHandle {
  focus: () => void;
  /** Inserta `@` o `#` en el cursor y abre el listado correspondiente. */
  insertTrigger: (trigger: '@' | '#') => void;
  /** Ids de las personas elegidas cuyo `@Nombre` sigue en el texto. */
  mentionIds: (text: string) => string[];
  /** Personas elegidas cuyo `@Nombre` sigue en el texto (id y nombre). */
  mentionPeople: (text: string) => Array<{ id: string; label: string }>;
  /** Nombres de las personas elegidas (para pintar las menciones y avisar de las no elegidas). */
  pickedLabels: () => string[];
  reset: () => void;
}

const SUGGESTION_DELAY_MS = 200;
const MAX_OPTIONS = 12;

interface Props {
  id: string;
  /** Nombre accesible del campo (si no hay `Label` visible enlazada). */
  ariaLabel?: string;
  value: string;
  onChange: (text: string) => void;
  rows?: number;
  placeholder?: string;
  /** Ctrl+Enter o Cmd+Enter. */
  onSubmit?: () => void;
  /** Escape con el listado cerrado. */
  onCancel?: () => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  /** Personas ya mencionadas al editar. */
  initialMentions?: Array<{ id: string; label: string }>;
  /** Avisa cuando cambia la lista de personas elegidas. */
  onPickedChange?: (labels: string[]) => void;
  className?: string;
}

/**
 * Campo de texto de la bitácora con dos combobox: `@` (personas) y `#` (solicitudes
 * y tareas). Lo usan la nota nueva, la respuesta y la edición. El texto guarda el
 * `@Nombre` y el código completo; los ids de las menciones viajan aparte.
 */
export const BitacoraTextarea = React.forwardRef<BitacoraTextareaHandle, Props>(function BitacoraTextarea(
  {
    id,
    ariaLabel,
    value,
    onChange,
    rows = 3,
    placeholder,
    onSubmit,
    onCancel,
    invalid,
    describedBy,
    disabled,
    initialMentions,
    onPickedChange,
    className,
  },
  forwardedRef,
) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const mentionListId = `${id}-menciones`;
  const refListId = `${id}-citas`;
  const [caret, setCaret] = React.useState(0);
  const [picked, setPicked] = React.useState<Array<{ id: string; label: string }>>(initialMentions ?? []);
  const [closed, setClosed] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [people, setPeople] = React.useState<{ query: string; options: MentionOption[] } | null>(null);
  const [refs, setRefs] = React.useState<{ query: string; options: ReferenceOption[]; loading: boolean } | null>(null);

  const mention = closed ? null : mentionQueryAt(value, caret);
  const reference = closed || mention ? null : refQueryAt(value, caret);

  const pickedRef = React.useRef(picked);
  pickedRef.current = picked;
  React.useEffect(() => {
    onPickedChange?.(picked.map((p) => p.label));
  }, [picked, onPickedChange]);

  // Personas: búsqueda con espera corta; solo importa la última respuesta.
  const mentionQuery = mention?.query ?? null;
  React.useEffect(() => {
    if (mentionQuery === null) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void listChatPeople(mentionQuery)
        .then((list) => {
          if (cancelled) return;
          setPeople({
            query: mentionQuery,
            options: list.slice(0, MAX_OPTIONS).map((p) => ({ kind: 'persona', id: p.id, label: p.name })),
          });
        })
        .catch(() => {
          if (!cancelled) setPeople({ query: mentionQuery, options: [] });
        });
    }, SUGGESTION_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mentionQuery]);

  // Solicitudes y tareas: la búsqueda global del portal, con el alcance de quien escribe.
  const refQuery = reference?.query ?? null;
  React.useEffect(() => {
    if (refQuery === null) return;
    if (refQuery.trim().length < 2) {
      setRefs({ query: refQuery, options: [], loading: false });
      return;
    }
    const controller = new AbortController();
    setRefs((current) => ({ query: refQuery, options: current?.options ?? [], loading: true }));
    const timer = window.setTimeout(() => {
      void searchText(refQuery, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          const options: ReferenceOption[] =
            result.kind === 'ok'
              ? [
                  ...result.data.requests.map<ReferenceOption>((r) => ({
                    id: r.code,
                    code: r.code,
                    title: r.title,
                    kind: 'request',
                    status: r.requestStatus,
                  })),
                  ...result.data.tasks.map<ReferenceOption>((t) => ({
                    id: t.code,
                    code: t.code,
                    title: t.title,
                    kind: 'task',
                    status: t.status ?? t.requestStatus,
                  })),
                ].slice(0, MAX_OPTIONS)
              : [];
          setRefs({ query: refQuery, options, loading: false });
        })
        .catch(() => {
          if (!controller.signal.aborted) setRefs({ query: refQuery, options: [], loading: false });
        });
    }, SUGGESTION_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [refQuery]);

  const mentionOptions = mention && people && people.query === mention.query ? people.options : [];
  const refOptions = reference && refs && refs.query === reference.query ? refs.options : [];
  const refLoading = reference !== null && (!refs || refs.query !== reference.query || refs.loading);
  // Con espacios y sin coincidencias el texto ya no es una búsqueda (p. ej. tras elegir un nombre).
  const mentionDone =
    mention !== null && people?.query === mention.query && mentionOptions.length === 0 && /\s/.test(mention.query);
  const refDone =
    reference !== null && refs?.query === reference.query && !refs.loading && refOptions.length === 0 && /\s/.test(reference.query);
  const mentionOpen = mention !== null && !mentionDone;
  const refOpen = reference !== null && !refDone;
  const options: Array<{ id: string }> = mentionOpen ? mentionOptions : refOpen ? refOptions : [];
  const safeIndex = options.length === 0 ? 0 : Math.min(activeIndex, options.length - 1);
  const activeId = options.length > 0 ? options[safeIndex].id : null;
  const listId = mentionOpen ? mentionListId : refListId;
  const open = mentionOpen || refOpen;

  function update(next: string, nextCaret: number): void {
    onChange(next);
    setCaret(nextCaret);
    setActiveIndex(0);
    setClosed(false);
  }

  function focusAt(position: number): void {
    window.requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(position, position);
    });
  }

  function chooseMention(option: MentionOption): void {
    if (!mention) return;
    const insert = `@${option.label} `;
    const next = `${value.slice(0, mention.start)}${insert}${value.slice(caret)}`;
    const position = mention.start + insert.length;
    setPicked((current) => [...current.filter((p) => p.id !== option.id), { id: option.id, label: option.label }]);
    update(next, position);
    setClosed(true);
    focusAt(position);
  }

  function chooseReference(option: ReferenceOption): void {
    if (!reference) return;
    const insert = `${option.code} `;
    const next = `${value.slice(0, reference.start)}${insert}${value.slice(caret)}`;
    const position = reference.start + insert.length;
    update(next, position);
    setClosed(true);
    focusAt(position);
  }

  React.useImperativeHandle(forwardedRef, () => ({
    focus: () => ref.current?.focus(),
    insertTrigger: (trigger) => {
      const element = ref.current;
      const at = element ? element.selectionStart : value.length;
      const before = value.slice(0, at);
      const needsSpace = before.length > 0 && !/\s$/.test(before);
      const insert = `${needsSpace ? ' ' : ''}${trigger}`;
      const next = `${before}${insert}${value.slice(at)}`;
      const position = at + insert.length;
      update(next, position);
      focusAt(position);
    },
    mentionIds: (text) => pickedMentionIds(text, pickedRef.current),
    mentionPeople: (text) => pickedRef.current.filter((p) => text.includes(`@${p.label}`)),
    pickedLabels: () => pickedRef.current.map((p) => p.label),
    reset: () => setPicked([]),
  }));

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.nativeEvent.isComposing) return;
    if (open) {
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length > 0) {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((safeIndex + step + options.length) % options.length);
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        if (options.length > 0 && !(event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
          event.preventDefault();
          if (mentionOpen) chooseMention(mentionOptions[safeIndex]);
          else chooseReference(refOptions[safeIndex]);
          return;
        }
        if (event.key === 'Enter' && !(event.ctrlKey || event.metaKey)) {
          // Con el listado abierto y sin opciones, Enter no publica.
          return;
        }
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setClosed(true);
        return;
      }
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && onSubmit) {
      event.preventDefault();
      onSubmit();
      return;
    }
    if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <div className="relative min-w-0">
      {mentionOpen ? (
        <MentionListbox
          id={mentionListId}
          options={mentionOptions}
          activeId={activeId}
          query={mention?.query ?? ''}
          onSelect={chooseMention}
          className="absolute inset-x-0 bottom-full z-20 mb-1"
        />
      ) : null}
      {refOpen ? (
        <ReferenceListbox
          id={refListId}
          options={refOptions}
          activeId={activeId}
          query={reference?.query ?? ''}
          loading={refLoading}
          onSelect={chooseReference}
        />
      ) : null}
      <span role="status" aria-live="polite" className="sr-only">
        {open ? (options.length > 0 ? `${options.length} sugerencias` : 'Sin coincidencias') : ''}
      </span>
      <Textarea
        ref={ref}
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => update(event.target.value, event.target.selectionStart)}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
        onBlur={() => setClosed(true)}
        onFocus={() => setClosed(false)}
        aria-label={ariaLabel}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={activeId ? `${listId}-${activeId}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        rows={rows}
        className={cn('max-h-72 min-h-[4.5rem] resize-y', className)}
      />
    </div>
  );
});
