#!/usr/bin/env node
// Evidencia antes/después de las tablas del PR 4c (ola 4, BL-102).
// Mide en Chromium las tablas de Perfil, Compromisos de Reuniones, Actividades
// recurrentes (Qué me toca, Gestión y Cumplimiento), Indicadores del área y
// Ejecución de la ficha. Guarda capturas a 1440×900 y 1366×768 en los dos temas y
// un JSON por pantalla (columnas, acciones de la primera fila, paginación, densidad,
// región, paradas de teclado y filas visibles sin desplazar).
//
// Uso (web en 3100 y API en 3101, modo dev-header):
//   node docs/gibo-frontend-optimization/herramientas/evidencia-tablas-ola4c.mjs --salida <carpeta> [--solo perfil,indicadores] [--ficha /demanda/solicitudes/<id>]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (nombre, porDefecto) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : porDefecto;
};
const WEB = opt('--web', 'http://localhost:3100');
const SALIDA = resolve(opt('--salida', 'evidencias-ola4c'));
const SOLO = opt('--solo', '').split(',').filter(Boolean);
mkdirSync(SALIDA, { recursive: true });

const VIEWPORTS = [
  { id: '1440x900', width: 1440, height: 900 },
  { id: '1366x768', width: 1366, height: 768 },
];
const TEMAS = ['light', 'dark'];

const PANTALLAS = [
  { id: 'perfil', ruta: '/perfil', actor: 'jefe@demo.local' },
  { id: 'reuniones-compromisos', ruta: '/seguimiento/reuniones?tab=mis-abiertos', actor: 'jefe@demo.local' },
  { id: 'recurrentes-que-me-toca', ruta: '/actividades-recurrentes', actor: 'jefe@demo.local' },
  { id: 'recurrentes-gestion', ruta: '/actividades-recurrentes', actor: 'jefe@demo.local', pestana: /gesti[óo]n/i },
  { id: 'recurrentes-cumplimiento', ruta: '/actividades-recurrentes', actor: 'jefe@demo.local', pestana: /cumplimiento/i },
  { id: 'indicadores', ruta: '/demanda/resumen', actor: 'jefe@demo.local' },
  { id: 'ejecucion-ficha', ruta: opt('--ficha', '/demanda/solicitudes'), actor: 'jefe@demo.local', ficha: true },
];

/** Se ejecuta en la página: describe cada tabla visible. */
function medir() {
  const vh = window.innerHeight;
  const nombre = (el) =>
    (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
  return [...document.querySelectorAll('table')]
    .filter((t) => t.getClientRects().length > 0)
    .map((tabla) => {
      const region = tabla.closest('[role="region"]');
      const filas = [...tabla.querySelectorAll('tbody tr')];
      const primera = filas[0];
      const visibles = filas.filter((f) => {
        const r = f.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= vh;
      });
      const pie = region?.parentElement?.querySelector('nav[aria-label^="Paginación"]');
      const paradas = [...tabla.querySelectorAll('a[href], button, input, select, [tabindex="0"]')].filter(
        (e) => !e.disabled && e.getClientRects().length > 0,
      );
      return {
        nombre: tabla.getAttribute('aria-label') ?? null,
        region: region?.getAttribute('aria-label') ?? null,
        densidad: tabla.getAttribute('data-density'),
        columnas: [...tabla.querySelectorAll('thead th')].map((th) => nombre(th)),
        alineacionColumnas: [...tabla.querySelectorAll('thead th')].map(
          (th) => getComputedStyle(th).textAlign,
        ),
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
      };
    });
}

async function abrir(page, pantalla) {
  await page.goto(`${WEB}${pantalla.ruta}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined);
  if (pantalla.pestana) {
    await page.getByRole('tab', { name: pantalla.pestana }).first().click().catch(() => undefined);
  }
  if (pantalla.ficha) {
    const plegados = page.locator('main button[aria-expanded="false"]');
    for (let i = Math.min(await plegados.count(), 12); i > 0; i -= 1) {
      await plegados.first().click({ timeout: 2000 }).catch(() => undefined);
    }
  }
  await page
    .waitForFunction(() => document.querySelectorAll('[aria-busy="true"]').length === 0, null, { timeout: 30000 })
    .catch(() => undefined);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.fonts.ready);
}

async function main() {
  const browser = await chromium.launch();
  for (const pantalla of PANTALLAS) {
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
    console.log(`${pantalla.id}: ${salida.mediciones['1440x900'].length} tabla(s) a 1440×900`);
  }
  await browser.close();
}

await main();
