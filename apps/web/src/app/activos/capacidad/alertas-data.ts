import type {
  CapacityDataGap,
  CapacityWeekStatus,
  CapacityWeekly,
} from '@/lib/api-client';

/** Una persona y una semana en sobrecarga o en el límite (UI §6.2). */
export interface AttentionItem {
  userId: string;
  userName: string;
  weekStart: string;
  estado: Extract<CapacityWeekStatus, 'SOBRECARGA' | 'EN_LIMITE'>;
  utilizacion: number | null;
  planificado: number;
  capacidad: number;
}

export interface OverdueItem {
  userId: string;
  userName: string;
  horas: number;
  tareas: number;
}

export interface AlertSummary {
  attention: AttentionItem[];
  /** Personas cuyo peor estado en el rango es SOBRECARGA. */
  overloadedPeople: number;
  /** Personas cuyo peor estado en el rango es EN_LIMITE. */
  limitPeople: number;
  overdue: OverdueItem[];
  overdueHours: number;
  overdueTasks: number;
}

/**
 * Agrupa lo que la API ya decidió (estados, atrasado) para la tira de
 * indicadores y los bloques de alertas. No aplica umbrales: solo ordena y cuenta.
 * El rango son las semanas de la respuesta, que empieza en la semana actual.
 */
export function summarizeAlerts(weekly: CapacityWeekly): AlertSummary {
  const attention: AttentionItem[] = [];
  let overloadedPeople = 0;
  let limitPeople = 0;
  const overdue: OverdueItem[] = [];
  for (const person of weekly.personas) {
    let worst: 'SOBRECARGA' | 'EN_LIMITE' | null = null;
    for (const cell of person.celdas) {
      if (cell.estado === 'SOBRECARGA' || cell.estado === 'EN_LIMITE') {
        attention.push({
          userId: person.userId,
          userName: person.userName,
          weekStart: cell.weekStart,
          estado: cell.estado,
          utilizacion: cell.utilizacion,
          planificado: cell.planificado,
          capacidad: cell.capacidad,
        });
        if (cell.estado === 'SOBRECARGA') worst = 'SOBRECARGA';
        else if (worst === null) worst = 'EN_LIMITE';
      }
    }
    if (worst === 'SOBRECARGA') overloadedPeople += 1;
    else if (worst === 'EN_LIMITE') limitPeople += 1;
    if (person.atrasado.tareas > 0) {
      overdue.push({
        userId: person.userId,
        userName: person.userName,
        horas: person.atrasado.horas,
        tareas: person.atrasado.tareas,
      });
    }
  }
  attention.sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === 'SOBRECARGA' ? -1 : 1;
    if (a.weekStart !== b.weekStart) return a.weekStart < b.weekStart ? -1 : 1;
    const ua = a.utilizacion ?? -1;
    const ub = b.utilizacion ?? -1;
    if (ua !== ub) return ub - ua;
    return a.userName.localeCompare(b.userName, 'es');
  });
  overdue.sort((a, b) => b.horas - a.horas || a.userName.localeCompare(b.userName, 'es'));
  return {
    attention,
    overloadedPeople,
    limitPeople,
    overdue,
    overdueHours: overdue.reduce((sum, item) => sum + item.horas, 0),
    overdueTasks: overdue.reduce((sum, item) => sum + item.tareas, 0),
  };
}

const MOTIVE_ORDER: Record<CapacityDataGap['motivos'][number], number> = {
  SIN_RESPONSABLE: 0,
  SIN_FECHAS: 1,
  SIN_HORAS: 2,
};

export const MOTIVE_LABELS: Record<CapacityDataGap['motivos'][number], string> = {
  SIN_RESPONSABLE: 'Sin responsable',
  SIN_FECHAS: 'Sin fechas',
  SIN_HORAS: 'Sin horas estimadas',
};

/** Orden de la lista de datos faltantes (UI §6.3): responsable, fechas, horas; empates por código. */
export function sortDataGaps(gaps: readonly CapacityDataGap[]): CapacityDataGap[] {
  const rank = (gap: CapacityDataGap): number =>
    gap.motivos.length === 0 ? 99 : Math.min(...gap.motivos.map((m) => MOTIVE_ORDER[m]));
  return [...gaps].sort(
    (a, b) => rank(a) - rank(b) || a.taskCode.localeCompare(b.taskCode, 'es'),
  );
}
