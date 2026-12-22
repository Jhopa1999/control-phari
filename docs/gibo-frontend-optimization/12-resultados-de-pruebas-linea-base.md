# 12. Resultados de las pruebas de línea base

Fase de cierre documental del encargo. Reúne lo que se ejecutó de verdad para fijar la línea «antes», con sus números, y lo que no se pudo ejecutar con su motivo. Todas las cifras salen de los documentos de `herramientas/` y de los archivos de evidencia que ellos citan; este documento no agrega mediciones nuevas. Fecha de las corridas: 2026-12-22. No se modificó `apps/`, `packages/` ni `docs/aplicacion`.

> Contenido parafraseado por restricciones de licencia. Ninguna fuente se copia: se resume con palabras propias y se enlaza.

## 1. Entorno de las corridas

| Elemento | Valor |
| --- | --- |
| Rama y base | `feat/gibo-frontend-auditoria`, base `dbfc5eb` |
| Aislamiento | Base `gibo-audit-db` (puerto 5434), API en 3101 y web en 3100, con `AUTH_MODE=dev-header`. No se usaron los puertos 3000 ni 3001 ni la base de desarrollo |
| Datos | Cargador de `herramientas/datos-prueba` (ver `MANIFIESTO.md`), usuarios y datos de prueba |
| Navegador | Chromium de Playwright 1.63 con `@axe-core/playwright`; Lighthouse 13.9.1 (Apache-2.0) |
| Producción | `next build` (Next.js 16.4.3, Turbopack) con `NEXT_PUBLIC_AUTH_MODE=dev-header`; 32 s. Solo se escribió `apps/web/.next` (ignorada por git); `next-env.d.ts` se restauró con `git checkout` |
| Evidencia pesada | Fuera del repositorio: `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/`. Selección curada de 108 capturas WebP en [`evidencias/antes/INDICE.md`](evidencias/antes/INDICE.md) |

Detalle del entorno: [`herramientas/entorno-aislado.md`](herramientas/entorno-aislado.md).

## 2. Qué se ejecutó y qué resultó

| # | Ejecución | Alcance | Resultado | Fuente |
| ---: | --- | --- | --- | --- |
| 1 | Inventario de rutas y cruces | Código de `apps/web/src` | 49 de 49 rutas con estado de revisión | [`02`](02-inventario-modulos-y-pantallas.md), `inventario-rutas.mjs` |
| 2 | Análisis estático | 341 archivos `.tsx`, 76 465 líneas | 0 clases de paleta cruda; 247 valores arbitrarios de Tailwind (124 distintos); 5 archivos de más de 1000 líneas | [`resultados-estaticos.md`](herramientas/resultados-estaticos.md) |
| 3 | `knip` sobre `apps/web` (sin configuración) | Código sin uso | Código de salida 1: 1 archivo, 1 dependencia, 99 exports y 99 tipos sin uso (con posibles falsos positivos) | `salida-knip-apps-web.txt` |
| 4 | Auditoría visual en ejecución | pantalla × rol × resolución × zoom × tema | 598 mediciones, 0 fallos de ejecución, 655 capturas, 47 rutas distintas | [`resultados-auditoria-visual.md`](herramientas/resultados-auditoria-visual.md) |
| 5 | axe-core | 220 pantallas (173 en claro, 47 en oscuro) y 54 diálogos abiertos | Sin `color-contrast`. Diálogos: 0 violaciones serias o críticas. Pantallas: 1 defecto crítico de ARIA (H-001) y violaciones serias (H-005, H-006); `region` en todas (H-032) | Ídem |
| 6 | Responsive y zoom | 15 pantallas representativas, 80 a 150 % y 375 px | 0 de 598 mediciones con desbordamiento horizontal | Ídem |
| 7 | Flujo completo por roles | Registrar a cerrar, 23 pasos, solicitud `PRY-0024` | 23 de 23 OK; 21 por la interfaz y 2 por la API (pasos 16 y 17) | [`resultados-flujos-lighthouse-trazas.md` §1](herramientas/resultados-flujos-lighthouse-trazas.md) |
| 8 | Permisos | 30 rutas × 4 roles (120 cargas) y 12 acciones prohibidas a la API | Menú igual a los módulos del servidor en jefe, líder e integrante. 11 de 12 acciones como se esperaba; `POST /users` con líder devolvió 201 (H-002) | Ídem |
| 9 | Lighthouse en producción | 8 pantallas, 3 corridas, mediana | Rendimiento 100 en cinco, 97 y 96 en dos y 80 en Capacidad; accesibilidad, buenas prácticas y SEO 100 en todas | Ídem §2 |
| 10 | Trazas de Chrome | 8 pantallas | 0 tareas de más de 50 ms; la mayor, 34 ms | Ídem §3 |

