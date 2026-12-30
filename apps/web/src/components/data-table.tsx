'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { DataView, type DataViewProps } from '@/components/data-view';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableHead } from '@/components/ui/table';
import { LabelTooltip } from '@/components/ui/tooltip';
import { formatCount } from '@/lib/format';
import type { SortState } from '@/lib/table-sort';
import type { ClientTable, ClientTablePageSize } from '@/lib/use-client-table';
import { cn } from '@/lib/utils';

/*
 * Piezas de listado reutilizables (design §7.6 y §24.1). El filtrado, el orden y
 * la paginación son de presentación, en cliente (useClientTable), sobre lo que
 * ya devuelve la API.
 */

const NUMBER_FORMAT = new Intl.NumberFormat('es');

export interface CountNoun {
  one: string;
  other: string;
}

export interface SortableTableHeadProps<K extends string> {
  /** 1–2 palabras, sentence case. */
  label: string;
  sortKey: K;
  sort: SortState<K> | null;
  /** ClientTable.toggleSort */
  onSort: (key: K) => void;
  /** 'right' en columnas numéricas. */
  align?: 'left' | 'right';
  className?: string;
}

/**
 * Encabezado ordenable (patrón Carbon): un <button> dentro del <th>. aria-sort
 * solo en la columna activa; el ciclo lo decide nextSort (table-sort.ts). El
 * nombre accesible empieza por el texto visible y añade «, ordenar»
 * («Registro, ordenar»).
 */
export function SortableTableHead<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align = 'left',
  className,
}: SortableTableHeadProps<K>): React.ReactElement {
  const active = sort !== null && sort.key === sortKey;
  const ascending = active && sort.direction === 'asc';
  return (
    <TableHead
      aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined}
      className={cn('p-0', className)}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          'flex h-9 w-full items-center gap-1 px-3 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_svg]:size-3.5 [&_svg]:shrink-0',
          align === 'right' && 'justify-end text-right',
          active && 'text-foreground',
        )}
      >
        {/* El nombre accesible va entero en el sr-only («Registro, ordenar»): un
            sr-only suelto junto al texto visible se calcula con un espacio delante
            de la coma, porque su position:absolute lo vuelve de bloque. */}
        <span aria-hidden="true">{label}</span>
        <span className="sr-only">{`${label}, ordenar`}</span>
        {active ? (
          ascending ? (
            <ArrowUp aria-hidden="true" />
          ) : (
            <ArrowDown aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown aria-hidden="true" className="opacity-40" />
        )}
      </button>
    </TableHead>
  );
}

export interface ResultCountProps {
  loading: boolean;
  /** Filas recibidas, antes de filtrar. */
  total: number;
  /** Filas que pasan la búsqueda y los filtros. */
  filtered: number;
  noun: CountNoun;
  /** Icono giratorio junto a «Cargando…» (recargas de listados en el servidor). */
  spinner?: boolean;
}

/**
 * Conteo visible del listado, que además es su región viva (role=status). Va
 * en el `end` del Toolbar; si la vista lo muestra, no pasa statusText a
 * DataView. Regla del NIT 7: filtered === total → «45 solicitudes»; en otro
 * caso, «12 de 45 solicitudes».
 */
export function ResultCount({
  loading,
  total,
  filtered,
  noun,
  spinner = false,
}: ResultCountProps): React.ReactElement {
  let text: string;
  if (loading) text = `Cargando ${noun.other}…`;
  else if (filtered === total) text = formatCount(total, noun);
  else text = `${NUMBER_FORMAT.format(filtered)} de ${formatCount(total, noun)}`;
  return (
    <p role="status" className="flex items-center gap-1.5 text-meta tabular-nums text-muted-foreground">
      {loading && spinner ? (
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" />
      ) : null}
      {text}
    </p>
  );
}

const PAGE_SIZES: readonly ClientTablePageSize[] = [25, 50, 100];

export interface DataTablePaginationProps {
  /** 'mt-paginacion' → el selector de filas lleva `${id}-filas`. */
  id: string;
  page: number;
  pageCount: number;
  from: number;
  to: number;
  filtered: number;
  pageSize: ClientTablePageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: ClientTablePageSize) => void;
  noun: CountNoun;
  /** Antepone «Mostrando » a la posición (listados paginados en el servidor). */
  showingPrefix?: boolean;
  /**
   * Hay una petición en curso (paginación en el servidor): los botones llevan
   * aria-disabled (no disabled, que expulsaría el foco) e ignoran la activación.
   */
  busy?: boolean;
  /** Destino del foco si ambos botones quedan en su límite natural (una sola página). */
  fallbackFocusRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Paginación en cliente, al pie del contenedor de DataView. Se renderiza
 * SIEMPRE que la tabla está en estado ready, haya o no más filas que el tamaño
 * de página (§24.1.4, plan D5): así el control no aparece y desaparece al
 * filtrar. Los extremos deshabilitan el botón correspondiente (límite natural,
 * sin motivo); si el botón pulsado queda deshabilitado, el foco pasa al otro.
 */
