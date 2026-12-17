'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ModuleGate } from '@/components/module-gate';
import { NO_ACCESS_COPY } from '@/components/no-access-notice';
import { isIsoDate, mondayOfIso } from '@/lib/capacity-format';
import { localWeekMondayInputValue } from '@/lib/format';
import { CapacidadSemanalView } from './capacidad-semanal-view';
import { CapacidadView } from './capacidad-view';
import { HorariosView } from './horarios-view';
import { MiSemanaView } from './mi-semana-view';
import { useCapacityRole } from './use-capacity-role';

const DESCRIPTIONS = {
  semanal:
    'Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance.',
  'mi-semana': 'Tu horario frente a las tareas que te tocan esta semana.',
  horarios: 'Horario de trabajo de cada persona, plantilla por defecto y festivos.',
} as const;

type Vista = keyof typeof DESCRIPTIONS;

function isVista(value: string | null): value is Vista {
  return value === 'semanal' || value === 'mi-semana' || value === 'horarios';
}

function CapacidadVista({
  vistaParam,
  semanaParam,
}: {
  vistaParam: string | null;
  semanaParam: string | null;
}): React.ReactElement {
  const role = useCapacityRole();
  const router = useRouter();
  const currentMonday = React.useMemo(() => localWeekMondayInputValue(), []);

  // El integrante no ve la matriz ni los horarios: pasa a «Mi semana» sin sumar una entrada al historial.
  const mustRedirect = !role.isManager && (vistaParam === 'semanal' || vistaParam === 'horarios');
  React.useEffect(() => {
    if (mustRedirect) router.replace('/activos/capacidad?vista=mi-semana');
  }, [mustRedirect, router]);

  const requested: Vista | null = isVista(vistaParam) ? vistaParam : null;
  const vista: Vista = role.isManager ? (requested ?? 'semanal') : 'mi-semana';
  const weekStart = isIsoDate(semanaParam) ? mondayOfIso(semanaParam) : currentMonday;

  const changeWeek = React.useCallback(
    (next: string) => {
      router.replace(`/activos/capacidad?vista=${vista}&semana=${next}`, { scroll: false });
    },
    [router, vista],
  );

  if (vista === 'semanal') return <CapacidadSemanalView weekStart={weekStart} onWeekChange={changeWeek} />;
  if (vista === 'horarios') return <HorariosView />;
  return <MiSemanaView weekStart={weekStart} onWeekChange={changeWeek} />;
}

/**
 * Elige la vista de /activos/capacidad según `?vista=` y el rol (UI §2.1). La
 * vista mensual conserva su propia pantalla, sin cambios, en `?vista=mensual`.
 */
export function CapacidadRouter(): React.ReactElement {
  const params = useSearchParams();
  const vistaParam = params.get('vista');
  if (vistaParam === 'mensual') return <CapacidadView />;
  const description = isVista(vistaParam) ? DESCRIPTIONS[vistaParam] : DESCRIPTIONS.semanal;
  return (
    <ModuleGate
      moduleKey="capacity"
      title="Capacidad"
      description={description}
      copy={NO_ACCESS_COPY.capacity}
    >
      <CapacidadVista vistaParam={vistaParam} semanaParam={params.get('semana')} />
    </ModuleGate>
  );
}
