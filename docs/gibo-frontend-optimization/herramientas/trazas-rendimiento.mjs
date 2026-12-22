#!/usr/bin/env node
/**
 * Trazas de Performance de Chrome para tablas y gráficos pesados (auditoría de UI, parte 3).
 *
 * Contra la compilación de producción (next start, puerto 3100) y la API de prueba 3101.
 * Por pantalla: carga, y luego una interacción típica (desplazarse por el área de contenido,
 * ordenar una columna si existe, cambiar de semana en Capacidad). Se graba una traza de
 * Chrome (categorías de DevTools Performance, CDP vía Playwright) que se puede abrir en
 * DevTools > Performance o en https://ui.perfetto.dev, y se resumen:
 *   - tareas largas (> 50 ms) del hilo principal del renderizador: cantidad, suma y máxima;
 *   - tiempo de scripting, de estilos/diseño y de pintura;
 *   - contadores CDP Performance.getMetrics (diseños, recálculos de estilo, memoria JS).
 *
 * Uso: node docs/gibo-frontend-optimization/herramientas/trazas-rendimiento.mjs
 * Opciones: --web <url> --salida <dir>
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const WEB = opt('web', 'http://localhost:3100');
const API = 'http://localhost:3101';
const SALIDA = opt('salida', 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/trazas');
if (!/localhost:310[0-2]/.test(WEB)) throw new Error('Solo el entorno aislado.');
fs.mkdirSync(SALIDA, { recursive: true });

const PANTALLAS = [
  ['solicitudes', '/demanda/solicitudes', 'Tabla de solicitudes'],
  ['maestras', '/administracion/maestras', 'Tabla de 205 elementos de Maestras'],
  ['capacidad', '/activos/capacidad', 'Matriz semanal de capacidad'],
  ['portafolio', '/seguimiento/portafolio', 'Portafolio (tarjetas y tablas)'],
  ['resumen', '/demanda/resumen', 'Indicadores de demanda (gráficos propios)'],
  ['inicio', '/inicio', 'Panel del área (barras de distribución)'],
  ['plan', '/seguimiento/plan', 'Plan: tabla de tareas'],
  ['auditoria', '/gobierno/auditoria', 'Tabla de auditoría'],
];

const reqs = await (await fetch(`${API}/requests`, { headers: { 'X-Actor-Id': 'jefe@demo.local' } })).json();
const ejecucion = reqs.find((r) => r.operationalState === 'EN_EJECUCION') ?? reqs[0];

const navegador = await chromium.launch({ headless: true });
const resumen = [];
for (const [id, ruta0, desc] of PANTALLAS) {
  const ruta = id === 'plan' ? `${ruta0}?requestId=${ejecucion.id}` : ruta0;
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('actorId', 'jefe@demo.local'));
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  const reg = { id, ruta, descripcion: desc, interacciones: [] };
  const archivo = path.join(SALIDA, `traza_${id}.json`);
  try {
    // Calienta la caché del servidor y del navegador sin grabar.
    await p.goto(WEB + ruta, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    await p.goto('about:blank');
    await navegador.startTracing(p, { path: archivo, screenshots: false, categories: ['devtools.timeline', 'v8.execute', 'blink.user_timing', 'disabled-by-default-devtools.timeline', 'loading', 'latencyInfo'] });
    const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const t0 = Date.now();
    await p.goto(WEB + ruta, { waitUntil: 'domcontentloaded' });
    await p.locator('h1').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(3000);
    reg.cargaMs = Date.now() - t0;
    reg.filas = await p.locator('tbody tr, [role=row]').count();
    // Interacción 1: desplazamiento por el contenedor con más recorrido.
    const info = await p.evaluate(() => {
      const c = [...document.querySelectorAll('main, main *, body *')].filter((e) => e.scrollHeight > e.clientHeight + 40 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowY));
      c.sort((a, b) => b.scrollHeight - a.scrollHeight);
      const e = c[0] ?? document.scrollingElement;
      e.setAttribute('data-traza-scroll', '1');
      return { alto: e.scrollHeight, visible: e.clientHeight };
    });
    reg.contenedor = info;
    const ts = Date.now();
    for (let i = 1; i <= 8; i += 1) {
      await p.evaluate((i) => { document.querySelector('[data-traza-scroll]').scrollTop = i * 400; }, i);
      await p.waitForTimeout(120);
    }
    reg.interacciones.push({ nombre: 'desplazamiento (8 pasos)', ms: Date.now() - ts });
    // Interacción 2: ordenar por la primera columna ordenable.
    const orden = p.locator('th button, th[aria-sort], [role=columnheader] button').first();
    if (await orden.count()) {
      const t = Date.now();
      await orden.click().catch(() => {});
      await p.waitForTimeout(800);
      reg.interacciones.push({ nombre: 'ordenar una columna', ms: Date.now() - t });
    }
    // Interacción 3 (capacidad): semana siguiente.
    if (id === 'capacidad') {
      const sig = p.getByRole('button', { name: /siguiente|Semana siguiente|›|>/i }).first();
      if (await sig.count()) {
        const t = Date.now();
        await sig.click().catch(() => {});
        await p.waitForTimeout(1500);
        reg.interacciones.push({ nombre: 'cambiar de semana', ms: Date.now() - t });
      }
    }
    const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    reg.cdp = {
      diseños: m1.LayoutCount - m0.LayoutCount,
      recalculosEstilo: m1.RecalcStyleCount - m0.RecalcStyleCount,
      duracionDiseñoMs: Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000),
      duracionEstilosMs: Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000),
      duracionScriptMs: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000),
      duracionTareasMs: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000),
      nodosDom: m1.Nodes, heapJsMB: Math.round(m1.JSHeapUsedSize / 1048576),
    };
    await navegador.stopTracing();
    // Análisis de la traza.
    const traza = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    const ev = traza.traceEvents ?? traza;
    const hilos = new Map();
    for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain') hilos.set(`${e.pid}:${e.tid}`, 0);
    for (const e of ev) {
      const k = `${e.pid}:${e.tid}`;
      if (hilos.has(k) && e.ph === 'X' && e.name === 'RunTask') hilos.set(k, hilos.get(k) + (e.dur ?? 0));
    }
    const [principal] = [...hilos.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
    const mios = ev.filter((e) => `${e.pid}:${e.tid}` === principal && e.ph === 'X');
    const tareas = mios.filter((e) => e.name === 'RunTask').map((e) => e.dur / 1000);
    const largas = tareas.filter((d) => d > 50);
    const suma = (nombres) => Math.round(mios.filter((e) => nombres.includes(e.name)).reduce((s, e) => s + e.dur, 0) / 1000);
    reg.traza = {
      archivo: path.basename(archivo), eventos: ev.length,
      tareasTotal: tareas.length, tareasLargas: largas.length,
      sumaTareasLargasMs: Math.round(largas.reduce((a, b) => a + b, 0)),
      tareaMaximaMs: Math.round(Math.max(0, ...tareas)),
      scriptingMs: suma(['EvaluateScript', 'FunctionCall', 'v8.run', 'V8.Execute', 'EventDispatch', 'TimerFire', 'FireAnimationFrame', 'HitTest']),
      estilosYDisenoMs: suma(['UpdateLayoutTree', 'Layout', 'RecalculateStyles', 'IntersectionObserverController::computeIntersections']),
      pinturaMs: suma(['Paint', 'PrePaint', 'Layerize', 'Commit', 'UpdateLayer']),
    };
    console.log(`${id}: carga ${reg.cargaMs} ms, ${reg.filas} filas, tareas largas ${reg.traza.tareasLargas} (máx ${reg.traza.tareaMaximaMs} ms), diseños ${reg.cdp.diseños}, nodos ${reg.cdp.nodosDom}`);
  } catch (e) {
    reg.error = String(e.message).slice(0, 300);
    console.log(`${id}: ERROR ${reg.error}`);
    try { await navegador.stopTracing(); } catch { /* sin traza activa */ }
  }
  resumen.push(reg);
  fs.writeFileSync(path.join(SALIDA, 'resumen.json'), JSON.stringify({ fecha: new Date().toISOString(), web: WEB, resumen }, null, 1), 'utf8');
  await ctx.close();
}
await navegador.close();
console.log('Listo:', path.join(SALIDA, 'resumen.json'));
process.exit(0);
