#!/usr/bin/env node
/**
 * Lighthouse sobre una COMPILACIÓN DE PRODUCCIÓN de la web (auditoría de UI, parte 2).
 *
 * Requisitos previos (los hace quien lo ejecuta, ver resultados-flujos-lighthouse-trazas.md):
 *   1. `next build` de apps/web con NEXT_PUBLIC_AUTH_MODE=dev-header y
 *      NEXT_PUBLIC_API_BASE_URL=http://localhost:3101 (la salida va a apps/web/.next, ignorada por git).
 *   2. `next start -p 3100` sirviendo esa compilación contra la API de prueba 3101.
 *   3. Lighthouse instalado fuera del repositorio (npm i lighthouse en --lh-dir).
 *
 * El actor se fija con localStorage.actorId en el Chromium de Playwright, que Lighthouse
 * controla por el puerto de depuración (sin reiniciar el almacenamiento).
 * Perfil: escritorio (preset desktop de Lighthouse), 3 corridas por pantalla; se informa la mediana.
 *
 * Uso: node docs/gibo-frontend-optimization/herramientas/lighthouse-produccion.mjs
 * Opciones: --web <url> --api <url> --salida <dir> --lh-dir <dir> --corridas <n>
 */
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const WEB = opt('web', 'http://localhost:3100');
const API = opt('api', 'http://localhost:3101');
const SALIDA = opt('salida', 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/lighthouse');
const LH_DIR = opt('lh-dir', 'C:/Users/analistabi2/gibo-ui-audit/lh');
const CORRIDAS = Number(opt('corridas', '3'));
const PUERTO = 9333;
if (!/localhost:310[0-2]/.test(WEB + API)) throw new Error('Solo el entorno aislado.');
fs.mkdirSync(SALIDA, { recursive: true });

const lighthouse = (await import(pathToFileURL(path.join(LH_DIR, 'node_modules/lighthouse/core/index.js')).href)).default;
const headers = { 'X-Actor-Id': 'jefe@demo.local' };
const reqs = await (await fetch(`${API}/requests`, { headers })).json();
const ejecucion = reqs.find((r) => r.operationalState === 'EN_EJECUCION') ?? reqs[0];
const PANTALLAS = [
  ['inicio', '/inicio'],
  ['solicitudes', '/demanda/solicitudes'],
  ['portafolio', '/seguimiento/portafolio'],
  ['plan', `/seguimiento/plan?requestId=${ejecucion.id}`],
  ['capacidad', '/activos/capacidad'],
  ['mi-trabajo', '/mi-trabajo'],
  ['maestras', '/administracion/maestras'],
  ['auditoria', '/gobierno/auditoria'],
];
const mediana = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

const perfil = fs.mkdtempSync(path.join(process.env.TEMP ?? '.', 'lh-perfil-'));
const ctx = await chromium.launchPersistentContext(perfil, { headless: true, viewport: { width: 1350, height: 940 }, args: [`--remote-debugging-port=${PUERTO}`] });
const navegador = { close: async () => { await ctx.close(); fs.rmSync(perfil, { recursive: true, force: true }); } };
const pagina = ctx.pages()[0] ?? (await ctx.newPage());
await pagina.goto(WEB + '/login', { waitUntil: 'domcontentloaded' });
await pagina.evaluate(() => localStorage.setItem('actorId', 'jefe@demo.local'));
await pagina.goto(WEB + '/inicio', { waitUntil: 'domcontentloaded' });
await pagina.waitForTimeout(3000);
console.log('Actor en el navegador:', await pagina.evaluate(() => localStorage.getItem('actorId')), '| título:', await pagina.locator('h1').first().innerText().catch(() => '(sin h1)'));
const resultados = [];
try {
  for (const [id, ruta] of PANTALLAS) {
    const corridas = [];
    for (let i = 1; i <= CORRIDAS; i += 1) {
      const url = WEB + ruta;
      try {
        const r = await lighthouse(url, {
          port: PUERTO, output: 'json', logLevel: 'error', disableStorageReset: true,
          onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
        }, {
          extends: 'lighthouse:default',
          settings: {
            formFactor: 'desktop',
            screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
            throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 },
            emulatedUserAgent: undefined,
            disableStorageReset: true,
          },
        });
        const l = r.lhr;
        fs.writeFileSync(path.join(SALIDA, `${id}_corrida${i}.json`), r.report, 'utf8');
        const a = l.audits;
        const m = (k) => a[k]?.numericValue ?? null;
        corridas.push({
          corrida: i, urlFinal: l.finalDisplayedUrl,
          rendimiento: Math.round((l.categories.performance.score ?? 0) * 100),
          accesibilidad: Math.round((l.categories.accessibility.score ?? 0) * 100),
          buenasPracticas: Math.round((l.categories['best-practices'].score ?? 0) * 100),
          seo: Math.round((l.categories.seo.score ?? 0) * 100),
          fcp: m('first-contentful-paint'), lcp: m('largest-contentful-paint'), tbt: m('total-blocking-time'),
          cls: m('cumulative-layout-shift'), si: m('speed-index'), tti: m('interactive'),
          bytes: m('total-byte-weight'), solicitudes: a['network-requests']?.details?.items?.length ?? null,
          errores: l.runtimeError?.message ?? null,
          fallosAccesibilidad: Object.values(a).filter((x) => x.scoreDisplayMode === 'binary' && x.score === 0 && l.categories.accessibility.auditRefs.some((rf) => rf.id === x.id)).map((x) => x.id),
        });
        console.log(`${id} #${i}: perf ${corridas.at(-1).rendimiento} a11y ${corridas.at(-1).accesibilidad} LCP ${Math.round(corridas.at(-1).lcp)} ms TBT ${Math.round(corridas.at(-1).tbt)} ms CLS ${corridas.at(-1).cls?.toFixed(3)}`);
      } catch (e) {
        corridas.push({ corrida: i, errores: String(e.message).slice(0, 300) });
        console.log(`${id} #${i}: ERROR ${e.message.slice(0, 120)}`);
      }
    }
    const buenas = corridas.filter((c) => c.rendimiento !== undefined);
    resultados.push({
      id, ruta, corridas,
      mediana: buenas.length ? Object.fromEntries(['rendimiento', 'accesibilidad', 'buenasPracticas', 'seo', 'fcp', 'lcp', 'tbt', 'cls', 'si', 'tti', 'bytes'].map((k) => [k, mediana(buenas.map((c) => c[k]))])) : null,
    });
    fs.writeFileSync(path.join(SALIDA, 'resumen.json'), JSON.stringify({ fecha: new Date().toISOString(), web: WEB, perfil: 'escritorio, producción (next start)', resultados }, null, 1), 'utf8');
  }
} finally {
  await navegador.close();
}
console.log('Listo:', path.join(SALIDA, 'resumen.json'));
process.exit(0);
