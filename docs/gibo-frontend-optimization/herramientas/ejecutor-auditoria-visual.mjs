#!/usr/bin/env node
/**
 * Ejecutor de la auditoría visual real (fase 2) de GIBO.
 *
 * Solo lee la web de prueba (http://localhost:3100) y la API de prueba (3101) en
 * modo dev-header; el actor se elige con localStorage.actorId. No envía
 * formularios: en la fase «dialogos» solo abre y cierra.
 *
 * Uso (desde la raíz del worktree):
 *   node docs/gibo-frontend-optimization/herramientas/ejecutor-auditoria-visual.mjs --fase roles
 *
 * Fases (una por corrida; reanudable: omite lo ya registrado en el JSONL):
 *   roles      todas las rutas × 4 roles, 1440×900, claro, con axe
 *   oscuro     todas las rutas × jefe, 1440×900, oscuro, con axe
 *   viewports  todas las rutas × jefe, 1280×720, 1366×768, 1920×1080, 2560×1440, claro
 *   zoom       muestra × jefe, zoom 80/100/125/150 % sobre 1440×900, claro
 *   tableta    muestra × jefe, 768×1024 y 375×812, claro y oscuro
 *   dialogos   muestra × jefe, abre diálogos/paneles/formularios (sin enviar)
 *   rolesvp    muestra × lider, integrante, admin, 1280×720 y 1920×1080 (claro)
 *
 * Opciones: --salida <dir>  --web <url>  --api <url>  --solo <fragmento de ruta>  --visible
 *
 * El zoom del navegador se emula con el viewport equivalente: ancho/zoom y alto/zoom
 * con deviceScaleFactor = zoom. El diseño CSS resultante es el del zoom real.
 * Mide el DOM tal como está: oculta solo el indicador de Next en desarrollo
 * (nextjs-portal) para que no tape controles ni cuente como desbordamiento.
 */
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const FASE = opt('fase');
const WEB = opt('web', 'http://localhost:3100');
const API = opt('api', 'http://localhost:3101');
const SALIDA = opt('salida', 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22');
const SOLO = opt('solo', null);
const VISIBLE = args.includes('--visible');
if (!/localhost:310[01]/.test(WEB + API)) throw new Error('Solo se audita el entorno aislado (3100/3101).');

const ROLES = {
  admin: 'admin@demo.local',
  jefe: 'jefe@demo.local',
  lider: 'lider@demo.local',
  integrante: 'integrante@demo.local',
};
const VP = {
  '1280x720': [1280, 720],
  '1366x768': [1366, 768],
  '1440x900': [1440, 900],
  '1920x1080': [1920, 1080],
  '2560x1440': [2560, 1440],
  tableta: [768, 1024],
  movil: [375, 812],
};

// Rutas estáticas (apps/web/src/app/**/page.tsx). Las dinámicas se resuelven por la API.
const RUTAS_BASE = [
  '/inicio', '/aplicaciones', '/mi-trabajo', '/perfil', '/chat', '/catalogs',
  '/actividades-recurrentes',
  '/demanda/resumen', '/demanda/solicitudes', '/demanda/triage', '/demanda/priorizacion',
  '/seguimiento/portafolio', '/seguimiento/proyectos', '/seguimiento/plan', '/seguimiento/tareas',
  '/seguimiento/compromisos', '/seguimiento/reuniones', '/seguimiento/bitacora',
  '/seguimiento/semanal', '/seguimiento/novedades',
  '/activos/catalogo', '/activos/capacidad', '/activos/documentos',
  '/administracion/areas', '/administracion/procesos', '/administracion/maestras',
  '/administracion/solicitantes', '/administracion/frameworks', '/administracion/ia',
  '/administracion/revision', '/administracion/documentos-cierre',
  '/administracion/configuracion-smtp', '/administracion/tokens-acceso',
  '/gobierno/auditoria', '/gobierno/equipo', '/gobierno/mis-permisos',
  '/asistente', '/asistente/nueva',
];
const RUTAS_PUBLICAS = ['/login', '/olvide-contrasena', '/restablecer-contrasena', '/activar-cuenta', '/cambiar-contrasena'];

const MUESTRA = [
  '/inicio', '/mi-trabajo', '/demanda/solicitudes', '/demanda/triage', '/demanda/priorizacion',
  '/seguimiento/portafolio', '/seguimiento/plan', '/seguimiento/tareas', '/seguimiento/compromisos',
  '/seguimiento/reuniones', '/activos/capacidad', '/administracion/maestras', '/administracion/areas',
  '/gobierno/auditoria', '/actividades-recurrentes',
];
const MUESTRA_DIALOGOS = [
  '/demanda/solicitudes', '/demanda/triage', '/seguimiento/portafolio', '/seguimiento/plan',
  '/seguimiento/tareas', '/seguimiento/compromisos', '/seguimiento/reuniones', '/seguimiento/bitacora',
  '/actividades-recurrentes', '/activos/catalogo', '/administracion/maestras', '/administracion/areas',
  '/administracion/procesos', '/administracion/solicitantes', '/gobierno/equipo', '/perfil', '/mi-trabajo',
];

async function rutasDinamicas() {
  const h = { 'X-Actor-Id': ROLES.jefe };
  const out = [];
  try {
    const por = await (await fetch(`${API}/portfolio`, { headers: h })).json();
    if (por[0]) {
      out.push(`/seguimiento/portafolio/${por[0].id}`, `/demanda/solicitudes/${por[0].id}`);
    }
    const act = await (await fetch(`${API}/assets`, { headers: h })).json();
    if (act[0]) out.push(`/activos/catalogo/${act[0].id}`, `/activos/catalogo/${act[0].id}/historial`);
    const asi = await fetch(`${API}/assistant/conversations`, { headers: h });
    if (asi.ok) {
      const c = await asi.json();
      if (Array.isArray(c) && c[0]) out.push(`/asistente/${c[0].id}`);
    }
  } catch (e) {
    console.error('No se pudieron resolver rutas dinámicas:', e.message);
  }
  return out;
}

const slug = (r) => (r === '/' ? 'raiz' : r.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'id').replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '_'));

