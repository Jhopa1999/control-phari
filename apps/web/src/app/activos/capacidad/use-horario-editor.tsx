'use client';

import * as React from 'react';
import type { WorkSchedules } from '@/lib/api-client';
import { listSchedules } from '@/lib/capacity-weekly';
import { useResource } from '@/lib/use-resource';
import { HorarioFormDialog } from './horario-form-dialog';
import { newHorarioTarget, type HorarioTarget } from './horario-form-utils';

const NO_SCHEDULES: WorkSchedules = { plantilla: null, personas: [] };

export interface HorarioEditor {
  /** Abre el diálogo para una persona o, con `userId = 'default'`, para la plantilla. */
  edit: (userId: string, personName: string) => void;
  /** El diálogo; la vista lo monta una vez. */
  dialog: React.ReactElement;
}

/**
 * Orquesta el diálogo de horario: carga los horarios vigentes al abrirlo y
 * avisa a la vista cuando se guardó, para que recargue lo que corresponda.
 */
export function useHorarioEditor(onSaved: () => void): HorarioEditor {
  const [target, setTarget] = React.useState<HorarioTarget | null>(null);
  const load = React.useCallback(
    () => (target === null ? Promise.resolve(NO_SCHEDULES) : listSchedules()),
    [target],
  );
  const schedules = useResource(load);
  const edit = React.useCallback((userId: string, personName: string) => {
    setTarget(newHorarioTarget(userId, personName));
  }, []);
  const dialog = (
    <HorarioFormDialog
      target={target}
      schedules={schedules}
      onClose={() => setTarget(null)}
      onSaved={onSaved}
    />
  );
  return { edit, dialog };
}
