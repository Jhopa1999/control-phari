#!/usr/bin/env node
// Inventario de rutas de apps/web/src/app (SOLO LECTURA).
// Lista cada page.tsx, su ruta, tipo (vista / redirección / dinámica), título,
// vista que monta, módulo de acceso (ModuleGate) y diálogos/paneles de su
// carpeta. Cruza el resultado con navigation.ts y con docs/aplicacion/
// frontend-pantallas.md. Uso (desde la raíz del repo o del worktree):
//   node docs/gibo-frontend-optimization/herramientas/inventario-rutas.mjs [--json]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const appDir = join(root, 'apps', 'web', 'src', 'app');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}
const rel = (f) => relative(appDir, f).split(sep).join('/');
const files = walk(appDir);
const pages = files.filter((f) => f.endsWith('/page.tsx') || f.endsWith(`${sep}page.tsx`));

const lines = (f) => readFileSync(f, 'utf8').split('\n').length;
const read = (f) => readFileSync(f, 'utf8');

const rows = pages
  .map((f) => {
    const r = rel(f);
    const dirRel = r.replace(/\/?page\.tsx$/, '');
    const route = '/' + dirRel;
    const src = read(f);
    const redirect = /redirect\(\s*[`'"]([^`'"]+)[`'"]/.exec(src)?.[1];
    const title = /metadata\s*=\s*\{\s*title:\s*'([^']+)'/.exec(src)?.[1] ?? '';
    const imports = [...src.matchAll(/import\s+\{([^}]+)\}\s+from\s+'(\.\/[^']+|@\/components\/assistant\/[^']+)'/g)].map(
      (m) => m[1].trim(),
    );
    const dirAbs = join(appDir, ...dirRel.split('/').filter(Boolean));
    const siblings = files.filter((x) => x.startsWith(dirAbs + sep) && !x.slice(dirAbs.length + 1).includes(sep));
    const dialogs = siblings.map(rel).filter((x) => /dialog|sheet|panel|drawer/.test(x)).map((x) => x.split('/').pop());
    const gate = [...new Set(siblings.flatMap((x) => (/\.tsx?$/.test(x) ? [...read(x).matchAll(/moduleKey=["{']+'?([a-zA-Z]+)/g)].map((m) => m[1]) : [])))];
    const dynamic = /\[[^\]]+\]/.test(route);
    const kind = redirect ? `redirección → ${redirect}` : dynamic ? 'detalle dinámico' : 'pantalla';
    const loc = siblings.filter((x) => /\.tsx?$/.test(x)).reduce((a, x) => a + lines(x), 0);
    return { route: route === '/' ? '/' : route, file: r, kind, title, view: imports.join(', '), gate: gate.join(', '), dialogs, loc };
  })
  .sort((a, b) => a.route.localeCompare(b.route));

const special = files.map(rel).filter((x) => /(^|\/)(layout|error|global-error|not-found|loading|route|template|default)\.tsx?$/.test(x));

// Cruce con el menú
const nav = readFileSync(join(root, 'apps', 'web', 'src', 'lib', 'navigation.ts'), 'utf8');
const navHrefs = [...new Set([...nav.matchAll(/href:\s*'([^']+)'/g)].map((m) => m[1]))];
const homeHrefs = [...nav.matchAll(/homeHref:\s*'([^']+)'/g)].map((m) => m[1]);
const inMenu = new Set([...navHrefs, ...homeHrefs]);
const staticRoutes = new Set(rows.map((r) => r.route));
const menuWithoutPage = [...inMenu].filter((h) => !staticRoutes.has(h));
const pageWithoutMenu = rows.filter((r) => !inMenu.has(r.route)).map((r) => r.route);

// Cruce con la documentación
const doc = readFileSync(join(root, 'docs', 'aplicacion', 'frontend-pantallas.md'), 'utf8');
const docRoutes = new Set([...doc.matchAll(/^\| `(\/[^`]*)`/gm)].map((m) => m[1].replace('{id}', '[id]')));
const pageNotInDoc = rows.map((r) => r.route).filter((r) => !docRoutes.has(r));
const docNotPage = [...docRoutes].filter((r) => !staticRoutes.has(r));

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ rows, special, menuWithoutPage, pageWithoutMenu, pageNotInDoc, docNotPage }, null, 2));
} else {
  console.log(`page.tsx encontrados: ${rows.length}`);
  console.log('| # | Ruta | Archivo | Tipo | Título | Vista | Módulo | Diálogos/paneles | Líneas carpeta |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  rows.forEach((r, i) =>
    console.log(`| ${i + 1} | \`${r.route}\` | \`${r.file}\` | ${r.kind} | ${r.title} | ${r.view} | ${r.gate} | ${r.dialogs.join(', ')} | ${r.loc} |`),
  );
  console.log(`\nArchivos especiales: ${special.join(', ')}`);
  console.log(`\nEn el menú sin page.tsx: ${menuWithoutPage.join(', ') || '—'}`);
  console.log(`page.tsx fuera del menú (${pageWithoutMenu.length}): ${pageWithoutMenu.join(', ')}`);
  console.log(`page.tsx sin fila en frontend-pantallas.md: ${pageNotInDoc.join(', ') || '—'}`);
  console.log(`Filas de frontend-pantallas.md sin page.tsx: ${docNotPage.join(', ') || '—'}`);
}
