import { CAPACITY_PARAM_DEFAULTS } from './capacity-params';
import {
  CapacityCalendar,
  ExceptionInput,
  PlanTaskInput,
  ScheduleDayInput,
  ScheduleVersionInput,
  computeDataGaps,
  computeWeekly,
  distributeTask,
  remainingHours,
  weekState,
} from './capacity-weekly.calc';
import { parseIsoDate } from './iso-date';

function d(value: string): Date {
  const date = parseIsoDate(value);
  if (!date) throw new Error(`fecha inválida ${value}`);
  return date;
}

/** Lunes a jueves 7:30 a 17:00 y viernes 7:30 a 16:30, 60 min de almuerzo: 42 h. */
const JULIAN_DAYS: ScheduleDayInput[] = [
  { weekday: 1, startMinute: 450, endMinute: 1020, breakMinutes: 60 },
  { weekday: 2, startMinute: 450, endMinute: 1020, breakMinutes: 60 },
  { weekday: 3, startMinute: 450, endMinute: 1020, breakMinutes: 60 },
  { weekday: 4, startMinute: 450, endMinute: 1020, breakMinutes: 60 },
  { weekday: 5, startMinute: 450, endMinute: 990, breakMinutes: 60 },
];

const U = 'u-julian';

function own(
  days: ScheduleDayInput[] = JULIAN_DAYS,
  effectiveFrom = '2026-01-05',
  userId: string | null = U,
): ScheduleVersionInput {
  return {
    id: `v-${userId ?? 'default'}-${effectiveFrom}`,
    userId,
    effectiveFrom: d(effectiveFrom),
    useDefault: false,
    days,
  };
}

function task(
  id: string,
  hours: number | null,
  start: string | null,
  end: string | null = start,
  extra: Partial<PlanTaskInput> = {},
): PlanTaskInput {
  return {
    id,
    responsibleUserId: U,
    startDate: start ? d(start) : null,
    endDate: end ? d(end) : null,
    estimateHours: hours,
    progress: 0,
    ...extra,
  };
}

/** Las doce tareas del caso de aceptación (brief y contrato §9). */
const ACCEPTANCE_TASKS: PlanTaskInput[] = [
  task('T01', 3, '2026-12-21'),
  task('T02', 4, '2026-12-21', '2026-12-22'),
  task('T03', 3, '2026-12-22'),
  task('T04', 4, '2026-12-22', '2026-12-23'),
  task('T05', 4, '2026-12-23'),
  task('T06', 4, '2026-12-23'),
  task('T07', 5, '2026-12-23', '2026-12-24'),
  task('T08', 4, '2026-12-24'),
  task('T09', 4, '2026-12-24'),
  task('T10', 5, '2026-12-28'),
  task('T11', 5, '2026-12-29'),
  task('T12', 5, '2026-12-30'),
];

const NAVIDAD: ExceptionInput[] = [
  { userId: null, dateFrom: d('2026-12-24'), dateTo: d('2026-12-24'), workPercent: 50, reason: 'Nochebuena' },
  { userId: null, dateFrom: d('2026-12-25'), dateTo: d('2026-12-25'), workPercent: 0, reason: 'Navidad' },
];

function run(
  options: {
    tasks?: PlanTaskInput[];
    versions?: ScheduleVersionInput[];
    exceptions?: ExceptionInput[];
    weekStart?: string;
    weeks?: number;
    currentMonday?: string;
    people?: Array<{ userId: string; userName: string }>;
  } = {},
) {
  return computeWeekly({
    people: options.people ?? [{ userId: U, userName: 'Julián' }],
    versions: options.versions ?? [own()],
    exceptions: options.exceptions ?? [],
    tasks: options.tasks ?? ACCEPTANCE_TASKS,
    params: { ...CAPACITY_PARAM_DEFAULTS },
    currentMonday: d(options.currentMonday ?? '2026-12-14'),
    today: d('2026-12-17'),
    weekStart: d(options.weekStart ?? '2026-12-21'),
    weeks: options.weeks ?? 1,
  });
}

