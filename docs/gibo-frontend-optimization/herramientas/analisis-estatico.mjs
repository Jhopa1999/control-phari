#!/usr/bin/env node
// Análisis estático de apps/web/src (SOLO LECTURA; no escribe nada en el repo).
// Mide: colores crudos, valores arbitrarios de Tailwind, tamaño de archivos,
// nombres duplicados, peticiones a la API repetidas, uso de estado, accesibilidad
// básica y uso de sombras/radios. Sin dependencias.
//   node docs/gibo-frontend-optimization/herramientas/analisis-estatico.mjs [--md]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const src = join(root, 'apps', 'web', 'src');
const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const f = join(d, n);
    return statSync(f).isDirectory() ? walk(f) : [f];
  });
const rel = (f) => relative(src, f).split(sep).join('/');
const all = walk(src).filter((f) => /\.(tsx?|css)$/.test(f));
const code = all.filter((f) => /\.tsx?$/.test(f));
const tsx = code.filter((f) => f.endsWith('.tsx'));
const text = new Map(all.map((f) => [f, readFileSync(f, 'utf8')]));
const lineCount = (f) => text.get(f).split('\n').length;

const out = {};
const top = (obj, n = 15) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);
const bump = (o, k, by = 1) => (o[k] = (o[k] ?? 0) + by);

// 1. Colores crudos de la paleta Tailwind (prohibidos por el steering 25)
const palette = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const rePalette = new RegExp(`\\b(?:bg|text|border|ring|fill|stroke|from|via|to|outline|divide|shadow|decoration|accent|caret)-(?:${palette})-\\d{2,3}(?:/\\d+)?\\b`, 'g');
const reBwClass = /\b(?:bg|text|border|ring|fill|stroke)-(?:white|black)(?:\/\d+)?\b/g;
const reHex = /#[0-9a-fA-F]{3,8}\b(?![0-9a-zA-Z_-])/g;
const reFn = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/g;
const raw = { palette: {}, whiteBlack: {}, hex: {}, colorFn: {} };
const rawFiles = {};
for (const f of tsx) {
  const t = text.get(f);
  for (const m of t.matchAll(rePalette)) { bump(raw.palette, m[0]); bump(rawFiles, rel(f)); }
  for (const m of t.matchAll(reBwClass)) { bump(raw.whiteBlack, m[0]); bump(rawFiles, rel(f)); }
  for (const line of t.split('\n')) {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    if (/href=|&#\d|\burl\(|id="|#[a-z-]+['"`]\s*[,)]/.test(line) && !/(className|style|fill|stroke|color)/.test(line)) continue;
    for (const m of line.matchAll(reHex)) { if (/^#[0-9a-fA-F]{3}$|^#[0-9a-fA-F]{6}$|^#[0-9a-fA-F]{8}$/.test(m[0])) { bump(raw.hex, m[0]); bump(rawFiles, rel(f)); } }
    for (const m of line.matchAll(reFn)) { bump(raw.colorFn, m[0]); bump(rawFiles, rel(f)); }
  }
}
out.coloresCrudos = {
  clasesPaletaTailwind: { total: Object.values(raw.palette).reduce((a, b) => a + b, 0), distintas: Object.keys(raw.palette).length, top: top(raw.palette, 20) },
  blancoNegroDirecto: { total: Object.values(raw.whiteBlack).reduce((a, b) => a + b, 0), top: top(raw.whiteBlack, 10) },
  hexEnTsx: { total: Object.values(raw.hex).reduce((a, b) => a + b, 0), top: top(raw.hex, 20) },
  funcionesColorEnTsx: { total: Object.values(raw.colorFn).reduce((a, b) => a + b, 0), top: top(raw.colorFn, 10) },
  archivosConMasColoresCrudos: top(rawFiles, 15),
};

// 2. Valores arbitrarios de Tailwind: prefijo-[valor]
const reArb = /\b((?:[a-z0-9-]+:)*)(-?[a-z]+(?:-[a-z]+)*)-\[([^\]\s]+)\]/g;
const arb = {}, arbByFam = {}, arbFiles = {};
const SKIP_PREFIX = new Set(['data', 'aria', 'group', 'peer']);
for (const f of tsx) {
  for (const m of text.get(f).matchAll(reArb)) {
    const fam = m[2];
    if (SKIP_PREFIX.has(fam)) continue;
    if (/^(?:\w+-)*(?:data|aria)$/.test(fam)) continue;
    bump(arb, `${fam}-[${m[3]}]`); bump(arbByFam, fam); bump(arbFiles, rel(f));
  }
}
const fontPx = Object.entries(arb).filter(([k]) => /^text-\[\d+(\.\d+)?px\]$/.test(k));
out.valoresArbitrarios = {
  total: Object.values(arb).reduce((a, b) => a + b, 0),
  distintos: Object.keys(arb).length,
  porFamilia: top(arbByFam, 20),
  masUsados: top(arb, 30),
  tamanosDeTextoEnPx: { total: fontPx.reduce((a, [, v]) => a + v, 0), detalle: fontPx.sort((a, b) => b[1] - a[1]) },
  archivosConMasArbitrarios: top(arbFiles, 15),
};

// 3. Escala tipográfica y sombras/radios usados
const uses = (re) => { const o = {}; for (const f of tsx) for (const m of text.get(f).matchAll(re)) bump(o, m[0]); return o; };
out.escalas = {
  texto: top(uses(/\btext-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl)\b/g), 12),
  radios: top(uses(/\brounded(?:-(?:none|xs|sm|md|lg|xl|2xl|3xl|full))?\b(?![-\w])/g), 12),
  sombras: top(uses(/\bshadow(?:-(?:none|xs|sm|md|lg|xl|2xl|card|\[[^\]]+\]))?\b(?![-\w])/g), 12),
  alturasControl: top(uses(/\bh-(?:6|7|8|9|10|11|12)\b/g), 8),
  zIndex: top(uses(/\bz-(?:\d+|\[[^\]]+\])\b/g), 10),
};

