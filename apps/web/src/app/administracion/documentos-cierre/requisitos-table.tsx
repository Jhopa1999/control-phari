'use client';

import * as React from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import { DataCardList } from '@/components/data-card-list';
import { RowActions, RowActionsCell, type RowAction } from '@/components/row-actions';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ClosureRequirement } from '@/lib/api-client';
import { countLabel } from '@/lib/closure-requirements-format';
import { cn } from '@/lib/utils';

export interface RequisitosTableProps {
  /** Requisitos en el orden en que se muestran. */
  requirements: readonly ClosureRequirement[];
  canEdit: boolean;
  /** Para los nombres accesibles y el rótulo de la tabla: «base» o el nombre del proceso. */
  scopeLabel: string;
  /** Muestra «Excluido en» (solo en la sección base). */
  showExclusions?: boolean;
  /** Nombre de cada proceso por id, para listar dónde está excluido un base. */
  processNames?: ReadonlyMap<string, string>;
  /** Requisito con una acción en curso. */
  busyId: string | null;
  onEdit: (requirement: ClosureRequirement) => void;
  onMove: (requirement: ClosureRequirement, direction: 'up' | 'down') => void;
  onToggleActive: (requirement: ClosureRequirement) => void;
  onOpenGuide: (requirement: ClosureRequirement) => void;
}

/** Id DOM de un botón de orden, para devolverle el foco tras mover la fila. */
export function moveButtonId(requirementId: string, direction: 'up' | 'down'): string {
  return `requisito-${requirementId}-${direction}`;
}

function GuideLink({
  requirement,
  onOpen,
}: {
  requirement: ClosureRequirement;
  onOpen: (requirement: ClosureRequirement) => void;
}): React.ReactElement {
  if (!requirement.hasGuide) {
    return <span className="text-muted-foreground">Sin guía</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(requirement)}
      className="inline-flex max-w-full items-start gap-1 rounded-sm text-left text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Download aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span className="break-all">{requirement.guideFileName ?? 'Descargar guía'}</span>
      <span className="sr-only">{` (guía de ${requirement.name})`}</span>
    </button>
  );
}

/**
 * Tabla de requisitos de cierre (sección base y cada proceso). En escritorio es
 * una tabla; en móvil, una tarjeta por requisito. Sin `canEdit` no se dibuja
 * ninguna acción de escritura.
 */
