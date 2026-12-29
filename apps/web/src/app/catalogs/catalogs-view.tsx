'use client';

import * as React from 'react';
import { ListTree, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  DataTable,
  ResultCount,
  SortableTableHead,
} from '@/components/data-table';
import { type DataViewState } from '@/components/data-view';
import Link from 'next/link';
import { InlineNotice } from '@/components/inline-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { RowActions, RowActionsCell, type RowAction } from '@/components/row-actions';
import { StatusBadge } from '@/components/status-badge';
import { FilterField, Toolbar } from '@/components/toolbar';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CatalogItem } from '@/lib/api-client';
import {
  CatalogError,
  createCatalogItem,
  listCatalogItems,
  updateCatalogItem,
  type CatalogFilters,
} from '@/lib/catalog';
import { splitServerCodeErrors } from '@/lib/code-format';
import { useActor } from '@/lib/actor-context';
import { formatDateTime } from '@/lib/format';
import { compareNumber, compareText, type Comparator } from '@/lib/table-sort';
import { useClientTable } from '@/lib/use-client-table';
import { CatalogFormDialog, type CatalogFormValues } from './catalog-form-dialog';

type ActiveFilter = 'all' | 'active' | 'inactive';
type LoadState = 'loading' | 'success' | 'error';
type SortKey = 'catalog' | 'code' | 'label' | 'sortOrder';

const NOUN = { one: 'elemento', other: 'elementos' };
const COMPARATORS: Record<SortKey, Comparator<CatalogItem>> = {
  catalog: (a, b, direction) => compareText(a.catalog, b.catalog, direction),
  code: (a, b, direction) => compareText(a.code, b.code, direction),
  label: (a, b, direction) => compareText(a.label, b.label, direction),
  sortOrder: (a, b, direction) => compareNumber(a.sortOrder, b.sortOrder, direction),
};

function messageOf(err: unknown): string {
  return err instanceof CatalogError
    ? err.message
    : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}

const ALL_CATALOGS = 'all';

/** Filtros que viajan a la API: catálogo exacto y estado. */
function buildFilters(catalog: string, active: ActiveFilter): CatalogFilters {
  const filters: CatalogFilters = {};
  if (catalog !== ALL_CATALOGS) filters.catalog = catalog;
  if (active === 'active') filters.active = true;
  if (active === 'inactive') filters.active = false;
  return filters;
}

/** Une los catálogos conocidos con otros nuevos, sin repetir y en orden alfabético. */
function mergeCatalogs(known: readonly string[], found: readonly string[]): string[] {
  return [...new Set([...known, ...found])].sort((a, b) => a.localeCompare(b));
}

function isActiveFilter(value: string): value is ActiveFilter {
  return value === 'all' || value === 'active' || value === 'inactive';
}

/**
 * Maestras (design §11.22, patrón A). La usan /catalogs y
 * /administracion/maestras. Los filtros van al servidor y se aplican al elegir;`n * orden y paginación en cliente sobre lo recibido.
 */
