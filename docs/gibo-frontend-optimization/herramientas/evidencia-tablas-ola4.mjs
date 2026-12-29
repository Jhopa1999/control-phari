#!/usr/bin/env node
// Evidencia antes/después de las tablas migradas en la ola 4 (BL-102).
// Mide en el navegador (Chromium) las tablas de las pantallas de administración
// y guarda capturas y un JSON por pantalla: orden de columnas, acciones de la
// primera fila, ordenación, paginación, densidad, región desplazable, paradas de
// teclado y filas visibles a 1366×768 y 1440×900, además de los estados cargando,
// vacío, sin resultados y error.
//
// Uso (web en 3100 y API en 3101, modo dev-header):
//   node docs/gibo-frontend-optimization/herramientas/evidencia-tablas-ola4.mjs --salida <carpeta> [--solo areas,tokens]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = (nombre, porDefecto) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : porDefecto;
};
const WEB = opt('--web', 'http://localhost:3100');
const SALIDA = resolve(opt('--salida', 'evidencias-ola4'));
const SOLO = opt('--solo', '').split(',').filter(Boolean);
mkdirSync(SALIDA, { recursive: true });

const VIEWPORTS = [
  { id: '1440x900', width: 1440, height: 900 },
  { id: '1366x768', width: 1366, height: 768 },
];
const TEMAS = ['light', 'dark'];

/** Pantallas y los patrones de la API que alimentan su tabla. */
const PANTALLAS = [
  {
    id: 'areas',
    ruta: '/administracion/areas',
    actor: 'admin@demo.local',
    espera: 'Tabla de áreas',
    api: /\/areas(\?|$)/,
    vacio: [],
  },
  {
    id: 'procesos',
    ruta: '/administracion/procesos',
    actor: 'admin@demo.local',
    espera: 'Tabla de procesos',
    api: /\/processes(\?|$)/,
    vacio: [],
  },
  {
    id: 'documentos-cierre',
    ruta: '/administracion/documentos-cierre',
    actor: 'jefe@demo.local',
    espera: 'Tabla de documentos',
    api: /\/closure\/requirements(\?|$)/,
    vacio: null,
  },
  {
    id: 'tokens-acceso',
    ruta: '/administracion/tokens-acceso',
    actor: 'admin@demo.local',
    espera: 'Tokens de acceso de todas las personas',
    api: /\/admin\/access-tokens(\?|$)/,
    vacio: { data: [], total: 0, page: 1, pageSize: 25 },
    filtro: true,
  },
  {
    id: 'ia-catalogo-y-consumo',
    ruta: '/administracion/ia',
    actor: 'admin@demo.local',
    espera: 'Modelos de IA',
    api: /\/admin\/ai\/models(\?|$)/,
    vacio: [],
  },
  // PR 4b: vistas unificadas en DataTable (mismo DOM) más Portafolio y Maestras.
  { id: 'portafolio', ruta: '/seguimiento/portafolio', actor: 'jefe@demo.local', api: /\/portfolio(\?|$)/, vacio: null },
  { id: 'maestras', ruta: '/administracion/maestras', actor: 'jefe@demo.local', api: /\/catalog-items(\?|$)/, vacio: [] },
  { id: 'solicitudes', ruta: '/demanda/solicitudes', actor: 'jefe@demo.local', soloMedir: true },
  { id: 'auditoria', ruta: '/gobierno/auditoria', actor: 'jefe@demo.local', soloMedir: true },
  { id: 'bitacora', ruta: '/seguimiento/bitacora', actor: 'jefe@demo.local', soloMedir: true },
  { id: 'capacidad', ruta: '/activos/capacidad', actor: 'jefe@demo.local', soloMedir: true },
  { id: 'activos', ruta: '/activos/catalogo', actor: 'jefe@demo.local', soloMedir: true },
  { id: 'documentos', ruta: '/activos/documentos', actor: 'jefe@demo.local', soloMedir: true },
  { id: 'aprobaciones', ruta: '/administracion/revision', actor: 'jefe@demo.local', soloMedir: true },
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
      const contenedor = region ?? tabla.parentElement;
      const filas = [...tabla.querySelectorAll('tbody tr')];
      const primera = filas[0];
      const visibles = filas.filter((f) => {
        const r = f.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= vh;
      });
      const pie = contenedor?.parentElement?.querySelector('nav[aria-label^="Paginación"]');
      const paradas = [...tabla.querySelectorAll('a[href], button, input, select, [tabindex="0"]')].filter(
        (e) => !e.disabled && e.getClientRects().length > 0,
      );
      const outline = region ? getComputedStyle(region).outlineStyle : null;
      return {
        region: region?.getAttribute('aria-label') ?? null,
        regionFocusable: region ? region.tabIndex === 0 : false,
        densidad: tabla.getAttribute('data-density'),
        columnas: [...tabla.querySelectorAll('thead th')].map((th) => nombre(th)),
        columnasVisibles: [...tabla.querySelectorAll('thead th')]
          .filter((th) => th.getClientRects().length > 0)
          .map((th) => nombre(th)),
        ordenables: tabla.querySelectorAll('thead th[aria-sort], thead th button').length,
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
        estiloFoco: outline,
      };
    });
}