export function DataTablePagination({
  id,
  page,
  pageCount,
  from,
  to,
  filtered,
  pageSize,
  onPageChange,
  onPageSizeChange,
  noun,
  showingPrefix = false,
  busy = false,
  fallbackFocusRef,
}: DataTablePaginationProps): React.ReactElement {
  const previousRef = React.useRef<HTMLButtonElement>(null);
  const nextRef = React.useRef<HTMLButtonElement>(null);
  const selectId = `${id}-filas`;
  const pendingFocus = React.useRef<'previous' | 'next' | null>(null);

  // Si el botón pulsado queda en su límite natural (disabled) cuando la página
  // ya está pintada, el foco pasa al otro botón o, si ambos están en su
  // límite, al contenedor de la tabla; nunca a body.
  function relocateFocus(pressed: 'previous' | 'next'): void {
    const pressedButton = pressed === 'next' ? nextRef.current : previousRef.current;
    const otherButton = pressed === 'next' ? previousRef.current : nextRef.current;
    const focusLost =
      document.activeElement === pressedButton || document.activeElement === document.body;
    if (!pressedButton?.disabled || !focusLost) return;
    if (otherButton && !otherButton.disabled) otherButton.focus();
    else fallbackFocusRef?.current?.focus();
  }

  // Paginación en el servidor: la página cambia cuando llega la respuesta, así
  // que la reubicación espera a que termine la carga.
  React.useEffect(() => {
    if (busy || pendingFocus.current === null) return;
    const pressed = pendingFocus.current;
    pendingFocus.current = null;
    relocateFocus(pressed);
  });

  function goTo(target: number, pressed: 'previous' | 'next'): void {
    if (busy) return;
    onPageChange(target);
    pendingFocus.current = pressed;
    // Paginación en cliente: la página ya está pintada en el siguiente cuadro.
    requestAnimationFrame(() => {
      if (pendingFocus.current === pressed && !busy) {
        pendingFocus.current = null;
        relocateFocus(pressed);
      }
    });
  }

  const position =
    filtered === 0
      ? 'Sin resultados'
      : `${showingPrefix ? 'Mostrando ' : ''}${NUMBER_FORMAT.format(from)}–${NUMBER_FORMAT.format(to)} de ${formatCount(filtered, noun)}`;

  return (
    <nav
      id={id}
      aria-label={`Paginación de ${noun.other}`}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-3 py-2 text-meta text-muted-foreground"
    >
      <p className="tabular-nums">{position}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <Label htmlFor={selectId} className="font-normal text-muted-foreground">
            Filas por página
          </Label>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              const size = PAGE_SIZES.find((option) => String(option) === value);
              if (size !== undefined) onPageSizeChange(size);
            }}
          >
            <SelectTrigger id={selectId} className="h-8 w-20 text-foreground max-md:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="tabular-nums">{`Página ${NUMBER_FORMAT.format(page)} de ${NUMBER_FORMAT.format(pageCount)}`}</p>
        <div className="flex items-center gap-1">
          <LabelTooltip label="Página anterior">
            <Button
              ref={previousRef}
              type="button"
              variant="outline"
              size="icon-sm"
              className="max-md:size-11"
              aria-label="Página anterior"
              aria-disabled={busy || undefined}
              disabled={page <= 1}
              onClick={() => goTo(page - 1, 'previous')}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
          </LabelTooltip>
          <LabelTooltip label="Página siguiente">
            <Button
              ref={nextRef}
              type="button"
              variant="outline"
              size="icon-sm"
              className="max-md:size-11"
              aria-label="Página siguiente"
              aria-disabled={busy || undefined}
              disabled={page >= pageCount}
              onClick={() => goTo(page + 1, 'next')}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </LabelTooltip>
        </div>
      </div>
    </nav>
  );
}

/**
 * Props de DataTablePagination a partir de un useClientTable. Devuelve
 * undefined si la tabla no pagina (pageSize null), para pasarlo directo a
 * DataTable.pagination.
 */
export function clientTablePagination<T, K extends string>(
  table: ClientTable<T, K>,
  id: string,
  noun: CountNoun,
): DataTablePaginationProps | undefined {
  if (table.pageSize === null) return undefined;
  return {
    id,
    page: table.page,
    pageCount: table.pageCount,
    from: table.from,
    to: table.to,
    filtered: table.filtered,
    pageSize: table.pageSize,
    onPageChange: table.setPage,
    onPageSizeChange: table.setPageSize,
    noun,
  };
}
export interface CellTitleProps {
  /** Texto completo; también va en `title`. */
  children: string;
  /** Id del botón (para devolverle el foco al cerrar el detalle). */
  id?: string;
  /** Con onOpen → <button>. */
  onOpen?: () => void;
  /** Con href → <Link>. Sin ninguno → <span>. */
  href?: string;
  /** Segunda línea en text-meta. */
  meta?: React.ReactNode;
  /** Tarjetas móviles: objetivo táctil de al menos 44 px de alto. */
  touch?: boolean;
  /** Líneas del título antes de recortar (2 en tablas con espacio libre, como Portafolio). */
  lines?: 1 | 2;
}

