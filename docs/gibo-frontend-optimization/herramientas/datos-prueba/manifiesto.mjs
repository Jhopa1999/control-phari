// Genera MANIFIESTO.md con los conteos reales por entidad y estado, leídos de la API.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTORES as A, fecha, desplazar, hoy, mes } from './lib.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const lista = (x) => (Array.isArray(x) ? x : x?.items ?? x?.data ?? x?.rows ?? []);
const contar = (arr, f) => arr.reduce((m, x) => { const k = f(x) ?? '(sin dato)'; m[k] = (m[k] ?? 0) + 1; return m; }, {});
const tabla = (obj, c1 = 'Valor') => {
  const filas = Object.entries(obj).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!filas.length) return '_Sin registros._\n';
  return `| ${c1} | Cantidad |\n|---|---:|\n${filas.map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n`;
};

export async function generarManifiesto(api, { fallos = [], ctx } = {}) {
  const g = async (actor, ruta) => { try { return await api.get(actor, ruta); } catch (e) { fallos.push({ paso: `manifiesto ${ruta}`, error: e.message }); return null; } };
  const jefe = A.jefe;
  const sec = [];
  const add = (titulo, cuerpo) => sec.push(`## ${titulo}\n\n${cuerpo}`);

  // Usuarios y estructura.
  const usuarios = lista(await g(jefe, '/users'));
  const grants = lista(await g(jefe, '/grants'));
  const admins = lista(await g(A.admin, '/admin/users'));
  const porRol = {};
  for (const u of usuarios.filter((x) => x.active)) {
    const p = await g(u.identifier, '/me/permissions');
    for (const gr of p?.grants ?? []) porRol[gr.roleCode] = (porRol[gr.roleCode] ?? 0) + 1;
  }
  const nAdmin = admins.filter((u) => u.isAdmin).length;
  add('Usuarios y estructura',
    `- Usuarios: ${usuarios.length} (activos: ${usuarios.filter((u) => u.active).length}, inactivos: ${usuarios.filter((u) => !u.active).length}).\n` +
    `- Administradores de sistema (flag ADMIN): ${nAdmin}.\n\nGrants activos por rol:\n\n${tabla({ ...porRol, ADMIN_SISTEMA: nAdmin }, 'Rol')}\n` +
    `Usuarios de desarrollo (contraseña del seed solo si se usa el modo jwt; en dev-header se elige con X-Actor-Id): admin@demo.local, jefe@demo.local, lider@demo.local, integrante@demo.local.\n\n` +
    `- Áreas: ${lista(await g(jefe, '/areas')).length}. Procesos: ${lista(await g(jefe, '/processes')).length}.\n`);

  const solicitantes = lista(await g(jefe, '/requesters'));
  const sinCorreo = lista(await g(jefe, '/requesters?withoutEmail=true'));
  add('Solicitantes', `- Solicitantes registrados: ${solicitantes.length} (activos: ${solicitantes.filter((s) => s.active).length}). Sin correo registrado: ${sinCorreo.length}.\n`);

  // Solicitudes.
  const reqs = lista(await g(jefe, '/requests?pageSize=100'));
  const port = await g(jefe, '/portfolio/summary');
  add('Solicitudes',
    `Total en el alcance del jefe: ${reqs.length}.\n\nPor estado operativo:\n\n${tabla(contar(reqs, (r) => r.operationalState), 'Estado')}\n` +
    `Por decisión de triage vigente:\n\n${tabla(contar(reqs.filter((r) => r.currentTriageDecision), (r) => r.currentTriageDecision), 'Decisión')}\n` +
    `Por banda de prioridad:\n\n${tabla(contar(reqs.filter((r) => r.priorityLabel), (r) => r.priorityLabel), 'Prioridad')}\n` +
    `- Con solicitante registrado y correo: ${reqs.filter((r) => r.requesterId && r.requesterHasEmail).length}.\n` +
    `- Con solicitante libre, sin registro ni correo: ${reqs.filter((r) => !r.requesterId).length}.\n` +
    `- Sin proceso principal: ${reqs.filter((r) => !r.mainProcessId).length}.\n` +
    `- Con bloqueo abierto (resumen del portafolio): ${port?.blocked ?? 'n/d'}. Vencidas: ${port?.overdue ?? 'n/d'}.\n`);

  // Planes, fases y tareas.
  const comprometidas = reqs.filter((r) => ['EN_PLANIFICACION', 'EN_EJECUCION', 'EN_VALIDACION', 'LISTA_PARA_LIBERAR', 'EN_ESTABILIZACION', 'OPERATIVA', 'CERRADA'].includes(r.operationalState));
  const planes = []; const tareas = []; let fases = 0; let restr = []; let notas = 0; let deps = 0;
  for (const r of comprometidas) {
    const p = await g(jefe, `/requests/${r.id}/plan`);
    if (!p) continue;
    planes.push(p);
    fases += lista(await g(jefe, `/plans/${p.id}/phases`)).length;
    const ts = lista(await g(jefe, `/plans/${p.id}/tasks`));
    tareas.push(...ts.map((t) => ({ ...t, _req: r })));
    restr.push(...lista(await g(jefe, `/requests/${r.id}/restrictions?scope=project%2Btasks`)));
    const tl = await g(jefe, `/requests/${r.id}/timeline`);
    notas += lista(tl?.items ?? tl).filter((e) => e.kind === 'NOTE' || e.type === 'NOTE' || e.body).length;
  }
  for (const t of tareas) { const d = lista(await g(jefe, `/tasks/${t.id}/dependencies`)); deps += d.length; }
  const hoyS = fecha(hoy());
  const atrasadas = tareas.filter((t) => t.status !== 'TERMINADA' && t.endDate && t.endDate.slice(0, 10) < hoyS);
  add('Planes, fases y tareas',
    `- Planes: ${planes.length}.\n\nPor estado del plan:\n\n${tabla(contar(planes, (p) => p.state ?? p.status), 'Estado del plan')}\n` +
    `- Fases: ${fases}. Tareas: ${tareas.length} (hitos: ${tareas.filter((t) => t.isMilestone).length}). Dependencias entre tareas: ${deps}.\n\n` +
    `Tareas por estado:\n\n${tabla(contar(tareas, (t) => t.status), 'Estado de la tarea')}\n` +
    `- Tareas atrasadas (fin anterior a hoy y no terminadas): ${atrasadas.length}.\n` +
    `- Tareas terminadas: ${tareas.filter((t) => t.status === 'TERMINADA').length}.\n` +
    `- Periodos de restricción (proyecto y tareas): ${restr.length} (abiertos: ${restr.filter((x) => !x.closedAt && !x.endedAt && x.open !== false && !x.endDate).length}).\n` +
    `- Notas de bitácora en las líneas de tiempo de los proyectos: ${notas}.\n`);

  // Capacidad.
  const desde = fecha(desplazar(-30)); const hasta = fecha(desplazar(120));
  const exc = lista(await g(jefe, `/capacity/exceptions?from=${desde}&to=${hasta}`));
  const sch = await g(jefe, '/capacity/schedules');
  const horarios = (sch?.personas ?? []).filter((p) => !p.usaPlantillaPorDefecto);
  const m1 = mes(hoy()); const m2 = mes(desplazar(31));
  const disp = [...lista(await g(jefe, `/capacity/availability?month=${m1}`)), ...lista(await g(jefe, `/capacity/availability?month=${m2}`))];
  const asig = [...lista(await g(jefe, `/capacity/assignments?month=${m1}`)), ...lista(await g(jefe, `/capacity/assignments?month=${m2}`))];
  const resumen = lista(await g(jefe, `/capacity/summary?month=${m1}`));
  add('Capacidad',
    `- Plantilla de horario por defecto: ${sch?.plantilla?.weeklyHours ?? 0} h semanales. Personas con horario propio: ${horarios.length} de ${(sch?.personas ?? []).length} en alcance.\n- Festivos y medios días en la ventana ${desde} a ${hasta}: ${exc.length} (medios días: ${exc.filter((e) => e.workPercent > 0).length}).\n` +
    `- Disponibilidades mensuales (${m1} y ${m2}): ${disp.length}.\n- Asignaciones de horas: ${asig.length}.\n\nEstado de carga del mes ${m1}:\n\n${tabla(contar(resumen, (r) => r.estado), 'Estado')}\n`);

  // Reuniones y compromisos.
  const reu = lista(await g(jefe, '/meetings?pageSize=100'));
  const com = lista(await g(jefe, '/commitments?pageSize=100'));
  add('Reuniones y compromisos',
    `Reuniones: ${reu.length}.\n\n${tabla(contar(reu, (m) => m.state ?? m.status), 'Estado del acta')}\nCompromisos: ${com.length}.\n\n${tabla(contar(com, (c) => c.state ?? c.status), 'Estado del compromiso')}\n` +
    `- Compromisos vencidos y abiertos: ${com.filter((c) => !['COMPLETADO', 'ARCHIVADO'].includes(c.state ?? c.status) && c.dueDate && c.dueDate.slice(0, 10) < hoyS).length}.\n`);

  // Bitácora diaria y semanal.
  const diarios = lista(await g(jefe, '/worklog/daily?pageSize=100'));
  const semanales = lista(await g(jefe, '/weekly-reports'));
  add('Bitácora diaria y reporte semanal',
    `Diarios: ${diarios.length}.\n\n${tabla(contar(diarios, (d) => d.status), 'Estado del diario')}\nReportes semanales: ${semanales.length}.\n\n${tabla(contar(semanales, (d) => d.status), 'Estado del semanal')}\n`);

  // Actividades recurrentes.
  const defs = lista(await g(jefe, '/recurring-activities'));
  const ocs = lista((await g(A.admin, '/recurring-activities/occurrences?scope=all&pageSize=100'))?.data);
  add('Actividades recurrentes',
    `Definiciones: ${defs.length} (pausadas: ${defs.filter((d) => d.active === false).length}).\n\nOcurrencias por estado:\n\n${tabla(contar(ocs, (o) => o.status), 'Estado')}\n`);

  // Activos y documentos.
  const activos = lista(await g(jefe, '/assets?pageSize=100'));
  const docs = lista(await g(jefe, '/documents?pageSize=100'));
  const reqCierre = lista(await g(jefe, '/closure/requirements'));
  const pendCierre = lista(await g(jefe, '/closures/pending'));
  add('Activos, documentos y cierres',
    `Activos: ${activos.length}.\n\n${tabla(contar(activos, (a) => a.status ?? a.state), 'Estado del activo')}\nDocumentos: ${docs.length}.\n\n${tabla(contar(docs, (d) => d.status ?? d.state), 'Estado del documento')}\n` +
    `Por tipo de contenido de la versión vigente: ${JSON.stringify(contar(docs, (d) => d.kind ?? d.currentVersion?.kind))}.\n\n` +
    `- Documentos requeridos para el cierre: ${reqCierre.length} (base: ${reqCierre.filter((r) => r.scope === 'BASE').length}, por proceso: ${reqCierre.filter((r) => r.scope === 'PROCESO').length}).\n` +
    `- Cierres pendientes de aprobación: ${pendCierre.length}. Proyectos cerrados: ${reqs.filter((r) => r.operationalState === 'CERRADA').length}.\n`);

  // Chat y notificaciones.
  const filasChat = [];
  const vistas = new Set();
  for (const a of [A.jefe, A.lider, A.integrante, A.admin, 'laura.vega@demo.local', 'carlos.ruiz@demo.local', 'sofia.mejia@demo.local']) {
    const cs = lista(await g(a, '/chat/conversations'));
    for (const c of cs) if (!vistas.has(c.id)) { vistas.add(c.id); filasChat.push(c); }
  }
  add('Chat',
    `Conversaciones distintas: ${filasChat.length}.\n\n${tabla(contar(filasChat, (c) => `${c.type}${c.visibility ? ' ' + c.visibility : ''}`), 'Tipo')}\n`);
  const filasNot = {};
  for (const a of [A.admin, A.jefe, A.lider, A.integrante]) {
    const n = await g(a, '/notifications');
    const items = lista(n?.items ?? n?.notifications ?? n);
    filasNot[a] = `${items.length} en la bandeja visible; no leídas en total: ${n?.unreadCount ?? 0}`;
  }
  add('Notificaciones', `${Object.entries(filasNot).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`);

  const limit = ctx?.limitaciones ?? [];
  const salida = [
    '# Manifiesto de datos de prueba (entorno de auditoría de UI)',
    '',
    `Generado ${new Date().toISOString()} desde la API real (localhost:3101). Los conteos se leen de las respuestas de la API con el alcance del jefe de área (ve todo); no son supuestos.`,
    '',
    'Origen: `datos-prueba/cargar-datos.mjs` (solo API, cabecera `X-Actor-Id`), sobre la base `gibo-audit-db` (puerto 5434) con migraciones y seed del repositorio.',
    '',
    ...sec,
    '## Limitaciones conocidas',
    '',
    ...(limit.length ? limit.map((l) => `- ${l}`) : ['- (esta ejecución no volvió a cargar datos; ver el manifiesto anterior o repetir con una base nueva)']),
    '- Almacenamiento S3 no conectado: no hay archivos subidos (evidencias de tareas, archivos de documentos, guías de requisitos, adjuntos de ocurrencias). Los documentos y evidencias del conjunto son enlaces.',
    '- No existe operación en la API que lleve una solicitud al estado `RETIRADA`; ninguna solicitud queda en ese estado.',
    '- El estado `BLOQUEADA` de solicitud es un indicador transversal (bloqueo), no un estado operativo: se muestra como indicador en las solicitudes bloqueadas.',
    '- Sin SMTP: no se envían correos (actas, invitaciones, restablecimientos).',
    '',
    '## Pasos que fallaron durante la carga',
    '',
    ...(fallos.length ? fallos.map((f) => `- ${f.paso}: ${String(f.error).slice(0, 220)}`) : ['Ninguno.']),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(AQUI, 'MANIFIESTO.md'), salida, { encoding: 'utf8' });
  console.log(`Manifiesto escrito en ${path.join(AQUI, 'MANIFIESTO.md')}`);
}
