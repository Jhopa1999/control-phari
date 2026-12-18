'use client';

import * as React from 'react';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useMediaQuery } from '@/lib/use-media-query';

/**
 * Editor en línea de un mensaje propio. Enter guarda (puntero fino), Mayús+Enter
 * agrega una línea y Escape cancela. Los errores de la API se muestran tal cual.
 */
export function MessageEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (body: string) => Promise<void>;
  onCancel: () => void;
}): React.ReactElement {
  const [value, setValue] = React.useState(initial);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const coarse = useMediaQuery('(pointer: coarse)');
  const unchanged = value.trim() === '' || value === initial;

  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
  }, []);

  async function save(): Promise<void> {
    if (unchanged || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible guardar el mensaje.');
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <Textarea
        ref={ref}
        aria-label="Editar mensaje"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
          } else if (event.key === 'Enter' && !event.shiftKey && !coarse && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void save();
          }
        }}
        className="min-h-11 resize-none"
      />
      {error ? (
        <InlineNotice tone="danger" role="alert">
          {error}
        </InlineNotice>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={() => void save()} aria-disabled={unchanged || busy} loading={busy} className="pointer-coarse:min-h-11">
          Guardar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel} className="pointer-coarse:min-h-11">
          Cancelar
        </Button>
      </div>
    </div>
  );
}