const CELL_TITLE_CONTROL =
  'inline-block min-h-6 max-w-full rounded-sm [[data-density=twoline]_&]:min-h-5 text-left font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/**
 * Celda de título: identificador legible y acción principal de la fila. El
 * recorte a dos líneas va en un span interior, no en el control, para que el
 * outline de foco rodee las dos líneas. La celda que lo contiene lleva
 * "min-w-56 max-w-md".
 */
export function CellTitle({
  children,
  id,
  onOpen,
  href,
  meta,
  touch = false,
  lines = 1,
}: CellTitleProps): React.ReactElement {
  // Una línea en las tablas (design §3.3); dos líneas en tarjetas móviles y en
  // la densidad twoline cuando no hay segunda línea propia.
  const hasMeta = meta !== undefined && meta !== null;
  const text = (
    <span
      className={cn(
        'wrap-break-word',
        touch || lines === 2 ? 'line-clamp-2' : 'line-clamp-1',
        !hasMeta && '[[data-density=twoline]_&]:line-clamp-2',
      )}
    >
      {children}
    </span>
  );
  const controlClass = cn(CELL_TITLE_CONTROL, touch && 'inline-flex min-h-11 items-center');
  let control: React.ReactElement;
  if (onOpen) {
    control = (
      <button type="button" id={id} onClick={onOpen} title={children} className={controlClass}>
        {text}
      </button>
    );
  } else if (href) {
    control = (
      <Link href={href} title={children} className={controlClass}>
        {text}
      </Link>
    );
  } else {
    control = (
      <span title={children} className="inline-block max-w-full text-left font-medium text-foreground">
        {text}
      </span>
    );
  }
  if (meta === undefined || meta === null) return control;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {control}
      <span className="line-clamp-1 text-meta text-muted-foreground">{meta}</span>
    </div>
  );
}

export interface DataTableProps
  extends Pick<
    DataViewProps,
    'state' | 'loading' | 'error' | 'empty' | 'noResults' | 'statusText' | 'bordered' | 'surface'
  > {
  /** Filas de la tabla: 'compact' (32 px), 'default' (40 px) o 'twoline' (52 px). */
  density: 'default' | 'compact' | 'twoline';
  /** Nombre de la región desplazable de la tabla (obligatorio, en español). */
  scrollLabel: string;
  /** Clases extra de la región desplazable. */
  regionClassName?: string;
  /**
   * La vista ofrece tarjetas en móvil (BL-024): la tabla va en `hidden md:block`,
   * el esqueleto de carga muestra tarjetas por debajo de md y `cards` se pinta
   * tras la tabla.
   */
  mobileCards?: DataViewProps['mobileCards'];
  /** Lista de tarjetas móviles (DataCardList); solo con `mobileCards`. */
  cards?: React.ReactNode;
  /** Paginación en cliente al pie, con las props de DataTablePagination. */
  pagination?: DataTablePaginationProps;
  /** Pie propio (p. ej. ListPager en paginación de servidor); va tras la paginación. */
  footer?: React.ReactNode;
  /**
   * Envoltorio del cuerpo (tabla, tarjetas, paginación y pie), dentro de
   * DataView: para los listados paginados en el servidor (ServerListBody).
   */
  wrapBody?: (body: React.ReactNode) => React.ReactNode;
  /** Encabezado y filas (TableHeader, TableBody); solo se pintan en 'ready'. */
  children?: React.ReactNode;
}

/**
 * Tabla de datos estándar (BL-102, ola 4): une los estados de DataView
 * (cargando, error, vacío, sin resultados), la región desplazable de Table
 * (density y scrollLabel obligatorios) y la paginación opcional. Las filas y
 * celdas siguen siendo TableHeader/TableRow/TableCell hijos: no duplica estilos.
 */
export function DataTable({
  state,
  density,
  scrollLabel,
  regionClassName,
  loading,
  error,
  empty,
  noResults,
  statusText,
  bordered,
  surface,
  mobileCards = false,
  cards,
  pagination,
  footer,
  wrapBody,
  children,
}: DataTableProps): React.ReactElement {
  const table = (
    <Table density={density} scrollLabel={scrollLabel} regionClassName={regionClassName}>
      {children}
    </Table>
  );
  // Con tarjetas móviles la tabla solo se ve desde md; `cards` basta aunque la
  // vista no pida el esqueleto de tarjetas (`mobileCards`).
  const body = (
    <>
      {mobileCards || cards !== undefined ? <div className="hidden md:block">{table}</div> : table}
      {cards}
      {pagination ? <DataTablePagination {...pagination} /> : null}
      {footer}
    </>
  );
  return (
    <DataView
      state={state}
      loading={loading}
      error={error}
      empty={empty}
      noResults={noResults}
      statusText={statusText}
      bordered={bordered}
      surface={surface}
      mobileCards={mobileCards}
    >
      {wrapBody ? wrapBody(body) : body}
    </DataView>
  );
}