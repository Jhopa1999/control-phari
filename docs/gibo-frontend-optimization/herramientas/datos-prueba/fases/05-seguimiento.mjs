// Fase 5: bitácora y notas del proyecto, bloqueos y restricciones, reuniones con actas y
// compromisos, bitácora diaria, reporte semanal y actividades recurrentes.
import { ACTORES as A, desplazar, fecha, hoy, iso, lunes } from '../lib.mjs';

export async function cargarSeguimiento(ctx) {
  await notasYRestricciones(ctx);
  await reuniones(ctx);
  await bitacoraDiaria(ctx);
  await reportesSemanales(ctx);
  await recurrentes(ctx);
}

async function notasYRestricciones(ctx) {
  const { api } = ctx;
  const id = (i) => ctx.personas[i]?.id;
  const s = ctx.solicitudes;

  // Bitácora de proyectos en ejecución: comentarios, decisiones, avances y respuestas.
  for (const clave of ['R12', 'R13', 'R14']) {
    const sol = s[clave];
    if (!sol) continue;
    const lider = sol.spec.proc === 'FIAA' ? 'pablo.nieto@demo.local' : A.lider;
    const n1 = await api.paso(`nota ${clave} avance`, () => api.post(lider, `/requests/${sol.id}/notes`, { type: 'AVANCE', body: 'Se completó el análisis y se acordó el alcance con el solicitante.' }));
    await api.paso(`nota ${clave} decisión`, () => api.post(A.jefe, `/requests/${sol.id}/notes`, { type: 'DECISION', body: 'Se prioriza la primera entrega con los indicadores esenciales; el resto pasa a una segunda fase.', mentionUserIds: [id(lider)] }));
    if (n1) await api.paso(`respuesta ${clave}`, () => api.post(A.jefe, `/requests/${sol.id}/notes`, { type: 'COMENTARIO', body: 'Gracias por el avance. ¿Hay riesgos de fechas?', parentId: n1.id }));
    await api.paso(`nota ${clave} comentario`, () => api.post(sol.spec.proc === 'FIAA' ? 'sofia.mejia@demo.local' : A.integrante, `/requests/${sol.id}/notes`, { type: 'COMENTARIO', body: 'Quedan pendientes dos validaciones con el área usuaria.' }));
  }
  // Restricciones: R13 se bloquea y desbloquea (periodo cerrado); R14 queda bloqueada (periodo abierto).
  if (s.R13) {
    await api.paso('bloquear R13', () => api.post(A.lider, `/requests/${s.R13.id}/block`, { blockReason: 'A la espera de credenciales del sistema de origen.' }));
    await api.paso('desbloquear R13', () => api.post(A.lider, `/requests/${s.R13.id}/unblock`, { note: 'Credenciales entregadas.', closingNote: 'Credenciales entregadas por el área de infraestructura.' }));
  }
  if (s.R14) {
    await api.paso('bloquear R14', () => api.post('pablo.nieto@demo.local', `/requests/${s.R14.id}/block`, { blockReason: 'Falta autorización para usar los correos históricos.' }));
    const bloqueada = (ctx.tareas.R14 ?? []).find((t) => t.spec.estado === 'BLOQUEADA');
    if (bloqueada) {
      await api.paso('nota restricción R14', () => api.post('pablo.nieto@demo.local', `/tasks/${bloqueada.id}/notes`, { type: 'RESTRICCION', body: 'Se escaló al jefe de área para obtener la autorización.' }));
    }
  }
  // Notas en una tarea con revisión y una nota editada y otra eliminada.
  const t12 = (ctx.tareas.R12 ?? [])[2];
  if (t12) {
    const n = await api.paso('nota tarea R12', () => api.post(A.integrante, `/tasks/${t12.id}/notes`, { type: 'AVANCE', body: 'Modelo terminado, pendiente de revisión.' }));
    if (n) await api.paso('editar nota', () => api.patch(A.integrante, `/project-notes/${n.id}`, { body: 'Modelo de datos terminado; pendiente de revisión del líder.' }));
    const n2 = await api.paso('nota a eliminar', () => api.post(A.integrante, `/tasks/${t12.id}/notes`, { type: 'COMENTARIO', body: 'Nota creada por error.' }));
    if (n2) await api.paso('eliminar nota', () => api.del(A.integrante, `/project-notes/${n2.id}`));
  }
}