// ---------- medición en la página ----------
function medir() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  };
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    const c = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 3).join('.');
    if (c) s += `.${c}`;
    const t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return t ? `${s} «${t}»` : s;
  };
  const stat = (arr) => {
    if (!arr.length) return null;
    const a = [...arr].sort((x, y) => x - y);
    return { n: a.length, min: a[0], mediana: a[Math.floor(a.length / 2)], max: a[a.length - 1] };
  };
  const main = document.querySelector('main#contenido') || document.querySelector('main') || document.body;
  const mr = main.getBoundingClientRect();
  const all = [...document.querySelectorAll('body *')].filter((e) => !e.closest('nextjs-portal'));

  // Desbordamiento horizontal
  const de = document.documentElement;
  const docOverflowX = de.scrollWidth - de.clientWidth;
  const fueraDePantalla = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 || r.left < -1) {
      // ignora si un ancestro con overflow recorta/scroll lo contiene
      let p = el.parentElement;
      let contenido = false;
      while (p && p !== document.body) {
        const o = getComputedStyle(p).overflowX;
        if (o !== 'visible') {
          const pr = p.getBoundingClientRect();
          if (pr.right <= vw + 1 && pr.left >= -1) {
            contenido = true;
            break;
          }
        }
        p = p.parentElement;
      }
      if (!contenido && fueraDePantalla.length < 12) fueraDePantalla.push({ el: sel(el), left: Math.round(r.left), right: Math.round(r.right) });
    }
  }
  // Elementos cortados: overflow oculto/clip con contenido más ancho/alto y sin elipsis.
  const cortados = [];
  let truncadosConElipsis = 0;
  for (const el of all) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    const ox = s.overflowX === 'hidden' || s.overflowX === 'clip';
    const oy = s.overflowY === 'hidden' || s.overflowY === 'clip';
    if (!ox && !oy) continue;
    if (el.getBoundingClientRect().width <= 2 || el.getBoundingClientRect().height <= 2) continue; // sr-only
    const exX = ox ? el.scrollWidth - el.clientWidth : 0;
    const exY = oy ? el.scrollHeight - el.clientHeight : 0;
    if (exX > 2 || exY > 2) {
      if (s.textOverflow === 'ellipsis' && exX > 2) {
        truncadosConElipsis++;
        continue;
      }
      if (s.lineClamp && s.lineClamp !== 'none') continue;
      if (cortados.length < 12) cortados.push({ el: sel(el), excesoX: exX, excesoY: exY });
    }
  }
  // Desplazadores internos
  const desplazadores = [];
  for (const el of all) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 150) {
      desplazadores.push({ el: sel(el), alto: el.clientHeight, contenido: el.scrollHeight });
    }
  }
  desplazadores.sort((a, b) => b.contenido - a.contenido);

  // Encabezados y estructura
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const header = [...document.querySelectorAll('body header')].find((e) => e.getBoundingClientRect().width > 100 && e.getBoundingClientRect().height > 10) || null;
  const aside = document.querySelector('aside, nav[aria-label]');
  const h1 = main.querySelector('h1') || document.querySelector('h1');
  const h1s = h1 ? parseFloat(getComputedStyle(h1).fontSize) : null;
  const h2 = [...main.querySelectorAll('h2')].filter(visible).map((e) => parseFloat(getComputedStyle(e).fontSize));

  // Contenido útil y espacio vacío
  let ultimoY = 0;
  let maxDerecha = 0;
  let minIzq = vw;
  for (const el of main.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (!el.children.length || ['IMG', 'SVG', 'CANVAS'].includes(el.tagName.toUpperCase())) {
      ultimoY = Math.max(ultimoY, r.bottom + window.scrollY);
      if (r.right <= vw + 1) maxDerecha = Math.max(maxDerecha, r.right);
      minIzq = Math.min(minIzq, r.left);
    }
  }
  const visibleTop = mr.top > 0 ? mr.top : 0;
  const altoUtilMain = Math.max(0, vh - visibleTop);

  // Botones, inputs, fuentes
  const botones = [...document.querySelectorAll('button, [role=button], a[class*=btn], a[class*=button]')].filter(visible).filter((e) => !e.closest('nextjs-portal'));
  const alturasBtn = botones.map((e) => Math.round(e.getBoundingClientRect().height));
  const inputs = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, [role=combobox]')].filter(visible);
  const alturasInp = inputs.map((e) => Math.round(e.getBoundingClientRect().height));
  const peq = botones.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 24 || r.width < 24; }).slice(0, 8).map(sel);
  const fuentes = {};
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  let n;
  let minFuente = 999;
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue;
    const p = n.parentElement;
    if (!p || !visible(p)) continue;
    const fs = Math.round(parseFloat(getComputedStyle(p).fontSize) * 10) / 10;
    fuentes[fs] = (fuentes[fs] || 0) + n.textContent.trim().length;
    minFuente = Math.min(minFuente, fs);
  }
  const fuentesTop = Object.entries(fuentes).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([px, car]) => ({ px: Number(px), caracteres: car }));

  // Tablas
  const tablas = [...document.querySelectorAll('table, [role=table], [role=grid]')].filter(visible).map((t) => {
    const filas = [...t.querySelectorAll('tbody tr, [role=row]')].filter(visible).filter((r) => !r.querySelector('th, [role=columnheader]'));
    const hs = filas.map((r) => Math.round(r.getBoundingClientRect().height));
    const cab = t.querySelector('thead tr, [role=row]');
    const cols = t.querySelectorAll('thead th, [role=columnheader]').length;
    const r = t.getBoundingClientRect();
    const cont = t.parentElement ? t.parentElement.scrollWidth - t.parentElement.clientWidth : 0;
    return {
      el: sel(t), filas: filas.length, columnas: cols, anchoTabla: Math.round(r.width), altoFilaMediana: hs.length ? stat(hs).mediana : null,
      altoFilaMax: hs.length ? Math.max(...hs) : null, altoEncabezado: cab ? Math.round(cab.getBoundingClientRect().height) : null,
      scrollHorizontalContenedor: cont > 2 ? cont : 0,
    };
  });

  return {
    viewport: { w: vw, h: vh, dpr: window.devicePixelRatio },
    url: location.pathname + location.search,
    titulo: document.title,
    h1: h1 ? (h1.textContent || '').trim().slice(0, 80) : null,
    desbordamiento: { docOverflowX, fueraDePantalla, cortados, truncadosConElipsis },
    documento: { scrollWidth: de.scrollWidth, scrollHeight: de.scrollHeight, alturaVista: vh, scrollVertical: de.scrollHeight > vh + 2 },
    desplazadores: desplazadores.slice(0, 4),
    estructura: { encabezadoGlobal: rect(header), menuLateral: rect(aside), main: rect(main), h1: rect(h1), h1Fuente: h1s, h2Fuentes: stat(h2) },
    contenido: {
      anchoMain: Math.round(mr.width),
      anchoUsadoPct: mr.width ? Math.round(((maxDerecha - Math.max(mr.left, 0)) / mr.width) * 100) : null,
      margenIzq: Math.round(minIzq - mr.left),
      margenDer: Math.round(mr.right - maxDerecha),
      ultimoContenidoY: Math.round(ultimoY),
      vacioInferiorPx: Math.max(0, Math.round(vh - ultimoY)),
      pctVistaOcupadaPorContenido: altoUtilMain ? Math.round((Math.min(ultimoY, vh) - visibleTop) / altoUtilMain * 100) : null,
    },
    botones: { stat: stat(alturasBtn), mayoresA48: alturasBtn.filter((h) => h > 48).length, menoresA24: peq },
    inputs: { stat: stat(alturasInp) },
    fuentes: { body: parseFloat(getComputedStyle(document.body).fontSize), minimo: minFuente === 999 ? null : minFuente, top: fuentesTop },
    tablas,
    textoVisibleCaracteres: (main.innerText || '').length,
  };
}

