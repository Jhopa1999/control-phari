'use client';

import * as React from 'react';
import { Loader2, WifiOff } from 'lucide-react';
import { useChat } from '@/components/chat/chat-provider';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';

/** Espera antes de mostrar «Reconectando…» para no parpadear. */
const SHOW_AFTER_MS = 3_000;

/**
 * Aviso de conexión en tiempo real (sección 9.4). Solo se monta en `/chat`.
 * `live` y `connecting` no muestran nada; «Reconectando…» aparece tras 3 s.
 */
export function ConnectionBanner({ className }: { className?: string }): React.ReactElement | null {
  const { connection, recovered, retryNow } = useChat();
  const [delayed, setDelayed] = React.useState(false);

  React.useEffect(() => {
    if (connection !== 'reconnecting') return;
    const timer = window.setTimeout(() => setDelayed(true), SHOW_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      setDelayed(false);
    };
  }, [connection]);

  if (connection === 'offline') {
    return (
      <InlineNotice tone="danger" role="alert" icon={WifiOff} className={className}>
        Sin conexión a internet. No puedes enviar mensajes hasta que vuelva.
      </InlineNotice>
    );
  }
  if (connection === 'polling') {
    return (
      <InlineNotice
        tone="warning"
        role="status"
        className={className}
        action={
          <Button type="button" variant="outline" size="sm" onClick={retryNow}>
            Reintentar ahora
          </Button>
        }
      >
        Sin conexión en tiempo real. Actualizamos cada 20 segundos.
      </InlineNotice>
    );
  }
  if (connection === 'reconnecting' && delayed) {
    return (
      <InlineNotice
        tone="warning"
        role="status"
        className={className}
        icon={false}
      >
        <span className="flex items-center gap-2">
          <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
          Reconectando… Los mensajes nuevos pueden tardar en aparecer.
        </span>
      </InlineNotice>
    );
  }
  if (connection === 'live' && recovered) {
    return (
      <InlineNotice tone="success" role="status" className={className}>
        Conexión restablecida.
      </InlineNotice>
    );
  }
  return null;
}
