'use client';

import * as React from 'react';
import { ArrowLeft } from 'lucide-react';
import { DataCardList } from '@/components/data-card-list';
import { CellTitle, clientTablePagination, DataTable, ResultCount } from '@/components/data-table';
import { IdChip } from '@/components/id-chip';
import { RowActionsCell } from '@/components/row-actions';
import { PriorityBadge, StatusBadge } from '@/components/status-badge';
import { SearchInput, Toolbar } from '@/components/toolbar';
import { Button } from '@/components/ui/button';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Request } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { matchesSearch } from '@/lib/table-sort';
import { useClientTable } from '@/lib/use-client-table';

export const SEARCH_ID = 'governance-search';
const REQUEST_NOUN = { one: 'solicitud', other: 'solicitudes' };

/** Solo habilita la paginación; el orden es el de la API (defaultSort null). */
const REQUEST_COMPARATORS = {
  code: (a: Request, b: Request): number => a.code.localeCompare(b.code),
};

export interface SolicitudListProps {
  requests: Request[];
  /** El texto buscado vive en la vista: se conserva al volver con «Cambiar solicitud». */
  query: string;
  onQueryChange: (query: string) => void;
  onPick: (id: string) => void;
}

/**
 * Lista de solicitudes de Controles de gobierno (BL-102, ola 5): búsqueda y
 * paginación en cliente sobre lo que devuelve `listRequests()`. Es el único
 * mecanismo para elegir solicitud; elegirla no envía datos.
 */
export function SolicitudList({
  requests,
  query,
  onQueryChange,
  onPick,
}: SolicitudListProps): React.ReactElement {
  const filter = React.useCallback(
    (request: Request): boolean =>
      matchesSearch(request.code, query) ||
      matchesSearch(request.title, query) ||
      matchesSearch(request.requesterName, query),
    [query],
  );
  const table = useClientTable({
    rows: requests,
    filter,
    comparators: REQUEST_COMPARATORS,
    defaultSort: null,
    resetKey: query,
    pageSize: 25,
  });
  const noMatches = table.total > 0 && table.filtered === 0;
  function clearSearch(): void {
    onQueryChange('');
    requestAnimationFrame(() => document.getElementById(SEARCH_ID)?.focus());
  }
  return (
    <div className="@container flex flex-col gap-3">
      <p className="text-meta text-muted-foreground">
        Elige una solicitud para revisar sus controles GC1 a GC5, la ruta proporcional y las validaciones.
      </p>
      <Toolbar
        label="Búsqueda de solicitudes"
        end={
          <>
            <ResultCount
              loading={false}
              total={table.total}
              filtered={table.filtered}
              noun={REQUEST_NOUN}
            />
            {query ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearSearch}>
                Limpiar búsqueda
              </Button>
            ) : null}
          </>
        }
      >
        <SearchInput
          id={SEARCH_ID}
          label="Buscar solicitud por código, título o solicitante"
          placeholder="Código, título o solicitante"
          maxLength={100}
          autoComplete="off"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </Toolbar>
      <div className="overflow-hidden rounded-xl border bg-card shadow-card">
        <DataTable
          bordered={false}
          state={noMatches ? 'no-results' : 'ready'}
          density="twoline"
          scrollLabel="Tabla de solicitudes"
          mobileCards
          noResults={{
            title: 'Ninguna solicitud coincide con la búsqueda.',
            description: 'Prueba con otro código, título o solicitante.',
          }}
          pagination={clientTablePagination(table, 'controles-paginacion', REQUEST_NOUN)}
          cards={
            <DataCardList
              label="Solicitudes"
              rows={table.pageRows}
              getKey={(request) => request.id}
              card={(request) => ({
                code: <IdChip code={request.code} copyable={false} />,
                title: <CellTitle touch>{request.title}</CellTitle>,
                subtitle: request.requesterName || undefined,
                badges: [
                  <StatusBadge key="state" kind="request" value={request.operationalState} />,
                  <PriorityBadge
                    key="priority"
                    variant="compact"
                    score={request.currentScore}
                    label={request.priorityLabel}
                  />,
                ],
                footer: (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full"
                    onClick={() => onPick(request.id)}
                  >
                    Abrir
                    <span className="sr-only">{` ${request.code}: ${request.title}`}</span>
                  </Button>
                ),
              })}
            />
          }
        >
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Título</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Prioridad</TableHead>
              <TableHead className="hidden @4xl:table-cell">Registro</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.pageRows.map((request) => (
              <TableRow key={request.id}>
                <TableCell className="whitespace-nowrap">
                  <IdChip code={request.code} copyable={false} />
                </TableCell>
                <TableCell className="min-w-56 max-w-md">
                  <CellTitle meta={request.requesterName || undefined}>{request.title}</CellTitle>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <StatusBadge kind="request" value={request.operationalState} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <PriorityBadge
                    variant="compact"
                    score={request.currentScore}
                    label={request.priorityLabel}
                  />
                </TableCell>
                <TableCell className="hidden whitespace-nowrap tabular-nums text-muted-foreground @4xl:table-cell">
                  {formatDate(request.registeredAt)}
                </TableCell>
                <RowActionsCell>
                  <Button type="button" variant="outline" size="sm" onClick={() => onPick(request.id)}>
                    Abrir
                    <span className="sr-only">{` ${request.code}: ${request.title}`}</span>
                  </Button>
                </RowActionsCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      </div>
    </div>
  );
}

export interface SolicitudHeaderProps {
  request: Request;
  headerRef: React.RefObject<HTMLHeadingElement | null>;
  onChange: () => void;
}

/** Cabecera compacta de la solicitud elegida, con «Cambiar solicitud». */
export function SolicitudHeader({
  request,
  headerRef,
  onChange,
}: SolicitudHeaderProps): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card px-4 py-3 shadow-card">
      <IdChip code={request.code} />
      <h2
        ref={headerRef}
        tabIndex={-1}
        className="min-w-0 flex-1 basis-56 text-base font-semibold wrap-break-word line-clamp-2 outline-none"
      >
        {request.title}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge kind="request" value={request.operationalState} />
        <PriorityBadge variant="full" score={request.currentScore} label={request.priorityLabel} />
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onChange}>
        <ArrowLeft aria-hidden="true" />
        Cambiar solicitud
      </Button>
    </div>
  );
}