const CSS_OCULTAR = 'nextjs-portal,[data-nextjs-toast],[data-next-badge-root],#__next-build-watcher{display:none!important}';

async function nuevoContexto(browser, { rol, vpKey, zoom = 1, tema }) {
  const [w, h] = VP[vpKey];
  const ctx = await browser.newContext({
    viewport: { width: Math.round(w / zoom), height: Math.round(h / zoom) },
    deviceScaleFactor: zoom,
    colorScheme: tema === 'oscuro' ? 'dark' : 'light',
    locale: 'es-CO',
    ignoreHTTPSErrors: true,
  });
  const origin = new URL(WEB).origin;
  await ctx.addInitScript(([o, id, t, css]) => {
    if (location.origin !== o) return;
    localStorage.setItem('actorId', id);
    localStorage.setItem('theme', t);
    const poner = () => {
      if (document.getElementById('__aud_css')) return;
      const s = document.createElement('style');
      s.id = '__aud_css';
      s.textContent = css;
      const p = document.head || document.documentElement;
      if (p) p.appendChild(s);
    };
    document.addEventListener('DOMContentLoaded', poner);
    new MutationObserver(poner).observe(document, { childList: true, subtree: true });
    poner();
  }, [origin, ROLES[rol] ?? ROLES.jefe, tema === 'oscuro' ? 'dark' : 'light', CSS_OCULTAR]);
  return ctx;
}

