#!/usr/bin/env node
/**
 * Flujos completos por rol de GIBO (auditoría de UI, parte 1).
 *
 * Recorre el ciclo de una solicitud con la interfaz real (Playwright, Chromium) y
 * el actor de cada rol (modo dev-header: localStorage.actorId):
 *   registro (integrante) → triage (líder) → priorización (líder) → aprobación (jefe)
 *   → plan y tareas (líder) → autorización del plan (jefe) → ejecución de la tarea
 *   (integrante: iniciar, bloquear, desbloquear, revisión) → aceptación (líder)
 *   → capacidad → controles y cierre con documentos (líder, jefe) → chat → bitácora.
 * Después comprueba qué ve y qué no ve cada rol (menú, rutas, datos y API).
 *
 * Solo escribe en el entorno aislado (web 3100, API 3101). Cada paso guarda una
 * captura y anota el modo real: «UI» si la interfaz lo hizo, «UI→API» si la
 * interfaz falló y se completó por la API para poder seguir (con el error), y
 * «API» si es una preparación sin pantalla. Nada se da por aprobado sin resultado.
 *
 * Uso (desde la raíz del worktree):
 *   node docs/gibo-frontend-optimization/herramientas/flujos-por-rol.mjs
 * Opciones: --salida <dir>  --web <url>  --api <url>  --solo-permisos  --visible
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const WEB = opt('web', 'http://localhost:3100');
const API = opt('api', 'http://localhost:3101');
const SALIDA = opt('salida', 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/flujos');
const SOLO_PERMISOS = args.includes('--solo-permisos');
const VISIBLE = args.includes('--visible');
if (!/localhost:310[01]/.test(WEB + API)) throw new Error('Solo se usa el entorno aislado (3100/3101).');

const ACTOR = {
  admin: 'admin@demo.local',
  jefe: 'jefe@demo.local',
  lider: 'lider@demo.local',
  integrante: 'integrante@demo.local',
};
const TS = Date.now();
const TITULO = `AUDITORIA flujo ${TS}`;
fs.mkdirSync(path.join(SALIDA, 'capturas'), { recursive: true });

// ---------- API (preparación y comprobaciones; lo que la UI no cubre se marca) ----------
async function api(actor, metodo, ruta, cuerpo, { permitir } = {}) {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: { 'X-Actor-Id': ACTOR[actor] ?? actor, 'Content-Type': 'application/json; charset=utf-8' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const t = await r.text();
  let d = null;
  try { d = t ? JSON.parse(t) : null; } catch { d = t; }
  const bien = permitir ? permitir.includes(r.status) : r.ok;
  if (!bien) throw new Error(`${metodo} ${ruta} -> ${r.status} ${typeof d === 'string' ? d : JSON.stringify(d)}`.slice(0, 400));
  return { status: r.status, datos: d };
}
const get = async (actor, ruta) => (await api(actor, 'GET', ruta)).datos;

// ---------- Registro de pasos ----------
const pasos = [];
const ctx = {}; // estado compartido entre pasos
let n = 0;
const contextos = {};
let navegador;
async function pagina(rol) {
  if (!contextos[rol]) {
    const c = await navegador.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-CO' });
    await c.addInitScript((a) => {
      window.localStorage.setItem('actorId', a);
      const s = document.createElement('style');
      s.textContent = 'nextjs-portal{display:none!important}';
      document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s));
    }, ACTOR[rol]);
    const p = await c.newPage();
    const consola = [];
    p.on('console', (m) => { if (m.type() === 'error') consola.push(m.text().slice(0, 200)); });
    p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(API)) consola.push(`${r.status()} ${r.request().method()} ${r.url().replace(API, '')}`); });
    contextos[rol] = { c, p, consola };
  }
  return contextos[rol];
}
const lento = (ms = 30000) => ({ timeout: ms });

/**
 * Ejecuta un paso. `ui(page)` hace la acción con la interfaz; `respaldo()` (opcional) la
 * completa por la API si la interfaz falló. `verificar()` comprueba el estado real por la API.
 */
async function paso({ id, rol, nombre, ui, respaldo, verificar, nota }) {
  n += 1;
  const num = String(n).padStart(2, '0');
  const t0 = Date.now();
  const reg = { n, id, rol, nombre, modo: null, resultado: null, error: null, captura: null, consola: [], nota: nota ?? null, ms: 0 };
  const { p, consola } = await pagina(rol);
  const antes = consola.length;
  try {
    await ui(p);
    reg.modo = 'UI';
  } catch (e) {
    reg.error = String(e.message).split('\n')[0].slice(0, 300);
    if (respaldo) {
      try {
        await respaldo();
        reg.modo = 'UI→API';
      } catch (e2) {
        reg.modo = 'UI falló; API falló';
        reg.error += ' | respaldo: ' + String(e2.message).slice(0, 200);
      }
    } else {
      reg.modo = 'UI falló';
    }
  }
  try {
    if (verificar && reg.modo !== 'UI falló' && reg.modo !== 'UI falló; API falló') {
      const v = await verificar();
      reg.resultado = v === true ? 'OK' : `FALLO: ${v}`;
    } else {
      reg.resultado = reg.modo === 'UI' ? 'OK' : 'FALLO';
    }
  } catch (e) {
    reg.resultado = `FALLO: ${String(e.message).slice(0, 200)}`;
  }
  if (reg.modo !== 'UI' && reg.resultado === 'OK') reg.resultado = reg.modo === 'UI→API' ? 'OK (por API)' : reg.resultado;
  const archivo = `capturas/${num}_${rol}_${id}.png`;
  try {
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(SALIDA, archivo), fullPage: false });
    reg.captura = archivo;
  } catch (e) {
    reg.nota = (reg.nota ? reg.nota + ' ' : '') + 'Sin captura: ' + String(e.message).slice(0, 100);
  }
  reg.consola = consola.slice(antes);
  reg.ms = Date.now() - t0;
  pasos.push(reg);
  console.log(`${num} [${rol}] ${nombre}: ${reg.modo} / ${reg.resultado}${reg.error ? ' · ' + reg.error.slice(0, 120) : ''}`);
  guardar();
  return reg;
}
function guardar() {
  fs.writeFileSync(path.join(SALIDA, 'flujos.json'), JSON.stringify({ titulo: TITULO, fecha: new Date().toISOString(), ctx, pasos, permisos: ctx.permisosResultado ?? null }, null, 1), 'utf8');
}
async function ir(p, ruta, esperar) {
  await p.goto(WEB + ruta, { waitUntil: 'domcontentloaded' });
  if (esperar) await esperar.first().waitFor({ state: 'visible', timeout: 45000 });
}
const hoyMas = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

