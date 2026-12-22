#!/usr/bin/env node
/**
 * Copia una selección curada y comprimida (WebP) de las capturas de las dos auditorías a
 * docs/gibo-frontend-optimization/evidencias/antes/ y genera INDICE.md con el ID de evidencia
 * y la pantalla de cada una. Usa `sharp` (ya presente en node_modules por Next.js).
 *
 * Uso (desde la raíz del worktree): node docs/gibo-frontend-optimization/herramientas/curar-evidencias-antes.mjs
 */
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = 'C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22';
const C2 = `${RAIZ}/corrida-2`;
const DESTINO = 'docs/gibo-frontend-optimization/evidencias/antes';
const LIMITE_MB = 25;
fs.rmSync(DESTINO, { recursive: true, force: true });
fs.mkdirSync(DESTINO, { recursive: true });

const filas = [];
let n = 0;
const CONOCIDAS = ['/inicio','/aplicaciones','/mi-trabajo','/perfil','/chat','/catalogs','/actividades-recurrentes','/login','/demanda/resumen','/demanda/solicitudes','/demanda/solicitudes/[id]','/demanda/triage','/demanda/priorizacion','/seguimiento/portafolio','/seguimiento/portafolio/[id]','/seguimiento/proyectos','/seguimiento/plan','/seguimiento/bitacora','/seguimiento/semanal','/seguimiento/reuniones','/activos/catalogo','/activos/capacidad','/activos/documentos','/administracion/areas','/administracion/procesos','/administracion/maestras','/administracion/frameworks','/administracion/ia','/administracion/revision','/administracion/documentos-cierre','/gobierno/auditoria','/gobierno/equipo','/gobierno/mis-permisos'];
const aSlug = (r) => r.replace(/\[id\]/g, 'id').replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '_');
const nombreRuta = (s) => CONOCIDAS.find((r) => aSlug(r) === s) ?? '/' + s;
async function agregar({ id, origen, carpeta, pantalla, ruta, rol, condicion, nota }) {
  if (!fs.existsSync(origen)) { console.warn('No existe:', origen); return; }
  const dir = path.join(DESTINO, carpeta);
  fs.mkdirSync(dir, { recursive: true });
  const archivo = `${id}.webp`;
  await sharp(origen).webp({ quality: 78, effort: 5 }).toFile(path.join(dir, archivo));
  n += 1;
  filas.push({ id, archivo: `${carpeta}/${archivo}`, pantalla, ruta, rol, condicion, origen: origen.replace(RAIZ + '/', ''), nota: nota ?? '' });
}

// 1. Auditoría visual: pantallas principales, jefe, 1440×900, claro.
const PRINCIPALES = [
  ['inicio', 'Panel del área'], ['mi_trabajo', 'Mi trabajo'], ['demanda_resumen', 'Indicadores de demanda'],
  ['demanda_solicitudes', 'Solicitudes'], ['demanda_solicitudes_id', 'Detalle de solicitud'], ['demanda_triage', 'Triage'],
  ['demanda_priorizacion', 'Priorización'], ['administracion_revision', 'Aprobaciones'], ['seguimiento_plan', 'Planificación'],
  ['seguimiento_portafolio', 'Portafolio'], ['seguimiento_portafolio_id', 'Proyecto (detalle de portafolio)'], ['seguimiento_proyectos', 'Proyectos'],
  ['seguimiento_bitacora', 'Bitácora'], ['seguimiento_semanal', 'Reporte semanal'], ['seguimiento_reuniones', 'Reuniones y compromisos'],
  ['activos_capacidad', 'Capacidad'], ['activos_catalogo', 'Catálogo de activos'], ['activos_documentos', 'Documentos'],
  ['administracion_maestras', 'Maestras'], ['administracion_areas', 'Áreas'], ['administracion_procesos', 'Procesos'],
  ['administracion_frameworks', 'Controles de gobierno'], ['administracion_documentos_cierre', 'Documentos de cierre'],
  ['gobierno_auditoria', 'Auditoría'], ['gobierno_equipo', 'Equipo y permisos'], ['gobierno_mis_permisos', 'Mis permisos'],
  ['chat', 'Chat'], ['actividades_recurrentes', 'Actividades recurrentes'], ['perfil', 'Mi perfil'], ['aplicaciones', 'Inicio del workspace'], ['login', 'Inicio de sesión'],
];
for (const [slug, pantalla] of PRINCIPALES) {
  await agregar({ id: `EV-VIS-jefe-${slug}`, carpeta: 'auditoria-visual/principales', pantalla, ruta: nombreRuta(slug), rol: 'Jefe de área', condicion: '1440×900, claro, zoom 100 %',
    origen: `${C2}/roles/capturas/jefe/1440x900_z100_claro/jefe__1440x900__z100__claro__${slug}.png` });
}
// 2. Otros roles y accesos (hallazgos de permisos y del breadcrumb).
const ROLES = [
  ['integrante', 'mi_trabajo', 'Mi trabajo', 'Integrante', 'hallazgos 2 y 3 (objetivos táctiles, nombres accesibles)'],
  ['lider', 'mi_trabajo', 'Mi trabajo', 'Líder de proceso', ''],
  ['admin', 'mi_trabajo', 'Mi trabajo con rol Administrador', 'Administrador', 'la pantalla no está bloqueada: muestra un error de la API'],
  ['admin', 'perfil', 'Mi perfil', 'Administrador', 'hallazgo 4: el breadcrumb dice «Demanda»'],
  ['admin', 'administracion_ia', 'Agentes de IA', 'Administrador', ''],
  ['integrante', 'demanda_solicitudes', 'Solicitudes', 'Integrante', 'alcance propio'],
  ['lider', 'activos_capacidad', 'Capacidad', 'Líder de proceso', ''],
];
for (const [rol, slug, pantalla, rolTxt, nota] of ROLES) {
  await agregar({ id: `EV-VIS-${rol}-${slug}`, carpeta: 'auditoria-visual/roles', pantalla, ruta: nombreRuta(slug), rol: rolTxt, condicion: '1440×900, claro', nota,
    origen: `${C2}/roles/capturas/${rol}/1440x900_z100_claro/${rol}__1440x900__z100__claro__${slug}.png` });
}
await agregar({ id: 'EV-VIS-jefe-administracion_ia-sin-acceso', carpeta: 'auditoria-visual/roles', pantalla: 'Agentes de IA', ruta: '/administracion/ia', rol: 'Jefe de área', condicion: '1440×900, claro', nota: 'estado «No tienes acceso»; breadcrumb «Demanda» (hallazgo 4)',
  origen: `${C2}/roles/capturas/jefe/1440x900_z100_claro/jefe__1440x900__z100__claro__administracion_ia.png` });