describe('capacidad semanal: caso de aceptación (semana del 21 de diciembre de 2026)', () => {
  it('sin excepciones: 5 / 7 / 12,5 / 10,5 / 0 h, 35 de 42 h, 83 %, NORMAL y 2 días sobre capacidad', () => {
    const [person] = run();
    const week = person.semanas[0];
    expect(week.dias.slice(0, 5).map((x) => x.planificado)).toEqual([5, 7, 12.5, 10.5, 0]);
    expect(week.cell.planificado).toBe(35);
    expect(week.cell.capacidad).toBe(42);
    expect(Math.round(week.cell.utilizacion ?? -1)).toBe(83);
    expect(week.cell.estado).toBe('NORMAL');
    expect(week.cell.diasSobreCapacidad).toBe(2);
    expect(week.dias.filter((x) => x.sobreCapacidad).map((x) => x.fecha)).toEqual([
      '2026-12-23',
      '2026-12-24',
    ]);
    expect(week.cell.semanaTieneExcepcion).toBe(false);
  });

  it('con el 24 al 50 % y el 25 al 0 %: 29,75 h de capacidad, 118 %, SOBRECARGA y 2 días sobre capacidad', () => {
    const [person] = run({ exceptions: NAVIDAD });
    const week = person.semanas[0];
    expect(week.cell.capacidad).toBe(29.75);
    expect(week.cell.planificado).toBe(35);
    expect(Math.round(week.cell.utilizacion ?? -1)).toBe(118);
    expect(week.cell.estado).toBe('SOBRECARGA');
    expect(week.cell.diasSobreCapacidad).toBe(2);
    expect(week.dias.filter((x) => x.sobreCapacidad).map((x) => x.fecha)).toEqual([
      '2026-12-23',
      '2026-12-24',
    ]);
    // P10: el reparto proporcional mueve horas de T07 hacia el miércoles.
    expect(week.dias.slice(0, 5).map((x) => x.planificado)).toEqual([5, 7, 13.33, 9.67, 0]);
    expect(week.dias[3].excepcion).toEqual({ motivo: 'Nochebuena', workPercent: 50 });
    expect(week.dias[4].capacidad).toBe(0);
    expect(week.cell.semanaTieneExcepcion).toBe(true);
  });

  it('la semana del 28 suma T10 a T12 (15 h) y el detalle suma exactamente la celda', () => {
    const [person] = run({ weeks: 2 });
    const [w1, w2] = person.semanas;
    expect(w2.cell.weekStart).toBe('2026-12-28');
    expect(w2.cell.planificado).toBe(15);
    for (const week of [w1, w2]) {
      const sum = week.tareas.reduce((s, t) => s + t.horasEnSemana, 0);
      expect(Math.round(sum * 100) / 100).toBe(week.cell.planificado);
    }
    expect(w1.tareas.map((t) => t.task.id)).toHaveLength(9);
  });
});

