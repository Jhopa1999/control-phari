import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CATEGORIAS, comparar, contar, contarArbol } from './check-tokens.mjs';

test('cuenta cada categoría', () => {
  const r = contar(
    '<div className="shadow-[0_1px_2px_#000] text-[13px] max-w-[420px] bg-[#fff]" style={{ color: "#12ab34" }} />',
  );
  assert.equal(r['sombra-arbitraria'], 1);
  assert.equal(r['texto-en-px'], 1);
  assert.equal(r['ancho-maximo-arbitrario'], 1);
  assert.ok(r['color-directo'] >= 2);
});

test('no cuenta clases de la escala', () => {
  const r = contar('<p className="text-xs max-w-md shadow-card shadow-pop shadow-modal shadow-control shadow-none drop-shadow-md text-muted-foreground max-w-reading 3xl:p-4 @p3:table-cell" />');
  assert.deepEqual(Object.values(r), CATEGORIAS.map(() => 0));
});

test('sombra-fuera-de-token acierta en sombras sueltas y con variante', () => {
  const r = contar('<p className="shadow shadow-sm hover:shadow-md shadow-lg transition-shadow" />');
  assert.equal(r['sombra-fuera-de-token'], 4);
});

test('color-superficie-directo cuenta black y white con opacidad', () => {
  const r = contar('<p className="bg-black/40 before:bg-white text-white border-black bg-background bg-blackish" />');
  assert.equal(r['color-superficie-directo'], 4);
});

test('variante-arbitraria cuenta min, @ y outline-offset', () => {
  const r = contar('<p className="min-[1800px]:flex @[1200px]:table-cell outline-offset-[-2px] -outline-offset-2 3xl:flex" />');
  assert.equal(r['variante-arbitraria'], 3);
});

test('dimension-px-arbitraria y espaciado', () => {
  const r = contar('<p className="h-[52px] w-[120px] size-[10px] h-[calc(100dvh-6rem)] gap-5 p-6 px-5 gap-x-6 p-5.5 p-4" />');
  assert.equal(r['dimension-px-arbitraria'], 3);
  assert.equal(r['espaciado-fuera-de-escala'], 4);
});

test('una coincidencia con excepción en la misma línea o la anterior no cuenta', () => {
  assert.equal(contar('<p className="max-w-[720px]" /> {/* token-exception: API de DialogContent */}')['ancho-maximo-arbitrario'], 0);
  assert.equal(contar('// token-exception: calc con dvh\n<p className="max-w-[calc(100dvh-1rem)]" />')['ancho-maximo-arbitrario'], 0);
});

test('sin excepción, o sin motivo, sí cuenta', () => {
  assert.equal(contar('<p className="max-w-[720px]" />')['ancho-maximo-arbitrario'], 1);
  assert.equal(contar('// token-exception:\n<p className="max-w-[720px]" />')['ancho-maximo-arbitrario'], 1);
  assert.equal(contar('// token-exception: motivo\n\n<p className="max-w-[720px]" />')['ancho-maximo-arbitrario'], 1);
});

test('solo marca las categorías que empeoran', () => {
  const peor = comparar(
    { 'sombra-arbitraria': 2, 'texto-en-px': 5, 'color-directo': 1, 'ancho-maximo-arbitrario': 0 },
    { 'sombra-arbitraria': 2, 'texto-en-px': 4, 'color-directo': 3, 'ancho-maximo-arbitrario': 0 },
  );
  assert.deepEqual(peor.map((p) => p.id), ['texto-en-px']);
});

test('tabla-directa cuenta <Table> raíz y no sus partes ni DataTable', () => {
  const r = contar(
    '<Table density="compact">\n<Table\n  density="twoline">\n<TableBody /><TableRow /><TableHead /><TableHeader /><TableCell /><TableCaption /><DataTable state="ready" /><table />',
  );
  assert.equal(r['tabla-directa'], 2);
});

test('tabla-directa no cuenta data-table.tsx, la composición de DataTable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-tokens-'));
  try {
    mkdirSync(join(dir, 'components'), { recursive: true });
    mkdirSync(join(dir, 'app'), { recursive: true });
    writeFileSync(join(dir, 'components', 'data-table.tsx'), '<Table density="compact" />');
    writeFileSync(join(dir, 'app', 'vista.tsx'), '<Table density="compact" />');
    assert.equal(contarArbol(dir)['tabla-directa'], 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});