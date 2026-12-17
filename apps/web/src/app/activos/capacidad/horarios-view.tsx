'use client';

import * as React from 'react';
import { CalendarClock, CalendarOff, Users } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { DataCardList } from '@/components/data-card-list';
import { DataTablePagination, SortableTableHead } from '@/components/data-table';
import { DataView, type DataViewState } from '@/components/data-view';
import { ErrorState } from '@/components/error-state';
import { InlineNotice } from '@/components/inline-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { Section } from '@/components/section';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { CapacityException, WorkSchedulePerson } from '@/lib/api-client';
import {
  formatHoursNumber,
  formatLongDate,
  formatScheduleSummary,
  formatShortDate,
} from '@/lib/capacity-format';
import { deleteException, listExceptions, listSchedules } from '@/lib/capacity-weekly';
import { localDateInputValue } from '@/lib/format';
import { compareNumber, compareText, type Comparator } from '@/lib/table-sort';
import { useClientTable } from '@/lib/use-client-table';
import { useResource } from '@/lib/use-resource';
import { CapacidadVistasNav } from './capacidad-vistas-nav';
import { ComoSeCalcula } from './como-se-calcula';
import { ExcepcionFormDialog } from './excepcion-form-dialog';
import { useCapacityRole } from './use-capacity-role';
import { useHorarioEditor } from './use-horario-editor';

type SortKey = 'person' | 'hours';

const PERSON_NOUN = { one: 'persona', other: 'personas' };

const COMPARATORS: Record<SortKey, Comparator<WorkSchedulePerson>> = {
  person: (a, b, direction) => compareText(a.userName, b.userName, direction),
  hours: (a, b, direction) => compareNumber(a.horasSemanales, b.horasSemanales, direction),
};

const EXCEPTION_COMPARATORS: Record<'from', Comparator<CapacityException>> = {
  from: (a, b, direction) => compareText(a.dateFrom, b.dateFrom, direction),
};
const EXCEPTION_NOUN = { one: 'excepción', other: 'excepciones' };

function workLabel(percent: number): string {
  if (percent === 0) return 'Festivo (0\u00a0%)';
  if (percent === 50) return 'Medio día (50\u00a0%)';
  return `${percent}\u00a0% trabajado`;
}

function originBadge(person: WorkSchedulePerson): React.ReactElement {
  return person.usaPlantillaPorDefecto ? (
    <Badge variant="outline">
      <CalendarClock aria-hidden="true" />
      Plantilla por defecto
    </Badge>
  ) : (
    <Badge variant="outline">Propio</Badge>
  );
}

function scheduleSummary(person: WorkSchedulePerson): string {
  const version = person.horario;
  if (!version || version.days.length === 0) return 'Sin horario definido';
  return formatScheduleSummary(version.days);
}

function scheduleTitle(person: WorkSchedulePerson): string | undefined {
  const version = person.horario;
  if (!version) return undefined;
  return version.days
    .map(
      (d) =>
        `${formatScheduleSummary([d])} (almuerzo ${d.breakMinutes} min, ${formatHoursNumber(d.netHours)} h)`,
    )
    .join('\n');
}

/**
 * Vista «Horarios» (UI §8): horarios del equipo, plantilla por defecto y
 * festivos. Jefe y líder editan horarios; plantilla y festivos solo el jefe.
 */