describe('capacidad semanal: otras reglas', () => {
  it('una tarea que cruza dos semanas se divide sin doble conteo', () => {
    // Jueves 24 a martes 29 de diciembre: 8,5 + 8 + 8,5 + 8,5 = 33,5 h de jornada.
    const [person] = run({ tasks: [task('X', 67, '2026-12-24', '2026-12-29')], weeks: 2 });
    const [w1, w2] = person.semanas;
    expect(w1.cell.planificado).toBe(33);
    expect(w2.cell.planificado).toBe(34);
    expect(w1.cell.planificado + w2.cell.planificado).toBe(67);
  });

  it('un cambio de horario a mitad de semana: cada día usa su versión', () => {
    const half: ScheduleDayInput[] = JULIAN_DAYS.map((x) => ({ ...x, endMinute: x.startMinute + 300, breakMinutes: 0 }));
    const [person] = run({ tasks: [], versions: [own(), own(half, '2026-12-23')] });
    const caps = person.semanas[0].dias.map((x) => x.capacidad);
    expect(caps).toEqual([8.5, 8.5, 5, 5, 5, 0, 0]);
    expect(person.semanas[0].cell.capacidad).toBe(32);
  });

  it('sin horario propio usa la plantilla por defecto y la fila lo indica', () => {
    const [person] = run({ tasks: [], versions: [own(JULIAN_DAYS, '2026-01-05', null)] });
    expect(person.usaPlantillaPorDefecto).toBe(true);
    expect(person.horasSemanales).toBe(42);
    expect(person.vigenteDesde).toBe('2026-01-05');
    expect(person.semanas[0].cell.capacidad).toBe(42);
  });

  it('una versión con useDefault vuelve a la plantilla desde su fecha', () => {
    const template = own(JULIAN_DAYS.slice(0, 4), '2026-01-05', null);
    const back: ScheduleVersionInput = { ...own([], '2026-12-01'), useDefault: true };
    const [person] = run({ tasks: [], versions: [own(), template, back] });
    expect(person.usaPlantillaPorDefecto).toBe(true);
    expect(person.semanas[0].cell.capacidad).toBe(34);
  });

  it('una tarea con avance 50 % cuenta la mitad de las horas', () => {
    const t = task('X', 8, '2026-12-21', '2026-12-21', { progress: 50 });
    expect(remainingHours(t)).toBe(4);
    const [person] = run({ tasks: [t] });
    expect(person.semanas[0].cell.planificado).toBe(4);
  });

  it('un hito de 0 h no aporta ni aparece en el detalle', () => {
    const [person] = run({ tasks: [task('H', 0, '2026-12-22')] });
    expect(person.semanas[0].cell.planificado).toBe(0);
    expect(person.semanas[0].tareas).toEqual([]);
  });

  it('una tarea en días sin trabajo queda fuera de horario y se carga al primer día laborable posterior', () => {
    const [person] = run({ tasks: [task('S', 6, '2026-12-26', '2026-12-27')], weeks: 2 });
    const [w1, w2] = person.semanas;
    expect(w1.cell.planificado).toBe(0);
    expect(w2.dias[0].planificado).toBe(6);
    expect(w2.tareas[0].fueraDeHorario).toBe(true);
  });

  it('una tarea atrasada no suma a ninguna semana y se informa por persona', () => {
    const late = task('A', 6, '2026-12-01', '2026-12-10');
    const [person] = run({ tasks: [late], weekStart: '2026-12-07', weeks: 3 });
    expect(person.atrasado).toEqual({ horas: 6, tareas: 1 });
    expect(person.semanas.map((w) => w.cell.planificado)).toEqual([0, 0, 0]);
  });

  it('capacidad 0 con planificado es SIN_CAPACIDAD; sin nada, utilización y estado nulos', () => {
    const [withPlan] = run({ versions: [], tasks: [task('X', 4, '2026-12-21')] });
    expect(withPlan.semanas[0].cell).toMatchObject({ capacidad: 0, planificado: 4, utilizacion: null, estado: 'SIN_CAPACIDAD' });
    const [empty] = run({ versions: [], tasks: [] });
    expect(empty.semanas[0].cell).toMatchObject({ capacidad: 0, planificado: 0, utilizacion: null, estado: null });
  });

  it('los estados siguen los umbrales', () => {
    const p = { umbralHolgura: 70, umbralLimite: 90 };
    expect(weekState(100, 70, p).estado).toBe('HOLGURA');
    expect(weekState(100, 80, p).estado).toBe('NORMAL');
    expect(weekState(100, 90, p).estado).toBe('EN_LIMITE');
    expect(weekState(100, 100, p).estado).toBe('EN_LIMITE');
    expect(weekState(100, 101, p).estado).toBe('SOBRECARGA');
  });

  it('el factor de dedicación reduce la capacidad', () => {
    const calendar = new CapacityCalendar([own()], [], 50);
    expect(calendar.capacity(U, d('2026-12-21'))).toBe(4.25);
  });

  it('con varias excepciones el mismo día rige el menor porcentaje', () => {
    const calendar = new CapacityCalendar([own()], [
      { userId: null, dateFrom: d('2026-12-21'), dateTo: d('2026-12-22'), workPercent: 50, reason: 'A' },
      { userId: null, dateFrom: d('2026-12-21'), dateTo: d('2026-12-21'), workPercent: 0, reason: 'B' },
    ], 100);
    expect(calendar.capacity(U, d('2026-12-21'))).toBe(0);
    expect(calendar.capacity(U, d('2026-12-22'))).toBe(4.25);
  });

  it('una tarea sin fechas o sin horas no se reparte', () => {
    const calendar = new CapacityCalendar([own()], [], 100);
    expect(distributeTask(calendar, task('X', 4, null, null))).toBeNull();
    expect(distributeTask(calendar, task('Y', null, '2026-12-21'))).toBeNull();
  });
});

describe('datos faltantes', () => {
  const base = {
    responsibleUserId: U,
    startDate: d('2026-12-21'),
    endDate: d('2026-12-22'),
    estimateHours: 4,
    isMilestone: false,
  };

  it('lista los motivos y ordena por motivo y código', () => {
    const rows = computeDataGaps([
      { ...base, code: 'PRY-0001-T03', estimateHours: null },
      { ...base, code: 'PRY-0001-T02', startDate: null, endDate: null },
      { ...base, code: 'PRY-0001-T04', responsibleUserId: null, estimateHours: 0 },
      { ...base, code: 'PRY-0001-T01' },
      { ...base, code: 'PRY-0001-T05', isMilestone: true, estimateHours: 0 },
    ]);
    expect(rows.map((r) => [r.task.code, r.motivos])).toEqual([
      ['PRY-0001-T04', ['SIN_RESPONSABLE', 'SIN_HORAS']],
      ['PRY-0001-T02', ['SIN_FECHAS']],
      ['PRY-0001-T03', ['SIN_HORAS']],
    ]);
  });
});
