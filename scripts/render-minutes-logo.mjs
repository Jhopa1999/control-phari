// Genera el PNG del logo GIBO (negativo, 240 px de ancho, fondo transparente) que el
// correo del acta incrusta por CID. Se ejecuta a mano al cambiar la marca:
//   node scripts/render-minutes-logo.mjs
// Usa Playwright (ya instalado para los e2e); el resultado se versiona en
// apps/api/assets/brand/gibo-wordmark-negativo-240.png.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const root = resolve(import.meta.dirname, '..');
const svg = readFileSync(resolve(root, 'apps/api/assets/brand/gibo-wordmark-negativo.svg'), 'utf8');
const WIDTH = 240;
// Proporción del wordmark: 844 x 304.
const HEIGHT = Math.round((WIDTH * 304) / 844);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
await page.setContent(
  `<html><body style="margin:0;background:transparent"><img src="${dataUrl}" width="${WIDTH}" height="${HEIGHT}" style="display:block"></body></html>`,
);
const png = await page.screenshot({ omitBackground: true, type: 'png' });
writeFileSync(resolve(root, 'apps/api/assets/brand/gibo-wordmark-negativo-240.png'), png);
await browser.close();
console.log(`PNG ${WIDTH}x${HEIGHT} generado (${png.length} bytes)`);