async function reuniones(ctx) {
  const { api } = ctx;
  const id = (i) => ctx.personas[i]?.id;
  const proc = (c) => ctx.procesos[c].id;
  const r12 = ctx.solicitudes.R12?.id;
  const base = {
    FIBI: [id('lider@demo.local'), id('integrante@demo.local'), id('laura.vega@demo.local')],
    FIID: [id('carlos.ruiz@demo.local'), id('ana.torres@demo.local'), id('integrante@demo.local')],
  };
  const lista = [
    { c: 'M1', proc: 'FIBI', titulo: 'Seguimiento semanal del portal comercial', off: -14, hora: '09:00', min: 60, resp: A.lider, rel: r12, cerrar: true, agenda: '1. Avance\n2. Riesgos\n3. Próximos pasos', decisiones: 'Se mantiene la fecha de entrega.', notas: 'Asistieron todos los convocados.' },
    { c: 'M2', proc: 'FIBI', titulo: 'Revisión de requerimientos de cartera', off: -9, hora: '14:30', min: 45, resp: A.lider, cerrar: true, agenda: 'Revisión de indicadores solicitados.', decisiones: 'Se agregan dos indicadores.', notas: '' },
    { c: 'M3', proc: 'FIID', titulo: 'Comité de integraciones', off: -5, hora: '10:00', min: 90, resp: 'carlos.ruiz@demo.local', cerrar: true, agenda: 'Estado de las interfaces.', decisiones: 'Se pospone la migración de interfaces heredadas.', notas: 'Pendiente confirmar ventana de mantenimiento.' },
    { c: 'M4', proc: 'FIBI', titulo: 'Seguimiento semanal del portal comercial', off: -1, hora: '09:00', min: 60, resp: A.lider, rel: r12, cerrar: false, agenda: '1. Avance\n2. Bloqueos', decisiones: '', notas: 'Acta en borrador.' },
    { c: 'M5', proc: 'FIBI', titulo: 'Planeación del próximo trimestre', off: 3, hora: '11:00', min: 120, resp: A.lider, cerrar: false, agenda: 'Capacidad y prioridades.', decisiones: '', notas: '' },
    { c: 'M6', proc: 'FIID', titulo: 'Presentación del ERP de compras', off: 6, hora: '15:00', min: 60, resp: 'carlos.ruiz@demo.local', cerrar: false, agenda: 'Demostración al solicitante.', decisiones: '', notas: '' },
  ];
  ctx.reuniones = {};
  for (const m of lista) {
    const cuerpo = {
      processId: proc(m.proc), title: m.titulo, meetingDate: fecha(desplazar(m.off)), meetingTime: m.hora, durationMinutes: m.min,
      participantUserIds: base[m.proc], externalParticipants: m.c === 'M1' ? ['Julio Cárdenas (Comercial)'] : [], responsibleUserId: id(m.resp),
      agenda: m.agenda, decisions: m.decisiones, notes: m.notas,
    };
    if (m.rel) cuerpo.relatedProjectRequestId = m.rel;
    const r = await api.paso(`reunión ${m.c}`, () => api.post(m.resp === A.lider ? A.lider : m.resp, '/meetings', cuerpo));
    if (r) ctx.reuniones[m.c] = { ...r, spec: m };
  }

  // Compromisos con distintos estados y vencimientos.
  const comps = [
    ['M1', 'Enviar el cronograma ajustado', -7, 'lider@demo.local', 'COMPLETADO', 'Cronograma enviado al solicitante.'],
    ['M1', 'Validar los indicadores con Comercial', -2, 'integrante@demo.local', 'EN_CURSO', ''],
    ['M2', 'Documentar la definición de cartera vencida', -3, 'laura.vega@demo.local', 'BLOQUEADO', 'Falta la definición contable de Finanzas.'],
    ['M2', 'Preparar el prototipo del tablero', 5, 'integrante@demo.local', 'BORRADOR', ''],
    ['M3', 'Confirmar la ventana de mantenimiento', 2, 'carlos.ruiz@demo.local', 'EN_CURSO', ''],
    ['M3', 'Actualizar el inventario de interfaces', -1, 'ana.torres@demo.local', 'BORRADOR', ''],
    ['M4', 'Revisar las observaciones del acta', 0, 'lider@demo.local', 'BORRADOR', ''],
    ['M4', 'Solicitar accesos al ambiente de pruebas', 9, 'integrante@demo.local', 'BORRADOR', ''],
    ['M1', 'Archivar el acta de la reunión anterior', -12, 'lider@demo.local', 'ARCHIVADO', ''],
  ];
  for (const [clave, titulo, off, quien, estado, extra] of comps) {
    const m = ctx.reuniones[clave];
    if (!m) continue;
    const dueño = m.spec.resp === A.lider ? A.lider : m.spec.resp;
    const c = await api.paso(`compromiso ${titulo}`, () => api.post(dueño, '/commitments', {
      processId: proc(m.spec.proc), title: titulo, dueDate: fecha(desplazar(off)), sourceMeetingId: m.id,
      assignedUserId: id(quien), responsibleUserId: id(quien), expectedResult: 'Entregable acordado en la reunión.',
    }));
    if (!c) continue;
    const camino = { COMPLETADO: ['COMPLETADO'], BLOQUEADO: ['BLOQUEADO'], ARCHIVADO: ['COMPLETADO', 'ARCHIVADO'] }[estado] ?? [];
    for (const to of camino) {
      const cuerpoT = { toState: to };
      if (to === 'BLOQUEADO') cuerpoT.blockedReason = extra;
      await api.paso(`transición ${titulo} -> ${to}`, () => api.post(dueño, `/commitments/${c.id}/transition`, cuerpoT));
    }
  }
  // Cierre de las actas pasadas (las que ya tienen compromisos quedan cerradas).
  for (const c of ['M1', 'M2', 'M3']) {
    const m = ctx.reuniones[c];
    if (m) await api.paso(`cerrar acta ${c}`, () => api.post(m.spec.resp, `/meetings/${m.id}/close`));
  }
  ctx.limitaciones.push('Envío del acta por correo (POST /meetings/{id}/send-minutes) no se ejecuta: no hay SMTP configurado en el entorno aislado (y no debe haberlo).');
}

