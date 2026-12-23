// Comprueba que cn() (apps/web/src/lib/utils.ts) reconoce los tokens de ancho y
// sombra de la ola 2a (BL-102). Importa el TypeScript real, sin copiar la
// configuración de tailwind-merge.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { cn } = await import('../apps/web/src/lib/utils.ts');

test('cn conserva solo el último ancho máximo con nombre propio', () => {
  assert.equal(cn('max-w-fluid', 'max-w-md'), 'max-w-md');
  assert.equal(cn('max-w-reading', 'max-w-wide'), 'max-w-wide');
  assert.equal(cn('max-w-form', 'max-w-p3'), 'max-w-p3');
});

test('cn conserva solo la última sombra con nombre propio', () => {
  assert.equal(cn('shadow-card', 'shadow-pop'), 'shadow-pop');
  assert.equal(cn('shadow-modal', 'shadow-control'), 'shadow-control');
  assert.equal(cn('shadow-pop', 'shadow-card'), 'shadow-card');
});

test('cn no mezcla anchos con sombras ni con colores', () => {
  assert.equal(cn('max-w-wide', 'shadow-pop'), 'max-w-wide shadow-pop');
  assert.equal(cn('text-meta', 'text-foreground'), 'text-meta text-foreground');
});
