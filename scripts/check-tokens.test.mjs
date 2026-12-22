import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparar, contar } from './check-tokens.mjs';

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
  const r = contar('<p className="text-xs max-w-md shadow-card text-muted-foreground" />');
  assert.deepEqual(Object.values(r), [0, 0, 0, 0]);
});

test('solo marca las categorías que empeoran', () => {
  const peor = comparar(
    { 'sombra-arbitraria': 2, 'texto-en-px': 5, 'color-directo': 1, 'ancho-maximo-arbitrario': 0 },
    { 'sombra-arbitraria': 2, 'texto-en-px': 4, 'color-directo': 3, 'ancho-maximo-arbitrario': 0 },
  );
  assert.deepEqual(peor.map((p) => p.id), ['texto-en-px']);
});
