// Fase 3: planes con fases, tareas, dependencias, avance, bloqueos y restricciones;
// luego gates de gobierno (validación, liberación, estabilización) y cierres.
import { ACTORES as A, desplazar, iso } from '../lib.mjs';

const LIDER_DE = { FIBI: A.lider, FIID: A.lider, FIAA: 'pablo.nieto@demo.local' };
// Personas con grant en cada proceso (para responsables de tarea).
const EQUIPO = {
  FIBI: ['integrante@demo.local', 'laura.vega@demo.local', 'lider@demo.local'],
  FIID: ['ana.torres@demo.local', 'integrante@demo.local', 'laura.vega@demo.local', 'carlos.ruiz@demo.local'],
  FIAA: ['sofia.mejia@demo.local', 'pablo.nieto@demo.local'],
};

/**
 * Plantillas de plan. Cada tarea: [título, índice de responsable, inicio (días desde hoy),
 * fin (días desde hoy), horas, estado final, avance, opciones].
 * opciones: hito, dependeDe (índice global de tarea), motivo (si BLOQUEADA), proc (otro proceso).
 */
const PLANES = {
  // Plan incompleto: tareas sin responsable ni fechas (la guía de pendientes lo señala).
  borrador: {
    periodo: [-5, 80], compromiso: 85,
    fases: [
      { nombre: 'Levantamiento', ini: -5, fin: 14, entregable: 'Documento de requerimientos', tareas: [
        ['Entrevistas con usuarios clave', 0, -5, 5, 12, 'POR_HACER', 0, {}],
        ['Documento de requerimientos', 1, 5, 14, 20, 'POR_HACER', 0, { dependeDe: 0 }],
        ['Tarea sin responsable ni fechas', null, null, null, null, 'POR_HACER', 0, {}],
      ] },
      { nombre: 'Construcción', ini: 15, fin: 60, entregable: 'Solución construida', tareas: [
        ['Modelo de datos', 0, 15, 30, 32, 'POR_HACER', 0, {}],
        ['Desarrollo de la solución', 1, 31, 60, 60, 'POR_HACER', 0, { dependeDe: 3 }],
      ] },
      { nombre: 'Entrega', ini: 61, fin: 80, entregable: 'Puesta en producción', tareas: [
        ['Pruebas de aceptación', 0, 61, 72, 16, 'POR_HACER', 0, {}],
        ['Hito: entrega al usuario', 0, 80, 80, null, 'POR_HACER', 0, { hito: true }],
      ] },
    ],
  },
  completo: {
    periodo: [0, 70], compromiso: 75,
    fases: [
      { nombre: 'Análisis', ini: 0, fin: 14, entregable: 'Análisis aprobado', tareas: [
        ['Revisión de fuentes de datos', 0, 0, 7, 16, 'POR_HACER', 0, {}],
        ['Diseño de la solución', 1, 8, 14, 20, 'POR_HACER', 0, { dependeDe: 0 }],
      ] },
      { nombre: 'Construcción', ini: 15, fin: 55, entregable: 'Solución construida', tareas: [
        ['Construcción de los componentes', 0, 15, 45, 48, 'POR_HACER', 0, { dependeDe: 1 }],
        ['Pruebas integradas', 1, 46, 55, 16, 'POR_HACER', 0, { dependeDe: 2 }],
      ] },
      { nombre: 'Despliegue', ini: 56, fin: 70, entregable: 'Solución en producción', tareas: [
        ['Despliegue y capacitación', 0, 56, 68, 12, 'POR_HACER', 0, { dependeDe: 3 }],
        ['Hito: puesta en marcha', 0, 70, 70, null, 'POR_HACER', 0, { hito: true }],
      ] },
    ],
  },
  // En ejecución con mezcla de estados, atrasos y un bloqueo.
  ejecucion: {
    periodo: [-40, 50], compromiso: 55,
    fases: [
      { nombre: 'Análisis', ini: -40, fin: -20, entregable: 'Análisis aprobado', tareas: [
        ['Levantamiento de requerimientos', 0, -40, -30, 24, 'TERMINADA', 100, {}],
        ['Definición de indicadores', 1, -30, -20, 16, 'TERMINADA', 100, { dependeDe: 0 }],
      ] },
      { nombre: 'Construcción', ini: -19, fin: 20, entregable: 'Solución construida', tareas: [
        ['Modelo de datos', 0, -19, -5, 40, 'EN_REVISION', 100, { dependeDe: 1 }],
        ['Construcción de visualizaciones', 1, -10, 5, 48, 'EN_CURSO', 60, {}],
        ['Integración con fuentes externas', 2, -15, -3, 32, 'EN_CURSO', 35, {}],
        ['Validación con el usuario', 0, 6, 20, 12, 'POR_HACER', 0, { dependeDe: 3 }],
      ] },
      { nombre: 'Entrega', ini: 21, fin: 50, entregable: 'Puesta en producción', tareas: [
        ['Capacitación', 1, 21, 30, 10, 'POR_HACER', 0, {}],
        ['Hito: salida a producción', 0, 50, 50, null, 'POR_HACER', 0, { hito: true }],
      ] },
    ],
  },
  ejecucionBloqueada: {
    periodo: [-30, 60], compromiso: 65,
    fases: [
      { nombre: 'Preparación', ini: -30, fin: -10, entregable: 'Entorno listo', tareas: [
        ['Accesos y entorno', 0, -30, -20, 12, 'TERMINADA', 100, {}],
        ['Carga de datos de muestra', 1, -20, -10, 20, 'TERMINADA', 100, { dependeDe: 0 }],
      ] },
      { nombre: 'Desarrollo', ini: -9, fin: 40, entregable: 'Componente funcional', tareas: [
        ['Entrenamiento del modelo', 0, -9, 10, 60, 'BLOQUEADA', 20, { dependeDe: 1, motivo: 'Falta acceso a los datos históricos del área comercial.' }],
        ['Evaluación del modelo', 1, 11, 25, 24, 'POR_HACER', 0, { dependeDe: 2 }],
        ['Documentación técnica', 1, -5, 3, 16, 'EN_CURSO', 10, {}],
      ] },
      { nombre: 'Entrega', ini: 41, fin: 60, entregable: 'Modelo en uso', tareas: [
        ['Despliegue del modelo', 0, 41, 55, 20, 'POR_HACER', 0, {}],
      ] },
    ],
  },
  // Todo terminado: sirve a los estados de validación en adelante y a los cierres.
  terminado: {
    periodo: [-70, -10], compromiso: -5,
    fases: [
      { nombre: 'Análisis y diseño', ini: -70, fin: -50, entregable: 'Diseño aprobado', tareas: [
        ['Análisis de requerimientos', 0, -70, -60, 16, 'TERMINADA', 100, {}],
        ['Diseño de la solución', 1, -60, -50, 16, 'TERMINADA', 100, { dependeDe: 0 }],
      ] },
      { nombre: 'Construcción y pruebas', ini: -49, fin: -10, entregable: 'Solución probada', tareas: [
        ['Construcción', 0, -49, -25, 40, 'TERMINADA', 100, { dependeDe: 1 }],
        ['Pruebas y ajustes', 1, -24, -10, 16, 'TERMINADA', 100, { dependeDe: 2 }],
      ] },
    ],
  },
};