async function estabilizar(page) {
  const t0 = Date.now();
  await page.waitForLoadState('domcontentloaded');
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
  let cargando = true;
  for (let i = 0; i < 12; i++) {
    cargando = await page.evaluate(() => !!document.querySelector('[aria-busy="true"], .animate-pulse, [role=progressbar], [data-loading="true"]'));
    if (!cargando) break;
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(350);
  return { estabilizaMs: Date.now() - t0, indicadoresDeCargaPersisten: cargando };
}

function vigilar(page, origenWeb) {
  const reg = { consola: [], errorPagina: [], fallidas: [], http4xx5xx: [], conteo: new Map() };
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) {
      reg.consola.push({ tipo: m.type(), texto: m.text().slice(0, 400), ubicacion: m.location()?.url?.slice(0, 160) });
    }
  });
  page.on('pageerror', (e) => reg.errorPagina.push(String(e.message).slice(0, 400)));
  page.on('requestfailed', (r) => {
    const f = r.failure()?.errorText || '';
    if (/ERR_ABORTED/.test(f)) return; // cancelación normal de navegación/RSC
    reg.fallidas.push({ metodo: r.method(), url: r.url().slice(0, 200), error: f });
  });
  page.on('response', (r) => {
    const u = r.url();
    if (r.status() >= 400) reg.http4xx5xx.push({ status: r.status(), metodo: r.request().method(), url: u.slice(0, 200) });
  });
  page.on('request', (r) => {
    const u = r.url();
    if (/_next\/|webpack-hmr|__nextjs|\.(png|jpg|svg|woff2?|ico|css)(\?|$)|fonts\./.test(u)) return;
    if (!/^https?:\/\/localhost:310[01]/.test(u)) return;
    if (r.resourceType() === 'document') return;
    const k = `${r.method()} ${u.replace(/[?&]_rsc=[^&]*/, '')}`;
    reg.conteo.set(k, (reg.conteo.get(k) || 0) + 1);
  });
  return reg;
}