export function RequisitosTable({
  requirements,
  canEdit,
  scopeLabel,
  showExclusions = false,
  processNames,
  busyId,
  onEdit,
  onMove,
  onToggleActive,
  onOpenGuide,
}: RequisitosTableProps): React.ReactElement {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  function excludedNames(requirement: ClosureRequirement): string[] {
    return requirement.excludedProcessIds.map((id) => processNames?.get(id) ?? 'Proceso');
  }

  function actionsFor(requirement: ClosureRequirement): RowAction[] {
    const busy = busyId === requirement.id;
    return [
      { key: 'edit', label: 'Editar', onSelect: () => onEdit(requirement), placement: 'inline', disabled: busy },
      {
        key: 'toggle',
        label: requirement.active ? 'Desactivar' : 'Activar',
        onSelect: () => onToggleActive(requirement),
        placement: 'menu',
        disabled: busy,
      },
    ];
  }

  function mobileActions(requirement: ClosureRequirement, index: number): RowAction[] {
    const busy = busyId === requirement.id;
    const actions: RowAction[] = [];
    if (index > 0) {
      actions.push({ key: 'up', label: 'Subir', onSelect: () => onMove(requirement, 'up'), placement: 'inline', disabled: busy });
    }
    if (index < requirements.length - 1) {
      actions.push({ key: 'down', label: 'Bajar', onSelect: () => onMove(requirement, 'down'), placement: 'inline', disabled: busy });
    }
    return [...actions, ...actionsFor(requirement)];
  }

  return (
    <>
      <div className="hidden md:block">
        <Table density="compact" scrollLabel={`Tabla de documentos ${scopeLabel}`}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-px whitespace-nowrap">Orden</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead className="hidden @4xl:table-cell">Instrucciones</TableHead>
              <TableHead className="hidden @4xl:table-cell">Guía</TableHead>
              {showExclusions ? <TableHead>Excluido en</TableHead> : null}
              {canEdit ? <TableHead className="text-right">Acciones</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {requirements.map((requirement, index) => {
              const names = excludedNames(requirement);
              const expanded = expandedId === requirement.id;
              const busy = busyId === requirement.id;
              return (
                <TableRow
                  key={requirement.id}
                  aria-busy={busy || undefined}
                  className={cn(!requirement.active && 'text-muted-foreground')}
                >
                  <TableCell className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-5 tabular-nums">{index + 1}</span>
                      {canEdit ? (
                        <>
                          {index > 0 ? (
                            <Button
                              id={moveButtonId(requirement.id, 'up')}
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="pointer-coarse:size-11"
                              disabled={busy}
                              aria-label={`Subir ${requirement.name} (posición ${index + 1})`}
                              onClick={() => onMove(requirement, 'up')}
                            >
                              <ChevronUp aria-hidden="true" />
                            </Button>
                          ) : null}
                          {index < requirements.length - 1 ? (
                            <Button
                              id={moveButtonId(requirement.id, 'down')}
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="pointer-coarse:size-11"
                              disabled={busy}
                              aria-label={`Bajar ${requirement.name} (posición ${index + 1})`}
                              onClick={() => onMove(requirement, 'down')}
                            >
                              <ChevronDown aria-hidden="true" />
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell className="min-w-40">
                    <span className="flex flex-col items-start gap-1">
                      <span className={cn('font-medium', requirement.active && 'text-foreground')}>{requirement.name}</span>
                      {!requirement.active ? <StatusBadge kind="active" value="false" /> : null}
                    </span>
                  </TableCell>
                  <TableCell className="hidden @4xl:table-cell min-w-48 max-w-80">
                    {requirement.instructions ? (
                      <span className="line-clamp-2" title={requirement.instructions}>
                        {requirement.instructions}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Sin instrucciones</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden @4xl:table-cell min-w-40">
                    <GuideLink requirement={requirement} onOpen={onOpenGuide} />
                  </TableCell>
                  {showExclusions ? (
                    <TableCell className="min-w-32">
                      {names.length === 0 ? (
                        <span className="text-muted-foreground">Ningún proceso</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-controls={`excl-${requirement.id}`}
                            onClick={() => setExpandedId(expanded ? null : requirement.id)}
                            className="rounded-sm text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {countLabel(names.length, 'proceso', 'procesos')}
                          </button>
                          <p id={`excl-${requirement.id}`} hidden={!expanded} className="mt-1 text-meta text-muted-foreground">
                            {names.join(', ')}
                          </p>
                        </>
                      )}
                    </TableCell>
                  ) : null}
                  {canEdit ? (
                    <RowActionsCell>
                      <RowActions rowLabel={requirement.name} actions={actionsFor(requirement)} />
                    </RowActionsCell>
                  ) : null}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <DataCardList
        label={`Documentos ${scopeLabel}`}
        rows={requirements}
        getKey={(requirement) => requirement.id}
        card={(requirement) => {
          const index = requirements.indexOf(requirement);
          const names = excludedNames(requirement);
          return {
            title: (
              <span className={cn('font-medium', !requirement.active && 'text-muted-foreground')}>
                {`${index + 1}. ${requirement.name}`}
              </span>
            ),
            badges: requirement.active ? [] : [<StatusBadge key="inactive" kind="active" value="false" />],
            busy: busyId === requirement.id,
            meta: [
              {
                label: 'Instrucciones',
                value: requirement.instructions ? (
                  <span className="line-clamp-2">{requirement.instructions}</span>
                ) : (
                  <span className="text-muted-foreground">Sin instrucciones</span>
                ),
                wide: true,
              },
              { label: 'Guía', value: <GuideLink requirement={requirement} onOpen={onOpenGuide} />, wide: true },
              showExclusions
                ? {
                    label: 'Excluido en',
                    value: names.length === 0 ? 'Ningún proceso' : names.join(', '),
                    wide: true,
                  }
                : { label: '', value: null },
            ],
            footer: canEdit ? (
              <RowActions footer rowLabel={requirement.name} actions={mobileActions(requirement, index)} />
            ) : undefined,
          };
        }}
      />
    </>
  );
}
