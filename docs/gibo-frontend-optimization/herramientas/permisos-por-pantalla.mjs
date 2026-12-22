#!/usr/bin/env node
// Permisos visibles en el código de cada carpeta de apps/web/src/app (SOLO LECTURA).
// Extrae: ModuleGate (moduleKey), allowedModules.has('x'), roles (roleCodes,
// canApproveTasks, isJefe...), uso de useActor y de componentes de acceso.
// Es una ayuda para el inventario: el control real lo hace el servidor.
//   node docs/gibo-frontend-optimization/herramientas/permisos-por-pantalla.mjs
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

const byDir = new Map();
for (const f of walk(appDir).filter((x) => /\.tsx?$/.test(x))) {
  const t = readFileSync(f, 'utf8');
  const tags = new Set();
  for (const m of t.matchAll(/moduleKey=["{'`]+(\w+)/g)) tags.add(`Gate:${m[1]}`);
  for (const m of t.matchAll(/allowedModules\.has\(\s*'(\w+)'/g)) tags.add(`módulo:${m[1]}`);
  for (const m of t.matchAll(/\b(canApproveTasks|isJefe\w*|isAdmin\w*|isLeader\w*|canManage\w*|canEdit\w*|canReview\w*|hasRole\w*|isSystemAdmin\w*)\b/g)) tags.add(`rol:${m[1]}`);
  for (const m of t.matchAll(/roleCodes\.(?:includes|some)\([^)]*?['"](\w+)['"]/g)) tags.add(`rol:${m[1]}`);
  for (const m of t.matchAll(/\b(NoAccessNotice|ModuleGate|DisabledReason)\b/g)) tags.add(`componente:${m[1]}`);
  if (/useActor\(/.test(t)) tags.add('useActor');
  if (!tags.size) continue;
  const first = relative(appDir, f).split(sep)[0];
  const second = relative(appDir, f).split(sep)[1];
  const key = ['seguimiento', 'demanda', 'activos', 'administracion', 'gobierno', 'asistente'].includes(first) ? `${first}/${second}` : first;
  const set = byDir.get(key) ?? new Set();
  tags.forEach((x) => set.add(x));
  byDir.set(key, set);
}
for (const [k, v] of [...byDir].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`${k}: ${[...v].sort().join(', ')}`);
