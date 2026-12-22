#!/usr/bin/env node
// Cuántas pruebas e2e (e2e/*.spec.ts) mencionan cada ruta de apps/web/src/app (SOLO LECTURA).
// Heurística: busca la ruta literal (sin parámetros dinámicos) en el texto de cada spec.
//   node docs/gibo-frontend-optimization/herramientas/cobertura-e2e.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const appDir = join(root, 'apps', 'web', 'src', 'app');
const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const f = join(d, n);
    return statSync(f).isDirectory() ? walk(f) : [f];
  });
const routes = walk(appDir)
  .filter((f) => f.endsWith(`${sep}page.tsx`))
  .map((f) => '/' + relative(appDir, f).split(sep).join('/').replace(/\/?page\.tsx$/, ''))
  .map((r) => (r === '/' ? '/' : r))
  .sort();
const specs = readdirSync(join(root, 'e2e'))
  .filter((n) => n.endsWith('.spec.ts'))
  .map((n) => [n, readFileSync(join(root, 'e2e', n), 'utf8')]);
for (const r of routes) {
  const lit = r.replace(/\/\[[^\]]+\]/g, '/');
  const hits = specs.filter(([, t]) => (r === '/' ? false : t.includes(lit === r ? r : lit))).map(([n]) => n);
  console.log(`${r}\t${hits.length}\t${hits.slice(0, 4).join(', ')}`);
}
console.log(`\nSpecs e2e: ${specs.length}`);
