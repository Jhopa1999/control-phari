import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Recursos estáticos del acta (fuentes y logos GIBO). Viven en `apps/api/assets`
 * y se resuelven igual desde `src` (Jest) y desde `dist` (Nest): cuatro niveles
 * arriba de esta carpeta está la raíz de `apps/api`. El Dockerfile copia
 * `assets/` a la imagen.
 */
export const ASSETS_DIR = resolve(__dirname, '../../../../assets');
export const FONTS_DIR = join(ASSETS_DIR, 'fonts');
export const BRAND_DIR = join(ASSETS_DIR, 'brand');

const cache = new Map<string, Buffer>();

function load(path: string): Buffer {
  let content = cache.get(path);
  if (!content) {
    content = readFileSync(path);
    cache.set(path, content);
  }
  return content;
}

/** Logo GIBO (wordmark) para el PDF: variante negativa (sobre marino) o positiva. */
export function logoSvg(variant: 'negativo' | 'positivo'): string {
  return load(join(BRAND_DIR, `gibo-wordmark-${variant}.svg`)).toString('utf8');
}

/** Logo GIBO negativo en PNG (240 px de ancho) para incrustarlo en el correo por CID. */
export function logoPng(): Buffer {
  return load(join(BRAND_DIR, 'gibo-wordmark-negativo-240.png'));
}
