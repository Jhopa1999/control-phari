#!/usr/bin/env node
// Medición de volumen por vista (tarea 5.5 y H-012, ola 4, BL-102). Con los datos de
// cargar-datos.mjs más cargar-volumen.mjs en el entorno aislado, abre cada pantalla con
// el jefe de área a 1440×900 y 1366×768 y mide: filas renderizadas en tablas, elementos
// de lista, nodos DOM totales, texto del pie de paginación y ocupación de la vista
// (alto del contenido de <main> sobre el alto de la ventana, tope 100 %).
// No implementa virtualización: solo informa. Se propone virtualizar si una vista supera
// 200 filas renderizadas o 5000 nodos DOM.
//
// Uso (web en 3100 y API en 3101, modo dev-header):
//   node docs/gibo-frontend-optimization/herramientas/medir-volumen.mjs --salida <carpeta> [--solo mi-trabajo,areas]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (nombre, porDefecto) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : porDefecto;
};
const WEB = opt('--web', 'http://localhost:3100');
const API = opt('--api', 'http://localhost:3101');
const SALIDA = resolve(opt('--salida', 'volumen'));
const SOLO = opt('--solo', '').split(',').filter(Boolean);
mkdirSync(SALIDA, { recursive: true });
const VIEWPORTS = [
  { id: '1440x900', width: 1440, height: 900 },
  { id: '1366x768', width: 1366, height: 768 },
];
const LIMITE_FILAS = 200;
const LIMITE_NODOS = 5000;

async function api(ruta) {
  const r = await fetch(API + ruta, { headers: { 'X-Actor-Id': 'jefe@demo.local' } });
  return r.ok ? r.json() : null;
}
const lista = (x) => (Array.isArray(x) ? x : (x?.rows ?? []));

async function contexto() {
  const ctx = { activo: null, solicitudConPlan: null };
  let mejor = -1;
  for (const a of lista(await api('/assets'))) {
    const h = lista(await api(`/assets/${a.id}/requests`));
    if (h.length > mejor) {
      mejor = h.length;
      ctx.activo = a.id;
    }
  }
  for (const s of lista(await api('/requests?pageSize=200'))) {
    const p = await api(`/requests/${s.id}/plan`);
    if (p && (p.id || p.plan)) {
      const tareas = lista(await api(`/plans/${p.id ?? p.plan.id}/tasks`));
      if (tareas.length > 100) {
        ctx.solicitudConPlan = s.id;
        break;
      }
    }
  }
  return ctx;
}

function pantallas(ctx) {
  return [
    { id: 'inicio-panel', ruta: '/inicio', h012: false },
    { id: 'mi-trabajo', ruta: '/mi-trabajo', h012: true },
    { id: 'actividades-recurrentes', ruta: '/actividades-recurrentes', h012: true },
    { id: 'bitacora', ruta: '/seguimiento/bitacora', h012: true },
    { id: 'areas', ruta: '/administracion/areas', h012: true },
    { id: 'procesos', ruta: '/administracion/procesos', h012: true },
    { id: 'solicitudes', ruta: '/demanda/solicitudes' },
    { id: 'portafolio', ruta: '/seguimiento/portafolio' },
    { id: 'plan', ruta: '/seguimiento/plan' },
    { id: 'reuniones-compromisos', ruta: '/seguimiento/reuniones?tab=mis-abiertos' },
    { id: 'documentos', ruta: '/activos/documentos' },
    { id: 'activos', ruta: '/activos/catalogo' },
    { id: 'activo-solicitudes', ruta: `/activos/catalogo/${ctx.activo}`, pestana: /Solicitudes/ },
    { id: 'capacidad-horarios', ruta: '/activos/capacidad?vista=horarios' },
    { id: 'capacidad-alertas', ruta: '/activos/capacidad?vista=alertas' },
    { id: 'maestras', ruta: '/administracion/maestras' },
    { id: 'equipo', ruta: '/gobierno/equipo' },
    { id: 'auditoria', ruta: '/gobierno/auditoria' },
    { id: 'solicitantes', ruta: '/administracion/solicitantes' },
    { id: 'smtp-administradores', ruta: '/administracion/configuracion-smtp', actor: 'admin@demo.local' },
    { id: 'tokens-acceso', ruta: '/administracion/tokens-acceso', actor: 'admin@demo.local' },
    { id: 'documentos-cierre', ruta: '/administracion/documentos-cierre' },
    { id: 'indicadores', ruta: '/demanda/resumen' },
    { id: 'mis-permisos', ruta: '/gobierno/mis-permisos' },
    ctx.solicitudConPlan
      ? { id: 'ficha-ejecucion', ruta: `/demanda/solicitudes/${ctx.solicitudConPlan}`, expandir: true }
      : null,
  ].filter(Boolean);
}

