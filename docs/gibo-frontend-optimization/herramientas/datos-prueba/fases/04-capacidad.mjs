// Fase 4: horarios de trabajo, festivos y medios días, disponibilidad y asignaciones de horas.
import { ACTORES as A, desplazar, fecha, hoy, mes } from '../lib.mjs';

const dias = (inicio, fin, descanso, lista = [1, 2, 3, 4, 5]) => lista.map((weekday) => ({ weekday, start: inicio, end: fin, breakMinutes: descanso }));

export async function cargarCapacidad(ctx) {
  const { api } = ctx;
  const jefe = A.jefe;
  const id = (ident) => ctx.personas[ident]?.id;
  const desde = fecha(desplazar(-60));

  // Plantilla por defecto (solo el jefe) y horarios propios.
  await api.paso('horario por defecto', () => api.put(jefe, '/capacity/schedules/default', { effectiveFrom: desde, days: dias('08:00', '17:00', 60) }));
  const horarios = [
    ['lider@demo.local', dias('07:30', '16:30', 60)],
    ['integrante@demo.local', dias('08:00', '17:00', 60)],
    ['ana.torres@demo.local', dias('08:00', '14:00', 0, [1, 2, 3, 4, 5])], // media jornada
    ['laura.vega@demo.local', [...dias('08:00', '17:00', 60, [1, 2, 3, 4]), ...dias('08:00', '12:00', 0, [5])]],
  ];
  for (const [ident, days] of horarios) {
    await api.paso(`horario ${ident}`, () => api.put(jefe, `/capacity/schedules/${id(ident)}`, { effectiveFrom: desde, days }));
  }
  // Una persona vuelve a la plantilla.
  await api.paso('horario usa plantilla', () => api.put(jefe, `/capacity/schedules/${id('sofia.mejia@demo.local')}`, { effectiveFrom: desde, useDefault: true }));

  // Festivos y medios días en la ventana [hoy - 30, hoy + 120].
  const h = hoy();
  const ini = desplazar(-30).getTime();
  const fin = desplazar(120).getTime();
  const candidatos = [];
  for (const anio of [h.getFullYear(), h.getFullYear() + 1]) {
    candidatos.push([`${anio}-01-01`, 0, 'Año Nuevo'], [`${anio}-05-01`, 0, 'Día del Trabajo'], [`${anio}-12-08`, 0, 'Inmaculada Concepción'],
      [`${anio}-12-24`, 50, 'Nochebuena (medio día)'], [`${anio}-12-25`, 0, 'Navidad'], [`${anio}-12-31`, 50, 'Fin de año (medio día)'], [`${anio}-01-11`, 0, 'Día de Reyes (trasladado)']);
  }
  ctx.festivos = 0;
  for (const [f, pct, razon] of candidatos) {
    const t = new Date(`${f}T12:00:00`).getTime();
    if (t < ini || t > fin) continue;
    const ok = await api.paso(`festivo ${f}`, () => api.post(jefe, '/capacity/exceptions', { dateFrom: f, dateTo: f, workPercent: pct, reason: razon }));
    if (ok) ctx.festivos += 1;
  }
  // Un cierre corporativo de varios días.
  const cierreIni = desplazar(40); const cierreFin = desplazar(42);
  const c = await api.paso('cierre corporativo', () => api.post(jefe, '/capacity/exceptions', { dateFrom: fecha(cierreIni), dateTo: fecha(cierreFin), workPercent: 0, reason: 'Jornada de planeación corporativa' }));
  if (c) ctx.festivos += 1;

  // Disponibilidad mensual y asignaciones (mes actual y siguiente).
  const meses = [mes(hoy()), mes(desplazar(31))];
  const personas = [
    ['lider@demo.local', 'FIBI', 160], ['integrante@demo.local', 'FIBI', 160], ['laura.vega@demo.local', 'FIBI', 140],
    ['ana.torres@demo.local', 'FIID', 100], ['carlos.ruiz@demo.local', 'FIID', 160], ['sofia.mejia@demo.local', 'FIAA', 160], ['pablo.nieto@demo.local', 'FIAA', 150],
  ];
  const reqs = { FIBI: ctx.solicitudes.R12, FIID: ctx.solicitudes.R13, FIAA: ctx.solicitudes.R14 };
  for (const m of meses) {
    for (const [ident, proc, horas] of personas) {
      await api.paso(`disponibilidad ${ident} ${m}`, () => api.post(jefe, '/capacity/availability', { userId: id(ident), month: m, availableHours: horas }));
      const carga = ident === 'integrante@demo.local' ? horas + 24 : ident === 'ana.torres@demo.local' ? 40 : Math.round(horas * 0.6);
      await api.paso(`asignación ${ident} ${m}`, () => api.post(jefe, '/capacity/assignments', {
        userId: id(ident), month: m, processId: ctx.procesos[proc].id, requestId: reqs[proc]?.id,
        committedHours: carga, description: `Dedicación a ${reqs[proc]?.title ?? 'la solicitud'}`,
      }));
    }
    // Asignación sin solicitud (soporte general) para la persona sobrecargada.
    await api.paso(`asignación soporte ${m}`, () => api.post(jefe, '/capacity/assignments', {
      userId: id('integrante@demo.local'), month: m, processId: ctx.procesos.FIBI.id, committedHours: 16, description: 'Soporte general del proceso',
    }));
  }
}
