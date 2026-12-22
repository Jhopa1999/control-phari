// Genera 03, 08, 09, modulos/*.md y actualiza la columna «Estado de revisión» del inventario 02.
// Uso (desde la raíz del repositorio o del worktree): node docs/gibo-frontend-optimization/herramientas/generar-informes.mjs
// Lee herramientas/datos-informes.mjs. Escribe solo dentro de docs/gibo-frontend-optimization. UTF-8 sin BOM.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEVERIDADES, DEDUCCION, CRITERIOS, CATEGORIA, HALLAZGOS, MODULOS, ESTADO_RUTA, ESTADO_SHELL } from './datos-informes.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const EXT = 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2';
const escribir = (rel, txt) => {
  const f = path.join(RAIZ, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, txt.replace(/\r\n/g, '\n'), { encoding: 'utf8' });
};

// Índice de capturas curadas
const idx = new Map();
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.webp')) idx.set(e.name.replace(/\.webp$/, ''), path.relative(RAIZ, p).replace(/\\/g, '/'));
  }
})(path.join(RAIZ, 'evidencias', 'antes'));

const avisos = [];
// Verificación de las referencias a métricas: la clave debe existir en el JSONL
const claves = {};
for (const fase of ['roles', 'oscuro', 'viewports', 'zoom', 'tableta', 'rolesvp']) {
  const f = path.join(EXT, fase, 'metricas.jsonl');
  claves[fase] = new Set();
  if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split('\n').filter(Boolean)) claves[fase].add(JSON.parse(l).clave);
}
const refEv = (e, desde) => {
  if (/^EV-/.test(e)) {
    if (!idx.has(e)) { avisos.push('EV sin captura: ' + e); return '`' + e + '`'; }
    const rel = path.relative(path.join(RAIZ, desde), path.join(RAIZ, idx.get(e))).replace(/\\/g, '/');
    return `[${e}](${rel})`;
  }
  const m = e.match(/^MET (\w+)\/metricas\.jsonl · (.+)$/);
  if (m) {
    const ok = claves[m[1]] && claves[m[1]].size ? claves[m[1]].has(m[2]) : null;
    if (ok === false) avisos.push('MET sin clave: ' + e);
    return '`' + `corrida-2/${m[1]}/metricas.jsonl` + '` (clave `' + m[2] + '`)';
  }
  return e.includes('/') || e.includes('.') ? '`' + e + '`' : e;
};