const lista = (x) => (Array.isArray(x) ? x : x?.items ?? []);

function diasHabiles(cantidad) {
  const salida = [];
  let d = hoy();
  while (salida.length < cantidad) {
    if (![0, 6].includes(d.getDay())) salida.push(new Date(d));
    d = desplazar(-1, d);
  }
  return salida;
}

async function bitacoraDiaria(ctx) {
  const { api } = ctx;
  const r12 = ctx.solicitudes.R12;
  const tareas = ctx.tareas.R12 ?? [];
  const tVis = tareas.find((t) => t.title.startsWith('Construcción de visualizaciones'));
  const tInt = tareas.find((t) => t.title.startsWith('Integración'));
  const tModelo = tareas.find((t) => t.title.startsWith('Modelo de datos'));
  ctx.bitacoras = [];
  const dias = diasHabiles(9);
  const guion = [
    // [actor, proceso, índice de día, actividades, destino]
    ['laura.vega@demo.local', 'FIBI', 1, [['PLANIFICADA', 4, tVis], ['REUNION', 1], ['INTERNA', 2]], 'REVISADO'],
    ['laura.vega@demo.local', 'FIBI', 2, [['PLANIFICADA', 6, tVis], ['SOPORTE', 2]], 'REVISADO'],
    ['laura.vega@demo.local', 'FIBI', 3, [['PLANIFICADA', 5, tVis], ['EXTRAORDINARIA', 3]], 'ENVIADO'],
    ['laura.vega@demo.local', 'FIBI', 0, [['PLANIFICADA', 3, tVis]], 'BORRADOR'],
    ['lider@demo.local', 'FIBI', 1, [['PLANIFICADA', 5, tInt], ['REUNION', 2], ['INTERNA', 1]], 'REVISADO'],
    ['lider@demo.local', 'FIBI', 2, [['PLANIFICADA', 6, tInt], ['SOPORTE', 2]], 'DEVUELTO'],
    ['integrante@demo.local', 'FIBI', 4, [['PLANIFICADA', 4, tModelo], ['SOPORTE', 3], ['INTERNA', 1]], 'REVISADO'],
    ['integrante@demo.local', 'FIBI', 5, [['SOPORTE', 5], ['REUNION', 1.5], ['EXTRAORDINARIA', 1.5]], 'ENVIADO'],
    ['integrante@demo.local', 'FIBI', 6, [['SOPORTE', 4]], 'BORRADOR'],
    ['ana.torres@demo.local', 'FIID', 1, [['SOPORTE', 3], ['INTERNA', 3]], 'ENVIADO'],
    ['ana.torres@demo.local', 'FIID', 2, [['INTERNA', 2]], 'BORRADOR'],
    ['sofia.mejia@demo.local', 'FIAA', 1, [['INTERNA', 4], ['REUNION', 1]], 'REVISADO'],
  ];
  for (const [actor, proceso, idxDia, acts, destino] of guion) {
    const f = fecha(dias[idxDia]);
    const d = await api.paso(`diario ${actor} ${f}`, () => api.post(actor, '/worklog/daily', { processId: ctx.procesos[proceso].id, date: f, dayNotes: 'Jornada de datos de prueba.' }));
    if (!d) continue;
    const reunionPendiente = [];
    for (const [clase, horas, tarea] of acts) {
      if (clase === 'REUNION') { reunionPendiente.push([d, actor, horas]); continue; }
      const cuerpo = { classificationCode: clase, hours: horas, description: `Trabajo de tipo ${clase.toLowerCase()} (datos de prueba).`, activityStatus: 'EN_CURSO', result: 'Avance registrado.' };
      if (clase === 'PLANIFICADA' && tarea) { cuerpo.projectRequestId = r12.id; cuerpo.taskId = tarea.id; }
      else {
        cuerpo.justification = 'Actividad no planificada atendida durante la jornada.';
        if (clase === 'SOPORTE') cuerpo.assetRef = 'Modelo semántico de ventas';
        if (clase === 'EXTRAORDINARIA') { cuerpo.requesterRef = 'Marta Quintero'; cuerpo.assetRef = 'Modelo semántico de ventas'; }
      }
      await api.paso(`actividad ${clase} ${actor} ${f}`, () => api.post(actor, `/worklog/daily/${d.id}/activities`, cuerpo));
    }
    // Reuniones y recurrentes entran por las sugerencias del día.
    const sug = await api.paso(`sugerencias ${actor} ${f}`, () => api.get(actor, `/worklog/daily/${d.id}/suggestions`));
    const propuestas = lista(sug?.suggestions ?? sug?.items ?? sug).slice(0, reunionPendiente.length ? 2 : 0);
    if (propuestas.length) await api.paso(`aceptar sugerencias ${actor} ${f}`, () => api.post(actor, `/worklog/daily/${d.id}/suggestions/accept`, { items: propuestas.map((p) => ({ key: p.key })) }));
    if (destino === 'BORRADOR') { ctx.bitacoras.push({ actor, f, estado: 'BORRADOR' }); continue; }
    await api.paso(`enviar diario ${actor} ${f}`, () => api.post(actor, `/worklog/daily/${d.id}/submit`));
    const revisor = actor === 'lider@demo.local' ? A.jefe : proceso === 'FIAA' ? 'pablo.nieto@demo.local' : A.lider;
    if (destino === 'REVISADO') await api.paso(`revisar diario ${actor} ${f}`, () => api.post(revisor, `/worklog/daily/${d.id}/review`));
    if (destino === 'DEVUELTO') await api.paso(`devolver diario ${actor} ${f}`, () => api.post(revisor, `/worklog/daily/${d.id}/return`, { reason: 'Detalla el resultado de cada actividad antes de volver a enviar.' }));
    ctx.bitacoras.push({ actor, f, estado: destino });
  }
}

