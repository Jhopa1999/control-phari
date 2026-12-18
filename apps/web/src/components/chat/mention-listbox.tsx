import * as React from 'react';
import { ChevronRight, Radio, Users } from 'lucide-react';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { cn } from '@/lib/utils';

export interface MentionOption {
  kind: 'persona' | 'canal' | 'aqui';
  id: string;
  label: string;
  description?: string;
}

/** Listado de sugerencias de menciones (patrón listbox de un combobox en el textarea). */
export function MentionListbox({
  id,
  options,
  activeId,
  query,
  onSelect,
  className,
}: {
  id: string;
  options: MentionOption[];
  activeId: string | null;
  query: string;
  onSelect: (option: MentionOption) => void;
  /** Coloca el listado; sin valor, el del chat (inset-x-3 md:inset-x-6). */
  className?: string;
}): React.ReactElement {
  return (
    <div className={className ?? 'absolute inset-x-3 bottom-full z-20 mb-1 md:inset-x-6'}>
      <div className="w-[min(24rem,100%)] rounded-xl bg-card shadow-card ring-1 ring-border">
        <p className="px-3 pt-2 text-xs font-semibold text-muted-foreground">Mencionar</p>
        <ul id={id} role="listbox" aria-label="Sugerencias de menciones" className="max-h-60 overflow-y-auto p-1">
          {options.length === 0 ? (
            <li
              role="option"
              aria-disabled="true"
              aria-selected="false"
              className="px-3 py-2 text-sm text-muted-foreground"
            >
              {`Nadie coincide con «${query}».`}
            </li>
          ) : (
            options.map((option) => {
              const active = option.id === activeId;
              return (
                <li
                  key={option.id}
                  id={`${id}-${option.id}`}
                  role="option"
                  aria-selected={active}
                  // El foco se queda en el textarea: no se roba con el clic.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelect(option)}
                  className={cn(
                    'flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 py-1 pointer-coarse:min-h-11',
                    active && 'bg-accent',
                  )}
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={cn('size-3 shrink-0', active ? 'text-foreground' : 'invisible')}
                  />
                  {option.kind === 'persona' ? (
                    <ChatAvatar kind="person" name={option.label} size="xs" />
                  ) : option.kind === 'canal' ? (
                    <Users aria-hidden="true" className="size-5 shrink-0 text-link" />
                  ) : (
                    <Radio aria-hidden="true" className="size-5 shrink-0 text-link" />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className={cn('truncate text-sm', option.kind !== 'persona' && 'font-mono')}>
                      {option.kind === 'persona' ? option.label : `@${option.label}`}
                    </span>
                    {option.description ? (
                      <span className="truncate text-meta text-muted-foreground">{option.description}</span>
                    ) : null}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