async function ejecutaAxe(page, scope) {
  try {
    let b = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']);
    if (scope) b = b.include(scope);
    const r = await b.analyze();
    return {
      violaciones: r.violations.map((v) => ({
        id: v.id, impacto: v.impact, ayuda: v.help, nodos: v.nodes.length,
        objetivos: v.nodes.slice(0, 4).map((n) => n.target.join(' ')),
        resumen: v.nodes[0]?.failureSummary?.split('\n').slice(0, 3).join(' | ').slice(0, 300),
      })),
      pasadas: r.passes.length, incompletas: r.incomplete.length,
    };
  } catch (e) {
    return { error: String(e.message).slice(0, 300) };
  }
}

function leerHechos(jsonl) {
  const s = new Set();
  if (fs.existsSync(jsonl)) {
    for (const l of fs.readFileSync(jsonl, 'utf8').split('\n')) {
      if (!l.trim()) continue;
      try { s.add(JSON.parse(l).clave); } catch { /* línea parcial */ }
    }
  }
  return s;
}

async function auditarPantalla(ctx, ruta, cfg) {
  const { rol, vpKey, zoom = 1, tema, conAxe, dirImg, etiqueta } = cfg;
  const page = await ctx.newPage();
  const reg = vigilar(page);
  const rec = { clave: etiqueta, ruta, rol, viewport: vpKey, zoom, tema, fecha: new Date().toISOString() };
  try {
    const resp = await page.goto(WEB + ruta, { waitUntil: 'domcontentloaded', timeout: 90000 });
    rec.statusDocumento = resp?.status() ?? null;
    Object.assign(rec, await estabilizar(page));
    rec.urlFinal = page.url().replace(WEB, '');
    rec.redirigida = rec.urlFinal.split('?')[0] !== ruta;
    rec.metricas = await page.evaluate(medir);
    const archivo = path.join(dirImg, `${etiqueta}.png`);
    fs.mkdirSync(dirImg, { recursive: true });
    await page.screenshot({ path: archivo, fullPage: true, timeout: 45000 }).catch(async () => {
      await page.screenshot({ path: archivo, fullPage: false, timeout: 45000 });
      rec.capturaSoloVista = true;
    });
    rec.captura = archivo.replace(/\\/g, '/');
    if (conAxe) rec.axe = await ejecutaAxe(page);
    await page.waitForTimeout(200);
    rec.consola = reg.consola;
    rec.errorPagina = reg.errorPagina;
    rec.peticionesFallidas = reg.fallidas;
    rec.respuestasHttpError = reg.http4xx5xx;
    rec.peticionesDuplicadas = [...reg.conteo.entries()].filter(([, c]) => c > 1).map(([k, c]) => ({ peticion: k.slice(0, 200), veces: c }));
    rec.totalPeticionesApi = [...reg.conteo.values()].reduce((a, b) => a + b, 0);
  } catch (e) {
    rec.errorEjecucion = String(e.message).slice(0, 400);
    rec.consola = reg.consola;
  } finally {
    await page.close().catch(() => {});
  }
  return rec;
}