export function CatalogsView(): React.ReactElement {
  // La escritura es del módulo «admin» de la matriz (solo el jefe de área); la
  // lectura sigue abierta porque los formularios usan las maestras. Mientras
  // los permisos cargan no se decide nada: ni botones ni aviso.
  const { allowedModules, state: permissionsState } = useActor();
  const permissionsLoaded = permissionsState === 'success';
  const canWrite = permissionsLoaded && allowedModules.has('admin');
  const readOnly = permissionsLoaded && !allowedModules.has('admin');
  const [items, setItems] = React.useState<CatalogItem[]>([]);
  const [state, setState] = React.useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Filtros: se aplican al elegir (la API compara el catálogo exacto, por eso es un selector).
  const [catalogFilter, setCatalogFilter] = React.useState(ALL_CATALOGS);
  // Catálogos conocidos: salen de las cargas sin filtro de catálogo y se acumulan en la sesión.
  const [knownCatalogs, setKnownCatalogs] = React.useState<string[]>([]);
  // Recarga por filtro o por una acción: se conservan las filas hasta que llegue la respuesta.
  const [reloading, setReloading] = React.useState(false);
  const [activeFilter, setActiveFilter] = React.useState<ActiveFilter>('all');

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CatalogItem | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [serverErrors, setServerErrors] = React.useState<{
    catalog: string | null;
    code: string | null;
  }>({ catalog: null, code: null });
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const requestSeq = React.useRef(0);
  const catalogTriggerRef = React.useRef<HTMLButtonElement>(null);
  const loadData = React.useCallback((filters: CatalogFilters) => {
    const seq = ++requestSeq.current;
    return listCatalogItems(filters)
      .then((data) => {
        // Gana la última petición: una respuesta obsoleta no pisa a una más reciente.
        if (seq !== requestSeq.current) return;
        setItems(data);
        if (!filters.catalog) {
          setKnownCatalogs((prev) => mergeCatalogs(prev, data.map((item) => item.catalog)));
        }
        setState('success');
        setReloading(false);
      })
      .catch((err: unknown) => {
        if (seq !== requestSeq.current) return;
        setErrorMessage(messageOf(err));
        setState('error');
        setReloading(false);
      });
  }, []);
  // Carga inicial (con esqueleto).
  React.useEffect(() => {
    void loadData({});
  }, [loadData]);
  const table = useClientTable({
    rows: items,
    comparators: COMPARATORS,
    // Orden de la API por defecto.
    defaultSort: null,
    // Cambiar un filtro vuelve a la página 1.
    resetKey: `${catalogFilter}|${activeFilter}`,
    pageSize: 25,
  });
  function applyFilters(catalog: string, active: ActiveFilter): void {
    setCatalogFilter(catalog);
    setActiveFilter(active);
    setReloading(true);
    void loadData(buildFilters(catalog, active));
  }
  // Tras crear o activar/desactivar: se conservan las filas y los filtros.
  async function refresh(): Promise<void> {
    setReloading(true);
    await loadData(buildFilters(catalogFilter, activeFilter));
  }
  // «Reintentar» tras un error: vuelve al esqueleto.
  function retry(): void {
    setState('loading');
    void loadData(buildFilters(catalogFilter, activeFilter));
  }
  const hasFilters = catalogFilter !== ALL_CATALOGS || activeFilter !== 'all';
  function clearFilters(): void {
    applyFilters(ALL_CATALOGS, 'all');
    catalogTriggerRef.current?.focus();
  }  function openCreate(): void {
    setEditing(null);
    setServerErrors({ catalog: null, code: null });
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(item: CatalogItem): void {
    setEditing(item);
    setServerErrors({ catalog: null, code: null });
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSubmit(values: CatalogFormValues): Promise<void> {
    setSubmitting(true);
    setFormError(null);
    setServerErrors({ catalog: null, code: null });
    try {
      if (editing) {
        // Al editar se envían solo etiqueta, activo y orden.
        await updateCatalogItem(editing.id, {
          label: values.label,
          description: values.description,
          active: values.active,
          sortOrder: values.sortOrder,
        });
        toast.success('Elemento actualizado.');
      } else {
        await createCatalogItem({
          catalog: values.catalog,
          code: values.code,
          label: values.label,
          description: values.description,
          active: values.active,
          sortOrder: values.sortOrder,
        });
        toast.success('Elemento creado.');
      }
      setDialogOpen(false);
      setEditing(null);
      if (!editing) {
        setKnownCatalogs((prev) => mergeCatalogs(prev, [values.catalog.trim().toUpperCase()]));
      }
      await refresh();
    } catch (err) {
      // Fallo: el diálogo sigue abierto. Un 409 al crear o un mensaje de
      // formato conocido marcan su campo (sin toast); el resto va al aviso del
      // diálogo y al toast.
      const message = messageOf(err);
      if (!editing && err instanceof CatalogError && err.status === 409) {
        setServerErrors({ catalog: null, code: message });
      } else if (!editing && err instanceof CatalogError && err.status === 400 && err.messages) {
        const split = splitServerCodeErrors(err.messages);
        setServerErrors({ catalog: split.catalog, code: split.code });
        setFormError(split.rest.length > 0 ? split.rest.join(' ') : null);
        if (!split.catalog && !split.code) toast.error(message);
      } else {
        setFormError(message);
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(item: CatalogItem): Promise<void> {
    setTogglingId(item.id);
    try {
      await updateCatalogItem(item.id, { active: !item.active });
      toast.success(item.active ? 'Elemento desactivado.' : 'Elemento activado.');
      await refresh();
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setTogglingId(null);
    }
  }

  function rowActions(item: CatalogItem): RowAction[] {
    if (!canWrite) return [];
    const toggleLabel = item.active ? 'Desactivar' : 'Activar';
    return [
      { key: 'edit', label: 'Editar', onSelect: () => openEdit(item), placement: 'inline' },
      {
        key: 'toggle',
        label: toggleLabel,
        placement: 'menu',
        busy: togglingId === item.id,
        busyLabel: toggleLabel,
        onSelect: () => void handleToggleActive(item),
      },
    ];
  }

  let viewState: DataViewState;
  if (state === 'loading') viewState = 'loading';
  else if (state === 'error') viewState = 'error';
  // Sin filtro en cliente: con o sin filtros de servidor, una lista vacía es el
  // estado vacío (el E2E lo espera también con filtros).
  else if (table.total === 0) viewState = 'empty';
  else viewState = 'ready';

  const newButton = canWrite ? (
    <Button type="button" onClick={openCreate}>
      <Plus aria-hidden="true" />
      Nuevo elemento
    </Button>
  ) : undefined;

  return (
    <PageLayout width="wide">
      <PageHeader
        title="Maestras"
        description="Valores reutilizables que usan los formularios del portal."
        actions={newButton}
      />

      {readOnly ? (
        <InlineNotice
          tone="neutral"
          role="note"
          title="Solo lectura."
          action={
            allowedModules.has('permissions') ? (
              <Link
                href="/gobierno/mis-permisos"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Ir a Mis permisos
              </Link>
            ) : undefined
          }
        >
          Administrar las maestras corresponde al jefe de área. Puedes consultarlas.
        </InlineNotice>
      ) : null}

      <Toolbar
        label="Filtros de maestras"
        end={
          <>
            {state !== 'error' ? (
              <ResultCount
                loading={state === 'loading' || reloading}
                spinner
                total={table.total}
                filtered={table.filtered}
                noun={NOUN}
              />
            ) : null}
            {hasFilters ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            ) : null}
          </>
        }
      >
        <FilterField id="filter-catalog" label="Catálogo" className="sm:w-72">
          <Select
            value={catalogFilter}
            onValueChange={(value) => applyFilters(value, activeFilter)}
          >
            <SelectTrigger id="filter-catalog" ref={catalogTriggerRef}>
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATALOGS}>Todos</SelectItem>
              {knownCatalogs.map((catalog) => (
                <SelectItem key={catalog} value={catalog}>
                  {catalog}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField id="filter-active" label="Estado" className="sm:w-48">
          <Select
            value={activeFilter}
            onValueChange={(value) => {
              if (isActiveFilter(value)) applyFilters(catalogFilter, value);
            }}
          >
            <SelectTrigger id="filter-active">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Activos</SelectItem>
              <SelectItem value="inactive">Inactivos</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </Toolbar>

      <DataTable
        state={viewState}
        loading={{ rows: 6, columns: 7 }}
        error={{
          title: 'No fue posible cargar los elementos.',
          message: errorMessage,
          onRetry: retry,
        }}
        empty={{
          icon: ListTree,
          title: 'No hay elementos todavía.',
          description: canWrite
            ? 'Crea el primer valor de una maestra o ajusta los filtros.'
            : 'Ajusta los filtros para ver otros valores.',
          action: newButton,
        }}
          density="compact"
          scrollLabel="Tabla de elementos de maestras"
          pagination={{
              id: 'maestras-paginacion',
              page: table.page,
              pageCount: table.pageCount,
              from: table.from,
              to: table.to,
              filtered: table.filtered,
              pageSize: table.pageSize ?? 25,
              onPageChange: table.setPage,
              onPageSizeChange: table.setPageSize,
              noun: NOUN,
            }}
        >
          <TableHeader>
            <TableRow>
              <SortableTableHead
                label="Catálogo"
                sortKey="catalog"
                sort={table.sort}
                onSort={table.toggleSort}
              />
              <SortableTableHead
                label="Código"
                sortKey="code"
                sort={table.sort}
                onSort={table.toggleSort}
              />
              <SortableTableHead
                label="Etiqueta"
                sortKey="label"
                sort={table.sort}
                onSort={table.toggleSort}
              />
              <TableHead>Estado</TableHead>
              <SortableTableHead
                label="Orden"
                sortKey="sortOrder"
                sort={table.sort}
                onSort={table.toggleSort}
                align="right"
                className="hidden @p3:table-cell"
              />
              <TableHead className="hidden @4xl:table-cell">Actualizado</TableHead>
              {readOnly ? null : <TableHead className="text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.pageRows.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{item.catalog}</TableCell>
                <TableCell className="whitespace-nowrap">{item.code}</TableCell>
                <TableCell className="min-w-40 font-medium">{item.label}</TableCell>
                <TableCell className="whitespace-nowrap">
                  <StatusBadge kind="active" value={String(item.active)} />
                </TableCell>
                <TableCell className="hidden @p3:table-cell text-right tabular-nums">{item.sortOrder}</TableCell>
                <TableCell className="hidden @4xl:table-cell whitespace-nowrap tabular-nums text-muted-foreground">
                  {formatDateTime(item.updatedAt)}
                </TableCell>
                {readOnly ? null : (
                  <RowActionsCell>
                    <RowActions rowLabel={item.label} actions={rowActions(item)} />
                  </RowActionsCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </DataTable>

      <CatalogFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
            setFormError(null);
          }
        }}
        editing={editing}
        submitting={submitting}
        errorMessage={formError}
        serverErrors={serverErrors}
        onFieldEdited={(field) => setServerErrors((prev) => ({ ...prev, [field]: null }))}
        onSubmit={(values) => void handleSubmit(values)}
      />
    </PageLayout>
  );
}