async function preparar(context, actor, tema) {
  await context.addInitScript(
    ([a, t]) => {
      localStorage.setItem('actorId', a);
      localStorage.setItem('theme', t);
    },
    [actor, tema],
  );
}

async function abrir(page, pantalla) {
  await page.goto(`${WEB}${pantalla.ruta}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => undefined);
  await page
    .waitForFunction(() => document.querySelectorAll('[aria-busy="true"]').length === 0, null, { timeout: 30000 })
    .catch(() => undefined);
  if (pantalla.id.startsWith('ia-')) {
    // Catálogo de modelos y «Por modelo» nacen plegados: se despliegan para medirlos.
    const plegados = page.locator('main button[aria-expanded="false"]');
    for (let i = await plegados.count(); i > 0; i -= 1) {
      await plegados.first().click().catch(() => undefined);
    }
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.fonts.ready);
}

async function main() {
  const browser = await chromium.launch();
  const resumen = {};
  for (const pantalla of PANTALLAS) {
    if (SOLO.length > 0 && !SOLO.includes(pantalla.id)) continue;
    const salida = { ruta: pantalla.ruta, mediciones: {}, estados: {} };
    for (const vp of VIEWPORTS) {
      for (const tema of TEMAS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: tema,
          reducedMotion: 'reduce',
        });
        await preparar(context, pantalla.actor, tema);
        const page = await context.newPage();
        await abrir(page, pantalla);
        const clave = `${vp.id}-${tema}`;
        if (tema === 'light') salida.mediciones[vp.id] = await page.evaluate(medir);
        await page.screenshot({ path: join(SALIDA, `${pantalla.id}-${clave}.png`), fullPage: pantalla.id.startsWith('ia-') });
        await context.close();
      }
    }
    // Estados a 1440×900, tema claro: cargando, vacío, sin resultados y error.
    const vp = VIEWPORTS[0];
    const estados = pantalla.soloMedir ? [] : [
      ['cargando', async (route) => void route /* se deja colgada la petición */],
      ['error', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"fallo simulado"}' })],
    ];
    if (pantalla.vacio !== null && !pantalla.soloMedir) {
      estados.push(['vacio', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(pantalla.vacio) })]);
    }
    for (const [estado, manejador] of estados) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce' });
      await preparar(context, pantalla.actor, 'light');
      const page = await context.newPage();
      await page.route((url) => pantalla.api.test(url.pathname + url.search) && url.port === '3101', manejador);
      await page.goto(`${WEB}${pantalla.ruta}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(estado === 'cargando' ? 2500 : 4000);
      await page.screenshot({ path: join(SALIDA, `${pantalla.id}-estado-${estado}.png`) });
      salida.estados[estado] = {
        ariaBusy: await page.locator('[aria-busy="true"]').count(),
        alertas: await page.locator('[role="alert"]').allInnerTexts(),
        botonesReintentar: await page.getByRole('button', { name: /reintentar/i }).count(),
        estadoVacio: await page.getByText(/aún no hay|no hay /i).first().innerText().catch(() => null),
        tablas: await page.locator('table').count(),
      };
      if (estado === 'vacio' && pantalla.filtro) {
        await page.locator('#tokens-status').selectOption('ACTIVE');
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(SALIDA, `${pantalla.id}-estado-sin-resultados.png`) });
        salida.estados['sin-resultados'] = {
          texto: await page.getByText(/ningún resultado|no hay tokens/i).first().innerText().catch(() => null),
          botonLimpiar: await page.getByRole('button', { name: 'Limpiar filtros' }).count(),
        };
        await page.getByRole('button', { name: 'Limpiar filtros' }).click().catch(() => undefined);
        await page.waitForTimeout(600);
        salida.estados['sin-resultados'].filtroTrasLimpiar = await page.locator('#tokens-status').inputValue();
      }
      await context.close();
    }
    // Teclado: Tab desde la cabecera de la página hasta salir de la primera región de tabla.
    {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, reducedMotion: 'reduce' });
      await preparar(context, pantalla.actor, 'light');
      const page = await context.newPage();
      await abrir(page, pantalla);
      const recorrido = [];
      for (let i = 0; i < 45; i += 1) {
        await page.keyboard.press('Tab');
        const d = await page.evaluate(() => {
          const e = document.activeElement;
          if (!e || e === document.body) return null;
          const region = e.closest('[role="region"]');
          return {
            etiqueta: (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50),
            tag: e.tagName.toLowerCase(),
            enTabla: Boolean(e.closest('table') || (e.getAttribute('role') === 'region' && e.querySelector('table'))),
            region: region?.getAttribute('aria-label') ?? null,
          };
        });
        if (d?.enTabla) recorrido.push(d);
        if (recorrido.length >= 12) break;
      }
      salida.tecladoPrimerasParadasEnTabla = recorrido;
      await context.close();
    }
    writeFileSync(join(SALIDA, `${pantalla.id}.json`), JSON.stringify(salida, null, 2) + '\n', 'utf8');
    resumen[pantalla.id] = Object.fromEntries(
      Object.entries(salida.mediciones).map(([vp, tablas]) => [vp, tablas.map((t) => `${t.region}: ${t.filas} filas, ${t.filasVisiblesSinDesplazar} visibles`)]),
    );
  }
  await browser.close();
  console.log(JSON.stringify(resumen, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