### 2.1 Lighthouse (jefe de área, escritorio 1350×940, 40 ms de latencia y 10 Mbit/s, CPU sin ralentizar)

| Pantalla | Rendimiento | LCP ms | CLS | Nota |
| --- | ---: | ---: | ---: | --- |
| `/inicio` | 100 | 185 | 0,000 | |
| `/demanda/solicitudes` | 100 | 434 | 0,037 | |
| `/seguimiento/portafolio` | 100 | 403 | 0,034 | |
| `/seguimiento/plan` | 96 | 592 | 0,117 | CLS apenas sobre 0,1 |
| `/activos/capacidad` | **80** | 502 | **0,479** | Única pantalla fuera de umbral; 8659 nodos DOM (H-008) |
| `/mi-trabajo` | 97 | 353 | 0,101 | Una corrida cayó a 94 sin causa identificada |
| `/administracion/maestras` | 100 | 191 | 0,000 | |
| `/gobierno/auditoria` | 100 | 438 | 0,023 | |

FCP entre 172 y 191 ms y TBT entre 0 y 4 ms en las ocho. La red es local; en un equipo lento o con red real los tiempos serán mayores.

### 2.2 Flujo por roles

Camino completo REGISTRADA → TRIAGE → BACKLOG_PRIORIZADO → COMPROMETIDA → plan AUTORIZADO → tarea TERMINADA → OPERATIVA → CERRADA con tres roles (integrante, líder, jefe). Dos pasos pasaron por la API porque la interfaz no los completó: controles GC4/GC5 (paso 16) y carga de documentos de cierre (paso 17, el campo `#closure-upload-url` no apareció en 30 s). Quedan como hallazgos por reproducir a mano (H-028, H-029), no como defectos confirmados. Las tres corridas previas sirvieron para afinar selectores y no se usan como evidencia. Los pasos 11 y 15 tienen comprobaciones débiles, descritas en la fuente.

### 2.3 Alcance de datos

Una persona sin acceso al proceso y que no creó la solicitud recibe 404 y no la ve. El líder no ve «Aprobar» en Aprobaciones. El administrador recibe lista vacía de solicitudes y abre 8 pantallas que su rol no tiene (H-003, H-004).

## 3. Verificaciones del proyecto: typecheck, lint, Jest, build y e2e

| Verificación | Estado | Motivo |
| --- | --- | --- |
| `npm run typecheck` | **No ejecutada** | La fase no modifica código y el worktree no tiene `node_modules` propio (resuelve el del directorio padre). No hay resultado que informar |
| `npm run lint` (web) | **No ejecutada** | Ídem |
| Jest de la API | **No ejecutada** | Ídem; no se tocó la API |
| `npm run test:e2e` (60 specs) y `node --test` del MCP | **No ejecutadas** | Ídem. Los scripts de auditoría viven en `docs/gibo-frontend-optimization/herramientas/` y no están en `e2e/`, así que la CI no los corre |
| `npm run build` | **Ejecutada solo como parte de Lighthouse** | `next build` de la web, para medir producción (32 s, sin errores que impidieran servirla). No es la corrida completa del monorepo ni sustituye a la puerta de calidad del plan |

Por tanto no existe una línea base de typecheck, lint ni pruebas automáticas del producto en estos documentos. Se debe registrar en la ola 0 (ver [10](10-plan-de-implementacion.md)) antes de la primera modificación, para que cualquier fallo posterior se compare con ella.

## 4. Qué no se pudo ejecutar o evaluar, y por qué