const PLAN_DE = {
  R10: 'borrador', R11: 'completo', R12: 'ejecucion', R13: 'ejecucion', R14: 'ejecucionBloqueada',
  R15: 'terminado', R16: 'terminado', R17: 'terminado', R18: 'terminado', R19: 'terminado', R20: 'terminado',
};

export async function cargarEjecucion(ctx) {
  const { api } = ctx;
  const jefe = A.jefe;
  const id = (ident) => ctx.personas[ident]?.id;

  for (const clave of Object.keys(PLAN_DE)) {
    const sol = ctx.solicitudes[clave];
    if (!sol || sol.operationalState !== 'COMPROMETIDA') { ctx.api.fallos.push({ paso: `plan ${clave}`, error: `estado previo inesperado: ${sol?.operationalState}` }); continue; }
    const proc = sol.spec.proc;
    const lider = LIDER_DE[proc];
    const plantilla = PLANES[PLAN_DE[clave]];
    const equipo = EQUIPO[proc];

    const plan = await api.paso(`plan ${clave}`, () => api.post(lider, `/requests/${sol.id}/plan`, {
      periodStart: iso(desplazar(plantilla.periodo[0])),
      periodEnd: iso(desplazar(plantilla.periodo[1])),
      commitmentDate: iso(desplazar(plantilla.compromiso)),
      risks: 'Disponibilidad de las fuentes de datos y de los usuarios clave.',
      mitigations: 'Seguimiento semanal con el solicitante y acuerdos de nivel de servicio por escrito.',
    }));
    if (!plan) continue;
    ctx.solicitudes[clave].plan = plan;
    ctx.tareas[clave] = [];

    // Fases y tareas.
    for (const f of plantilla.fases) {
      const fase = await api.paso(`fase ${clave} ${f.nombre}`, () => api.post(lider, `/plans/${plan.id}/phases`, {
        name: f.nombre, startDate: iso(desplazar(f.ini)), endDate: iso(desplazar(f.fin)), deliverable: f.entregable,
      }));
      if (!fase) continue;
      for (const t of f.tareas) {
        const [titulo, idxResp, ini, fin, horas, estado, avance, op] = t;
        const cuerpo = { title: titulo, description: `Tarea de datos de prueba (${titulo}).`, acceptanceCriteria: 'Entregable revisado por el líder del proceso.' };
        if (idxResp !== null) { cuerpo.responsibleUserId = id(equipo[idxResp % equipo.length]); cuerpo.processId = ctx.procesos[proc].id; }
        if (ini !== null) { cuerpo.startDate = iso(desplazar(ini)); cuerpo.endDate = iso(desplazar(fin)); }
        if (horas !== null) cuerpo.estimateHours = horas;
        if (op.hito) cuerpo.isMilestone = true;
        const tarea = await api.paso(`tarea ${clave} ${titulo}`, () => api.post(lider, `/phases/${fase.id}/tasks`, cuerpo));
        ctx.tareas[clave].push(tarea ? { ...tarea, spec: { estado, avance, op, resp: idxResp !== null ? equipo[idxResp % equipo.length] : null } } : null);
      }
    }
    // Dependencias.
    ctx.tareas[clave].forEach((t, i) => {
      t.idx = i;
    });
    let idxGlobal = 0;
    for (const f of plantilla.fases) for (const t of f.tareas) {
      const dep = t[7].dependeDe;
      const tarea = ctx.tareas[clave][idxGlobal];
      const pred = dep !== undefined ? ctx.tareas[clave][dep] : null;
      if (tarea && pred) await api.paso(`dependencia ${clave} ${idxGlobal}->${dep}`, () => api.post(lider, `/tasks/${tarea.id}/dependencies`, { predecessorTaskId: pred.id }));
      idxGlobal += 1;
    }
    ctx.tareas[clave] = ctx.tareas[clave].filter(Boolean);

    if (PLAN_DE[clave] === 'borrador') continue;

    // Envío y autorización del plan.
    const enviado = await api.paso(`enviar plan ${clave}`, () => api.post(lider, `/requests/${sol.id}/plan/submit`));
    if (!enviado || PLAN_DE[clave] === 'completo') continue;
    await api.paso(`autorizar plan ${clave}`, () => api.post(jefe, `/requests/${sol.id}/plan/authorize`));

    // Estados de las tareas.
    for (const t of ctx.tareas[clave]) await llevarTarea(ctx, t, lider);
    await avanzarGobierno(ctx, clave, sol, lider);
  }
  await refrescar(ctx);
}