/** Se ejecuta en la página. */
function medir() {
  const vh = window.innerHeight;
  const main = document.querySelector('main') ?? document.body;
  let fondo = 0;
  for (const el of main.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.height === 0 || r.width === 0) continue;
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'sticky') continue;
    // Las regiones desplazables internas cuentan por su alto visible, no por su scroll.
    fondo = Math.max(fondo, r.bottom + window.scrollY);
  }
  const tablas = [...document.querySelectorAll('table')].filter((t) => t.getClientRects().length > 0);
  const filas = tablas.map((t) => t.querySelectorAll('tbody tr').length);
  const listas = [...document.querySelectorAll('ul[aria-label]')]
    .filter((u) => u.getClientRects().length > 0 && !u.closest('nav'))
    .map((u) => u.querySelectorAll(':scope > li').length);
  const pie = [...document.querySelectorAll('nav[aria-label^="Paginación"] p')].map((p) =>
    (p.textContent ?? '').trim(),
  );
  return {
    tablas: tablas.length,
    filasPorTabla: filas,
    filasTotales: filas.reduce((a, b) => a + b, 0),
    elementosDeLista: listas.reduce((a, b) => a + b, 0),
    nodosDom: document.querySelectorAll('*').length,
    paginacion: pie,
    ocupacionPorcentaje: Math.min(100, Math.round((Math.min(fondo, document.documentElement.scrollHeight) / vh) * 100)),
    altoDocumento: document.documentElement.scrollHeight,
  };
}

async function abrir(page, pantalla) {
  await page.goto(`${WEB}${pantalla.ruta}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => undefined);
  if (pantalla.pestana) await page.getByRole('tab', { name: pantalla.pestana }).first().click().catch(() => undefined);
  if (pantalla.expandir) {
    const plegados = page.locator('main button[aria-expanded="false"]');
    for (let i = Math.min(await plegados.count(), 12); i > 0; i -= 1) {
      await plegados.first().click({ timeout: 2000 }).catch(() => undefined);
    }
  }
  await page
    .waitForFunction(() => document.querySelectorAll('[aria-busy="true"]').length === 0, null, { timeout: 30000 })
    .catch(() => undefined);
  await page.waitForTimeout(800);
}

async function main() {
  const ctx = await contexto();
  console.log(`contexto: activo=${ctx.activo} solicitudConPlan=${ctx.solicitudConPlan}`);
  const browser = await chromium.launch();
  const resultado = {};
  for (const pantalla of pantallas(ctx)) {
    if (SOLO.length > 0 && !SOLO.includes(pantalla.id)) continue;
    resultado[pantalla.id] = { ruta: pantalla.ruta, h012: pantalla.h012 === true, mediciones: {} };
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce' });
      await context.addInitScript((actor) => {
        localStorage.setItem('actorId', actor);
        localStorage.setItem('theme', 'light');
      }, pantalla.actor ?? 'jefe@demo.local');
      const page = await context.newPage();
      await abrir(page, pantalla);
      const m = await page.evaluate(medir);
      resultado[pantalla.id].mediciones[vp.id] = m;
      await context.close();
    }
    const m = resultado[pantalla.id].mediciones['1440x900'];
    const supera = m.filasTotales > LIMITE_FILAS || m.nodosDom > LIMITE_NODOS;
    console.log(
      `${pantalla.id}: filas=${m.filasTotales} lista=${m.elementosDeLista} nodos=${m.nodosDom} ocupación=${m.ocupacionPorcentaje}%${supera ? ' SUPERA EL UMBRAL' : ''}`,
    );
  }
  await browser.close();
  writeFileSync(join(SALIDA, 'volumen.json'), JSON.stringify({ limites: { filas: LIMITE_FILAS, nodos: LIMITE_NODOS }, resultado }, null, 2), 'utf8');
}
await main();