async function reportesSemanales(ctx) {
  const { api } = ctx;
  const semana = (n) => fecha(lunes(desplazar(-7 * n)));
  const textos = (n) => ({
    results: `Semana ${n}: se avanzó en el portal comercial y en las integraciones.`,
    proposals: 'Automatizar la validación de datos de entrada.',
    blockers: n === 1 ? 'Falta definición contable de cartera vencida.' : 'Sin bloqueos.',
    commitmentsText: 'Entregar el prototipo del tablero de cartera.',
    decisions: 'Se mantiene el alcance acordado.',
  });
  const casos = [
    [A.lider, 'FIBI', 3, 'REVISADO'], [A.lider, 'FIBI', 2, 'REVISADO'], [A.lider, 'FIBI', 1, 'ENVIADO'],
    ['carlos.ruiz@demo.local', 'FIID', 2, 'DEVUELTO'], ['carlos.ruiz@demo.local', 'FIID', 1, 'BORRADOR'], ['pablo.nieto@demo.local', 'FIAA', 1, 'ENVIADO'],
  ];
  for (const [actor, proceso, n, destino] of casos) {
    const w = await api.paso(`semanal ${actor} ${semana(n)}`, () => api.post(actor, '/weekly-reports', { processId: ctx.procesos[proceso].id, weekStart: semana(n), ...textos(n) }));
    if (!w || destino === 'BORRADOR') continue;
    await api.paso(`enviar semanal ${actor}`, () => api.post(actor, `/weekly-reports/${w.id}/submit`));
    if (destino === 'REVISADO') await api.paso(`revisar semanal ${actor}`, () => api.post(A.jefe, `/weekly-reports/${w.id}/review`));
    if (destino === 'DEVUELTO') await api.paso(`devolver semanal ${actor}`, () => api.post(A.jefe, `/weekly-reports/${w.id}/return`, { reason: 'Agrega los compromisos de la semana siguiente con fechas.' }));
  }
}