/** Relee las solicitudes desde la API (estado real) conservando la especificación y el plan. */
export async function refrescar(ctx) {
  for (const [k, v] of Object.entries(ctx.solicitudes)) {
    const r = await ctx.api.paso(`releer ${k}`, () => ctx.api.get(A.jefe, `/requests/${v.id}`));
    if (r) ctx.solicitudes[k] = { ...v, ...r };
  }
}

async function llevarTarea(ctx, t, lider) {
  const { api } = ctx;
  const { estado, avance, op, resp } = t.spec;
  if (estado === 'POR_HACER' || !resp) return;
  const actor = resp;
  const camino = {
    EN_CURSO: ['EN_CURSO'],
    BLOQUEADA: ['EN_CURSO', 'BLOQUEADA'],
    EN_REVISION: ['EN_CURSO', 'EN_REVISION'],
    TERMINADA: ['EN_CURSO', 'EN_REVISION', 'TERMINADA'],
  }[estado];
  for (const paso of camino) {
    const cuerpo = { status: paso };
    if (paso === 'EN_REVISION' || paso === 'TERMINADA') cuerpo.progress = 100;
    if (paso === 'EN_REVISION') cuerpo.evidenceUrl = 'https://ejemplo.demo/evidencias/entregable';
    if (paso === 'BLOQUEADA') cuerpo.blockedReason = op.motivo ?? 'Bloqueo de datos de prueba.';
    if (paso === 'TERMINADA') cuerpo.closingNote = 'Entregable validado.';
    const quien = paso === 'TERMINADA' ? lider : actor;
    const ok = await api.paso(`tarea ${t.title} -> ${paso}`, () => api.patch(quien, `/tasks/${t.id}/status`, cuerpo));
    if (!ok) return;
  }
  if (estado === 'EN_CURSO' || estado === 'BLOQUEADA') {
    await api.paso(`avance ${t.title}`, () => api.patch(actor, `/tasks/${t.id}/progress`, { progress: avance }));
  }
}

