'use client';

import * as React from 'react';
import { Check, Minus } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { ClosureRequirement } from '@/lib/api-client';

export interface ExclusionesBaseListProps {
  /** Documentos base activos. */
  baseRequirements: readonly ClosureRequirement[];
  processId: string;
  processName: string;
  canEdit: boolean;
  /** Requisito con un cambio en curso. */
  busyId: string | null;
  onToggle: (requirement: ClosureRequirement, required: boolean) => void;
}

/**
 * Documentos base de un proceso: con permiso, un interruptor «Se exige» por
 * documento; sin él, solo el estado en texto e icono. Un base solo deja de
 * pedirse a un proyecto si todos sus procesos lo excluyen (lo decide la API).
 */
export function ExclusionesBaseList({
  baseRequirements,
  processId,
  processName,
  canEdit,
  busyId,
  onToggle,
}: ExclusionesBaseListProps): React.ReactElement {
  const headingId = React.useId();
  return (
    <div className="flex flex-col gap-2">
      <h3 id={headingId} className="text-sm font-semibold">
        Documentos base en este proceso
      </h3>
      {canEdit ? (
        <p className="text-meta text-muted-foreground">
          {`Apaga un documento si ${processName} no debe entregarlo. Un proyecto lo deja de pedir solo si todos los procesos que participan en él lo excluyen.`}
        </p>
      ) : null}
      {baseRequirements.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay documentos base activos.</p>
      ) : (
        <ul aria-labelledby={headingId} className="flex flex-col gap-1">
          {baseRequirements.map((requirement) => {
            const required = !requirement.excludedProcessIds.includes(processId);
            const busy = busyId === requirement.id;
            const switchId = `excl-${processId}-${requirement.id}`;
            const stateText = required ? 'Se exige' : `No se exige en ${processName}`;
            return (
              <li key={requirement.id} className="flex min-h-9 flex-wrap items-center gap-3 pointer-coarse:min-h-11">
                {canEdit ? (
                  <>
                    <Switch
                      id={switchId}
                      checked={required}
                      disabled={busy}
                      aria-busy={busy || undefined}
                      aria-label={`${requirement.name}: se exige en ${processName}`}
                      onCheckedChange={(next) => onToggle(requirement, next)}
                    />
                    <Label htmlFor={switchId} className="font-medium">
                      {requirement.name}
                    </Label>
                  </>
                ) : (
                  <>
                    {required ? (
                      <Check aria-hidden="true" className="size-4 text-success" />
                    ) : (
                      <Minus aria-hidden="true" className="size-4 text-muted-foreground" />
                    )}
                    <span className="font-medium">{requirement.name}</span>
                  </>
                )}
                <span className="text-meta text-muted-foreground">{stateText}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
