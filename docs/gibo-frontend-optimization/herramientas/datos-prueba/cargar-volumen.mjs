#!/usr/bin/env node
// Carga un volumen alto de datos en el entorno aislado de auditoría de UI (tarea 5.5
// de la ola 4, BL-102). Se ejecuta DESPUÉS de cargar-datos.mjs. SOLO usa la API real
// (cabecera X-Actor-Id, AUTH_MODE=dev-header) y solo contra localhost:3101.
// Uso: node cargar-volumen.mjs [--api http://localhost:3101] [--escala 1]
import { Cliente, ACTORES as A, desplazar, fecha, iso } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = opt('--api', 'http://localhost:3101');
const escala = Number(opt('--escala', '1'));
if (!/^http:\/\/(localhost|127\.0\.0\.1):3101$/.test(base)) {
  console.error(`Solo se permite la API del entorno de auditoría (localhost:3101). Recibido: ${base}`);
  process.exit(2);
}
const api = new Cliente(base);
const jefe = A.jefe;
const n = (cantidad) => Math.round(cantidad * escala);
const pad = (i) => String(i).padStart(3, '0');
const resumen = {};
const soloExtra = args.includes('--solo-extra');
const soloPlan = args.includes('--solo-plan') || soloExtra;
const solicitudes = [];

const procesos = Object.fromEntries((await api.get(jefe, '/processes')).map((p) => [p.code, p]));
const areas = await api.get(jefe, '/areas');
const fiid = procesos.FIID;
const fibi = procesos.FIBI;
const todos = await api.get(jefe, '/users');
const jefeId = todos.find((u) => u.identifier === A.jefe)?.id;
const liderId = todos.find((u) => u.identifier === A.lider)?.id;

if (!soloPlan) {
// Usuarios (con un rol de integrante en FIID para que el selector de responsables los vea).
const usuarios = [];
for (let i = 1; i <= n(60); i += 1) {
  const u = await api.paso(`usuario ${i}`, () => api.post(jefe, '/users', { identifier: `vol.${pad(i)}@demo.local`, name: `Persona Volumen ${pad(i)}` }));
  if (u) {
    usuarios.push(u);
    await api.paso(`grant ${i}`, () => api.post(jefe, '/grants', { userId: u.id, roleCode: 'INTEGRANTE', processId: i % 2 ? fiid.id : fibi.id }));
  }
}
resumen.usuarios = usuarios.length;

// Solicitantes.
const solicitantes = [];
for (let i = 1; i <= n(80); i += 1) {
  const r = await api.paso(`solicitante ${i}`, () => api.post(jefe, '/requesters', { name: `Solicitante Volumen ${pad(i)}`, email: `solicitante.${pad(i)}@empresa.demo`, areaId: areas[i % areas.length].id }));
  if (r) solicitantes.push(r);
}
resumen.solicitantes = solicitantes.length;

// Solicitudes (REGISTRADA, creadas por el líder del proceso).
for (let i = 1; i <= n(300); i += 1) {
  const proc = i % 2 ? fiid : fibi;
  const actor = proc === fiid ? 'carlos.ruiz@demo.local' : A.lider;
  const s = await api.paso(`solicitud ${i}`, () => api.post(actor, '/requests', {
    title: `Solicitud de volumen ${pad(i)}: ajuste del reporte ${pad(i)}`,
    expectedResult: 'Reporte ajustado y validado con el solicitante.',
    targetDate: iso(desplazar(10 + (i % 60))),
    initialCommitmentDate: iso(desplazar(10 + (i % 60))),
    functionalOwner: solicitantes[i % solicitantes.length]?.name ?? 'Solicitante',
    mainProcessId: proc.id,
    requesterId: solicitantes[i % solicitantes.length]?.id,
  }));
  if (s) solicitudes.push(s);
}
resumen.solicitudes = solicitudes.length;

// Activos y documentos.
const activos = [];
for (let i = 1; i <= n(100); i += 1) {
  const a = await api.paso(`activo ${i}`, () => api.post(jefe, '/assets', {
    processId: (i % 2 ? fiid : fibi).id, name: `Activo de volumen ${pad(i)}`, ownerUserId: usuarios[i % Math.max(usuarios.length, 1)]?.id,
    generalDescription: `Activo ${pad(i)} de datos de volumen.`, dependencies: 'Fuentes corporativas.', documentationRef: 'https://ejemplo.demo/documentacion',
    visibleProcessIds: [],
  }));
  if (!a) continue;
  await api.paso(`activar activo ${i}`, () => api.post(jefe, `/assets/${a.id}/status`, { targetStatus: 'ACTIVO' }));
  activos.push(a);
}
resumen.activos = activos.length;
let documentos = 0;
for (let i = 1; i <= n(100); i += 1) {
  const a = activos[i % Math.max(activos.length, 1)];
  if (!a) break;
  const d = await api.paso(`documento ${i}`, () => api.post(A.lider, '/documents', { assetId: a.id, title: `Documento de volumen ${pad(i)}`, categoryCode: 'TECNICA', kind: 'TEXTO', content: `# Documento ${pad(i)}\n\nContenido de volumen.` }));
  if (d) documentos += 1;
}
resumen.documentos = documentos;

}
// Muchas tareas del jefe: se añaden a un plan en borrador del conjunto base (un plan
// autorizado solo admite ajustes), que luego se envía y se autoriza (Mi trabajo, Plan, Ejecución).
let tareas = 0;
let objetivo = null;
for (let p = 1; p <= 6 && !objetivo && !soloExtra; p += 1) {
  const pagina = await api.get(jefe, `/requests?pageSize=100&page=${p}`);
  for (const r of Array.isArray(pagina) ? pagina : []) {
    const plan = await api.llamar(jefe, 'GET', `/requests/${r.id}/plan`, undefined, { esperar: [200, 404] });
    if (plan && plan.status === 'BORRADOR' && plan.commitmentDate) {
      const fases = await api.get(jefe, `/plans/${plan.id}/phases`);
      if (fases.length > 0 && fases[0].startDate && fases[0].endDate) {
        objetivo = { solicitud: r, plan, fase: fases[0] };
        break;
      }
    }
  }
}
if (objetivo) {
  for (let t = 1; t <= n(150); t += 1) {
    const ok = await api.paso(`tarea ${t}`, () => api.post(A.lider, `/phases/${objetivo.fase.id}/tasks`, {
      title: `Tarea de volumen ${pad(t)}`, description: 'Tarea de datos de volumen.', acceptanceCriteria: 'Revisada por el líder.',
      responsibleUserId: jefeId, processId: objetivo.solicitud.mainProcessId,
      startDate: iso(desplazar(-3 + (t % 20))), endDate: iso(desplazar(3 + (t % 40))), estimateHours: 2,
    }));
    if (ok) tareas += 1;
  }
  await api.paso('enviar plan', () => api.post(A.lider, `/requests/${objetivo.solicitud.id}/plan/submit`));
  await api.paso('autorizar plan', () => api.post(jefe, `/requests/${objetivo.solicitud.id}/plan/authorize`));
}resumen.tareas = tareas;