const ORDEN_GOBIERNO = ['EN_VALIDACION', 'LISTA_PARA_LIBERAR', 'EN_ESTABILIZACION', 'OPERATIVA'];

/** Lleva la solicitud por los controles GC4/GC5 hasta el estado final indicado. */
async function avanzarGobierno(ctx, clave, sol, lider) {
  const { api } = ctx;
  const meta = ORDEN_GOBIERNO.indexOf(sol.spec.final);
  if (meta < 0) return;
  const base = `/requests/${sol.id}`;
  await api.paso(`${clave} pedir validación`, () => api.post(lider, `${base}/gates/GC4/request-validation`, { note: 'Construcción terminada; se solicita la validación.' }));
  if (meta >= 1) {
    const ejecutor = ctx.personas[A.integrante]?.id;
    await api.paso(`${clave} registrar validación`, () => api.post(lider, `${base}/validations`, {
      validationTypeCode: 'FUNCIONAL_ACEPTACION', testCase: 'Prueba de aceptación funcional con el usuario.', version: '1.0',
      environment: 'Pruebas', resultCode: 'APROBADA', blocking: false, executedByUserId: ejecutor, executedAt: iso(desplazar(-3)),
      evidenceRef: 'https://ejemplo.demo/evidencias/aceptacion', notes: 'Sin observaciones.',
    }));
    await api.paso(`${clave} lista para liberar`, () => api.post(lider, `${base}/gates/GC4/mark-ready`, { note: 'Validaciones completas.' }));
  }
  if (meta >= 2) await api.paso(`${clave} aprobar GC4`, () => api.post(A.jefe, `${base}/gates/GC4/approve`, { authorityNote: 'Liberación autorizada.' }));
  if (meta >= 3) await api.paso(`${clave} confirmar estabilización`, () => api.post(lider, `${base}/gates/GC5/confirm-stabilization`, { note: 'Operación estable.' }));
}