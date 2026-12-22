'use client';

import * as React from 'react';
import Link from 'next/link';
import { MailWarning } from 'lucide-react';
import { InlineNotice } from '@/components/inline-notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useActor } from '@/lib/actor-context';

/** Ruta de Solicitantes filtrada a los que no tienen correo. */
export const REQUESTERS_WITHOUT_EMAIL_HREF = '/administracion/solicitantes?sinCorreo=1';

/** La solicitud tiene solicitante del maestro y este no tiene correo (lo informa la API). */
export function isRequesterEmailMissing(request: {
  requesterId?: string | null;
  requesterHasEmail: boolean;
}): boolean {
  return Boolean(request.requesterId) && !request.requesterHasEmail;
}

/**
 * Marca «Falta el correo del solicitante» junto al nombre. Es texto visible, no
 * bloquea nada; solo quien puede editar solicitantes ve el enlace «Agregar correo».
 */
export function MissingEmailMark({ requesterName }: { requesterName: string }): React.ReactElement {
  const { allowedModules } = useActor();
  const canEdit = allowedModules.has('requesters');
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Badge variant="warning">
        <MailWarning aria-hidden="true" />
        Falta el correo del solicitante
      </Badge>
      {canEdit ? (
        <Link
          href={REQUESTERS_WITHOUT_EMAIL_HREF}
          aria-label={`Agregar correo de ${requesterName}`}
          className="rounded-sm text-meta text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Agregar correo
        </Link>
      ) : null}
    </span>
  );
}

/**
 * Aviso con título «Falta el correo del solicitante» (triage y formulario de
 * solicitud). Informativo: no bloquea ninguna acción. Con `onAddEmail` y permiso
 * para editar solicitantes ofrece «Agregar correo» sin salir de la pantalla.
 */
export function MissingEmailNotice({
  requesterName,
  body,
  onAddEmail,
}: {
  requesterName: string;
  body: string;
  onAddEmail?: () => void;
}): React.ReactElement {
  const { allowedModules } = useActor();
  const canEdit = allowedModules.has('requesters');
  return (
    <InlineNotice
      tone="warning"
      role="status"
      title="Falta el correo del solicitante"
      icon={MailWarning}
      action={
        canEdit && onAddEmail ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Agregar correo de ${requesterName}`}
            onClick={onAddEmail}
          >
            Agregar correo
          </Button>
        ) : undefined
      }
    >
      {body}
    </InlineNotice>
  );
}
