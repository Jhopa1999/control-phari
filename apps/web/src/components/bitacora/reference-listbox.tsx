import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { IdChip } from '@/components/id-chip';
import { StatusBadge } from '@/components/status-badge';
import { cn } from '@/lib/utils';

export interface ReferenceOption {
  /** Identificador único de la opción (el código). */
  id: string;
  code: string;
  title: string;
  kind: 'request' | 'task';
  status: string;
}

/** Sugerencias de `#` (solicitudes y tareas). Mismo patrón listbox que `MentionListbox`. */
export function ReferenceListbox({
  id,
  options,
  activeId,
  query,
  loading,
  onSelect,
  className,
}: {
  id: string;
  options: ReferenceOption[];
  activeId: string | null;
  query: string;
  loading: boolean;
  onSelect: (option: ReferenceOption) => void;
  className?: string;
}): React.ReactElement {
  const short = query.trim().length < 2;
  return (
    <div className={className ?? 'absolute inset-x-0 bottom-full z-20 mb-1'}>
      <div className="w-[min(28rem,100%)] rounded-xl bg-card shadow-card ring-1 ring-border max-sm:w-full">
        <p className="px-3 pt-2 text-xs font-semibold text-muted-foreground">Citar</p>
        <ul
          id={id}
          role="listbox"
          aria-label="Sugerencias para citar"
          className="max-h-60 overflow-y-auto p-1 max-sm:max-h-[40dvh]"
        >
          {options.length === 0 ? (
            <li
              role="option"
              aria-disabled="true"
              aria-selected="false"
              className="px-3 py-2 text-sm text-muted-foreground"
            >
              {short
                ? 'Escribe al menos 2 letras o parte del código.'
                : loading
                  ? 'Buscando…'
                  : `Nada coincide con «${query}».`}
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
                  <IdChip code={option.code} variant="full" copyable={false} />
                  <span className="min-w-0 flex-1 truncate text-sm">{option.title}</span>
                  <StatusBadge kind={option.kind} value={option.status} />
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