// Rutas del inventario
const inv = fs.readFileSync(path.join(RAIZ, '02-inventario-modulos-y-pantallas.md'), 'utf8');
const rutas = {};
const seccion = inv.slice(inv.indexOf('### 4.1 Tabla maestra'), inv.indexOf('### 4.2'));
for (const l of seccion.split('\n')) {
  const m = l.match(/^\| (\d+) \| (`[^`]+`) \| ([^|]+) \|/);
  if (m && !rutas[+m[1]]) rutas[+m[1]] = { ruta: m[2], pantalla: m[3].trim().replace(/^\((.*)\)$/, '$1'.replace('`','')) };
}
if (Object.keys(rutas).length !== 49) throw new Error('El inventario no tiene 49 rutas: ' + Object.keys(rutas).length);

// Calificaciones
const modNombre = Object.fromEntries(MODULOS.map((m) => [m.id, m.nombre]));
const modSlug = Object.fromEntries(MODULOS.map((m) => [m.id, m.slug]));
function calificar(m) {
  const res = {};
  for (const c of CRITERIOS) {
    let base; let why;
    if (['VIS', 'UX', 'IA', 'SD', 'ESP'].includes(c.k)) {
      base = m.rev ? 92 : 88;
      why = m.rev ? 'Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después' : 'Base 88: la captura no se revisó una a una, solo las métricas';
    } else if (c.k === 'FUN') { base = m.fun[0]; why = `Base ${base}: ${m.fun[1]}`; }
    else if (c.k === 'ACC') { base = 90; why = 'Base 90: axe-core automatizado; teclado y lector de pantalla no probados'; }
    else { base = m.ren[0]; why = `Base ${base}: ${m.ren[1]}`; }
    const ds = HALLAZGOS.filter((h) => h.ded !== false && h.cat === c.k && h.mods.includes(m.id));
    const ded = ds.reduce((a, h) => a + DEDUCCION[h.sev], 0);
    res[c.k] = { nota: Math.max(0, base - ded), base, why, ds, ded };
  }
  const total = CRITERIOS.reduce((a, c) => a + (res[c.k].nota * c.p) / 100, 0);
  const crit = HALLAZGOS.filter((h) => h.sev === 'Crítica' && h.mods.includes(m.id));
  const veredicto = crit.length ? `No aprobado: error crítico abierto (${crit.map((h) => h.id).join(', ')})`
    : total < 95 ? `No aprobado: ${total.toFixed(1).replace(".", ",")} < 95` : 'Aprobable (≥ 95 y sin críticos)';
  return { res, total: Math.round(total * 10) / 10, crit, veredicto };
}
for (const m of MODULOS) m.cal = calificar(m);

const cuenta = Object.fromEntries(['Crítica', 'Alta', 'Media', 'Baja'].map((s) => [s, HALLAZGOS.filter((h) => h.sev === s).length]));
const totalH = HALLAZGOS.length;
const fmt = (n) => String(n).replace('.', ',');
const modsTxt = (ids) => ids.length === MODULOS.length ? 'Todos los módulos' : ids.map((i) => `${i} ${modSlug[i]}`).join(', ');

// ===== Informes por módulo =====
for (const m of MODULOS) {
  const rs = m.rutas.map((n) => `${n}. ${rutas[n].ruta} (${rutas[n].pantalla})`);
  const hs = HALLAZGOS.filter((h) => h.mods.includes(m.id)).sort((a, b) => SEVERIDADES.indexOf(a.sev) - SEVERIDADES.indexOf(b.sev) || a.id.localeCompare(b.id));
  const L = [];
  L.push(`# ${m.id} · ${m.nombre}`, '');
  L.push('Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.', '');
  L.push('| Dato | Valor |', '| --- | --- |');
  L.push(`| Rutas del inventario (02) | ${rs.join('<br>')} |`);
  L.push(`| Nota inicial (rúbrica de la sección 16) | **${fmt(m.cal.total)} / 100** (objetivo ≥ 95) |`);
  L.push(`| Veredicto | ${m.cal.veredicto} |`);
  L.push(`| Hallazgos | ${hs.length ? hs.map((h) => `${h.id} (${h.sev})`).join(', ') : 'ninguno propio'} |`, '');
  L.push('## Evidencia revisada', '');
  L.push(m.ev.length ? m.ev.map((e) => `- ${refEv(e, 'modulos')}`).join('\n') : '- Sin capturas curadas: el módulo no se pudo evaluar (ver «No evaluado»).');
  L.push('', 'Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.', '');
  L.push('## Observaciones verificadas', '', ...m.obs.map((o) => `- ${o}`), '');
  L.push('## Hallazgos', '');
  if (hs.length) {
    L.push('| ID | Severidad | Criterio | Pantalla | Resta |', '| --- | --- | --- | --- | --- |');
    for (const h of hs) L.push(`| [${h.id}](../08-matriz-de-hallazgos.md#${h.id.toLowerCase()}) | ${h.sev} | ${CATEGORIA[h.cat]} | ${h.pantalla.replace(/\|/g, '/')} | ${h.ded === false ? '0 (ya reflejado)' : '−' + DEDUCCION[h.sev]} |`);
  } else L.push('Sin hallazgos propios.');
  L.push('', '## Calificación inicial', '', 'Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).', '');
  L.push('| Criterio | Peso | Nota | Justificación verificable |', '| --- | ---: | ---: | --- |');
  for (const c of CRITERIOS) {
    const r = m.cal.res[c.k];
    const det = r.ds.length ? ' − ' + r.ds.map((h) => `${DEDUCCION[h.sev]} (${h.id}, ${h.sev})`).join(' − ') + ` = ${r.nota}` : '';
    L.push(`| ${c.n} | ${c.p} % | ${r.nota} | ${r.why}${det} |`);
  }
  L.push(`| **Total ponderado** | 100 % | **${fmt(m.cal.total)}** | |`, '');
  L.push('## No evaluado, con motivo', '', ...m.no.map((o) => `- ${o}`), '');
  L.push('## Veredicto y siguiente paso', '');
  L.push(m.cal.veredicto + '.');
  const top = hs.filter((h) => h.ded !== false || h.sev === 'Crítica').slice(0, 3);
  if (top.length) { L.push('', 'Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):', '', ...top.map((h) => `1. ${h.id}: ${h.rec}`)); }
  L.push('', 'Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.', '');
  escribir(`modulos/${m.slug}.md`, L.join('\n'));
}

// ===== 08 matriz de hallazgos =====
{
  const L = [];
  L.push('# 08. Matriz de hallazgos (diagnóstico inicial)', '');
  L.push(`Fecha de la evidencia: 2026-12-22. Total: **${totalH} hallazgos**: ${cuenta['Crítica']} críticos, ${cuenta['Alta']} altos, ${cuenta['Media']} medios y ${cuenta['Baja']} bajos. Cada fila apunta a una captura (WebP en \`evidencias/antes/\`), a una métrica (\`metricas.jsonl\` de la evidencia externa), a un resultado de herramienta o a una línea de código.`, '');
  L.push('Los identificadores H-013 (altura de controles, descartado: ver 03 §4.3) y H-025 (semántica de la matriz de Capacidad, integrada en H-024) no se usan.', '');
  L.push('Criterios de severidad:', '', '| Severidad | Criterio | Resta en la nota del criterio |', '| --- | --- | ---: |',
    '| Crítica | Error de funcionalidad, accesibilidad, seguridad o permisos que impide aprobar el módulo (sección 16 del encargo) | 20 |',
    '| Alta | Falla verificable con impacto en el usuario o violación seria de axe-core, o rendimiento fuera de umbral | 10 |',
    '| Media | Inconsistencia o fricción verificable que no impide completar la tarea | 5 |',
    '| Baja | Mejora menor, deuda o dato por confirmar | 2 |', '');
  L.push('Esfuerzo: S (horas), M (días), L (semana o más). Riesgo: probabilidad de efectos colaterales al corregir. Los hallazgos de categoría «Arquitectura frontend» y los marcados «0» no restan nota porque la rúbrica de la sección 16 no los incluye o ya están contados en otro criterio.', '');
  L.push('## Matriz', '');
  L.push('| ID | Módulo | Pantalla | Severidad | Categoría | Evidencia | Recomendación | Esfuerzo | Riesgo |', '| --- | --- | --- | --- | --- | --- | --- | :-: | :-: |');
  for (const h of HALLAZGOS) {
    const ev = h.ev.map((e) => refEv(e, '.')).join('; ');
    L.push(`| [${h.id}](#${h.id.toLowerCase()}) | ${modsTxt(h.mods).replace(/\|/g, '/')} | ${h.pantalla.replace(/\|/g, '/')} | ${h.sev} | ${CATEGORIA[h.cat]} | ${ev.replace(/\|/g, '/')} | ${h.rec.replace(/\|/g, '/')} | ${h.esf} | ${h.riesgo} |`);
  }
  L.push('', '## Resumen por severidad y módulo', '', '| Módulo | Críticos | Altos | Medios | Bajos | Total |', '| --- | ---: | ---: | ---: | ---: | ---: |');
  for (const m of MODULOS) {
    const c = SEVERIDADES.map((s) => HALLAZGOS.filter((h) => h.sev === s && h.mods.includes(m.id)).length);
    L.push(`| ${m.id} ${m.nombre} | ${c.join(' | ')} | ${c.reduce((a, b) => a + b, 0)} |`);
  }
  L.push('', 'Un hallazgo transversal cuenta en cada módulo que afecta; el total de la matriz cuenta cada hallazgo una vez.', '');
  L.push('## Detalle', '');
  for (const h of HALLAZGOS) {
    L.push(`### ${h.id}`, '', `**${h.sev} · ${CATEGORIA[h.cat]} · ${h.pantalla}**`, '', h.desc, '', `Módulos: ${modsTxt(h.mods)}.`, '', 'Evidencia:', '', ...h.ev.map((e) => `- ${refEv(e, '.')}`), '', `Recomendación: ${h.rec}`, '', `Esfuerzo ${h.esf}, riesgo ${h.riesgo}.${h.ded === false ? ' No resta nota (ya reflejado o fuera de la rúbrica).' : ''}`, '');
  }
  escribir('08-matriz-de-hallazgos.md', L.join('\n'));
}

// ===== 09 matriz de calificaciones =====
{
  const L = [];
  L.push('# 09. Matriz de calificaciones iniciales', '');
  L.push('Rúbrica de la sección 16 del encargo: calidad visual 20 %, experiencia de usuario 20 %, organización y arquitectura de información 15 %, consistencia del sistema de diseño 15 %, funcionalidad 10 %, aprovechamiento del espacio 10 %, accesibilidad 5 % y rendimiento 5 %. Objetivo: 95/100 por módulo. Ningún módulo se aprueba con errores críticos de funcionalidad, accesibilidad, seguridad o permisos.', '');
  L.push('## Resultado', '');
  L.push('| Módulo | ' + CRITERIOS.map((c) => `${c.k} ${c.p}`).join(' | ') + ' | Total | Veredicto |', '| --- | ' + CRITERIOS.map(() => '---:').join(' | ') + ' | ---: | --- |');
  for (const m of MODULOS) L.push(`| [${m.id} ${m.nombre}](modulos/${m.slug}.md) | ${CRITERIOS.map((c) => m.cal.res[c.k].nota).join(' | ')} | **${fmt(m.cal.total)}** | ${m.cal.veredicto} |`);
  const med = Math.round((MODULOS.reduce((a, m) => a + m.cal.total, 0) / MODULOS.length) * 10) / 10;
  L.push('', `Promedio simple de los ${MODULOS.length} módulos: ${fmt(med)}. Módulos aprobados: ${MODULOS.filter((m) => m.cal.total >= 95 && !m.cal.crit.length).length}. Módulos con error crítico abierto: ${MODULOS.filter((m) => m.cal.crit.length).map((m) => m.id).join(', ')}.`, '');
  L.push('Siglas: VIS visual, UX experiencia de usuario, IA arquitectura de información, SD sistema de diseño, FUN funcionalidad, ESP espacio, ACC accesibilidad, REN rendimiento.', '');
  L.push('## Cómo se calificó', '',
    'La nota de cada criterio es una base más las deducciones de los hallazgos de [08](08-matriz-de-hallazgos.md) que afectan al módulo en ese criterio. No hay ajustes manuales: cambiar una nota exige cambiar un hallazgo o una base con su evidencia.', '',
    '| Elemento | Regla |', '| --- | --- |',
    '| Deducción por hallazgo | Crítica 20, Alta 10, Media 5, Baja 2, sobre el criterio al que pertenece el hallazgo. Los hallazgos de «Arquitectura frontend» y los marcados «0» no restan |',
    '| Base de VIS, UX, IA, SD y ESP | 92 si la captura de la pantalla principal fue revisada; 88 si solo hay métricas. Es un techo inicial: para llegar a 95 hace falta la comparación antes/después de las fases de implementación (la rúbrica pide justificar con evidencias verificables y no hay aún una línea «después») |',
    '| Base de FUN | 100 si el flujo principal de escritura se completó por la interfaz (flujos EV-FLU); 90 si solo se verificó la carga y la lectura; 85 si el flujo pasó por la API (UI→API), no se verificó o hay errores propios de carga |',
    '| Base de ACC | 90 para todos: axe-core cubre una parte de WCAG; no se probó teclado ni lector de pantalla |',
    '| Base de REN | Puntuación de rendimiento de Lighthouse en producción cuando existe; 85 sin medición propia. Los CLS y las caídas ya están contados ahí, no se restan dos veces |',
    '| Veredicto | «No aprobado» si hay un hallazgo crítico abierto, sin importar el total; si no, si el total es menor de 95 |', '');
  L.push('Estos ceilings son de procedimiento y no afirman que cada pantalla sea mediocre: dicen qué se puede demostrar hoy. Las notas finales usarán la misma rúbrica con la evidencia «después» y capturas revisadas pantalla por pantalla.', '');
  L.push('## Justificación por módulo y criterio', '');
  for (const m of MODULOS) {
    L.push(`### ${m.id} · ${m.nombre} (${fmt(m.cal.total)})`, '', m.cal.veredicto + '. Detalle completo en [el informe del módulo](modulos/' + m.slug + '.md).', '', '| Criterio | Nota | Justificación |', '| --- | ---: | --- |');
    for (const c of CRITERIOS) {
      const r = m.cal.res[c.k];
      const det = r.ds.length ? ' − ' + r.ds.map((h) => `${DEDUCCION[h.sev]} ([${h.id}](08-matriz-de-hallazgos.md#${h.id.toLowerCase()}), ${h.sev})`).join(' − ') + ` = ${r.nota}` : '';
      L.push(`| ${c.n} | ${r.nota} | ${r.why}${det} |`);
    }
    L.push('');
  }
  L.push('## Qué no se evaluó y limita las notas', '',
    '- No se ejecutó prueba de teclado ni de lector de pantalla; la nota de accesibilidad no supera 90.',
    '- Flujos de rechazo, devolución, carga de archivos, correo y asistente de IA: sin S3, SMTP ni IA en el entorno aislado.',
    '- Lighthouse solo en 8 pantallas con el rol jefe y en escritorio; el resto de módulos usa 85 en Rendimiento.',
    '- Playwright MCP y Chrome DevTools MCP no estuvieron disponibles; la inspección se hizo con los scripts de `herramientas/`.', '');
  escribir('09-matriz-de-calificaciones-iniciales.md', L.join('\n'));
}

// ===== 03 diagnóstico =====
{
  const top = [
    ['H-002', 'Un líder de proceso puede crear usuarios por la API (`POST /users` → 201) aunque la documentación reserva esa acción al jefe. Decisión de seguridad pendiente del propietario; bloquea Equipo y permisos.'],
    ['H-001', 'Defecto crítico de ARIA en Bitácora (`aria-controls` apunta a un panel inexistente), en 6 pantallas. Bloquea Bitácora y Reporte semanal.'],
    ['H-008', 'Capacidad es la única pantalla con rendimiento bajo (Lighthouse 80, CLS 0,479, 8659 nodos DOM).'],
    ['H-007', 'El indicador de contexto de la barra superior depende del historial de navegación y nombra una aplicación equivocada en rutas transversales.'],
    ['H-005', 'Nombres accesibles que no contienen el texto visible, en 10 pantallas en claro y 2 en oscuro (22 nodos en Mi trabajo con integrante).'],
    ['H-006', 'Objetivos táctiles de menos de 24 px en Mi trabajo con integrante (9 nodos).'],
    ['H-003', 'Con el administrador, Mi trabajo muestra el 403 de la API en bruto; otras 7 pantallas ajenas a su menú tampoco se bloquean (H-004).'],
    ['H-010', 'El menú lateral deja Gobierno y Administración cortados a 1440×900 en las pantallas más usadas.'],
    ['H-017', 'Triage y Priorización: botón de guardar lejos de la decisión y formularios de unos 2000 px en una sola columna (H-018, H-019).'],
    ['H-037', 'Sistema de diseño partido: dos tablas distintas (`DataTable` y `ui/table`) y 247 valores arbitrarios que sustituyen a los tokens (H-038).'],
  ];
  const L = [];
  L.push('# 03. Diagnóstico inicial', '');
  L.push('Fase 1 y 2 del encargo (secciones 5, 6 y 9). Este documento sintetiza lo que muestran el inventario ([02](02-inventario-modulos-y-pantallas.md)), el análisis estático y la auditoría en ejecución. Fecha de la evidencia: 2026-12-22. No se modificó código.', '');
  L.push('## 1. Conclusión', '');
  L.push(`GIBO ya tiene un sistema de diseño reconocible: 0 clases de paleta cruda en 341 archivos, tokens en \`globals.css\`, \`PageLayout\` y \`PageHeader\` en más de 40 vistas, H1 de 20 px y encabezado de 56 px en todas las pantallas, y **0 desbordamientos horizontales en 598 mediciones** (incluidos 375 px y 150 % de zoom). El diagnóstico no encuentra una interfaz que haya que rehacer. Encuentra ${totalH} hallazgos concretos (${cuenta['Crítica']} críticos, ${cuenta['Alta']} altos, ${cuenta['Media']} medios, ${cuenta['Baja']} bajos), dos de ellos críticos, y una distancia entre módulos: algunos usan las piezas del sistema (Solicitudes, Inicio, Aprobaciones) y otros tienen su propia versión (tablas, acciones por fila, formularios largos).`, '');
  L.push(`Con la rúbrica de la sección 16, **ningún módulo alcanza 95**: el promedio de los 22 módulos es ${fmt(Math.round((MODULOS.reduce((a, m) => a + m.cal.total, 0) / MODULOS.length) * 10) / 10)} y dos módulos (Bitácora y reporte semanal, Equipo y permisos) tienen un error crítico abierto. Las notas parten de un techo de procedimiento (ver [09](09-matriz-de-calificaciones-iniciales.md)) porque todavía no existe la evidencia «después». La matriz muestra qué restaría cada hallazgo y no una opinión.`, '');
  L.push('## 2. Cobertura de la evidencia', '',
    '| Medida | Resultado | Fuente |', '| --- | --- | --- |',
    '| Rutas inventariadas | 49 de 49 con estado de revisión | [02 §4.1](02-inventario-modulos-y-pantallas.md) |',
    '| Mediciones pantalla × rol × resolución × zoom × tema | 598, 0 fallos de ejecución, 655 capturas, 47 rutas distintas | [resultados-auditoria-visual.md](herramientas/resultados-auditoria-visual.md) |',
    '| axe-core | 220 pantallas (173 en claro, 47 en oscuro) y 54 diálogos abiertos | ídem |',
    '| Flujo completo por roles | 23 de 23 pasos OK; 21 por la interfaz y 2 por la API (pasos 16 y 17); la solicitud pasó de registrada a cerrada con 3 roles | [resultados-flujos-lighthouse-trazas.md §1](herramientas/resultados-flujos-lighthouse-trazas.md) |',
    '| Permisos | 30 rutas × 4 roles (120 cargas) y 12 acciones prohibidas a la API: 11 de 12 como se esperaba | ídem |',
    '| Lighthouse (producción, 3 corridas) | 8 pantallas; rendimiento 100 en cinco, 97 y 96 en dos, 80 en Capacidad; accesibilidad, buenas prácticas y SEO 100 en todas | ídem §2 |',
    '| Trazas de Chrome | 8 pantallas, 0 tareas de más de 50 ms (máximo 34 ms) | ídem §3 |',
    '| Análisis estático | 341 archivos `.tsx`, 76 465 líneas | [resultados-estaticos.md](herramientas/resultados-estaticos.md) |', '');
  L.push('Capturas «antes» curadas (108 WebP) en [evidencias/antes/INDICE.md](evidencias/antes/INDICE.md). Las 22 notas se calificaron con la misma regla.', '');
  L.push('## 3. Lo que funciona y está medido', '',
    '- **Responsive y zoom:** 0 de 598 mediciones con desbordamiento del documento o elementos fuera de la vista; a 80, 100, 125 y 150 % sin elementos cortados; en móvil las tablas pasan a tarjetas.',
    '- **Contraste:** axe-core no reportó `color-contrast` en ninguna pantalla, en claro ni en oscuro. Es lo que axe detecta, no una revisión propia.',
    '- **Diálogos y paneles:** 54 superficies abiertas, 0 violaciones serias o críticas, ninguna sobresale de la vista a 1280×720.',
    '- **Alcance de datos:** una persona ajena a un proceso recibe 404 y no ve la solicitud; el líder no ve «Aprobar»; el menú coincide con los módulos del servidor en jefe, líder e integrante.',
    '- **Rendimiento en producción:** FCP de 172 a 191 ms y TBT de 0 a 4 ms (red local, sin ralentizar la CPU); ninguna tarea larga en las 8 trazas.',
    '- **Flujo de negocio:** el ciclo registrar → triage → priorización → aprobación → plan → ejecución → cierre funciona por la interfaz con tres roles distintos.', '');
  L.push('## 4. Hallazgos principales', '');
  L.push('### 4.1 Los diez de mayor impacto', '', '| # | Hallazgo | Qué pasa |', '| ---: | --- | --- |');
  top.forEach(([id, t], i) => L.push(`| ${i + 1} | [${id}](08-matriz-de-hallazgos.md#${id.toLowerCase()}) | ${t} |`));
  L.push('', 'Criterio de orden: severidad, luego el número de pantallas o roles afectados y luego si bloquea la aprobación de un módulo.', '');
  L.push('### 4.2 Por tema', '',
    '- **Permisos y acceso:** H-002 (API), H-003 y H-004 (rutas fuera del menú del administrador, 403 en bruto), H-014 (peticiones que el rol no puede satisfacer), H-015 (ficha de activo con líder e integrante, por verificar).',
    '- **Accesibilidad:** H-001 (crítico), H-005, H-006 (serios) y H-032 (`region`, en todas las pantallas). Ninguna requiere cambio visual.',
    '- **Estructura global:** H-007 (contexto), H-010 (menú recortado), H-011 (2560×1440, 280 px de margen por lado) y H-031 (texto de 11 px).',
    '- **Formularios y acciones:** H-017, H-018, H-019 (Triage y Priorización), H-045 (acta de 33 campos), H-020 y H-021 (acciones por fila).',
    '- **Densidad y espacio:** H-024 (Capacidad), H-027 (ficha de 3114 px), H-023 (truncados en Portafolio), H-012 (estados vacíos grandes).',
    '- **Sistema de diseño:** H-037 (tablas), H-038 (tokens), H-030 (códigos crudos en Maestras).',
    '- **Arquitectura frontend (no puntúan en la rúbrica):** H-039 (vistas de más de 1000 líneas), H-040, H-041, H-042, H-043.', '');
  L.push('### 4.3 Hallazgos del plan anterior que la medición descartó o reclasificó', '',
    'Los hallazgos preliminares de la auditoría visual se revisaron contra las capturas antes de entrar en la matriz:', '',
    '- **«Altura de controles dispersa» (botón de 88 px en Capacidad, 76 en Controles, 64 en Portafolio, 66 en Recurrentes; input de 80 px en Priorización):** descartado como defecto. En Capacidad el valor coincide con la altura de fila de la matriz (unos 89 px), cuyas celdas son clicables; en Priorización el «input» de 80 px es el área de texto de la justificación; Portafolio y Recurrentes miden tiras de indicadores clicables. En Controles no se verificó qué elemento es.',
    '- **«Menú lateral recorta contenido» (preliminar, solo en IA):** confirmado y ampliado en las capturas de Solicitudes, Priorización, Planificación, Capacidad y Aprobaciones (H-010).',
    '- **«Breadcrumb incorrecto»:** acotado. En pantallas de la app Demanda («Solicitudes», «Capacidad») el texto es correcto; el defecto está en las rutas transversales (H-007). Que Bitácora diga «Demanda» no es un error.',
    '- **«La Bitácora no tiene ARIA válido en admin»:** el resumen agregado lista jefe y líder; el administrador no aparece. H-001 usa la lista del resumen.', '');
  L.push('## 5. Decisiones que requieren autorización', '',
    'Según la sección 18 del encargo estas cuestiones no se resuelven en la implementación sin autorización expresa:', '',
    '| Tema | Hallazgo | Qué se pide decidir |', '| --- | --- | --- |',
    '| Permisos de la API | H-002 | ¿Un líder puede crear usuarios? Si no, restringir `POST /users` al jefe |',
    '| Reglas de presentación del bloqueo por rol | H-003, H-004 | Bloquear en el cliente las rutas de módulos que el rol no tiene (no cambia permisos, sí lo que ve el administrador) |',
    '| Comportamiento de Priorización | H-019 | Precargar la evaluación vigente o indicar que la nueva la reemplaza |',
    '| Rutas duplicadas y placeholder | H-035, H-036 | Qué hacer con `/seguimiento/proyectos` y con las dos URL de una misma vista |',
    '| Solo lectura de Maestras para líder e integrante | H-044 | Confirmar que es intencional |', '');
  L.push('## 6. Qué no se pudo evaluar', '',
    '- **Playwright MCP y Chrome DevTools MCP** (sección 6 del encargo): no disponibles en esta sesión. Se usaron scripts de Playwright y CDP; no hubo inspección interactiva puntual.',
    '- **Asistente de IA** (`/asistente/[id]`), triage con IA, acta con IA: IA no configurada en el entorno aislado.',
    '- **Carga de archivos y correos:** sin S3 ni SMTP. El paso 17 del flujo (documentos de cierre) se hizo por la API tras fallar en la interfaz; no se sabe si es un defecto (H-028).',
    '- **Modo `jwt`** (`/login` real, sesión expirada, cambio de contraseña forzado) y las páginas de error y 404.',
    '- **Flujos de devolución y rechazo, escritura en la mayoría de los formularios y acciones destructivas:** el ejecutor solo abre y cierra diálogos.',
    '- **Teclado y lector de pantalla:** orden de tabulación, foco visible, `Ctrl+K`.',
    '- **Volumen:** 25 filas por página y 20 solicitudes; no hay medición con miles de filas ni evidencia para decidir virtualización.',
    '- **Stylelint y Storybook:** no existen en el proyecto; instalarlos modifica `package.json` y es una decisión de la fase de sistema de diseño.',
    '- **Capturas sin revisar una a una:** Inicio de sesión y cuenta, Auditoría, Mis permisos, Documentos, Procesos, Solicitantes, Documentos de cierre, SMTP, Tokens, Agentes de IA y Asistente (las notas visuales de esos módulos se apoyan en métricas y llevan base 88).', '');
  L.push('## 7. Estado de las restricciones del encargo', '',
    '- No se modificó `apps/`, `packages/` ni `docs/aplicacion`. Esta fase solo escribe en `docs/gibo-frontend-optimization/`.',
    '- No se tocaron permisos, autenticación, contratos de API ni base de datos del producto. El entorno aislado (base `gibo-audit-db`, puertos 3100 y 3101) es de prueba.',
    '- H-002 es un hallazgo de seguridad: queda documentado y sin cambios.',
    '- Quedaron en el entorno aislado 4 usuarios `auditoria.l.*` creados por la prueba de permisos (H-002).', '');
  L.push('## 8. Siguiente paso', '',
    'Con esta matriz sigue la fase 3 (sistema de diseño) y la Spec de Kiro. Orden sugerido por riesgo y retorno: corregir H-001, H-005 y H-006 (accesibilidad, bajo riesgo), resolver H-002 con el propietario, H-007 y H-010 (estructura global) y luego tablas y formularios (H-037, H-017, H-018).', '');
  escribir('03-diagnostico-inicial.md', L.join('\n'));
}

// ===== 02: columna «Estado de revisión» =====
{
  const f = path.join(RAIZ, '02-inventario-modulos-y-pantallas.md');
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  let n49 = 0; let nShell = 0;
  const cambiar = (l, estado) => l.slice(0, l.lastIndexOf('| ', l.length - 3) + 2) + estado + ' |';
  const i41 = lines.findIndex((l) => l.startsWith('### 4.1 Tabla maestra'));
  const i42 = lines.findIndex((l) => l.startsWith('### 4.2'));
  const i43 = lines.findIndex((l) => l.startsWith('### 4.3'));
  const i5 = lines.findIndex((l) => l.startsWith('## 5.'));
  const out = lines.map((l, i) => {
    const m = i > i41 && i < i42 ? l.match(/^\| (\d+) \| `[^`]+` \| / ) : null;
    if (m && ESTADO_RUTA[+m[1]]) { n49++; return cambiar(l, ESTADO_RUTA[+m[1]]); }
    const s = i > i43 && i < i5 ? l.match(/^\| ([^|]+?) \| `/) : null;
    if (s && ESTADO_SHELL[s[1]]) { nShell++; return cambiar(l, ESTADO_SHELL[s[1]]); }
    return l;
  });
  let txt = out.join('\n');  if (n49 !== 49) avisos.push(`02: filas de rutas actualizadas ${n49} de 49`);
  txt = txt.replace('La columna **Estado de revisión** de cada ruta se completa durante la auditoría visual (fase 2) y las fases siguientes.', 'La columna **Estado de revisión** se completó con la auditoría visual (fase 2): ver [03-diagnostico-inicial.md](03-diagnostico-inicial.md) y [08-matriz-de-hallazgos.md](08-matriz-de-hallazgos.md). Ninguna ruta figura como «Aprobada»: ninguna nota inicial llega a 95 ([09](09-matriz-de-calificaciones-iniciales.md)).');
  txt = txt.replace('Eso es la fase 2; hasta entonces la columna «Estado de revisión» queda en «Pendiente» para las 49 rutas.', 'Eso lo cubre la fase 2 (ver [03](03-diagnostico-inicial.md)): la columna «Estado de revisión» tiene valor para las 49 rutas.');
  fs.writeFileSync(f, txt, { encoding: 'utf8' });
  console.log('02: rutas', n49, 'shell', nShell);
}

console.log('hallazgos', totalH, cuenta);
console.log(MODULOS.map((m) => `${m.id} ${m.cal.total} ${m.cal.crit.length ? 'CRIT' : ''}`).join('\n'));
if (avisos.length) console.log('AVISOS:\n' + avisos.join('\n'));
