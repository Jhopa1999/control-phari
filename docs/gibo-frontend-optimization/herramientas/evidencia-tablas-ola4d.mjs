#!/usr/bin/env node
// Evidencia antes/después de las tablas del PR 4d (ola 4, BL-102).
// Mide en Chromium las tablas y listas del cierre de la ola: Historial de versiones,
// Validaciones de Controles, Horarios, Festivos, Tareas con datos faltantes, pestañas
// Documentos y Solicitudes del activo, Administradores de SMTP, Solicitantes, Equipo,
// Mis permisos, Panel y Mi trabajo. Guarda capturas a 1440×900 y 1366×768 en los dos
// temas y un JSON por pantalla (columnas, acciones de la primera fila, paginación,
// densidad, región, paradas de teclado y filas visibles sin desplazar).
//
// Uso (web en 3100 y API en 3101, modo dev-header):
//   node docs/gibo-frontend-optimization/herramientas/evidencia-tablas-ola4d.mjs --salida <carpeta> [--solo equipo,panel]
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
const SALIDA = resolve(opt('--salida', 'evidencias-ola4d'));
const SOLO = opt('--solo', '').split(',').filter(Boolean);
mkdirSync(SALIDA, { recursive: true });
const VIEWPORTS = [
  { id: '1440x900', width: 1440, height: 900 },
  { id: '1366x768', width: 1366, height: 768 },
];
const TEMAS = ['light', 'dark'];
async function api(actor, ruta) {
  const r = await fetch(API + ruta, { headers: { 'X-Actor-Id': actor } });
  if (!r.ok) return null;
  return r.json();
}
/** Primera solicitud con validaciones y primer activo con solicitudes y documentos. */
async function contexto() {
  const ctx = { solicitud: null, activo: null, activoDocs: null };
  const solicitudes = (await api('jefe@demo.local', '/requests?pageSize=100')) ?? [];
  for (const s of Array.isArray(solicitudes) ? solicitudes : (solicitudes.rows ?? [])) {
    const v = await api('jefe@demo.local', `/requests/${s.id}/validations`);
    if (Array.isArray(v) && v.length > 0) {
      ctx.solicitud = s.id;
      break;
    }
  }
  const activos = (await api('jefe@demo.local', '/assets')) ?? [];
  let mejor = -1;
  let mejorDocs = -1;
  for (const a of Array.isArray(activos) ? activos : (activos.rows ?? [])) {
    const dd = await api('jefe@demo.local', `/documents?assetId=${a.id}`);
    const nd = Array.isArray(dd) ? dd.length : (dd?.rows?.length ?? 0);
    if (nd > mejorDocs) {
      mejorDocs = nd;
      ctx.activoDocs = a.id;
    }
    const h = await api('jefe@demo.local', `/assets/${a.id}/requests`);
    const n = Array.isArray(h) ? h.length : 0;
    if (n > mejor) {
      mejor = n;
      ctx.activo = a.id;
    }
  }
  return ctx;
}
/** Se ejecuta en la página: describe cada tabla visible y cada lista etiquetada. */
function medir() {
  const vh = window.innerHeight;
  const nombre = (el) =>
    (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
  const tablas = [...document.querySelectorAll('table')]
    .filter((t) => t.getClientRects().length > 0)
    .map((tabla) => {
      const region = tabla.closest('[role="region"]');
      const filas = [...tabla.querySelectorAll('tbody tr')];
      const primera = filas[0];
      const visibles = filas.filter((f) => {
        const r = f.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= vh;
      });
      const pie = (region?.parentElement ?? tabla.parentElement)?.querySelector(
        'nav[aria-label^="Paginación"]',
      );
      const paradas = [...tabla.querySelectorAll('a[href], button, input, select, [tabindex="0"]')].filter(
        (e) => !e.disabled && e.getClientRects().length > 0,
      );
      return {
        tipo: 'tabla',
        nombre: tabla.getAttribute('aria-label') ?? null,
        region: region?.getAttribute('aria-label') ?? null,
        densidad: tabla.getAttribute('data-density'),
        columnas: [...tabla.querySelectorAll('thead th')].map((th) => nombre(th)),
        filas: filas.length,
        alturaPrimeraFila: primera ? Math.round(primera.getBoundingClientRect().height) : null,
        filasVisiblesSinDesplazar: visibles.length,
        accionesPrimeraFila: primera
          ? [...primera.querySelectorAll('button, a[href]')].map((b) => nombre(b)).filter(Boolean)
          : [],
        paginacion: pie ? pie.getAttribute('aria-label') : null,
        textoPaginacion: pie ? (pie.querySelector('p')?.textContent ?? '').trim() : null,
        paradasDeTeclado: paradas.length + (region ? 1 : 0),
        anchoTabla: Math.round(tabla.getBoundingClientRect().width),
        anchoRegion: region ? Math.round(region.getBoundingClientRect().width) : null,
        desbordaHorizontal: region ? region.scrollWidth > region.clientWidth : null,
        alturaRegion: region ? Math.round(region.getBoundingClientRect().height) : null,
      };
    });
  const listas = [...document.querySelectorAll('ul[aria-label]')]
    .filter((u) => u.getClientRects().length > 0 && !u.closest('nav'))
    .map((ul) => {
      const items = [...ul.querySelectorAll(':scope > li')];
      return {
        tipo: 'lista',
        nombre: ul.getAttribute('aria-label'),
        elementos: items.length,
        alturaPrimerElemento: items[0] ? Math.round(items[0].getBoundingClientRect().height) : null,
        textoPrimerElemento: items[0] ? (items[0].textContent ?? '').replace(/\s+/g, ' ').trim() : null,
        alturaTotal: Math.round(ul.getBoundingClientRect().height),
      };
    });
  return [...tablas, ...listas];
}
async function expandir(page) {
  const plegados = page.locator('main button[aria-expanded="false"]');
  for (let i = Math.min(await plegados.count(), 12); i > 0; i -= 1) {
    await plegados.first().click({ timeout: 2000 }).catch(() => undefined);
  }
}
async function esperar(page) {
  await page
    .waitForFunction(() => document.querySelectorAll('[aria-busy="true"]').length === 0, null, { timeout: 30000 })
    .catch(() => undefined);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.fonts.ready);
}
function pantallas(ctx) {
  return [
    {
      id: 'historial-versiones',
      ruta: '/activos/documentos',
      actor: 'jefe@demo.local',
      async previo(page) {
        const directo = page.getByRole('button', { name: /^Historial/ }).first();
        if (await directo.isVisible().catch(() => false)) {
          await directo.click();
        } else {
          await page.getByRole('button', { name: /^(Más acciones|Acciones)/ }).first().click();
          await page.getByRole('menuitem', { name: /Historial/ }).click();
        }
        await page.getByRole('dialog').waitFor({ timeout: 8000 });
      },
    },
    {
      id: 'validaciones-controles',
      ruta: `/administracion/frameworks?requestId=${ctx.solicitud}`,
      actor: 'jefe@demo.local',
      async previo(page) {
        await page.getByRole('tab', { name: /Validaciones/ }).click();
      },
    },
    { id: 'capacidad-horarios', ruta: '/activos/capacidad?vista=horarios', actor: 'jefe@demo.local' },
    { id: 'capacidad-alertas', ruta: '/activos/capacidad?vista=alertas', actor: 'jefe@demo.local' },
    {
      id: 'activo-documentos',
      ruta: `/activos/catalogo/${ctx.activoDocs}`,
      actor: 'jefe@demo.local',
      async previo(page) {
        await page.getByRole('tab', { name: /Documentos/ }).click();
      },
    },
    {
      id: 'activo-solicitudes',
      ruta: `/activos/catalogo/${ctx.activo}`,
      actor: 'jefe@demo.local',
      async previo(page) {
        await page.getByRole('tab', { name: /Solicitudes/ }).click();
      },
    },
    { id: 'smtp-administradores', ruta: '/administracion/configuracion-smtp', actor: 'admin@demo.local' },
    { id: 'solicitantes', ruta: '/administracion/solicitantes', actor: 'admin@demo.local' },
    { id: 'equipo', ruta: '/gobierno/equipo', actor: 'jefe@demo.local' },
    { id: 'mis-permisos', ruta: '/gobierno/mis-permisos', actor: 'jefe@demo.local', expandir: true },
    { id: 'panel', ruta: '/inicio', actor: 'jefe@demo.local' },
    { id: 'mi-trabajo', ruta: '/mi-trabajo', actor: 'jefe@demo.local' },
  ];
}
async function abrir(page, pantalla) {
  await page.goto(`${WEB}${pantalla.ruta}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined);
  if (pantalla.expandir) await expandir(page);
  if (pantalla.previo) await pantalla.previo(page).catch((e) => console.error(`  ! previo ${pantalla.id}: ${e.message}`));
  await esperar(page);
}
async function main() {
  const ctx = await contexto();
  console.log(`contexto: solicitud con validaciones=${ctx.solicitud} activo=${ctx.activo}`);
  const browser = await chromium.launch();
  for (const pantalla of pantallas(ctx)) {
    if (SOLO.length > 0 && !SOLO.includes(pantalla.id)) continue;
    const salida = { ruta: pantalla.ruta, mediciones: {} };
    for (const vp of VIEWPORTS) {
      for (const tema of TEMAS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: tema,
          reducedMotion: 'reduce',
        });
        await context.addInitScript(
          ([a, t]) => {
            localStorage.setItem('actorId', a);
            localStorage.setItem('theme', t);
          },
          [pantalla.actor, tema],
        );
        const page = await context.newPage();
        await abrir(page, pantalla);
        if (tema === 'light') salida.mediciones[vp.id] = await page.evaluate(medir);
        await page.screenshot({ path: join(SALIDA, `${pantalla.id}-${vp.id}-${tema}.png`) });
        await context.close();
      }
    }
    writeFileSync(join(SALIDA, `${pantalla.id}.json`), JSON.stringify(salida, null, 2), 'utf8');
    console.log(`${pantalla.id}: ${salida.mediciones['1440x900'].length} elemento(s) a 1440×900`);
  }
  await browser.close();
}
await main();