// ======================= FLUJOS =======================
async function flujos() {
  // Preparación (API): proceso común y activo activo.
  const permInt = await get('integrante', '/me/permissions');
  const permLid = await get('lider', '/me/permissions');
  const procInt = new Set(permInt.grants.map((g) => g.processId));
  const comun = permLid.grants.find((g) => procInt.has(g.processId));
  ctx.proceso = { id: comun.processId, codigo: comun.processCode, nombre: comun.processName };
  const activo = (await api('jefe', 'POST', '/assets', { processId: ctx.proceso.id, name: `Activo auditoría ${TS}` })).datos;
  await api('jefe', 'POST', `/assets/${activo.id}/status`, { targetStatus: 'ACTIVO' });
  ctx.activo = { id: activo.id, nombre: activo.name ?? `Activo auditoría ${TS}` };

  // 1. Registro (integrante)
  await paso({
    id: 'registrar-solicitud', rol: 'integrante', nombre: 'Registrar una solicitud desde la pantalla',
    ui: async (p) => {
      await ir(p, '/demanda/solicitudes', p.getByRole('button', { name: 'Nueva solicitud' }));
      await p.getByRole('button', { name: 'Nueva solicitud' }).first().click();
      await p.locator('#sol-title').fill(TITULO);
      await p.getByRole('button', { name: 'Registrar solicitud' }).click();
      await p.getByRole('dialog', { name: 'Nueva solicitud' }).waitFor({ state: 'detached', timeout: 30000 });
      await p.getByText(TITULO).first().waitFor(lento());
    },
    respaldo: async () => { await api('integrante', 'POST', '/requests', { title: TITULO, mainProcessId: ctx.proceso.id }); },
    verificar: async () => {
      const l = await get('integrante', '/requests');
      const r = l.find((x) => x.title === TITULO);
      if (!r) return 'la solicitud no aparece en el listado del integrante';
      ctx.req = { id: r.id, code: r.code };
      return r.operationalState === 'REGISTRADA' ? true : `estado ${r.operationalState}`;
    },
  });
  if (!ctx.req) throw new Error('Sin solicitud: no se puede continuar el flujo.');
  const base = `/requests/${ctx.req.id}`;
  const estadoReq = async () => (await get('jefe', base)).operationalState;

  // 2. Triage (líder)
  await paso({
    id: 'triage', rol: 'lider', nombre: 'Decidir el triage (Continuar, proceso y activo)',
    ui: async (p) => {
      await ir(p, `/demanda/triage?requestId=${ctx.req.id}`, p.getByRole('button', { name: 'Guardar triage' }));
      await p.locator('#triage-main-process').click();
      await p.getByRole('option', { name: ctx.proceso.nombre, exact: true }).click();
      await p.locator('#triage-asset').click();
      await p.getByRole('option', { name: ctx.activo.nombre }).click();
      await p.locator('label:has(#triage-decision-CONTINUAR)').click();
      await p.getByRole('button', { name: 'Guardar triage' }).click();
      await p.getByText('Triage registrado.').waitFor(lento());
    },
    respaldo: async () => {
      await api('lider', 'POST', `${base}/triage`, { decision: 'CONTINUAR', mainProcessId: ctx.proceso.id, participantProcessIds: [ctx.proceso.id] });
      await api('lider', 'POST', `${base}/asset`, { assetId: ctx.activo.id });
    },
    verificar: async () => ((await estadoReq()) === 'EN_TRIAGE' ? true : `estado ${await estadoReq()}`),
  });

  // 3. Priorización (líder)
  await paso({
    id: 'priorizacion', rol: 'lider', nombre: 'Evaluar los ocho criterios de priorización',
    ui: async (p) => {
      await ir(p, `/demanda/priorizacion?requestId=${ctx.req.id}`, p.getByTestId('priority-progress'));
      for (const k of ['impact', 'alignment', 'riskControl', 'urgency', 'scope', 'dataAvailability', 'feasibility', 'reuse']) {
        await p.locator(`label:has(#priority-${k}-4)`).click();
      }
      await p.getByText('Los 8 criterios están evaluados.').waitFor(lento());
      await p.getByRole('button', { name: 'Guardar evaluación' }).click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => {
      await api('lider', 'POST', `${base}/priority`, { impact: 4, alignment: 4, riskControl: 4, urgency: 4, scope: 4, dataAvailability: 4, feasibility: 4, reuse: 4 });
    },
    verificar: async () => {
      const r = await get('jefe', base);
      return r.operationalState === 'BACKLOG_PRIORIZADO' ? true : `estado ${r.operationalState}, puntaje ${r.currentScore}`;
    },
  });

  // 3b. Permiso: el líder NO puede aprobar (solo el jefe). Se comprueba por la API.
  try {
    const r = await api('lider', 'POST', `${base}/approval`, { decision: 'APROBAR' }, { permitir: [401, 403, 404] });
    ctx.lider_aprobar = { status: r.status };
  } catch (e) { ctx.lider_aprobar = { error: e.message }; }

  // 3c. Permiso en la UI: el líder abre Aprobaciones y no debe poder aprobar la solicitud.
  await paso({
    id: 'revision-lider-sin-aprobar', rol: 'lider', nombre: 'El líder abre Aprobaciones: no debe ofrecerse «Aprobar» para la solicitud',
    ui: async (p) => {
      await ir(p, '/administracion/revision');
      await p.waitForTimeout(4000);
      const fila = p.getByRole('row', { name: new RegExp(TITULO) });
      const hay = (await fila.count()) > 0;
      const aprobar = hay ? await fila.getByRole('button', { name: 'Aprobar' }).count() : 0;
      ctx.revision_lider = { filaVisible: hay, botonAprobar: aprobar, textoAcceso: await p.getByText(/No tienes acceso/).count() };
    },
    verificar: async () => {
      const v = ctx.revision_lider;
      return v.botonAprobar === 0 ? true : `el líder ve el botón «Aprobar» (${JSON.stringify(v)})`;
    },
    nota: 'Se registra lo que la pantalla muestra; la API además responde 403 (ver permisos).',
  });

  // 4. Aprobación (jefe)
  await paso({
    id: 'aprobacion', rol: 'jefe', nombre: 'Aprobar la solicitud priorizada (compromete)',
    ui: async (p) => {
      await ir(p, '/administracion/revision');
      const fila = p.getByRole('row', { name: new RegExp(TITULO) });
      await fila.waitFor(lento());
      await fila.getByRole('button', { name: 'Aprobar' }).click();
      const d = p.getByRole('alertdialog');
      await d.getByTestId('approve-summary').waitFor(lento());
      await d.getByRole('button', { name: 'Aprobar compromiso' }).click();
      await p.getByText('Solicitud aprobada. Pasa a Comprometida.').waitFor(lento());
    },
    respaldo: async () => { await api('jefe', 'POST', `${base}/approval`, { decision: 'APROBAR' }); },
    verificar: async () => ((await estadoReq()) === 'COMPROMETIDA' ? true : `estado ${await estadoReq()}`),
  });
  await flujosPlan(base, estadoReq);
}

// ---------- Plan, ejecución, capacidad, cierre, chat, bitácora ----------
async function flujosPlan(base, estadoReq) {
  const tituloTarea = `Tarea auditoría ${TS}`;
  const integ = await get('integrante', '/me/permissions');
  const integNombre = integ.name;
  ctx.integrante = { id: integ.userId, nombre: integNombre };
  ctx.tarea = { titulo: tituloTarea };
  const fIni = hoyMas(0);
  const fFin = hoyMas(9);
  const planUrl = `/seguimiento/plan?requestId=${ctx.req.id}`;
  const planApi = async () => (await get('lider', `${base}/plan`));
  const tareaApi = async () => {
    const pl = await planApi();
    const ts = await get('lider', `/plans/${pl.id}/tasks`);
    return (Array.isArray(ts) ? ts : ts.value ?? ts.tasks ?? []).find((x) => x.title === tituloTarea) ?? null;
  };

  // 5a. Plan: crear plan, fase y tarea (líder)
  await paso({
    id: 'plan-fase-tarea', rol: 'lider', nombre: 'Crear el plan, una fase y una tarea con responsable, fechas y horas',
    ui: async (p) => {
      await ir(p, planUrl, p.getByRole('button', { name: /Crear plan|Nueva fase/ }));
      if (await p.getByRole('button', { name: 'Crear plan' }).count()) await p.getByRole('button', { name: 'Crear plan' }).first().click();
      await p.getByRole('button', { name: 'Nueva fase' }).first().click(lento());
      await p.locator('#phase-name').fill('Fase de auditoría');
      await p.locator('#phase-start').fill(fIni);
      await p.locator('#phase-end').fill(hoyMas(14));
      await p.getByRole('button', { name: 'Crear fase' }).click();
      await p.locator('#phase-name').waitFor({ state: 'detached', timeout: 20000 });
      await p.getByRole('button', { name: 'Agregar tarea' }).first().click(lento());
      await p.locator('#task-title').fill(tituloTarea);
      await p.locator('#task-responsible').click();
      await p.getByRole('option', { name: integNombre }).click();
      await p.locator('#task-hours').fill('8');
      await p.locator('#task-start').fill(fIni);
      await p.locator('#task-end').fill(fFin);
      await p.getByRole('button', { name: 'Crear tarea' }).click();
      await p.locator('#task-title').waitFor({ state: 'detached', timeout: 20000 });
      await p.getByText(tituloTarea).first().waitFor(lento());
    },
    respaldo: async () => {
      const pl = (await api('lider', 'POST', `${base}/plan`, {}, { permitir: [200, 201, 409] })).datos;
      const plan = pl && pl.id ? pl : await planApi();
      let fases = await get('lider', `/plans/${plan.id}/phases`);
      let fase = fases[0];
      if (!fase) fase = (await api('lider', 'POST', `/plans/${plan.id}/phases`, { name: 'Fase de auditoría', startDate: fIni, endDate: hoyMas(14) })).datos;
      if (!(await tareaApi())) await api('lider', 'POST', `/phases/${fase.id}/tasks`, { title: tituloTarea, responsibleUserId: ctx.integrante.id, startDate: fIni, endDate: fFin, estimateHours: 8 });
    },
    verificar: async () => {
      const t = await tareaApi();
      if (!t) return 'la tarea no aparece en el plan';
      ctx.tarea = { ...ctx.tarea, id: t.id, code: t.code };
      return t.responsibleUserId === ctx.integrante.id ? true : 'responsable distinto del esperado';
    },
  });
  if (!ctx.tarea.id) throw new Error('Sin tarea: no se puede continuar.');

  // 5b. Enviar el plan a autorización (líder): compromiso y envío
  await paso({
    id: 'plan-enviar', rol: 'lider', nombre: 'Fijar el compromiso y enviar el plan a autorización',
    ui: async (p) => {
      await ir(p, planUrl, p.locator('#plan-commitment'));
      await p.locator('#plan-commitment').fill(fFin);
      await p.getByRole('button', { name: 'Guardar datos del plan' }).click();
      await p.waitForTimeout(1500);
      await p.getByRole('button', { name: 'Enviar a autorización' }).click();
      const d = p.getByRole('alertdialog').or(p.getByRole('dialog'));
      if (await d.count()) await d.getByRole('button', { name: /Enviar/ }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => {
      await api('lider', 'PATCH', `${base}/plan`, { commitmentDate: fFin });
      await api('lider', 'POST', `${base}/plan/submit`, {});
    },
    verificar: async () => ((await planApi()).status === 'EN_AUTORIZACION' ? true : `plan ${(await planApi()).status}`),
  });

  // 6. Autorizar el plan (jefe)
  await paso({
    id: 'plan-autorizar', rol: 'jefe', nombre: 'Autorizar el plan (Aprobaciones)',
    ui: async (p) => {
      await ir(p, '/administracion/revision');
      const btn = p.getByText(TITULO).first().locator('xpath=ancestor::*[.//button[normalize-space()="Autorizar"]][1]').getByRole('button', { name: 'Autorizar' });
      await btn.waitFor(lento());
      await btn.click();
      const d = p.getByRole('alertdialog').or(p.getByRole('dialog'));
      await d.getByRole('button', { name: /Autorizar/ }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('jefe', 'POST', `${base}/plan/authorize`, {}); },
    verificar: async () => ((await planApi()).status === 'AUTORIZADO' ? true : `plan ${(await planApi()).status}`),
  });

  // 7. Ejecución (integrante): empezar la tarea
  const tarea = () => get('integrante', `/tasks/${ctx.tarea.id}`);
  const abrirTarea = async (p) => {
    await ir(p, '/mi-trabajo', p.locator('#mt-buscar'));
    await p.locator('#mt-buscar').fill(tituloTarea);
    await p.waitForTimeout(800);
  };
  await paso({
    id: 'tarea-empezar', rol: 'integrante', nombre: 'Empezar la tarea desde Mi trabajo',
    ui: async (p) => {
      await abrirTarea(p);
      await p.getByRole('button', { name: `Empezar: ${tituloTarea}` }).click(lento());
      await p.waitForTimeout(2000);
    },
    respaldo: async () => { await api('integrante', 'PATCH', `/tasks/${ctx.tarea.id}/status`, { status: 'EN_CURSO' }); },
    verificar: async () => ((await tarea()).status === 'EN_CURSO' ? true : `estado ${(await tarea()).status}`),
  });

  // 8. Bloqueo
  const MOTIVO = 'Falta el acceso al servidor de pruebas (auditoría)';
  await paso({
    id: 'tarea-bloquear', rol: 'integrante', nombre: 'Marcar la tarea como bloqueada con motivo',
    ui: async (p) => {
      await abrirTarea(p);
      await p.getByRole('button', { name: new RegExp(`Cambiar estado de «${tituloTarea}»`) }).click(lento());
      await p.getByRole('menuitem', { name: /Bloquead/i }).click();
      const d = p.getByRole('dialog');
      await d.getByRole('textbox').fill(MOTIVO);
      await d.getByRole('button', { name: 'Marcar como bloqueada' }).click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('integrante', 'PATCH', `/tasks/${ctx.tarea.id}/status`, { status: 'BLOQUEADA', blockedReason: MOTIVO }); },
    verificar: async () => { const t = await tarea(); return t.status === 'BLOQUEADA' ? true : `estado ${t.status}`; },
  });
  // El bloqueo debe verse en el portafolio / proyecto (jefe).
  await paso({
    id: 'bloqueo-visible-jefe', rol: 'jefe', nombre: 'El jefe ve el bloqueo en el proyecto',
    ui: async (p) => {
      await ir(p, `/seguimiento/portafolio/${ctx.req.id}`);
      await p.waitForTimeout(5000);
      ctx.bloqueoVisible = (await p.getByText(/Bloquead/i).count()) + (await p.getByText(MOTIVO).count());
    },
    verificar: async () => (ctx.bloqueoVisible > 0 ? true : 'la pantalla del proyecto no muestra el bloqueo ni su motivo'),
  });
  await paso({
    id: 'tarea-desbloquear', rol: 'integrante', nombre: 'Desbloquear la tarea (volver a En curso)',
    ui: async (p) => {
      await abrirTarea(p);
      await p.getByRole('button', { name: new RegExp(`Cambiar estado de «${tituloTarea}»`) }).click(lento());
      await p.getByRole('menuitem', { name: /Reanudar|Desbloquear|Retomar|En curso|Continuar/i }).first().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('integrante', 'PATCH', `/tasks/${ctx.tarea.id}/status`, { status: 'EN_CURSO' }); },
    verificar: async () => ((await tarea()).status === 'EN_CURSO' ? true : `estado ${(await tarea()).status}`),
  });
  // Enviar a revisión con evidencia (enlace).
  await paso({
    id: 'tarea-revision', rol: 'integrante', nombre: 'Enviar la tarea a revisión con avance y evidencia',
    ui: async (p) => {
      await abrirTarea(p);
      await p.getByRole('button', { name: `Enviar a revisión: ${tituloTarea}` }).click(lento());
      const d = p.getByRole('dialog');
      await d.waitFor(lento());
      const prog = d.getByRole('button', { name: /avance|100/i });
      if (await prog.count()) { await prog.first().click(); await p.waitForTimeout(1500); }
      const ev = d.getByLabel('Nota o enlace de evidencia');
      if (await ev.count()) await ev.fill('https://ejemplo.demo/evidencias/auditoria');
      await d.getByRole('button', { name: 'Enviar a revisión' }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('integrante', 'PATCH', `/tasks/${ctx.tarea.id}/status`, { status: 'EN_REVISION', progress: 100, evidenceUrl: 'https://ejemplo.demo/evidencias/auditoria' }); },
    verificar: async () => ((await tarea()).status === 'EN_REVISION' ? true : `estado ${(await tarea()).status}`),
  });
  // Aceptación (líder).
  await paso({
    id: 'tarea-aceptar', rol: 'lider', nombre: 'Aceptar (terminar) la tarea en revisión',
    ui: async (p) => {
      await ir(p, '/mi-trabajo');
      await p.waitForTimeout(3000);
      await p.getByRole('button', { name: /Por aprobar/ }).first().click();
      await p.waitForTimeout(1200);
      const b = p.getByRole('button', { name: new RegExp(`(Aceptar|Terminar|Aprobar).*${tituloTarea}|${tituloTarea}.*(Aceptar|Terminar|Aprobar)`) });
      await b.first().click(lento(15000));
      const d = p.getByRole('alertdialog').or(p.getByRole('dialog'));
      if (await d.count()) await d.getByRole('button', { name: /Aceptar|Terminar|Aprobar/ }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('lider', 'PATCH', `/tasks/${ctx.tarea.id}/status`, { status: 'TERMINADA', progress: 100, closingNote: 'Aceptada en la auditoría.' }); },
    verificar: async () => ((await get('lider', `/tasks/${ctx.tarea.id}`)).status === 'TERMINADA' ? true : `estado ${(await get('lider', `/tasks/${ctx.tarea.id}`)).status}`),
  });

  // 9. Capacidad (líder): la tarea planificada pesa en la semana del responsable.
  await paso({
    id: 'capacidad', rol: 'lider', nombre: 'Capacidad: la pantalla carga la matriz semanal y refleja a la persona asignada',
    ui: async (p) => {
      await ir(p, '/activos/capacidad');
      await p.waitForTimeout(6000);
      ctx.capacidadTexto = (await p.locator('main').innerText()).slice(0, 4000);
    },
    verificar: async () => {
      const w = await get('lider', '/capacity/weekly').catch((e) => `error ${e.message}`);
      ctx.capacidadApi = typeof w === 'string' ? w : JSON.stringify(w).slice(0, 600);
      const nombre = ctx.integrante.nombre.split(' ')[0];
      return ctx.capacidadTexto.includes(nombre) ? true : `el nombre «${nombre}» no aparece en el texto de la pantalla de capacidad (API: ${ctx.capacidadApi.slice(0, 160)})`;
    },
  });

  // 10. Gobierno (preparación por API: GC4/GC5) y documentos de cierre.
  await paso({
    id: 'gobierno-gc4-gc5', rol: 'lider', nombre: 'Controles de gobierno hasta Operativa (preparación por API)',
    ui: async (p) => {
      await ir(p, `/administracion/frameworks?requestId=${ctx.req.id}`);
      await p.waitForTimeout(3000);
      throw new Error('Los controles GC4/GC5 se completan por la API: el flujo de la pantalla de controles no se automatizó en esta corrida.');
    },
    respaldo: async () => {
      await api('lider', 'POST', `${base}/gates/GC4/request-validation`, { note: 'Construcción terminada.' });
      await api('lider', 'POST', `${base}/validations`, { validationTypeCode: 'FUNCIONAL_ACEPTACION', testCase: 'Aceptación funcional', version: '1.0', environment: 'Pruebas', resultCode: 'APROBADA', blocking: false, executedByUserId: ctx.integrante.id, executedAt: new Date().toISOString(), evidenceRef: 'https://ejemplo.demo/evidencias/aceptacion', notes: 'Sin observaciones.' });
      await api('lider', 'POST', `${base}/gates/GC4/mark-ready`, { note: 'Validaciones completas.' });
      await api('jefe', 'POST', `${base}/gates/GC4/approve`, { authorityNote: 'Liberación autorizada.' });
      await api('lider', 'POST', `${base}/gates/GC5/confirm-stabilization`, { note: 'Operación estable.' });
    },
    verificar: async () => { const e = await estadoReq(); return e === 'OPERATIVA' ? true : `estado ${e}`; },
    nota: 'Paso de preparación por API: la pantalla de controles solo se abrió.',
  });

  const reqsCierre = async () => {
    const r = await get('jefe', `${base}/closure/requirements`);
    return Array.isArray(r) ? r : r.items ?? r.requirements ?? [];
  };
  await paso({
    id: 'cierre-documentos', rol: 'lider', nombre: 'Cargar los documentos de cierre (enlaces) y enviarlos a aprobación',
    ui: async (p) => {
      await ir(p, `/demanda/solicitudes/${ctx.req.id}`);
      await p.waitForTimeout(5000);
      const b = p.getByRole('button', { name: /Agregar|Subir|Adjuntar|Cargar/ });
      if (!(await b.count())) throw new Error('No se encontró un botón para agregar el documento del requisito en la ficha.');
      await b.first().click();
      const d = p.getByRole('dialog');
      await d.waitFor(lento(10000));
      await d.locator('#closure-upload-url').fill('https://ejemplo.demo/cierre/auditoria');
      await d.getByRole('button', { name: /Enviar|Guardar|Subir|Agregar/ }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => {
      const items = await reqsCierre();
      for (const it of items) {
        const requirementId = it.requirementId ?? it.id;
        const nombre = it.name ?? it.requirementName ?? 'Documento de cierre';
        if (it.document || it.documentId || it.status === 'VIGENTE' || it.status === 'APROBADO') continue;
        const d = (await api('lider', 'POST', '/documents', { assetId: ctx.activo.id, requestId: ctx.req.id, requirementId, title: `${nombre} - ${ctx.req.code}`, categoryCode: 'CIERRE', kind: 'ENLACE', linkUrl: `https://ejemplo.demo/cierre/${ctx.req.code}/${encodeURIComponent(nombre)}` }, { permitir: [200, 201, 409] })).datos;
        if (d && d.id) await api('lider', 'POST', `/documents/${d.id}/submit-approval`, {}, { permitir: [200, 201, 409] });
      }
    },
    verificar: async () => {
      const docs = await get('jefe', `/documents?requestId=${ctx.req.id}`).catch(() => []);
      const lista = Array.isArray(docs) ? docs : docs.items ?? [];
      ctx.docsCierre = lista.length;
      return lista.length >= 1 ? true : 'no hay documentos asociados a la solicitud';
    },
  });
  await paso({
    id: 'cierre-aprobar-documentos', rol: 'jefe', nombre: 'Aprobar los documentos de cierre pendientes',
    ui: async (p) => {
      await ir(p, '/administracion/revision');
      await p.waitForTimeout(4000);
      let n = 0;
      for (let i = 0; i < 6; i += 1) {
        const fila = p.getByRole('row').filter({ hasText: ctx.req.code }).filter({ has: p.getByRole('button', { name: /Aprobar documento|Aprobar/ }) }).first();
        if (!(await fila.count())) break;
        await fila.getByRole('button', { name: /Aprobar/ }).first().click();
        const d = p.getByRole('alertdialog').or(p.getByRole('dialog'));
        await d.getByRole('button', { name: /Aprobar documento|Aprobar cierre|Aprobar/ }).last().click();
        await p.waitForTimeout(2000);
        n += 1;
      }
      ctx.docsAprobadosUI = n;
      if (!n) throw new Error('La pantalla no ofreció documentos de esta solicitud para aprobar.');
    },
    respaldo: async () => {
      const docs = await get('jefe', `/documents?requestId=${ctx.req.id}`);
      for (const d of Array.isArray(docs) ? docs : docs.items ?? []) {
        if (d.status === 'PENDIENTE_APROBACION') await api('jefe', 'POST', `/documents/${d.id}/review`, { decision: 'APROBAR' });
      }
    },
    verificar: async () => {
      const r = await reqsCierre();
      const pend = r.filter((x) => !(x.satisfied ?? x.complete ?? x.approved ?? x.status === 'APROBADO'));
      return pend.length === 0 ? true : `requisitos sin cumplir: ${pend.map((x) => x.name).join(', ')}`;
    },
  });
  await paso({
    id: 'cierre-solicitar', rol: 'lider', nombre: 'Solicitar el cierre desde la ficha de la solicitud',
    ui: async (p) => {
      await ir(p, `/demanda/solicitudes/${ctx.req.id}`);
      await p.waitForTimeout(5000);
      await p.getByRole('button', { name: 'Solicitar cierre' }).first().click(lento(15000));
      const d = p.getByRole('alertdialog').or(p.getByRole('dialog'));
      if (await d.count()) await d.getByRole('button', { name: 'Solicitar cierre' }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('lider', 'POST', `${base}/closure`, {}); },
    verificar: async () => {
      const c = await get('jefe', `${base}/closure`).catch(() => null);
      ctx.cierre = c ? JSON.stringify(c).slice(0, 300) : null;
      const e = await estadoReq();
      return e === 'EN_CIERRE' || (c && /PENDIENTE|SOLICITADO/i.test(JSON.stringify(c))) ? true : `estado ${e}; cierre ${ctx.cierre}`;
    },
  });
  await paso({
    id: 'cierre-aprobar', rol: 'jefe', nombre: 'Aprobar el cierre (Aprobaciones)',
    ui: async (p) => {
      await ir(p, '/administracion/revision');
      const fila = p.getByRole('row').filter({ hasText: ctx.req.code }).first();
      await fila.waitFor(lento());
      await fila.getByRole('button', { name: 'Aprobar cierre' }).click();
      const d = p.getByRole('alertdialog').or(p.getByRole('dialog'));
      await d.getByRole('button', { name: 'Aprobar cierre' }).last().click();
      await p.waitForTimeout(2500);
    },
    respaldo: async () => { await api('jefe', 'POST', `${base}/closure/decision`, { decision: 'APROBAR' }); },
    verificar: async () => { const e = await estadoReq(); return e === 'CERRADA' ? true : `estado ${e}`; },
  });

  // 11. Chat (líder → integrante) y 12. Bitácora (integrante)
  const MENSAJE = `Hola, la tarea de la auditoría ${TS} quedó terminada.`;
  await paso({
    id: 'chat-enviar', rol: 'lider', nombre: 'Enviar un mensaje de chat a una persona',
    ui: async (p) => {
      await ir(p, '/chat');
      await p.waitForTimeout(4000);
      const conv = p.getByRole('button', { name: /Integrante Generico/ }).or(p.getByRole('link', { name: /Integrante Generico/ }));
      if (await conv.count()) await conv.first().click();
      else {
        await p.getByRole('button', { name: /Nuevo|Nueva|Iniciar/ }).first().click();
        await p.getByRole('textbox').first().fill('Integrante');
        await p.getByText('Integrante Generico').first().click();
      }
      const caja = p.getByRole('textbox', { name: /mensaje/i }).or(p.locator('textarea')).last();
      await caja.fill(MENSAJE);
      await caja.press('Enter');
      await p.getByText(MENSAJE).first().waitFor(lento(15000));
    },
    respaldo: async () => {
      const c = (await api('lider', 'POST', '/chat/direct', { userId: ctx.integrante.id })).datos;
      await api('lider', 'POST', `/chat/conversations/${c.id}/messages`, { body: MENSAJE });
    },
    verificar: async () => {
      const lista = await get('integrante', '/chat/conversations');
      const conv = (Array.isArray(lista) ? lista : lista.items ?? []).find((c) => JSON.stringify(c).includes('Lider'));
      if (!conv) return 'el integrante no ve la conversación con el líder';
      const m = await get('integrante', `/chat/conversations/${conv.id}/messages`);
      return JSON.stringify(m).includes(MENSAJE) ? true : 'el integrante no recibe el mensaje';
    },
  });
  await paso({
    id: 'chat-recibir', rol: 'integrante', nombre: 'El integrante ve el mensaje recibido en el chat',
    ui: async (p) => {
      await ir(p, '/chat');
      await p.waitForTimeout(4000);
      const conv = p.getByRole('button', { name: /Lider Generico/ }).or(p.getByRole('link', { name: /Lider Generico/ }));
      if (await conv.count()) await conv.first().click();
      await p.getByText(MENSAJE).first().waitFor(lento(15000));
    },
    verificar: async () => true,
  });
  const DIA = (() => { const x = new Date(); x.setDate(x.getDate() - (40 + (TS % 60))); while ([0, 6].includes(x.getDay())) x.setDate(x.getDate() - 1); return x.toISOString().slice(0, 10); })();
  await paso({
    id: 'bitacora-diario', rol: 'integrante', nombre: 'Registrar un diario de bitácora',
    ui: async (p) => {
      await ir(p, '/seguimiento/bitacora', p.getByRole('button', { name: 'Nuevo diario' }));
      await p.getByRole('button', { name: 'Nuevo diario' }).first().click();
      const d = p.getByRole('dialog', { name: 'Nuevo diario' });
      await d.waitFor(lento(10000));
      await d.getByRole('combobox').first().click();
      await p.getByRole('option', { name: ctx.proceso.nombre, exact: true }).click();
      await d.locator('input[type=date]').fill(DIA);
      const notas = d.locator('textarea').first();
      if (await notas.count()) await notas.fill(`Jornada de auditoría ${TS}`);
      await d.getByRole('button', { name: /Crear|Guardar|Registrar/ }).last().click();
      await d.waitFor({ state: 'detached', timeout: 20000 });
    },
    respaldo: async () => { await api('integrante', 'POST', '/worklog/daily', { processId: ctx.proceso.id, date: DIA, dayNotes: `Jornada de auditoría ${TS}` }, { permitir: [200, 201, 409] }); },
    verificar: async () => {
      const l = await get('integrante', '/worklog/daily');
      const lista = Array.isArray(l) ? l : l.data ?? l.items ?? [];
      const d = lista.find((x) => (x.dayNotes ?? '').includes(String(TS)));
      return d ? true : 'el diario no aparece en el listado del integrante';
    },
  });
}

// ======================= PERMISOS Y VISIBILIDAD =======================
const RUTAS = [
  ['/inicio', 'dashboard'], ['/mi-trabajo', 'assigned'], ['/actividades-recurrentes', 'recurring'],
  ['/demanda/resumen', 'demandOverview'], ['/demanda/solicitudes', 'requests'], ['/demanda/triage', 'triage'],
  ['/demanda/priorizacion', 'priority'], ['/administracion/revision', 'review'], ['/seguimiento/plan', 'plan'],
  ['/activos/capacidad', 'capacity'], ['/seguimiento/portafolio', 'portfolio'], ['/seguimiento/proyectos', 'project'],
  ['/seguimiento/bitacora', 'log'], ['/seguimiento/semanal', 'log'], ['/seguimiento/reuniones', 'meeting'],
  ['/activos/catalogo', 'asset'], ['/activos/documentos', 'docs'], ['/chat', 'chat'],
  ['/administracion/frameworks', 'frameworks'], ['/gobierno/auditoria', 'audit'], ['/gobierno/mis-permisos', 'permissions'],
  ['/gobierno/equipo', 'team'], ['/administracion/maestras', 'admin'], ['/administracion/areas', 'areas'],
  ['/administracion/procesos', 'processesAdmin'], ['/administracion/solicitantes', 'requesters'],
  ['/administracion/documentos-cierre', 'closureRequirements'], ['/administracion/configuracion-smtp', 'systemSettings'],
  ['/administracion/tokens-acceso', 'systemSettings'], ['/administracion/ia', 'aiSettings'],
];

async function permisos() {
  const res = { roles: {}, datos: {}, acciones: [] };
  for (const rol of ['admin', 'jefe', 'lider', 'integrante']) {
    const perm = await get(rol, '/me/permissions');
    const permitidos = new Set(perm.allowedModules);
    const { p, c } = await pagina(rol);
    // Menú lateral en la pantalla de inicio de cada rol.
    await p.goto(WEB + '/aplicaciones', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    await p.goto(WEB + (permitidos.has('dashboard') ? '/inicio' : '/administracion/areas'), { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(4500);
    const menu = await p.evaluate(() => [...new Set([...document.querySelectorAll('aside a[href], nav a[href]')].map((a) => a.getAttribute('href')))].filter((h) => h && h.startsWith('/')));
    n += 1;
    const cap = `capturas/P_${rol}_menu.png`;
    await p.screenshot({ path: path.join(SALIDA, cap) });
    const filas = [];
    for (const [ruta, modulo] of RUTAS) {
      await p.goto(WEB + ruta, { waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(3000);
      const url = new URL(p.url()).pathname;
      await p.waitForTimeout(1500);
      const sinAcceso = await p.locator('main').getByText(/No tienes acceso/i).count();
      const h1 = ((await p.locator('h1').first().innerText().catch(() => '')) || '').slice(0, 60);
      const enMenu = menu.some((h) => h === ruta || h.startsWith(ruta + '?'));
      const esperado = permitidos.has(modulo);
      const real = sinAcceso === 0 && url === ruta;
      filas.push({ ruta, modulo, esperado, enMenu, real, redirigido: url !== ruta ? url : null, sinAcceso: sinAcceso > 0, h1 });
      if (esperado !== real || (enMenu && !esperado)) {
        await p.screenshot({ path: path.join(SALIDA, `capturas/P_${rol}_${ruta.replace(/[^a-z]+/gi, '_')}.png`) }).catch(() => {});
      }
    }
    res.roles[rol] = {
      modulosServidor: [...permitidos], menu, capturaMenu: cap,
      filas,
      discrepancias: filas.filter((f) => f.esperado !== f.real || (f.enMenu && !f.esperado)),
    };
    console.log(`permisos ${rol}: ${filas.length} rutas, ${res.roles[rol].discrepancias.length} discrepancias`);
    void c;
  }
  // Datos: alcance de solicitudes por rol y por persona ajena.
  for (const rol of ['jefe', 'lider', 'integrante']) {
    const l = await get(rol, '/requests');
    res.datos[rol] = { total: l.length, veLaSolicitudDelFlujo: l.some((r) => r.id === ctx.req?.id) };
  }
  const adm = await api('admin', 'GET', '/requests', undefined, { permitir: [200, 401, 403] });
  res.datos.admin = { status: adm.status, total: Array.isArray(adm.datos) ? adm.datos.length : null };
  // Persona ajena: INTEGRANTE sin acceso al proceso de la solicitud y que no la creó.
  const usuarios = await get('jefe', '/users');
  const grants = await get('jefe', '/grants');
  const porUsuario = {};
  for (const g of grants) if (g.active) (porUsuario[g.userId] ??= []).push(g);
  const ajeno = usuarios.find((u) => u.active !== false && porUsuario[u.id] && !porUsuario[u.id].some((g) => g.processId === ctx.proceso?.id) && u.identifier !== 'inactivo@demo.local');
  if (ajeno && ctx.req) {
    const r = await api(ajeno.identifier, 'GET', `/requests/${ctx.req.id}`, undefined, { permitir: [200, 403, 404] });
    const l = await api(ajeno.identifier, 'GET', '/requests', undefined, { permitir: [200] });
    res.datos.ajeno = { identificador: ajeno.identifier, statusDetalle: r.status, enListado: l.datos.some((x) => x.id === ctx.req.id), totalListado: l.datos.length };
    const { p } = await pagina('integrante');
    // Misma pantalla de detalle con la persona ajena (contexto propio).
    const c2 = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
    await c2.addInitScript((a) => window.localStorage.setItem('actorId', a), ajeno.identifier);
    const p2 = await c2.newPage();
    await p2.goto(`${WEB}/demanda/solicitudes/${ctx.req.id}`, { waitUntil: 'domcontentloaded' });
    await p2.waitForTimeout(5000);
    res.datos.ajeno.interfaz = (await p2.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 200);
    await p2.screenshot({ path: path.join(SALIDA, 'capturas/P_ajeno_detalle_solicitud.png') });
    await c2.close();
    void p;
  } else {
    res.datos.ajeno = { nota: 'No se encontró una persona sin acceso al proceso de la solicitud.' };
  }
  // Acciones prohibidas por rol (respuesta de la API).
  const intento = async (rol, metodo, ruta, cuerpo, esperados, desc) => {
    const r = await api(rol, metodo, ruta, cuerpo, { permitir: [200, 201, 204, 400, 401, 403, 404, 409] });
    res.acciones.push({ rol, accion: desc, status: r.status, esperado: esperados.join('/'), coincide: esperados.includes(r.status) });
  };
  const extra = (await api('integrante', 'POST', '/requests', { title: `AUDITORIA permisos ${TS}`, mainProcessId: ctx.proceso.id })).datos;
  ctx.reqPermisos = extra.id;
  await intento('integrante', 'POST', `/requests/${extra.id}/triage`, { decision: 'CONTINUAR', mainProcessId: ctx.proceso.id, participantProcessIds: [ctx.proceso.id] }, [403], 'Decidir un triage');
  await intento('integrante', 'POST', `/requests/${extra.id}/priority`, { impact: 3, alignment: 3, riskControl: 3, urgency: 3, scope: 3, dataAvailability: 3, feasibility: 3, reuse: 3 }, [403, 409], 'Evaluar la prioridad');
  await intento('integrante', 'POST', '/users', { identifier: `auditoria.${TS}@demo.local`, name: 'No debe crearse' }, [403], 'Crear un usuario');
  await intento('lider', 'POST', '/users', { identifier: `auditoria.l.${TS}@demo.local`, name: 'No debe crearse' }, [403], 'Crear un usuario');
  await intento('integrante', 'GET', '/audit-events', undefined, [200, 403], 'Leer la auditoría (alcance propio)');
  await intento('lider', 'POST', `/requests/${extra.id}/approval`, { decision: 'APROBAR' }, [403, 409], 'Aprobar una solicitud');
  await intento('integrante', 'PUT', '/capacity/schedules/default', { effectiveFrom: hoyMas(0), days: [] }, [403], 'Definir la plantilla de horario');
  await intento('lider', 'PUT', '/capacity/schedules/default', { effectiveFrom: hoyMas(0), days: [] }, [403], 'Definir la plantilla de horario (solo jefe)');
  await intento('admin', 'GET', '/portfolio', undefined, [403], 'Leer el portafolio (el administrador no tiene el módulo)');
  await intento('integrante', 'GET', '/users', undefined, [403], 'Listar usuarios');
  await intento('jefe', 'GET', '/admin/ai-agents', undefined, [403, 404], 'Leer los agentes de IA (solo administrador)');
  await intento('integrante', 'POST', `/requests/${ctx.req.id}/closure/decision`, { decision: 'APROBAR' }, [403, 409], 'Aprobar un cierre');
  // Limpieza de la solicitud auxiliar (borrado lógico propio de la prueba).
  await api('jefe', 'DELETE', `/requests/${extra.id}`, undefined, { permitir: [200, 204, 403, 404, 409] }).catch(() => {});
  ctx.permisosResultado = res;
  guardar();
}

// ======================= EJECUCIÓN =======================
navegador = await chromium.launch({ headless: !VISIBLE });
let fallo = null;
try {
  if (!SOLO_PERMISOS) await flujos();
  else {
    const prev = JSON.parse(fs.readFileSync(path.join(SALIDA, 'flujos.json'), 'utf8'));
    Object.assign(ctx, prev.ctx);
    pasos.push(...prev.pasos);
    n = pasos.length;
  }
} catch (e) {
  fallo = e;
  console.error('Flujo interrumpido:', e.message);
}
try {
  await permisos();
} catch (e) {
  console.error('Permisos interrumpidos:', e.message);
  fallo ??= e;
}
ctx.fallo = fallo ? String(fallo.message).slice(0, 400) : null;
guardar();
await navegador.close();
const ok = pasos.filter((s) => s.resultado?.startsWith('OK')).length;
console.log(`\nPasos: ${pasos.length}, OK: ${ok}. Resultados: ${path.join(SALIDA, 'flujos.json')}`);
process.exit(0);