export function HorariosView(): React.ReactElement {
  const role = useCapacityRole();
  const today = React.useMemo(() => localDateInputValue(), []);
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = React.useState(currentYear);

  const loadSchedules = React.useCallback(() => listSchedules(), []);
  const schedules = useResource(loadSchedules);
  const loadExceptions = React.useCallback(
    () => listExceptions(`${year}-01-01`, `${year}-12-31`),
    [year],
  );
  const exceptions = useResource(loadExceptions);

  const reloadSchedules = schedules.reload;
  const editor = useHorarioEditor(reloadSchedules);

  const [exceptionOpen, setExceptionOpen] = React.useState(false);
  const [exceptionEditing, setExceptionEditing] = React.useState<CapacityException | null>(null);
  const [deleting, setDeleting] = React.useState<CapacityException | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const exceptionsHeadingRef = React.useRef<HTMLHeadingElement>(null);

  const people = React.useMemo(
    () => (schedules.status === 'ready' ? (schedules.data?.personas ?? []) : []),
    [schedules.status, schedules.data],
  );
  const template = schedules.status === 'ready' ? (schedules.data?.plantilla ?? null) : null;
  const exceptionRows = React.useMemo(
    () => (exceptions.status === 'ready' ? (exceptions.data ?? []) : []),
    [exceptions.status, exceptions.data],
  );

  const table = useClientTable<WorkSchedulePerson, SortKey>({
    rows: people,
    comparators: COMPARATORS,
    defaultSort: { key: 'person', direction: 'asc' },
    pageSize: 25,
  });
  const exceptionTable = useClientTable({
    rows: exceptionRows,
    comparators: EXCEPTION_COMPARATORS,
    defaultSort: { key: 'from', direction: 'asc' },
    pageSize: 25,
  });

  let teamState: DataViewState = 'loading';
  if (schedules.status === 'error') teamState = 'error';
  else if (schedules.status === 'ready') teamState = people.length === 0 ? 'empty' : 'ready';

  let exceptionsState: DataViewState = 'loading';
  if (exceptions.status === 'error') exceptionsState = 'error';
  else if (exceptions.status === 'ready') {
    exceptionsState = exceptionRows.length === 0 ? 'empty' : 'ready';
  }

  async function confirmDelete(): Promise<void> {
    if (!deleting) return;
    try {
      await deleteException(deleting.id);
      toast.success('Excepción eliminada.');
      exceptions.reload();
    } catch {
      toast.error('No se pudo eliminar la excepción. Inténtalo de nuevo.');
    }
  }

  const years = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <PageLayout>
      <PageHeader
        title="Capacidad"
        description="Horario de trabajo de cada persona, plantilla por defecto y festivos."
      />
      <CapacidadVistasNav actual="horarios" />
      <ComoSeCalcula parametros={null} partes={['capacidad']} />

      <Section title={`Horarios del equipo${schedules.status === 'ready' ? ` (${people.length})` : ''}`}>
        <DataView
          state={teamState}
          loading={{ rows: 3, columns: 6 }}
          mobileCards
          error={{
            error: schedules.error,
            title: 'No fue posible cargar los horarios.',
            onRetry: schedules.reload,
          }}
          empty={{
            icon: Users,
            title: 'No hay personas en tu alcance.',
            description: 'Asigna a alguien a un proceso para verlo aquí.',
          }}
        >
          <div className="hidden md:block">
            <Table aria-label="Horarios del equipo">
              <TableHeader>
                <TableRow>
                  <SortableTableHead label="Persona" sortKey="person" sort={table.sort} onSort={table.toggleSort} />
                  <TableHead scope="col">Horario</TableHead>
                  <SortableTableHead
                    label="Horas por semana"
                    sortKey="hours"
                    sort={table.sort}
                    onSort={table.toggleSort}
                  />
                  <TableHead scope="col">Rige desde</TableHead>
                  <TableHead scope="col">Origen</TableHead>
                  <TableHead scope="col">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.pageRows.map((person) => (
                  <TableRow key={person.userId}>
                    <TableHead scope="row" className="text-sm font-medium text-foreground">
                      {person.userName}
                    </TableHead>
                    <TableCell className="text-sm" title={scheduleTitle(person)}>
                      {scheduleSummary(person)}
                    </TableCell>
                    <TableCell className="tabular-nums">{`${formatHoursNumber(person.horasSemanales)}\u00a0h`}</TableCell>
                    <TableCell className="tabular-nums">
                      {person.usaPlantillaPorDefecto || !person.vigenteDesde
                        ? '\u2014'
                        : formatShortDate(person.vigenteDesde)}
                    </TableCell>
                    <TableCell>{originBadge(person)}</TableCell>
                    <TableCell>
                      {role.canEditSchedule ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Editar horario de ${person.userName}`}
                          onClick={() => editor.edit(person.userId, person.userName)}
                        >
                          Editar horario
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DataCardList
            label="Horarios del equipo"
            rows={table.pageRows}
            getKey={(person) => person.userId}
            card={(person) => ({
              title: <span className="font-medium">{person.userName}</span>,
              badges: [originBadge(person)],
              meta: [
                { label: 'Horario', value: scheduleSummary(person), wide: true },
                { label: 'Horas por semana', value: `${formatHoursNumber(person.horasSemanales)}\u00a0h` },
                {
                  label: 'Rige desde',
                  value:
                    person.usaPlantillaPorDefecto || !person.vigenteDesde
                      ? '\u2014'
                      : formatShortDate(person.vigenteDesde),
                },
              ],
              footer: role.canEditSchedule ? (
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`Editar horario de ${person.userName}`}
                  onClick={() => editor.edit(person.userId, person.userName)}
                >
                  Editar horario
                </Button>
              ) : undefined,
            })}
          />
          <DataTablePagination
            id="capacidad-horarios-paginacion"
            page={table.page}
            pageCount={table.pageCount}
            from={table.from}
            to={table.to}
            filtered={table.filtered}
            pageSize={table.pageSize ?? 25}
            onPageChange={table.setPage}
            onPageSizeChange={table.setPageSize}
            noun={PERSON_NOUN}
          />
        </DataView>
      </Section>

      <Section
        title="Plantilla por defecto"
        description="Se aplica a quien no tiene horario propio."
        actions={
          role.isJefe && schedules.status === 'ready' ? (
            <Button
              type="button"
              variant="outline"
              className="max-md:h-11"
              onClick={() => editor.edit('default', 'plantilla por defecto')}
            >
              {template ? 'Editar plantilla' : 'Crear plantilla'}
            </Button>
          ) : undefined
        }
      >
        {schedules.status === 'loading' ? <Skeleton className="h-6 w-full" /> : null}
        {schedules.status === 'error' ? (
          <ErrorState size="compact" error={schedules.error} onRetry={schedules.reload} />
        ) : null}
        {schedules.status === 'ready' && template ? (
          <p className="text-sm">
            {`${formatScheduleSummary(template.days)} \u00b7 ${formatHoursNumber(template.weeklyHours)} h por semana \u00b7 rige desde el ${formatLongDate(template.effectiveFrom)}`}
          </p>
        ) : null}
        {schedules.status === 'ready' && !template ? (
          <InlineNotice tone="warning">
            Todavía no hay una plantilla por defecto. Las personas sin horario propio aparecerán
            como «Sin capacidad».
          </InlineNotice>
        ) : null}
        {schedules.status === 'ready' && !role.isJefe ? (
          <p className="text-meta text-muted-foreground">Solo el jefe de área puede cambiar la plantilla.</p>
        ) : null}
      </Section>

      <Section
        title="Festivos y medios días"
        description="Afectan a todas las personas."
        headingRef={exceptionsHeadingRef}
        actions={
          <>
            <div className="flex items-center gap-2">
              <Label htmlFor="capacidad-anio">Año</Label>
              <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
                <SelectTrigger id="capacidad-anio" className="w-28 max-md:h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {role.isJefe ? (
              <Button
                type="button"
                className="max-md:h-11"
                onClick={() => {
                  setExceptionEditing(null);
                  setExceptionOpen(true);
                }}
              >
                Nueva excepción
              </Button>
            ) : null}
          </>
        }
      >
        <DataView
          state={exceptionsState}
          loading={{ rows: 3, columns: 5 }}
          mobileCards
          error={{
            error: exceptions.error,
            title: 'No fue posible cargar los festivos.',
            onRetry: exceptions.reload,
          }}
          empty={{
            icon: CalendarOff,
            title: `No hay festivos ni medios días en ${year}.`,
          }}
        >
          <div className="hidden md:block">
            <Table aria-label="Festivos y medios días">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Desde</TableHead>
                  <TableHead scope="col">Hasta</TableHead>
                  <TableHead scope="col">Trabajo</TableHead>
                  <TableHead scope="col">Motivo</TableHead>
                  {role.isJefe ? <TableHead scope="col">Acciones</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {exceptionTable.pageRows.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="tabular-nums">{formatShortDate(item.dateFrom)}</TableCell>
                    <TableCell className="tabular-nums">{formatShortDate(item.dateTo)}</TableCell>
                    <TableCell>{workLabel(item.workPercent)}</TableCell>
                    <TableCell className="text-sm font-medium">{item.reason}</TableCell>
                    {role.isJefe ? (
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Editar excepción ${item.reason}`}
                            onClick={() => {
                              setExceptionEditing(item);
                              setExceptionOpen(true);
                            }}
                          >
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="ghost-destructive"
                            size="sm"
                            aria-label={`Eliminar excepción ${item.reason}`}
                            onClick={() => {
                              setDeleting(item);
                              setConfirmOpen(true);
                            }}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DataCardList
            label="Festivos y medios días"
            rows={exceptionTable.pageRows}
            getKey={(item) => item.id}
            card={(item) => ({
              title: <span className="font-medium">{item.reason}</span>,
              badges: [<Badge key="trabajo" variant="outline">{workLabel(item.workPercent)}</Badge>],
              meta: [
                { label: 'Desde', value: formatShortDate(item.dateFrom) },
                { label: 'Hasta', value: formatShortDate(item.dateTo) },
              ],
              footer: role.isJefe ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Editar excepción ${item.reason}`}
                    onClick={() => {
                      setExceptionEditing(item);
                      setExceptionOpen(true);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Eliminar excepción ${item.reason}`}
                    onClick={() => {
                      setDeleting(item);
                      setConfirmOpen(true);
                    }}
                  >
                    Eliminar
                  </Button>
                </>
              ) : undefined,
            })}
          />
          <DataTablePagination
            id="capacidad-excepciones-paginacion"
            page={exceptionTable.page}
            pageCount={exceptionTable.pageCount}
            from={exceptionTable.from}
            to={exceptionTable.to}
            filtered={exceptionTable.filtered}
            pageSize={exceptionTable.pageSize ?? 25}
            onPageChange={exceptionTable.setPage}
            onPageSizeChange={exceptionTable.setPageSize}
            noun={EXCEPTION_NOUN}
          />
        </DataView>
        {!role.isJefe ? (
          <p className="text-meta text-muted-foreground">Solo el jefe de área puede cambiar los festivos.</p>
        ) : null}
      </Section>

      {editor.dialog}
      <ExcepcionFormDialog
        open={exceptionOpen}
        onOpenChange={setExceptionOpen}
        initial={exceptionEditing}
        onSaved={exceptions.reload}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`¿Eliminar la excepción «${deleting?.reason ?? ''}»?`}
        description="Las semanas que incluyan esas fechas volverán a calcularse con la capacidad completa."
        confirmLabel="Eliminar excepción"
        onConfirm={confirmDelete}
        returnFocusTo={() => exceptionsHeadingRef.current}
      />
    </PageLayout>
  );
}
