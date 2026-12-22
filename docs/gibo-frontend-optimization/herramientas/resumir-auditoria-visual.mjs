#!/usr/bin/env node
/**
 * Agrega los JSONL del ejecutor de auditoría visual en un resumen (Markdown) para
 * redactar resultados-auditoria-visual.md. No interpreta: solo cuenta y agrupa.
 *   node resumir-auditoria-visual.mjs [dirEvidencias] > resumen.md
 */
import fs from 'node:fs';
import path from 'node:path';

const DIR = process.argv[2] ?? 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22';
const fases = fs.readdirSync(DIR).filter((f) => fs.existsSync(path.join(DIR, f, 'metricas.jsonl')));
const norm = (s) => String(s).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ':id').replace(/\?.*$/, '');
const por = {};
const reg = [];
for (const f of fases) {
  for (const l of fs.readFileSync(path.join(DIR, f, 'metricas.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue;
    try {
      const r = JSON.parse(l);
      r.fase = f;
      if (r.hecho) continue;
      reg.push(r);
    } catch { /* ignora */ }
  }
}
const pant = reg.filter((r) => r.metricas || r.errorEjecucion);
const out = [];
const P = (s = '') => out.push(s);
const tabla = (cab, filas) => { P(`| ${cab.join(' | ')} |`); P(`|${cab.map(() => '---').join('|')}|`); for (const f of filas) P(`| ${f.join(' | ')} |`); P(); };
const mediana = (a) => { const b = a.filter((x) => x != null).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
const cuenta = (arr, fn) => { const m = new Map(); for (const x of arr) { const k = fn(x); if (k == null) continue; m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1]); };

P('# Resumen agregado de la auditoría visual');
P();
P('## Cobertura por fase');
tabla(['Fase', 'Pantallas medidas', 'Con error de ejecución', 'Redirigidas', 'Con HTTP ≠ 2xx en documento'],
  fases.map((f) => { const s = pant.filter((r) => r.fase === f); return [f, s.filter((r) => r.metricas).length, s.filter((r) => r.errorEjecucion).length, s.filter((r) => r.redirigida).length, s.filter((r) => r.statusDocumento && r.statusDocumento >= 300).length]; }));
const combos = new Set(pant.filter((r) => r.metricas).map((r) => `${r.rol}|${r.viewport}|${r.zoom}|${r.tema}`));
P(`Combinaciones rol×viewport×zoom×tema distintas: ${combos.size}. Pantallas-medición totales: ${pant.filter((r) => r.metricas).length}. Rutas distintas: ${new Set(pant.map((r) => r.ruta)).size}.`);
P();
const fallos = pant.filter((r) => r.errorEjecucion);
if (fallos.length) { P('## Mediciones que fallaron'); tabla(['Clave', 'Error'], fallos.map((r) => [r.clave, String(r.errorEjecucion).replace(/\|/g, '/').slice(0, 160)])); }
const redir = pant.filter((r) => r.redirigida && r.fase === 'roles');
if (redir.length) { P('## Rutas que redirigen (fase roles)'); tabla(['Rol', 'Ruta', 'Destino'], redir.map((r) => [r.rol, r.ruta, r.urlFinal])); }

P('## Consola (errores y advertencias)');
const cons = pant.flatMap((r) => (r.consola || []).map((c) => ({ ...c, ruta: r.ruta, clave: r.clave })));
tabla(['Tipo', 'Mensaje (normalizado)', 'Ocurrencias', 'Rutas'], cuenta(cons, (c) => `${c.tipo}|${norm(c.texto).slice(0, 140)}`).slice(0, 25).map(([k, n]) => { const [t, m] = k.split('|'); return [t, m.replace(/\|/g, '/'), n, new Set(cons.filter((c) => `${c.tipo}|${norm(c.texto).slice(0, 140)}` === k).map((c) => c.ruta)).size]; }));
P(`Errores de página (excepciones no capturadas): ${pant.reduce((a, r) => a + (r.errorPagina?.length || 0), 0)}.`);
P();
P('## Peticiones fallidas y respuestas HTTP ≥ 400');
const http = pant.flatMap((r) => (r.respuestasHttpError || []).map((h) => ({ ...h, ruta: r.ruta, rol: r.rol })));
tabla(['Estado', 'Método y URL', 'Veces', 'Rutas', 'Roles'], cuenta(http, (h) => `${h.status} ${h.metodo} ${norm(h.url)}`).slice(0, 25).map(([k, n]) => { const s = http.filter((h) => `${h.status} ${h.metodo} ${norm(h.url)}` === k); return [k.split(' ')[0], k.split(' ').slice(1).join(' '), n, new Set(s.map((h) => h.ruta)).size, [...new Set(s.map((h) => h.rol))].join(', ')]; }));
const fall = pant.flatMap((r) => (r.peticionesFallidas || []).map((h) => ({ ...h, ruta: r.ruta })));
P(`Peticiones fallidas a nivel de red (sin contar ERR_ABORTED): ${fall.length}.`);
tabla(['URL', 'Error', 'Veces'], cuenta(fall, (h) => `${norm(h.url)}|${h.error}`).slice(0, 10).map(([k, n]) => [...k.split('|'), n]));
P('## Peticiones duplicadas (misma petición ≥ 2 veces por carga)');
const dup = pant.flatMap((r) => (r.peticionesDuplicadas || []).map((d) => ({ ...d, ruta: r.ruta })));
tabla(['Petición', 'Pantallas con duplicado', 'Máx. veces en una carga'], cuenta(dup, (d) => norm(d.peticion)).slice(0, 25).map(([k, n]) => [k, n, Math.max(...dup.filter((d) => norm(d.peticion) === k).map((d) => d.veces))]));

P('## Accesibilidad (axe-core)');
const conAxe = pant.filter((r) => r.axe && r.axe.violaciones);
P(`Pantallas con axe: ${conAxe.length} (${conAxe.filter((r) => r.tema === 'claro').length} claro, ${conAxe.filter((r) => r.tema === 'oscuro').length} oscuro).`);
P();
const viol = conAxe.flatMap((r) => r.axe.violaciones.map((v) => ({ ...v, ruta: r.ruta, tema: r.tema, rol: r.rol })));
tabla(['Regla', 'Impacto', 'Tema', 'Pantallas', 'Nodos', 'Ejemplo de selector'], cuenta(viol, (v) => `${v.id}|${v.impacto}|${v.tema}`).slice(0, 30).map(([k, n]) => { const [id, imp, tema] = k.split('|'); const s = viol.filter((v) => `${v.id}|${v.impacto}|${v.tema}` === k); return [id, imp, tema, n, s.reduce((a, v) => a + v.nodos, 0), '`' + (s[0].objetivos[0] || '').slice(0, 70) + '` en ' + s[0].ruta]; }));
const grav = viol.filter((v) => v.impacto === 'critical' || v.impacto === 'serious');
P('### Serias o críticas por pantalla');
tabla(['Ruta', 'Rol', 'Tema', 'Regla', 'Impacto', 'Nodos'], grav.slice(0, 60).map((v) => [v.ruta, v.rol, v.tema, v.id, v.impacto, v.nodos]));

P('## Desbordamiento y recortes');
const desb = pant.filter((r) => r.metricas && (r.metricas.desbordamiento.docOverflowX > 0 || r.metricas.desbordamiento.fueraDePantalla.length));
P(`Pantallas con desbordamiento horizontal del documento o elementos fuera de la vista: ${desb.length} de ${pant.filter((r) => r.metricas).length}.`);
tabla(['Clave', 'Exceso doc. (px)', 'Elementos fuera', 'Primer elemento'], desb.slice(0, 60).map((r) => [r.clave, r.metricas.desbordamiento.docOverflowX, r.metricas.desbordamiento.fueraDePantalla.length, (r.metricas.desbordamiento.fueraDePantalla[0]?.el || '').replace(/\|/g, '/').slice(0, 70)]));
const cort = pant.filter((r) => r.metricas?.desbordamiento.cortados.length);
P(`Pantallas con elementos cortados (overflow oculto con contenido que no cabe, sin elipsis): ${cort.length}.`);
tabla(['Elemento', 'Pantallas', 'Ejemplo'], cuenta(cort.flatMap((r) => r.metricas.desbordamiento.cortados.map((c) => ({ el: c.el.replace(/«.*»/, '').trim(), ruta: r.ruta }))), (c) => c.el).slice(0, 15).map(([k, n]) => [k.replace(/\|/g, '/').slice(0, 90), n, '']));

P('## Medidas por ruta (rol jefe, 1440×900, claro)');
const base = pant.filter((r) => r.metricas && r.rol === 'jefe' && r.viewport === '1440x900' && r.zoom === 1 && r.tema === 'claro');
tabla(['Ruta', 'H1 px', 'Encab. global h', 'Menú ancho', 'Ancho main', '% ancho usado', 'Contenido hasta y', '% vista ocupada', 'Scroll doc.', 'Botón alto med/max', 'Input alto med', 'Fuente mín.', 'Tablas (filas×alto fila)'],
  base.map((r) => { const m = r.metricas; return [r.ruta + (r.redirigida ? ` → ${r.urlFinal}` : ''), m.estructura.h1Fuente ?? '–', m.estructura.encabezadoGlobal?.h ?? '–', m.estructura.menuLateral?.w ?? '–', m.contenido.anchoMain, m.contenido.anchoUsadoPct, m.contenido.ultimoContenidoY, m.contenido.pctVistaOcupadaPorContenido, m.documento.scrollVertical ? 'sí' : 'no', m.botones.stat ? `${m.botones.stat.mediana}/${m.botones.stat.max}` : '–', m.inputs.stat?.mediana ?? '–', m.fuentes.minimo ?? '–', m.tablas.map((t) => `${t.filas}×${t.altoFilaMediana ?? '–'}px`).join('; ') || '–']; }));

P('## Tamaños agregados (todas las mediciones 1440×900)');
const todas = pant.filter((r) => r.metricas && r.viewport === '1440x900' && r.zoom === 1);
const bt = todas.map((r) => r.metricas.botones.stat?.mediana);
const it = todas.map((r) => r.metricas.inputs.stat?.mediana);
const h1 = todas.map((r) => r.metricas.estructura.h1Fuente);
P(`Altura mediana de botón por pantalla (mediana de medianas): ${mediana(bt)} px. Altura mediana de input: ${mediana(it)} px. H1 mediana: ${mediana(h1)} px. Encabezado global: ${mediana(todas.map((r) => r.metricas.estructura.encabezadoGlobal?.h))} px.`);
P();
P('## Espacio vacío por viewport (jefe, claro, mediana de % de la vista ocupada por contenido)');
tabla(['Viewport', 'Pantallas', '% mediano', 'Con scroll vertical'], [...new Set(pant.filter((r) => r.metricas && r.rol === 'jefe' && r.tema === 'claro' && r.zoom === 1).map((r) => r.viewport))].map((v) => { const s = pant.filter((r) => r.metricas && r.rol === 'jefe' && r.tema === 'claro' && r.zoom === 1 && r.viewport === v); return [v, s.length, mediana(s.map((r) => r.metricas.contenido.pctVistaOcupadaPorContenido)), s.filter((r) => r.metricas.documento.scrollVertical).length]; }));
P('## Zoom (muestra, jefe, claro)');
const z = pant.filter((r) => r.fase === 'zoom' && r.metricas);
tabla(['Zoom', 'Viewport CSS', 'Pantallas', 'Con desborde horizontal', 'Elementos fuera de vista'], [0.8, 1, 1.25, 1.5].map((k) => { const s = z.filter((r) => r.zoom === k); return [`${k * 100}%`, s[0] ? `${s[0].metricas.viewport.w}×${s[0].metricas.viewport.h}` : '–', s.length, s.filter((r) => r.metricas.desbordamiento.docOverflowX > 0).length, s.filter((r) => r.metricas.desbordamiento.fueraDePantalla.length).length]; }));

P('## Diálogos, paneles y formularios');
const dl = reg.filter((r) => r.fase === 'dialogos' && r.boton);
tabla(['Ruta', 'Viewport/tema', 'Botón', 'Abrió superficie', 'Navegó a', 'Ancho×alto (% vista)', 'Sobresale', 'Campos', 'Axe serias/críticas', 'Captura'],
  dl.map((r) => [r.ruta, `${r.viewport}/${r.tema}`, r.boton.slice(0, 30), r.abrioSuperficie ? 'sí' : 'no', r.navegoA ?? '–', r.superficie ? `${r.superficie.ancho}×${r.superficie.alto} (${r.superficie.pctAnchoVista}%×${r.superficie.pctAltoVista}%)` : '–', r.superficie ? (r.superficie.sobresaleDeVista ? 'sí' : 'no') : '–', r.superficie?.campos ?? '–', r.axe?.violaciones ? r.axe.violaciones.filter((v) => ['serious', 'critical'].includes(v.impacto)).map((v) => v.id).join(',') || '0' : '–', r.error ? 'ERROR ' + r.error.slice(0, 40) : (r.captura ? 'sí' : '–')]));
const sinc = reg.filter((r) => r.fase === 'dialogos' && r.nota);
if (sinc.length) { P('Pantallas sin botón de apertura detectable:'); P(sinc.map((r) => `- ${r.ruta} (${r.viewport}/${r.tema})`).join('\n')); P(); }

console.log(out.join('\n'));
