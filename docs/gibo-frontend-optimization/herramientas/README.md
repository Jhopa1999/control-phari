# Herramientas de la auditoría de frontend

Scripts reproducibles de solo lectura. No escriben nada en el repositorio. Resultados resumidos en [esultados-estaticos.md](resultados-estaticos.md).

| Script | Para qué |
| --- | --- |
| `inventario-rutas.mjs` | Lista cada `page.tsx` de `apps/web/src/app`, su tipo, vista y diálogos; cruza con `navigation.ts` y con `docs/aplicacion/frontend-pantallas.md` |
| `permisos-por-pantalla.mjs` | Módulos y roles que aparecen en el código de cada carpeta de pantalla |
| `cobertura-e2e.mjs` | Specs e2e que mencionan cada ruta |
| `analisis-estatico.mjs` | Colores crudos, valores arbitrarios, escalas, tamaño, duplicados, peticiones y accesibilidad estática |
| `salida-knip-apps-web.txt` | Salida de `npx --yes knip --workspace apps/web --no-progress --no-config-hints` |
| `visual-docker.ps1` y `proxy-tcp.mjs` | Ejecutan el proyecto `visual` de Playwright (`e2e/visual`) en el contenedor Linux `mcr.microsoft.com/playwright:v1.63.0-noble` contra el entorno aislado; `-Actualizar` regenera las líneas base. Es lo único de esta carpeta que escribe en el repositorio (`e2e/visual/__screenshots__`, `test-results/`) |

Uso: `node docs/gibo-frontend-optimization/herramientas/<script>.mjs` desde la raíz del repositorio. Requieren solo Node 20 o superior. En PowerShell de Windows, `npm` está bloqueado: usar `cmd /c npx` o `node`.

## Puertas de calidad de BL-102 (Ola 0)

- `npm run check:tokens` (`scripts/check-tokens.mjs`): cuenta en `apps/web/src/**/*.tsx` sombras arbitrarias (`shadow-[`), tamaños de texto en píxeles (`text-[Npx]`), colores directos (`#rrggbb`, `rgb(`, `bg-[#`) y anchos máximos arbitrarios (`max-w-[`), con la misma idea de valores arbitrarios de `analisis-estatico.mjs`. Compara con `scripts/check-tokens.baseline.json` y sale con 1 solo si una categoría empeora («no empeorar», 10 §5). Corre en el job `verify` de la CI. Tras una mejora, `node scripts/check-tokens.mjs --update-baseline` y versionar la línea base en el mismo PR.
- Knip: job `knip` de la CI con `continue-on-error`; ejecuta `npx --yes knip@6.57.0 --workspace apps/web --no-progress --no-config-hints`, publica la salida como artefacto y un resumen. Nunca bloquea.
- Regresión visual: `npm run test:visual` (proyecto `visual`). Líneas base solo de Linux, generadas con `visual-docker.ps1 -Actualizar`. Calibración y umbrales en [12](../12-resultados-de-pruebas-linea-base.md). Job `visual` de la CI.