async function dialogos(ctx, ruta, cfg) {
  const { rol, vpKey, tema, dirImg } = cfg;
  const out = [];
  const page = await ctx.newPage();
  const reg = vigilar(page);
  try {
    await page.goto(WEB + ruta, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await estabilizar(page);
    const candidatos = await page.evaluate(() => {
      const re = /^(nueva|nuevo|crear|agregar|añadir|registrar|editar|filtros|más filtros|configurar|invitar|programar|ver detalle|abrir)\b/i;
      const mal = /(eliminar|borrar|cerrar sesión|desactivar|rechazar|enviar|aprobar|autorizar|importar|guardar|confirmar)/i;
      return [...document.querySelectorAll('main button, main [role=button]')]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; })
        .map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' '))
        .filter((t) => t && re.test(t) && !mal.test(t));
    });
    const unicos = [...new Set(candidatos)].slice(0, 4);
    if (!unicos.length) out.push({ clave: `${slug(ruta)}__sin-candidatos`, ruta, rol, viewport: vpKey, tema, nota: 'La pantalla no tiene botones de apertura (nueva/crear/editar/filtros…) visibles para este rol.' });
    let i = 0;
    for (const texto of unicos) {
      i++;
      const clave = `${slug(ruta)}__dlg${i}`;
      const rec = { clave, ruta, rol, viewport: vpKey, tema, boton: texto, fecha: new Date().toISOString() };
      try {
        const urlAntes = page.url();
        const loc = page.locator('main').getByRole('button', { name: texto, exact: true }).first();
        await loc.click({ timeout: 5000 });
        await page.waitForTimeout(700);
        const sup = page.locator('[role=dialog]:visible, [role=alertdialog]:visible, [data-slot=sheet-content]:visible').last();
        const abre = await sup.isVisible().catch(() => false);
        rec.navegoA = page.url() !== urlAntes ? page.url().replace(WEB, '') : null;
        rec.abrioSuperficie = abre;
        const archivo = path.join(dirImg, `${clave}_${vpKey}_${tema}.png`);
        fs.mkdirSync(dirImg, { recursive: true });
        await page.screenshot({ path: archivo, fullPage: false });
        rec.captura = archivo.replace(/\\/g, '/');
        if (abre) {
          rec.superficie = await sup.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const campos = [...el.querySelectorAll('input:not([type=hidden]), select, textarea, [role=combobox]')].filter((e) => e.getBoundingClientRect().width > 0);
            const bts = [...el.querySelectorAll('button')].filter((e) => e.getBoundingClientRect().width > 0);
            const cuerpoScroll = [...el.querySelectorAll('*')].find((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
            return {
              rol: el.getAttribute('role'), x: Math.round(r.x), y: Math.round(r.y), ancho: Math.round(r.width), alto: Math.round(r.height),
              pctAnchoVista: Math.round((r.width / innerWidth) * 100), pctAltoVista: Math.round((r.height / innerHeight) * 100),
              sobresaleDeVista: r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1,
              nombreAccesible: el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || null,
              campos: campos.length, alturasCampos: campos.slice(0, 12).map((e) => Math.round(e.getBoundingClientRect().height)),
              botones: bts.map((b) => ({ t: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 30), h: Math.round(b.getBoundingClientRect().height) })).slice(0, 8),
              desplazaInterno: !!cuerpoScroll, scrollHeight: cuerpoScroll?.scrollHeight ?? null, clientHeight: cuerpoScroll?.clientHeight ?? null,
            };
          });
          rec.axe = await ejecutaAxe(page, '[role=dialog], [role=alertdialog], [data-slot=sheet-content]');
        }
      } catch (e) {
        rec.error = String(e.message).slice(0, 300);
      }
      out.push(rec);
      // cerrar o volver
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(300);
      if (!page.url().includes(ruta)) {
        await page.goto(WEB + ruta, { waitUntil: 'domcontentloaded' }).catch(() => {});
        await estabilizar(page);
      }
    }
    for (const r of out) { r.consolaDeLaPantalla = reg.consola.length; }
  } catch (e) {
    out.push({ clave: `${slug(ruta)}__error`, ruta, rol, error: String(e.message).slice(0, 300) });
  } finally {
    await page.close().catch(() => {});
  }
  return out;
}

