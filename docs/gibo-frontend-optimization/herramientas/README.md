# Herramientas de la auditoría de frontend

Scripts reproducibles de solo lectura. No escriben nada en el repositorio. Resultados resumidos en [esultados-estaticos.md](resultados-estaticos.md).

| Script | Para qué |
| --- | --- |
| `inventario-rutas.mjs` | Lista cada `page.tsx` de `apps/web/src/app`, su tipo, vista y diálogos; cruza con `navigation.ts` y con `docs/aplicacion/frontend-pantallas.md` |
| `permisos-por-pantalla.mjs` | Módulos y roles que aparecen en el código de cada carpeta de pantalla |
| `cobertura-e2e.mjs` | Specs e2e que mencionan cada ruta |
| `analisis-estatico.mjs` | Colores crudos, valores arbitrarios, escalas, tamaño, duplicados, peticiones y accesibilidad estática |
| `salida-knip-apps-web.txt` | Salida de `npx --yes knip --workspace apps/web --no-progress --no-config-hints` |

Uso: `node docs/gibo-frontend-optimization/herramientas/<script>.mjs` desde la raíz del repositorio. Requieren solo Node 20 o superior. En PowerShell de Windows, `npm` está bloqueado: usar `cmd /c npx` o `node`.