async function recurrentes(ctx) {
  const { api } = ctx;
  const id = (i) => ctx.personas[i]?.id;
  const defs = [
    ['Informe mensual de indicadores', 'REPORTE', 'MENSUAL', -75, 6, 'integrante@demo.local', A.lider],
    ['Revisión semanal de calidad de datos', 'REVISION', 'SEMANAL', -28, 2, 'laura.vega@demo.local', A.lider],
    ['Validación trimestral de modelos', 'VALIDACION', 'TRIMESTRAL', -100, 8, 'sofia.mejia@demo.local', 'pablo.nieto@demo.local'],
    ['Conciliación mensual de interfaces', 'VALIDACION', 'MENSUAL', -50, 4, 'ana.torres@demo.local', 'carlos.ruiz@demo.local'],
    ['Cierre semanal de indicadores', 'REPORTE', 'SEMANAL', -14, 2, 'integrante@demo.local', A.lider],
  ];
  ctx.recurrentes = [];
  for (const [title, tipo, cadence, off, horas, resp, creador] of defs) {
    const r = await api.paso(`recurrente ${title}`, () => api.post(A.jefe, '/recurring-activities', {
      title, description: `Actividad recurrente de datos de prueba: ${title}.`, activityType: tipo, cadence, startDate: iso(desplazar(off)),
      anticipationDays: 14, estimatedHours: horas, prepDays: 2, requiresEvidence: false, responsibleKind: 'USER', responsibleUserId: id(resp),
    }));
    if (r) ctx.recurrentes.push({ ...r, resp });
  }
  // Una definición pausada.
  const pausada = await api.paso('recurrente pausada', () => api.post(A.jefe, '/recurring-activities', {
    title: 'Revisión anual de licencias', activityType: 'REVISION', cadence: 'ANUAL', startDate: iso(desplazar(-200)), estimatedHours: 3, responsibleKind: 'USER', responsibleUserId: id(A.lider), requiresEvidence: false,
  }));
  if (pausada) await api.paso('pausar recurrente', () => api.del(A.jefe, `/recurring-activities/${pausada.id}`));

  await api.paso('generar ocurrencias', () => api.post(A.admin, '/recurring-activities/run-generation'));
  const ocs = (await api.paso('listar ocurrencias', () => api.get(A.admin, '/recurring-activities/occurrences?scope=all&pageSize=100'))) ?? {};
  const ocurrencias = Array.isArray(ocs) ? ocs : ocs.data ?? ocs.items ?? [];
  // La API solo genera ocurrencias futuras (no rellena el pasado): se opera sobre las que ya se pueden trabajar.
  const acciones = { 'Revisión semanal de calidad de datos': 'completar', 'Cierre semanal de indicadores': 'iniciar' };
  for (const o of ocurrencias) {
    const dfn = ctx.recurrentes.find((d) => d.title === o.activityTitle);
    const accion = acciones[o.activityTitle];
    if (!dfn || !accion || o.status !== 'PENDIENTE' || !o.canStart) continue;
    await api.paso(`iniciar ocurrencia ${o.activityTitle}`, () => api.post(dfn.resp, `/recurring-activities/occurrences/${o.id}/start`));
    if (accion === 'completar') await api.paso(`completar ocurrencia ${o.activityTitle}`, () => api.post(dfn.resp, `/recurring-activities/occurrences/${o.id}/complete`, { comment: 'Actividad realizada según lo programado.', actualHours: 1.5 }));
  }
  ctx.limitaciones.push('Actividades recurrentes: la API solo genera ocurrencias futuras y el marcado de vencidas lo hace un cron (desactivado en este entorno); no hay ocurrencias VENCIDA ni histórico de cumplimiento. Sí hay pendientes, una en curso y una completada.');
}