async function main() {
  if (!FASE) throw new Error('Indica --fase roles|oscuro|viewports|zoom|tableta|dialogos|rolesvp');
  const dinamicas = await rutasDinamicas();
  const todas = [...RUTAS_BASE, ...dinamicas];
  const filtro = (l) => (SOLO ? l.filter((r) => r.includes(SOLO)) : l);

  // Plan de tareas: cada una = {ruta, rol, vpKey, zoom, tema, conAxe}
  const tareas = [];
  const add = (rutas, roles, vps, temas, { zooms = [1], conAxe = false } = {}) => {
    for (const rol of roles) for (const vpKey of vps) for (const tema of temas) for (const zoom of zooms) for (const ruta of filtro(rutas)) {
      tareas.push({ ruta, rol, vpKey, zoom, tema, conAxe });
    }
  };
  switch (FASE) {
    case 'roles':
      add(todas, ['admin', 'jefe', 'lider', 'integrante'], ['1440x900'], ['claro'], { conAxe: true });
      add(RUTAS_PUBLICAS, ['jefe'], ['1440x900'], ['claro'], { conAxe: true });
      break;
    case 'oscuro':
      add([...todas, ...RUTAS_PUBLICAS], ['jefe'], ['1440x900'], ['oscuro'], { conAxe: true });
      break;
    case 'viewports':
      add(todas, ['jefe'], ['1280x720', '1366x768', '1920x1080', '2560x1440'], ['claro']);
      break;
    case 'zoom':
      add(MUESTRA, ['jefe'], ['1440x900'], ['claro'], { zooms: [0.8, 1, 1.25, 1.5] });
      break;
    case 'tableta':
      add(MUESTRA, ['jefe'], ['tableta', 'movil'], ['claro', 'oscuro']);
      break;
    case 'rolesvp':
      add(MUESTRA, ['lider', 'integrante', 'admin'], ['1280x720', '1920x1080'], ['claro']);
      break;
    case 'dialogos':
      break;
    default:
      throw new Error(`Fase desconocida: ${FASE}`);
  }

  const dirFase = path.join(SALIDA, FASE);
  fs.mkdirSync(dirFase, { recursive: true });
  const jsonl = path.join(dirFase, 'metricas.jsonl');
  const hechos = leerHechos(jsonl);
  const browser = await chromium.launch({ headless: !VISIBLE, args: ['--hide-scrollbars=false'] });
  const t0 = Date.now();
  let n = 0;
  try {
    if (FASE === 'dialogos') {
      const combos = [['1440x900', 'claro'], ['1280x720', 'claro'], ['1440x900', 'oscuro']];
      for (const [vpKey, tema] of combos) {
        const ctx = await nuevoContexto(browser, { rol: 'jefe', vpKey, tema });
        for (const ruta of filtro(MUESTRA_DIALOGOS)) {
          const marca = `dlg:${slug(ruta)}:${vpKey}:${tema}`;
          if (hechos.has(marca)) continue;
          const res = await dialogos(ctx, ruta, { rol: 'jefe', vpKey, tema, dirImg: path.join(dirFase, 'capturas') });
          for (const r of res) fs.appendFileSync(jsonl, JSON.stringify({ ...r, claveBase: marca }) + '\n');
          fs.appendFileSync(jsonl, JSON.stringify({ clave: marca, ruta, hecho: true }) + '\n');
          n++;
          console.log(`[${n}] ${marca} (${res.length} registros)`);
        }
        await ctx.close();
      }
    } else {
      // Agrupa por contexto para reutilizarlo.
      const grupos = new Map();
      for (const t of tareas) {
        const k = `${t.rol}|${t.vpKey}|${t.zoom}|${t.tema}`;
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(t);
      }
      for (const [k, lista] of grupos) {
        const [rol, vpKey, zoomS, tema] = k.split('|');
        const zoom = Number(zoomS);
        const pend = lista.filter((t) => !hechos.has(`${rol}__${vpKey}__z${Math.round(zoom * 100)}__${tema}__${slug(t.ruta)}`));
        if (!pend.length) continue;
        const ctx = await nuevoContexto(browser, { rol, vpKey, zoom, tema });
        for (const t of pend) {
          const etiqueta = `${rol}__${vpKey}__z${Math.round(zoom * 100)}__${tema}__${slug(t.ruta)}`;
          const rec = await auditarPantalla(ctx, t.ruta, { ...t, etiqueta, dirImg: path.join(dirFase, 'capturas', rol, `${vpKey}_z${Math.round(zoom * 100)}_${tema}`) });
          fs.appendFileSync(jsonl, JSON.stringify(rec) + '\n');
          n++;
          console.log(`[${n}/${tareas.length}] ${etiqueta} ${rec.errorEjecucion ? 'ERROR ' + rec.errorEjecucion : 'ok'} (${Math.round((Date.now() - t0) / 1000)}s)`);
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }
  fs.writeFileSync(path.join(dirFase, 'estado.json'), JSON.stringify({ fase: FASE, terminada: true, registrosEjecutadosEnEstaCorrida: n, segundos: Math.round((Date.now() - t0) / 1000), fin: new Date().toISOString() }, null, 2));
  console.log(`FIN ${FASE}: ${n} unidades en ${Math.round((Date.now() - t0) / 1000)}s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
