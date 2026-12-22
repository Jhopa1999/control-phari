#!/usr/bin/env node
// Carga datos de prueba representativos en el entorno aislado de auditoría de UI.
// SOLO usa la API real (cabecera X-Actor-Id, AUTH_MODE=dev-header). No toca la BD.
// Uso: node cargar-datos.mjs [--api http://localhost:3101] [--forzar]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cliente, ACTORES as A } from './lib.mjs';
import { cargarEstructura } from './fases/01-estructura.mjs';
import { cargarSolicitudes } from './fases/02-solicitudes.mjs';
import { cargarEjecucion } from './fases/03-ejecucion.mjs';
import { cargarCapacidad } from './fases/04-capacidad.mjs';
import { cargarSeguimiento } from './fases/05-seguimiento.mjs';
import { cargarConocimiento } from './fases/06-conocimiento.mjs';
import { cargarComunicacion } from './fases/07-comunicacion.mjs';
import { generarManifiesto } from './manifiesto.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = opt('--api', 'http://localhost:3101');
if (!/^http:\/\/(localhost|127\.0\.0\.1):3101$/.test(base)) {
  console.error(`Solo se permite la API del entorno de auditoría (localhost:3101). Recibido: ${base}`);
  process.exit(2);
}
const api = new Cliente(base);
const ESTADO = path.join(path.dirname(fileURLToPath(import.meta.url)), '.estado-carga.json');

// Salvaguarda: no duplicar datos si ya se cargaron.
const existentes = await api.get(A.jefe, '/requests?pageSize=1');
if (existentes.length > 0 && !args.includes('--forzar')) {
  console.log('Ya hay solicitudes cargadas; no se vuelve a cargar (usa --forzar para repetir). Se regenera solo el manifiesto.');
  const previo = fs.existsSync(ESTADO) ? JSON.parse(fs.readFileSync(ESTADO, 'utf8')) : { limitaciones: [], fallos: [] };
  await generarManifiesto(api, { fallos: previo.fallos, ctx: { limitaciones: previo.limitaciones } });
  process.exit(0);
}

const ctx = { api, personas: {}, procesos: {}, solicitudes: {}, tareas: {}, fallos: api.fallos, limitaciones: [] };
const fases = [
  ['Estructura, usuarios y solicitantes', cargarEstructura],
  ['Solicitudes por estado, triage y priorización', cargarSolicitudes],
  ['Planes, tareas, dependencias, bloqueos y cierres', cargarEjecucion],
  ['Capacidad: horarios, festivos y asignaciones', cargarCapacidad],
  ['Seguimiento: bitácora diaria, semanal, reuniones y recurrentes', cargarSeguimiento],
  ['Conocimiento: activos y documentos', cargarConocimiento],
  ['Comunicación: chat y notificaciones', cargarComunicacion],
];
for (const [nombre, fn] of fases) {
  console.log(`> ${nombre}`);
  try { await fn(ctx); } catch (e) { api.fallos.push({ paso: nombre, error: `ABORTADA: ${e.message}` }); console.error(`  !! fase abortada: ${e.message}`); }
}
fs.writeFileSync(ESTADO, JSON.stringify({ limitaciones: ctx.limitaciones, fallos: api.fallos }, null, 2), 'utf8');
await generarManifiesto(api, { fallos: api.fallos, ctx });
console.log(`Listo. ${api.llamadas} llamadas a la API, ${api.fallos.length} pasos con fallo.`);
if (api.fallos.length) process.exitCode = 0; // los fallos se documentan en el manifiesto