// 3. Tema oscuro.
for (const slug of ['inicio', 'demanda_solicitudes', 'activos_capacidad', 'seguimiento_plan']) {
  await agregar({ id: `EV-VIS-jefe-oscuro-${slug}`, carpeta: 'auditoria-visual/oscuro', pantalla: slug.replace(/_/g, ' '), ruta: nombreRuta(slug), rol: 'Jefe de área', condicion: '1440×900, oscuro',
    origen: `${C2}/oscuro/capturas/jefe/1440x900_z100_oscuro/jefe__1440x900__z100__oscuro__${slug}.png` });
}
// 4. Resoluciones y zoom (hallazgo 5, aprovechamiento del espacio).
for (const vp of ['1280x720', '1366x768', '1920x1080', '2560x1440']) {
  for (const slug of ['demanda_solicitudes', 'activos_capacidad']) {
    await agregar({ id: `EV-VIS-jefe-${vp}-${slug}`, carpeta: 'auditoria-visual/resoluciones', pantalla: slug.replace(/_/g, ' '), ruta: nombreRuta(slug), rol: 'Jefe de área', condicion: `${vp}, claro`,
      nota: vp === '2560x1440' && slug === 'demanda_solicitudes' ? 'hallazgo 5: 280 px de margen por lado' : '',
      origen: `${C2}/viewports/capturas/jefe/${vp}_z100_claro/jefe__${vp}__z100__claro__${slug}.png` });
  }
}
for (const z of ['z80', 'z150']) {
  await agregar({ id: `EV-VIS-jefe-zoom-${z}-demanda_solicitudes`, carpeta: 'auditoria-visual/zoom', pantalla: 'Solicitudes', ruta: '/demanda/solicitudes', rol: 'Jefe de área', condicion: `1440×900, zoom ${z.slice(1)} %`,
    origen: `${C2}/zoom/capturas/jefe/1440x900_${z}_claro/jefe__1440x900__${z}__claro__demanda_solicitudes.png` });
}
// 5. Tableta y móvil.
for (const [vp, slug] of [['tableta', 'inicio'], ['movil', 'inicio'], ['movil', 'demanda_solicitudes'], ['tableta', 'activos_capacidad']]) {
  await agregar({ id: `EV-VIS-jefe-${vp}-${slug}`, carpeta: 'auditoria-visual/tableta-movil', pantalla: slug.replace(/_/g, ' '), ruta: nombreRuta(slug), rol: 'Jefe de área', condicion: `${vp === 'tableta' ? '768×1024' : '375×812'}, claro`,
    origen: `${C2}/tableta/capturas/jefe/${vp}_z100_claro/jefe__${vp}__z100__claro__${slug}.png` });
}
// 6. Diálogos y paneles.
for (const [slug, d, pantalla] of [['demanda_solicitudes', 'dlg1', 'Solicitudes: Nueva solicitud'], ['administracion_maestras', 'dlg1', 'Maestras: primer diálogo'], ['seguimiento_reuniones', 'dlg1', 'Reuniones: primer diálogo'], ['seguimiento_reuniones', 'dlg2', 'Reuniones: segundo diálogo']]) {
  await agregar({ id: `EV-VIS-dialogo-${slug}-${d}`, carpeta: 'auditoria-visual/dialogos', pantalla, ruta: nombreRuta(slug), rol: 'Jefe de área', condicion: '1440×900, claro',
    origen: `${C2}/dialogos/capturas/${slug}__${d}_1440x900_claro.png` });
}
// 7. Flujos por rol (cada paso) y permisos.
const flujos = JSON.parse(fs.readFileSync(`${RAIZ}/flujos/flujos.json`, 'utf8'));
const ROL = { admin: 'Administrador', jefe: 'Jefe de área', lider: 'Líder de proceso', integrante: 'Integrante' };
for (const p of flujos.pasos) {
  if (!p.captura) continue;
  await agregar({ id: `EV-FLU-${String(p.n).padStart(2, '0')}-${p.id}`, carpeta: 'flujos', pantalla: p.nombre, ruta: '(ver paso)', rol: ROL[p.rol], condicion: `1440×900, claro; modo ${p.modo}; resultado ${p.resultado}`,
    origen: `${RAIZ}/flujos/${p.captura}` });
}
for (const f of fs.readdirSync(`${RAIZ}/flujos/capturas`).filter((x) => x.startsWith('P_'))) {
  const base = f.replace(/\.png$/, '');
  await agregar({ id: `EV-PER-${base.slice(2)}`, carpeta: 'permisos', pantalla: base.includes('menu') ? 'Menú lateral del rol' : base.slice(2).replace(/_/g, ' '), ruta: '(ver índice de permisos)', rol: base.includes('ajeno') ? 'Persona sin acceso al proceso' : ROL[base.split('_')[1]] ?? '', condicion: '1440×900, claro',
    origen: `${RAIZ}/flujos/capturas/${f}` });
}
// 8. Lighthouse: pantalla final de cada medición (producción).
for (const f of fs.readdirSync(`${RAIZ}/lighthouse`).filter((x) => x.startsWith('pantalla-final_'))) {
  const id = f.replace('pantalla-final_', '').replace('.jpg', '');
  await agregar({ id: `EV-LH-${id}`, carpeta: 'lighthouse', pantalla: `Lo que midió Lighthouse: ${id}`, ruta: '(ver resultados)', rol: 'Jefe de área', condicion: 'compilación de producción, escritorio',
    origen: `${RAIZ}/lighthouse/${f}` });
}