if (!soloPlan) {
// Maestras (opciones de catálogo).
let maestras = 0;
for (let i = 1; i <= n(150); i += 1) {
  const m = await api.paso(`maestra ${i}`, () => api.post(jefe, '/catalog-items', { catalog: 'DOC_CATEGORY', code: `VOL_${pad(i)}`, label: `Categoría de volumen ${pad(i)}`, sortOrder: 100 + i }));
  if (m) maestras += 1;
}
resumen.maestras = maestras;

// Reunión con compromisos.
let compromisos = 0;
const reunion = await api.paso('reunión', () => api.post(A.lider, '/meetings', {
  processId: fibi.id, title: 'Reunión de volumen', meetingDate: fecha(desplazar(-1)), meetingTime: '09:00', durationMinutes: 60,
  participantUserIds: [], externalParticipants: [], responsibleUserId: liderId,
  agenda: 'Volumen', decisions: '', notes: '',
}));
if (reunion) {
  for (let i = 1; i <= n(60); i += 1) {
    const c = await api.paso(`compromiso ${i}`, () => api.post(A.lider, '/commitments', {
      processId: fibi.id, title: `Compromiso de volumen ${pad(i)}`, dueDate: fecha(desplazar(-5 + (i % 30))), sourceMeetingId: reunion.id,
      assignedUserId: i % 2 ? jefeId : liderId, responsibleUserId: i % 2 ? jefeId : liderId, expectedResult: 'Entregable acordado.',
    }));
    if (c) compromisos += 1;
  }
}
resumen.compromisos = compromisos;
}

// Actividades recurrentes y diarios del jefe (Actividades recurrentes y Bitácora, H-012).
if (soloExtra || !soloPlan) {
  let recurrentes = 0;
  for (let i = 1; i <= n(40); i += 1) {
    const r = await api.paso(`recurrente ${i}`, () => api.post(jefe, '/recurring-activities', {
      title: `Actividad recurrente de volumen ${pad(i)}`, description: 'Actividad de datos de volumen.', activityType: i % 2 ? 'REPORTE' : 'REVISION',
      cadence: i % 3 ? 'SEMANAL' : 'MENSUAL', startDate: iso(desplazar(-20)), anticipationDays: 14, estimatedHours: 2, prepDays: 1,
      requiresEvidence: false, responsibleKind: 'USER', responsibleUserId: jefeId,
    }));
    if (r) recurrentes += 1;
  }
  await api.paso('generar ocurrencias', () => api.post(A.admin, '/recurring-activities/run-generation'));
  resumen.recurrentes = recurrentes;
  let diarios = 0;
  let dia = desplazar(-1);
  for (let i = 0; i < n(10); i += 1) {
    while ([0, 6].includes(dia.getDay())) dia = desplazar(-1, dia);
    const f = fecha(dia);
    const d = await api.paso(`diario ${f}`, () => api.post(jefe, '/worklog/daily', { processId: fibi.id, date: f, dayNotes: 'Jornada de datos de volumen.' }));
    dia = desplazar(-1, dia);
    if (!d) continue;
    await api.paso(`actividad ${f}`, () => api.post(jefe, `/worklog/daily/${d.id}/activities`, { classificationCode: 'INTERNA', hours: 4, description: 'Trabajo interno (datos de volumen).', activityStatus: 'EN_CURSO', result: 'Avance registrado.', justification: 'Actividad no planificada atendida durante la jornada.' }));
    if (i % 2) await api.paso(`enviar diario ${f}`, () => api.post(jefe, `/worklog/daily/${d.id}/submit`));
    diarios += 1;
  }
  resumen.diarios = diarios;
}
console.log(JSON.stringify({ resumen, llamadas: api.llamadas, fallos: api.fallos.length }, null, 2));
if (api.fallos.length > 0) console.log(api.fallos.slice(0, 10).map((f) => `${f.paso}: ${f.error}`).join('\n'));