| Elemento | Motivo |
| --- | --- |
| Playwright MCP y Chrome DevTools MCP | No disponibles en la sesión de trabajo y no configurables desde ella (`.kiro/settings` está protegido). Todo se hizo con scripts de Playwright y CDP directo. Configuración recomendada en [`herramientas/mcp-config-sugerida.md`](herramientas/mcp-config-sugerida.md) |
| Stylelint | No existe en el proyecto; instalarlo cambia `package.json`. La regla útil (colores crudos y valores arbitrarios) se cubrió con `analisis-estatico.mjs` |
| Storybook | No lo usa el proyecto; introducirlo es una decisión de sistema de diseño (D-10) |
| Asistente de IA, triage con IA, acta con IA | IA sin configurar en el entorno aislado; `/asistente/[id]` sin conversaciones |
| Carga de archivos | Sin S3 (`POST /documents/upload` responde 503). Los documentos de cierre del flujo son enlaces |
| Correos (actas, restablecimientos, cierre) | Sin SMTP |
| Modo `jwt`: `/login` real, sesión expirada, 429, cambio de contraseña forzado | El entorno usa `dev-header` |
| Páginas de error, 404 y error global | No se provocaron |
| Devolución, rechazo y tareas devueltas; acciones destructivas; envío y validación de la mayoría de formularios | El ejecutor visual solo abre y cierra diálogos; el flujo cubre el camino feliz |
| Teclado, foco visible, orden de tabulación, `Ctrl+K`, lector de pantalla | No se probaron. La nota de accesibilidad parte de 90 por esa razón |
| Lighthouse en móvil, con CPU ralentizada o con otros roles | No se midió |
| Volumen | Tablas de 25 filas y 20 solicitudes; sin datos para decidir virtualización |
| Capacidad: filas de datos | El detector halló 0 filas en `/activos/capacidad` (puede ser una rejilla con otra estructura); no se midió su densidad |
| Superficies de 6 pantallas con jefe sin botón de apertura detectable (Triage, Portafolio, Tareas, Recurrentes, Mi trabajo, Plan) y «Más filtros» de Bitácora | No se capturaron ni midieron |
| Capturas sin revisar una a una | Inicio de sesión y cuenta, Auditoría, Mis permisos, Documentos, Procesos, Solicitantes, Documentos de cierre, SMTP, Tokens, Agentes de IA y Asistente. Sus notas visuales descansan en métricas (base 88) |
| Rol líder, integrante y administrador | Solo 1440×900 en todas las rutas y 1280×720 y 1920×1080 en 15 pantallas; tableta, móvil y zoom, solo jefe |
| `jscpd` y duplicación de bloques de JSX | No instalado; la duplicación se estimó por nombres de componente |
| Tamaño de bundles y número de cargas por pantalla al montar | No medido |
| `knip` en `apps/api`, `apps/mcp` y `packages/api-client` | Fuera del alcance del frontend |

## 5. Límites de lo medido

- Las capturas de página completa no incluyen el desplazamiento interno de contenedores; el ejecutor lo registra en `desplazadores`.
- El zoom se emuló con viewport dividido y `deviceScaleFactor`: reproduce el diseño CSS, no la interfaz del navegador.
- La corrida visual válida es `corrida-2`. Las carpetas `roles/`, `oscuro/`, `dialogos/` y `zoom/` de la primera corrida se descartaron (un script de ocultación del indicador de Next fallaba) y no se usan.
- Una primera ejecución de Lighthouse midió pantallas sin sesión y se descartó.
- axe-core detecta una parte de los criterios de WCAG. Que no haya `color-contrast` es lo que axe detecta, no una revisión de contraste propia.
- La puntuación 100 de accesibilidad de Lighthouse proviene de una sola carga con jefe y no contradice las violaciones de axe en otros roles.
- El peso de `label-content-name-mismatch` en Lighthouse es 0 aunque falla en Portafolio y Plan.
- Las peticiones duplicadas del shell (H-016) se midieron en modo desarrollo y no equivalen a producción.
- Efectos en el entorno aislado: quedaron 4 usuarios `auditoria.l.*` creados por la prueba de permisos de H-002. El producto no se alteró.

## 6. Cómo reproducir

Desde la raíz del repositorio o del worktree, con Node y el entorno de `herramientas/arrancar-entorno.ps1`: `flujos-por-rol.mjs`, `lighthouse-produccion.mjs`, `trazas-rendimiento.mjs`, `ejecutor-auditoria-visual.mjs` y `resumir-auditoria-visual.mjs` (todos en `herramientas/`). En PowerShell de Windows `npm` puede estar bloqueado: usar `cmd /c` o `node`. Al redirigir con `>` PowerShell escribe UTF-16; usar `node` o `cmd /c` para escribir archivos.
