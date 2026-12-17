'use client';

import * as React from 'react';
import { InlineNotice } from '@/components/inline-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { Section } from '@/components/section';
import { Toolbar } from '@/components/toolbar';
import { Button } from '@/components/ui/button';
import {
  formatHoursNumber,
  formatLongDate,
  formatScheduleSummary,
} from '@/lib/capacity-format';
import { getWeekly, listSchedules } from '@/lib/capacity-weekly';
import { localWeekMondayInputValue } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import { CapacidadVistasNav } from './capacidad-vistas-nav';
import { ComoSeCalcula } from './como-se-calcula';
import { DetalleSemana } from './detalle-semana';
import { SelectorSemana } from './selector-semana';
import { useCapacityRole } from './use-capacity-role';
import { useHorarioEditor } from './use-horario-editor';

export interface MiSemanaViewProps {
  weekStart: string;
  onWeekChange: (weekStart: string) => void;
}

/** Vista «Mi semana» (UI §7): tu horario frente a las tareas de la semana, sin matriz. */
export function MiSemanaView({ weekStart, onWeekChange }: MiSemanaViewProps): React.ReactElement {
  const role = useCapacityRole();
  const currentWeekStart = React.useMemo(() => localWeekMondayInputValue(), []);

  const loadWeekly = React.useCallback(
    () => getWeekly({ userId: 'me', weeks: 1, weekStart: currentWeekStart }),
    [currentWeekStart],
  );
  const weekly = useResource(loadWeekly);
  const loadSchedules = React.useCallback(() => listSchedules(), []);
  const schedules = useResource(loadSchedules);
  const [detailKey, setDetailKey] = React.useState(0);

  const reloadWeekly = weekly.reload;
  const reloadSchedules = schedules.reload;
  const reloadAll = React.useCallback(() => {
    reloadWeekly();
    reloadSchedules();
    setDetailKey((value) => value + 1);
  }, [reloadWeekly, reloadSchedules]);
  const editor = useHorarioEditor(reloadAll);

  const me = weekly.status === 'ready' ? (weekly.data?.personas[0] ?? null) : null;
  const overdue = me?.atrasado ?? null;
  const mine =
    schedules.status === 'ready'
      ? (schedules.data?.personas.find((p) => p.userId === role.userId) ?? null)
      : null;
  const version = mine?.horario ?? null;

  let scheduleLine: React.ReactNode = null;
  if (schedules.status === 'ready' && schedules.data) {
    if (version && version.days.length > 0 && mine) {
      const resumen = formatScheduleSummary(version.days);
      const hours = `${formatHoursNumber(mine.horasSemanales)} h por semana`;
      scheduleLine = mine.usaPlantillaPorDefecto ? (
        <InlineNotice tone="info">
          {`Usas la plantilla por defecto: ${resumen} \u00b7 ${hours}.${
            role.canEditSchedule ? '' : ' Pide a tu jefe o líder que defina un horario propio si es distinto.'
          }`}
        </InlineNotice>
      ) : (
        <p className="text-sm text-muted-foreground">
          {`Tu horario: ${resumen} \u00b7 ${hours}${
            mine.vigenteDesde ? ` \u00b7 rige desde el ${formatLongDate(mine.vigenteDesde)}` : ''
          }`}
        </p>
      );
    } else {
      scheduleLine = (
        <InlineNotice tone="warning">
          Todavía no hay una plantilla por defecto ni un horario propio para ti. Tu capacidad
          aparecerá como «Sin capacidad».
        </InlineNotice>
      );
    }
  }

  return (
    <PageLayout>
      <PageHeader title="Capacidad" description="Tu horario frente a las tareas que te tocan esta semana." />
      <CapacidadVistasNav actual="mi-semana" />

      <Toolbar label="Semana de capacidad">
        <SelectorSemana
          weekStart={weekStart}
          currentWeekStart={currentWeekStart}
          onChange={onWeekChange}
          idPrefix="mi-semana"
        />
      </Toolbar>

      {overdue && overdue.tareas > 0 ? (
        <InlineNotice tone="warning">
          {`Tienes ${formatHoursNumber(overdue.horas)} h atrasadas en ${
            overdue.tareas === 1 ? '1 tarea' : `${overdue.tareas} tareas`
          }, anteriores a esta semana. No se suman a ninguna semana.`}
        </InlineNotice>
      ) : null}

      <ComoSeCalcula
        parametros={weekly.data?.parametros ?? null}
        partes={['capacidad', 'planificado', 'utilizacion', 'dias', 'atrasado']}
      />

      <Section
        title="Tu semana"
        actions={
          role.canEditSchedule && role.userId ? (
            <Button
              type="button"
              variant="outline"
              className="max-md:h-11"
              onClick={() => editor.edit(role.userId as string, role.name ?? '')}
            >
              Editar mi horario
            </Button>
          ) : undefined
        }
      >
        {scheduleLine}
        <DetalleSemana
          userId="me"
          weekStart={weekStart}
          layout="page"
          reloadKey={detailKey}
          emptyCopy={{
            title: 'No tienes tareas planificadas esta semana.',
            description: 'Tu semana está libre.',
          }}
        />
      </Section>
      {editor.dialog}
    </PageLayout>
  );
}
