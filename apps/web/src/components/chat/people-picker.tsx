'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listChatPeople, type ChatPerson } from '@/lib/chat';

const DEBOUNCE_MS = 250;

type Status = 'loading' | 'ready' | 'error';

/**
 * Selector de personas: búsqueda con retardo a `GET /chat/people` y selección
 * única (radio) o múltiple (casilla). Solo muestra el nombre.
 */
export function PeoplePicker({
  idPrefix,
  label,
  mode,
  value,
  onChange,
  excludeIds = [],
  max,
  invalid = false,
  describedBy,
}: {
  idPrefix: string;
  label: string;
  mode: 'single' | 'multiple';
  value: string[];
  onChange: (ids: string[]) => void;
  excludeIds?: string[];
  max?: number;
  invalid?: boolean;
  describedBy?: string;
}): React.ReactElement {
  const [query, setQuery] = React.useState('');
  const [people, setPeople] = React.useState<ChatPerson[]>([]);
  const [status, setStatus] = React.useState<Status>('loading');
  const [attempt, setAttempt] = React.useState(0);
  const [known, setKnown] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setStatus('loading');
      listChatPeople(query)
        .then((data) => {
          if (cancelled) return;
          setKnown((current) => ({ ...current, ...Object.fromEntries(data.map((p) => [p.id, p.name])) }));
          setPeople(data);
          setStatus('ready');
        })
        .catch(() => {
          if (!cancelled) setStatus('error');
        });
    }, query === '' && attempt === 0 ? 0 : DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, attempt]);

  const visible = people.filter((p) => !excludeIds.includes(p.id));
  const atMax = mode === 'multiple' && max !== undefined && value.length >= max;

  function toggle(id: string): void {
    if (mode === 'single') {
      onChange([id]);
      return;
    }
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  }

  return (
    <div className="flex flex-col gap-2">
      <p id={`${idPrefix}-label`} className="text-sm font-medium">
        {label}
      </p>
      {mode === 'multiple' && value.length > 0 ? (
        <ul aria-label="Personas elegidas" className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const name = known[id] ?? 'Persona';
            return (
              <li
                key={id}
                className="flex items-center gap-1 rounded-full bg-primary-subtle py-1 pr-1 pl-2.5 text-sm text-link"
              >
                {name}
                <button
                  type="button"
                  aria-label={`Quitar a ${name} de la selección`}
                  onClick={() => onChange(value.filter((v) => v !== id))}
                  className="flex size-5 items-center justify-center rounded-full hover:bg-card/70 focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-8"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Input
        type="search"
        aria-label="Buscar persona"
        placeholder="Buscar persona"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      />
      <div aria-live="polite" className="text-meta text-muted-foreground">
        {status === 'loading' ? 'Buscando…' : null}
      </div>
      {status === 'error' ? (
        <InlineNotice
          tone="danger"
          role="alert"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              Reintentar
            </Button>
          }
        >
          No fue posible buscar personas.
        </InlineNotice>
      ) : null}
      {status === 'ready' && visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {query.trim() === '' ? 'No hay personas disponibles.' : `No se encontró a nadie con «${query.trim()}».`}
        </p>
      ) : null}
      {visible.length > 0 ? (
        <ul
          aria-labelledby={`${idPrefix}-label`}
          className="max-h-64 overflow-y-auto rounded-md border border-border-strong"
        >
          {visible.map((person) => {
            const checked = value.includes(person.id);
            const inputId = `${idPrefix}-${person.id}`;
            return (
              <li key={person.id}>
                <label
                  htmlFor={inputId}
                  className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ring pointer-coarse:min-h-14 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
                >
                  <input
                    id={inputId}
                    type={mode === 'single' ? 'radio' : 'checkbox'}
                    name={`${idPrefix}-persona`}
                    checked={checked}
                    disabled={!checked && atMax}
                    onChange={() => toggle(person.id)}
                    className="size-4 accent-primary"
                  />
                  <ChatAvatar kind="person" name={person.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-sm">{person.name}</span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : null}
      {query.trim() === '' && status === 'ready' ? (
        <p className="text-meta text-muted-foreground">Escribe para buscar a otras personas.</p>
      ) : null}
    </div>
  );
}