// Tamaño y límite.
let bytes = 0;
const sumar = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? sumar(p) : (bytes += fs.statSync(p).size); } };
sumar(DESTINO);
const mb = bytes / 1048576;
if (mb > LIMITE_MB) throw new Error(`La selección pesa ${mb.toFixed(1)} MB (> ${LIMITE_MB} MB).`);

const grupos = [...new Set(filas.map((f) => f.archivo.split('/').slice(0, -1).join('/')))];
let md = `# Evidencias «antes»: selección curada\n\n`;
md += `Selección de ${n} capturas (WebP, calidad 78) de las dos auditorías de la interfaz de GIBO antes de cualquier cambio. Tamaño de la carpeta: **${mb.toFixed(1)} MB** (límite ${LIMITE_MB} MB). Las capturas completas (PNG, ~160 MB) y los datos crudos siguen fuera del repositorio, en \`C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/\`; la columna «Origen» da la ruta relativa a esa carpeta.\n\n`;
md += `Convención de IDs de evidencia: \`EV-VIS-*\` auditoría visual (\`herramientas/resultados-auditoria-visual.md\`, numeración de hallazgos de ese documento); \`EV-FLU-NN-*\` pasos de los flujos por rol; \`EV-PER-*\` comprobaciones de permisos; \`EV-LH-*\` pantalla final que midió Lighthouse (\`herramientas/resultados-flujos-lighthouse-trazas.md\`).\n\n`;
md += `Se regenera con \`node docs/gibo-frontend-optimization/herramientas/curar-evidencias-antes.mjs\` mientras exista la carpeta de origen.\n\n`;
for (const g of grupos) {
  md += `## ${g}\n\n| Captura | ID de evidencia | Pantalla | Ruta | Rol | Condición | Nota | Origen |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n`;
  for (const f of filas.filter((x) => x.archivo.startsWith(g + '/') && x.archivo.split('/').slice(0, -1).join('/') === g)) {
    md += `| [${path.basename(f.archivo)}](${f.archivo}) | \`${f.id}\` | ${f.pantalla} | ${f.ruta === '(ver paso)' || f.ruta.startsWith('(') ? f.ruta : '`' + f.ruta + '`'} | ${f.rol} | ${f.condicion} | ${f.nota} | \`${f.origen}\` |\n`;
  }
  md += '\n';
}
fs.writeFileSync(path.join(DESTINO, 'INDICE.md'), md, { encoding: 'utf8' });
console.log(`${n} capturas, ${mb.toFixed(1)} MB`);
