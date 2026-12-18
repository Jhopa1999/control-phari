'use client';

import * as React from 'react';
import { Field } from '@/components/field';
import { Textarea } from '@/components/ui/textarea';
import { CLOSING_NOTE_MAX_CHARS } from '@/lib/bitacora-format';
import { formatThousands } from '@/lib/chat-format';
import { cn } from '@/lib/utils';

/**
 * Campo «Nota de cierre» al sacar una tarea de «Bloqueada». Opcional; obligatorio
 * cuando la API lo informa (`closingNoteRequired`). Queda en el periodo de
 * restricción de la Bitácora.
 */
export function ClosingNoteField({
  id,
  value,
  onChange,
  required,
  error,
  maxLength = CLOSING_NOTE_MAX_CHARS,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required: boolean;
  error?: string | null;
  maxLength?: number;
}): React.ReactElement {
  const counterId = `${id}-contador`;
  const showCounter = value.length >= maxLength * 0.8;
  return (
    <Field
      id={id}
      label={required ? 'Nota de cierre (obligatoria)' : 'Nota de cierre (opcional)'}
      required={required}
      error={error}
      help="Queda en la Bitácora al cerrar la restricción. Cuenta cómo se resolvió."
    >
      {(control) => (
        <div className="flex flex-col gap-1">
          <Textarea
            {...control}
            value={value}
            rows={3}
            maxLength={maxLength}
            aria-describedby={[control['aria-describedby'], showCounter ? counterId : undefined]
              .filter(Boolean)
              .join(' ') || undefined}
            onChange={(event) => onChange(event.target.value)}
          />
          {showCounter ? (
            <span
              id={counterId}
              className={cn('text-right text-meta tabular-nums', 'text-muted-foreground')}
            >
              {`${formatThousands(value.length)} / ${formatThousands(maxLength)}`}
            </span>
          ) : null}
        </div>
      )}
    </Field>
  );
}