// 4. Tamaño de archivos
const sizes = tsx.map((f) => [rel(f), lineCount(f)]).sort((a, b) => b[1] - a[1]);
out.tamano = {
  archivosTsx: tsx.length,
  lineasTsx: sizes.reduce((a, [, n]) => a + n, 0),
  mayoresDe1000: sizes.filter(([, n]) => n > 1000),
  entre600y1000: sizes.filter(([, n]) => n > 600 && n <= 1000),
  entre400y600: sizes.filter(([, n]) => n > 400 && n <= 600).length,
  top25: sizes.slice(0, 25),
};

// 5. useState / useEffect por archivo (complejidad de estado)
const stateCount = tsx.map((f) => [rel(f), (text.get(f).match(/\buseState\b/g) ?? []).length, (text.get(f).match(/\buseEffect\b/g) ?? []).length]).sort((a, b) => b[1] - a[1]);
out.estado = { top15UseState: stateCount.slice(0, 15), archivosConMasDe15UseState: stateCount.filter(([, n]) => n > 15).length };

// 6. Nombres exportados duplicados y archivos con mismo nombre
const exportsByName = {};
for (const f of tsx) for (const m of text.get(f).matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|const)\s+([A-Z]\w+)/g)) (exportsByName[m[1]] ??= []).push(rel(f));
const localFns = {};
for (const f of tsx) for (const m of text.get(f).matchAll(/^(?:export\s+)?(?:async\s+)?function\s+([A-Z]\w+)\s*\(/gm)) (localFns[m[1]] ??= new Set()).add(rel(f));
const base = {};
for (const f of tsx) (base[basename(f)] ??= []).push(rel(f));
out.duplicados = {
  exportsConMismoNombre: Object.entries(exportsByName).filter(([n, v]) => v.length > 1 && !/^(Page|Layout|Loading|Error|NotFound|Metadata)$/.test(n)),
  componentesLocalesConMismoNombre: Object.entries(localFns).filter(([, v]) => v.size > 1).map(([n, v]) => [n, [...v]]),
  archivosConMismoNombre: Object.entries(base).filter(([n, v]) => v.length > 1 && n !== 'page.tsx' && n !== 'layout.tsx'),
};
// Familias de componentes con nombre similar (por sufijo) que sugieren duplicación
const fam = (re) => tsx.map(rel).filter((f) => re.test(f));
out.familias = {
  dialogosDeFormulario: fam(/form-dialog\.tsx$|-dialog\.tsx$/).length,
  vistas: fam(/-view\.tsx$/).length,
  paneles: fam(/panel|sheet|drawer/).length,
  tablasPropias: tsx.filter((f) => /<table\b/.test(text.get(f))).map(rel),
  usanDataTable: tsx.filter((f) => /from '@\/components\/data-table'/.test(text.get(f))).length,
  usanTablaBaseSinDataTable: tsx.filter((f) => /from '@\/components\/ui\/table'/.test(text.get(f)) && !/from '@\/components\/data-table'/.test(text.get(f))).map(rel),
  usanListSearchBar: tsx.filter((f) => /list-search-bar/.test(text.get(f))).length,
  usanDataCardList: tsx.filter((f) => /data-card-list/.test(text.get(f))).length,
  usanEmptyState: tsx.filter((f) => /components\/empty-state/.test(text.get(f))).length,
  usanErrorState: tsx.filter((f) => /components\/error-state/.test(text.get(f))).length,
  usanPageHeader: tsx.filter((f) => /components\/page-header/.test(text.get(f))).length,
  usanPageLayout: tsx.filter((f) => /components\/page-layout/.test(text.get(f))).length,
  usanSkeleton: tsx.filter((f) => /Skeleton|table-skeleton/.test(text.get(f))).length,
  usanConfirmDialog: tsx.filter((f) => /confirm-dialog|reason-dialog/.test(text.get(f))).length,
};
const pagesNoLayout = tsx.filter((f) => /-view\.tsx$/.test(f) && !/page-layout|PageLayout|PageFallback/.test(text.get(f))).map(rel);
out.vistasSinPageLayout = pagesNoLayout;

// 7. Peticiones a la API: path usado por api.GET/POST/... y archivos que lo piden
const reqs = {};
for (const f of code) for (const m of text.get(f).matchAll(/\bapi\.(GET|POST|PUT|PATCH|DELETE)\(\s*'([^']+)'/g)) {
  const k = `${m[1]} ${m[2]}`;
  (reqs[k] ??= new Set()).add(rel(f));
}
const reqRows = Object.entries(reqs).map(([k, v]) => [k, [...v]]);
const callsTotal = [...code].reduce((a, f) => a + (text.get(f).match(/\bapi\.(GET|POST|PUT|PATCH|DELETE)\(/g) ?? []).length, 0);
out.peticiones = {
  llamadasApi: callsTotal,
  endpointsDistintos: reqRows.length,
  getEnVariosArchivosDeLib: reqRows.filter(([k, v]) => k.startsWith('GET') && v.filter((x) => x.startsWith('lib/')).length > 1),
  getPedidosDesdeVariosModulos: reqRows.filter(([k, v]) => k.startsWith('GET') && v.length > 2).map(([k, v]) => [k, v.length, v.slice(0, 5)]).sort((a, b) => b[1] - a[1]).slice(0, 25),
  fetchDirecto: code.filter((f) => /\bfetch\(/.test(text.get(f))).map(rel),
  useResourceUsos: code.filter((f) => /useResource\(/.test(text.get(f))).length,
  useEffectConLlamadasLib: tsx.filter((f) => /useEffect\([\s\S]{0,400}?(?:list|get|fetch)[A-Z]\w+\(/.test(text.get(f))).length,
};
// Mismo recurso de lib pedido por varias vistas (candidatos a caché/compartir)
const libFns = {};
for (const f of code.filter((x) => rel(x).startsWith('lib/'))) for (const m of text.get(f).matchAll(/export\s+async\s+function\s+(\w+)/g)) libFns[m[1]] = rel(f);
const libUse = {};
for (const f of tsx) for (const [fn] of Object.entries(libFns)) if (new RegExp(`\\b${fn}\\(`).test(text.get(f))) (libUse[fn] ??= new Set()).add(rel(f).split('/').slice(0, 3).join('/'));
out.funcionesDeLibMasReutilizadas = Object.entries(libUse).map(([k, v]) => [k, v.size]).filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1]).slice(0, 20);

// 8. Accesibilidad básica (patrones estáticos)
const count = (re, files = tsx) => files.reduce((a, f) => a + (text.get(f).match(re) ?? []).length, 0);
const where = (re, files = tsx) => files.filter((f) => re.test(text.get(f))).map(rel);
out.accesibilidadEstatica = {
  imgSinAlt: where(/<img\b(?![^>]*\balt=)/),
  divOnClick: where(/<(?:div|span)\b[^>]*\bonClick=/),
  outlineNoneSinRing: count(/outline-none(?![^"'`]*(?:ring|focus-visible))/g),
  botonesIconoSinNombre: where(/<Button\b[^>]*size="icon"(?![^>]*aria-label)[^>]*>/),
  autoFocus: where(/\bautoFocus\b/),
  tabIndexPositivo: where(/tabIndex=\{?[1-9]/),
  targetBlank: count(/target="_blank"/g),
  targetBlankSinRel: where(/target="_blank"(?![^>]*rel=)/),
  ariaLiveYRoleStatus: count(/role="status"|aria-live=/g),
  motionReduce: count(/motion-reduce:/g),
  animaciones: count(/\banimate-(?:spin|pulse|bounce|ping)\b/g),
};

// 9. Código muerto aproximado: exportaciones de components/ y lib/ no importadas en ningún otro archivo
const importedText = code.map((f) => text.get(f)).join('\n');
const unusedFiles = code.filter((f) => /\/(components|lib)\//.test(f.split(sep).join('/')) && !/\/ui\//.test(f.split(sep).join('/'))).filter((f) => {
  const b = basename(f).replace(/\.tsx?$/, '');
  const re = new RegExp(`from\\s+['"][^'"]*/${b}['"]`);
  return !code.some((o) => o !== f && re.test(text.get(o)));
}).map(rel);
out.archivosSinImportadores = unusedFiles;

// 10. Reglas de la marca: text-primary como texto, .dark sin pareja, tokens definidos
const css = text.get(join(src, 'app', 'globals.css'));
out.tokens = {
  variablesCssDefinidasEnRoot: (css.match(/^\s*--[\w-]+:/gm) ?? []).length,
  textPrimarioComoTexto: where(/\btext-primary\b(?!-)/),
  usoDeFontMono: count(/\bfont-mono\b/g),
  lineasGlobalsCss: lineCount(join(src, 'app', 'globals.css')),
};

if (process.argv.includes('--md')) {
  const j = (v) => '```json\n' + JSON.stringify(v, null, 1) + '\n```';
  for (const [k, v] of Object.entries(out)) console.log(`### ${k}\n${j(v)}\n`);
} else {
  console.log(JSON.stringify(out, null, 1));
}
