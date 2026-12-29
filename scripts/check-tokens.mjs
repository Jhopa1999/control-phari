#!/usr/bin/env node
// Puerta «no empeorar» de tokens de diseño (BL-102, 10 §5). Sin dependencias.
// Cuenta en apps/web/src/**/*.tsx los valores que se salen de los tokens y los
// compara con la línea base versionada (scripts/check-tokens.baseline.json).
// Sale con 1 solo si una categoría supera su línea base.
// Uso: `npm run check:tokens` | `node scripts/check-tokens.mjs --update-baseline`.
//
// Excepciones: una coincidencia no cuenta si su línea, o la anterior, contiene
// `token-exception: <motivo>` (el motivo es obligatorio). Ejemplo:
//   // token-exception: calc con dvh
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = join(RAIZ, 'scripts', 'check-tokens.baseline.json');

export const CATEGORIAS = [
  { id: 'sombra-arbitraria', descripcion: 'sombras arbitrarias shadow-[...]', regex: /\bshadow-\[/g },
  { id: 'texto-en-px', descripcion: 'tamaños de texto text-[Npx]', regex: /\btext-\[\d+(?:\.\d+)?px\]/g },
  { id: 'color-directo', descripcion: 'colores directos (#hex, rgb(), bg-[#...])', regex: /(?<![\w&/-])#[0-9a-fA-F]{6}\b|\brgba?\(|\b[a-z]+-\[#/g },
  { id: 'ancho-maximo-arbitrario', descripcion: 'anchos máximos arbitrarios max-w-[...]', regex: /\bmax-w-\[/g },
  {
    id: 'sombra-fuera-de-token',
    descripcion: 'sombras de Tailwind fuera de shadow-card|pop|modal|control',
    regex: /(?<![\w-])shadow(?:-(?:xs|sm|md|lg|xl|2xl))?(?![\w-])/g,
  },
  {
    id: 'color-superficie-directo',
    descripcion: 'bg|text|border|ring|fill|stroke con black o white',
    regex: /(?<![\w-])(?:bg|text|border|ring|fill|stroke)-(?:black|white)(?![\w-])/g,
  },
  {
    id: 'variante-arbitraria',
    descripcion: 'variantes arbitrarias min-[Npx]:, max-[Npx]:, @[Npx]: y outline-offset-[',
    regex: /(?<![\w-])(?:min|max)-\[\d+px\]:|@\[\d+px\]:|(?<![\w])outline-offset-\[/g,
  },
  {
    id: 'dimension-px-arbitraria',
    descripcion: 'dimensiones en px w|h|min-w|min-h|max-h|size-[Npx]',
    regex: /(?<![\w-])(?:min-w|min-h|max-h|w|h|size)-\[\d+px\]/g,
  },
  {
    id: 'espaciado-fuera-de-escala',
    descripcion: 'gap|p|px|py|pt|pb|pl|pr con 5 o 6 (solo medición)',
    regex: /(?<![\w-])(?:gap-x|gap-y|gap|px|py|pt|pb|pl|pr|p)-[56](?![\w.-])/g,
  },
  {
    id: 'tabla-directa',
    descripcion: '<Table> de ui/table fuera de DataTable (BL-102, ola 4; baja hasta 0)',
    regex: /<Table(?=[\s>]|$)/g,
  },
];

const EXCEPCION = /token-exception:\s*\S/;

/** Cuenta coincidencias por categoría en un texto, sin las líneas con excepción. */
export function contar(texto) {
  const lineas = texto.split(/\r?\n/);
  const r = Object.fromEntries(CATEGORIAS.map((c) => [c.id, 0]));
  lineas.forEach((linea, i) => {
    if (EXCEPCION.test(linea) || (i > 0 && EXCEPCION.test(lineas[i - 1]))) return;
    for (const c of CATEGORIAS) r[c.id] += (linea.match(c.regex) ?? []).length;
  });
  return r;
}

function archivosTsx(dir) {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...archivosTsx(ruta));
    else if (ruta.endsWith('.tsx')) salida.push(ruta);
  }
  return salida;
}

/** Único archivo que puede pintar <Table> directo: DataTable lo compone. */
const ARCHIVO_DATATABLE = join('components', 'data-table.tsx');

export function contarArbol(dir = join(RAIZ, 'apps', 'web', 'src')) {
  const total = Object.fromEntries(CATEGORIAS.map((c) => [c.id, 0]));
  for (const f of archivosTsx(dir)) {
    if (f.endsWith(ARCHIVO_DATATABLE)) continue;
    const r = contar(readFileSync(f, 'utf8'));
    for (const k of Object.keys(total)) total[k] += r[k];
  }
  return total;
}

/** Devuelve las categorías que empeoran frente a la línea base. */
export function comparar(actual, base) {
  return CATEGORIAS.filter((c) => actual[c.id] > (base[c.id] ?? 0)).map((c) => ({
    id: c.id,
    descripcion: c.descripcion,
    base: base[c.id] ?? 0,
    actual: actual[c.id],
  }));
}

function main() {
  const actual = contarArbol();
  if (process.argv.includes('--update-baseline')) {
    writeFileSync(BASELINE, JSON.stringify(actual, null, 2) + '\n', 'utf8');
    console.log('Línea base de tokens actualizada:', actual);
    return 0;
  }
  const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
  for (const c of CATEGORIAS) {
    console.log(`${c.id}: ${actual[c.id]} (línea base ${base[c.id] ?? 0}) - ${c.descripcion}`);
  }
  const peor = comparar(actual, base);
  if (peor.length > 0) {
    for (const p of peor) {
      console.error(`::error::check:tokens empeora «${p.id}»: ${p.actual} > ${p.base}. Usa un token o actualiza la línea base con justificación.`);
    }
    return 1;
  }
  console.log('check:tokens: ninguna categoría empeora.');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main());
}
