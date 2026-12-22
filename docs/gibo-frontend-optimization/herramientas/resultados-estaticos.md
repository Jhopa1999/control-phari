# Resultados de las herramientas estáticas (solo lectura)

Ejecutadas sobre `apps/web/src` en la rama `feat/gibo-frontend-auditoria` (base `dbfc5eb`). Ninguna modificó `apps/`, `packages/` ni `docs/aplicacion`. Los scripts están en esta carpeta; para reproducir cualquier cifra, ejecútalos desde la raíz del repositorio (o del worktree) con Node.

| Herramienta | Comando |
| --- | --- |
| Inventario de rutas y cruces | `node docs/gibo-frontend-optimization/herramientas/inventario-rutas.mjs [--json]` |
| Permisos visibles en el código por carpeta | `node docs/gibo-frontend-optimization/herramientas/permisos-por-pantalla.mjs` |
| Cobertura e2e por ruta | `node docs/gibo-frontend-optimization/herramientas/cobertura-e2e.mjs` |
| Análisis estático (colores, valores arbitrarios, tamaño, duplicados, peticiones, accesibilidad) | `node docs/gibo-frontend-optimization/herramientas/analisis-estatico.mjs [--md]` |
| Código sin uso (`knip`) | `npx --yes knip --workspace apps/web --no-progress --no-config-hints` (salida completa en `salida-knip-apps-web.txt`) |

En PowerShell de Windows, `npm` está bloqueado: usar `cmd /c npx …` o `node …`. Al redirigir con `>` en PowerShell el archivo queda en UTF-16; usar `cmd /c "… > archivo"` o `node` para escribir.

## 1. Colores crudos

| Medida | Resultado |
| --- | --- |
| Clases de la paleta de Tailwind (`bg-blue-600`, `text-gray-500`…) en 341 `.tsx` | **0** |
| `bg|text|border-white|black` directos | 3 (`bg-black/40` en `ui/dialog.tsx` y `ui/sheet.tsx`; `before:bg-white` en `app-sidebar.tsx`) |
| Hexadecimales en `.tsx` | 1 (`#0F2557`, `themeColor` de `app/layout.tsx`, lo exige la API de metadatos de Next) |
| `rgb()/hsl()/oklch()` en `.tsx` | 0 |
| `text-primary` usado como texto (regla de contraste de la marca) | 0 |
| Variables CSS en `globals.css` | 171 (310 líneas) |

Lectura: la regla «solo tokens semánticos» del steering 25 se cumple en el código. Los colores crudos que quedan son overlays y un trazo blanco de 3 px; conviene tokenizarlos (p. ej. `--overlay`) en la fase de sistema de diseño.

## 2. Valores arbitrarios de Tailwind

247 usos, 124 distintos (sin contar variantes `data-*`/`aria-*`).

| Familia | Usos | Comentario |
| --- | ---: | --- |
| `max-w-[...]` | 75 | Anchos de contenedor sin escala: `28rem` ×12, `720px` ×11, `18rem` ×7, `16rem` ×5, `400px` ×4, `14rem` ×4, `560px`, `24rem`, `26rem`… |
| `has-[...]` | 31 | `has-[:focus-visible]` ×16, `has-[:checked]` ×7, `has-[:disabled]` ×7 (patrones de foco en tarjetas de opción, legítimos) |
| `grid-cols-[...]` | 25 | Rejillas a medida (matriz de capacidad, maestro-detalle, formularios) |
| `w-[...]` / `h-[...]` / `max-h-[...]` / `min-[...]` | 15 / 14 / 14 / 8 | `h-[calc(100dvh-6rem)]` ×3, `max-h-[60dvh]` ×3, `min-[1800px]` ×5 |
| `text-[...]` | 14 | De ellos 9 son tamaños fuera de escala: `text-[11px]` ×8 y `text-[10px]` ×1; 3 son `text-[HighlightText]` (modo de alto contraste) y 2 restantes no se clasificaron |
| `outline-offset-[-2px]` | 7 | Foco interno en celdas |
| `bg-[Highlight]` | 4 | Modo de alto contraste forzado; legítimo |

Archivos con más valores arbitrarios: `semanal-view.tsx` (9), `global-code-search.tsx` (9), `master-detail.tsx` (8), `new-conversation-dialog.tsx` (7), `radio-cards.tsx` (7), `segmented-radio.tsx` (7).

Hallazgo: los anchos máximos y los tamaños de texto de 10 y 11 px no están tokenizados; la escala de `design-system-desktop.md` §1 no incluye 10 ni 11 px.

## 3. Escalas en uso

| Dimensión | Uso (número de apariciones) |
| --- | --- |
| Texto | `text-sm` 423, `text-xs` 97, `text-base` 46, `text-lg` 15, `text-xl` 7, `text-2xl` 2 |
| Radios | `rounded-lg` 176, `rounded-xl` 146, `rounded-md` 111, `rounded-full` 83, `rounded-sm` 52, `rounded` 11, `rounded-none` 6 |
| Sombras | `shadow-card` 94, `shadow-md` 8, `shadow-none` 4, `shadow-sm` 4, `shadow` 3, `shadow-lg` 2 |
| Alturas de control (`h-6`…`h-12`) | `h-11` 206, `h-8` 59, `h-10` 38, `h-9` 38, `h-12` 16, `h-7` 11, `h-6` 10 |
| `z-index` | `z-10` 10, `z-20` 8, `z-50` 7, `z-30` 2, `z-40` 1 |

Hallazgos: tres radios dominan a la vez (`lg`, `xl`, `md`) aunque el steering fija `rounded-xl` para tarjetas y tablas; hay siete alturas de control; 17 sombras fuera del token `shadow-card`; no hay títulos mayores de `text-2xl` (2 usos), consistente con la regla de evitar títulos sobredimensionados.

## 4. Tamaño de componentes

341 archivos `.tsx`, 76 465 líneas.

| Tramo | Archivos |
| --- | ---: |
| > 1000 líneas | 5: `plan-view` 1807, `triage-view` 1424, `actas-panel` 1236, `capacidad-view` 1180, `documentos-view` 1015 |
| 600 a 1000 | 27 (los mayores: `equipo-view` 955, `mi-trabajo-view` 943, `assistant-provider` 924, `actividad-form-dialog` 885, `reunion-form-dialog` 878, `bitacora-detalle` 876, `semanal-view` 875, `task-detail` 839, `global-code-search` 819, `ficha-view` 778) |
| 400 a 600 | 21 |

Estado local: 17 archivos con más de 15 `useState`; los máximos son `plan-view` (33), `reunion-form-dialog` (32), `documentos-view` (27), `frameworks-view` (25), `ia-agentes-view` (25), `semanal-view` (25), `actas-panel` (24).

## 5. Componentes duplicados

| Tipo | Detalle |
| --- | --- |
| Mismo nombre exportado y mismo archivo en dos carpetas | `ChatThread`, `Composer`, `ConversationList` en `components/assistant/` y `components/chat/` |
| Mismo nombre de componente local en archivos distintos | `CodeCell` (activos-view, documentos-view), `Field` (ficha-activo-view y `components/field.tsx`), `GroupHeading` (solicitud-form-dialog, task-dialog, global-code-search), `ProgressBar` (closure-documents, ejecucion-section), `ProgressCell` (mi-trabajo-parts, portafolio-view), `RequirementRow` (submit-review-dialog, `requirements-panel`), `DueBadge` (portafolio-view y `components/due-badge.tsx`), `Avatar` (compromisos-mis-reuniones-panel y `user-menu`), `Safe` (restriction-event-item, restriction-period-card), `Form` (3 diálogos de chat) |
| Dos formas de pintar una tabla | `DataTable` en 22 archivos; `ui/table` directo en 21 (19 vistas reales: actividades-recurrentes (3), capacidad (2), documentos (historial), áreas, procesos, documentos-cierre, controles (validaciones), IA (2), tokens, indicadores, ejecución de la ficha, Panel, Mi trabajo, Perfil, compromisos de reuniones) |
| Barra de búsqueda de lista | `ListSearchBar` en 2 archivos (el resto usa `Toolbar`/`SearchInput` o campos propios) |

## 6. Peticiones y datos

| Medida | Resultado |
| --- | --- |
| Llamadas `api.GET/POST/PUT/PATCH/DELETE` | 284 llamadas, 274 endpoints distintos |
| Librería de caché (SWR, React Query) | Ninguna en `package.json` |
| `useResource` | 5 archivos |
| Archivos con `useEffect` que llaman a una función de `lib/` | 58 |
| `fetch` directo | 2 (`lib/assistant.ts`, `lib/chat.ts`; SSE) |
| Mismo `GET` declarado en dos módulos de `lib/` | `/coordination/people` (`meetings.ts`, `worklog.ts`) y `/processes` (`procesos.ts`, `team.ts`) |

Funciones de `lib/` que piden el mismo recurso desde varias carpetas de pantalla (sin compartir resultado entre ellas): `listProcesses` 14, `listCatalogItems` 8, `listRequests` 8, `listCoordinationPeople` 8, `listAreas` 5.

Límite: el análisis es estático. Que dos pantallas pidan lo mismo no implica que se pidan a la vez; la medida de peticiones duplicadas por pantalla (red) se hace en la fase 2 con Playwright o DevTools.

## 7. Accesibilidad (patrones estáticos)

| Patrón | Resultado |
| --- | --- |
| `<img>` sin `alt` | 0 |
| Botones de icono sin `aria-label` (patrón `size="icon"`) | 0 |
| `tabIndex` positivo | 0 |
| `target="_blank"` sin `rel` | 0 (de 9) |
| `<div>`/`<span>` con `onClick` | 1 (`global-code-search.tsx`) |
| `outline-none` sin `ring`/`focus-visible` en la misma cadena | 19 (heurística; verificar en ejecución) |
| `autoFocus` | 8 archivos (7 diálogos y la paleta; revisar que el foco inicial tenga sentido) |
| `role="status"`/`aria-live` | 140 |
| `motion-reduce:` frente a 27 `animate-spin/pulse/bounce/ping` | 50 |

Es una señal, no una auditoría: axe-core, Lighthouse y la prueba con teclado quedan para la fase 2 (`e2e/accessibility.spec.ts` ya existe).

## 8. Código sin uso (`knip`)

Comando: `npx --yes knip --workspace apps/web --no-progress --no-config-hints`. Salida completa: [`salida-knip-apps-web.txt`](salida-knip-apps-web.txt). Código de salida 1 (hay hallazgos).

| Categoría | Cantidad | Ejemplos |
| --- | ---: | --- |
| Archivos sin uso | 1 | `components/ui/separator.tsx` |
| Dependencias sin uso | 1 | `@radix-ui/react-separator` |
| Exports sin uso | 99 | `ui/dialog.tsx` (`DialogPortal`, `DialogOverlay`, `DialogClose`, `DialogTrigger`), `ui/sheet.tsx` (`SheetClose`, `SheetPortal`, `SheetOverlay`), `ui/card.tsx` (`CardFooter`), `ui/badge.tsx` (`badgeVariants`), `lib/plan.ts` (`exportPlan`, `importPlan`, `downloadPlanDocument`, `parsePlanDocumentFile`), `lib/portfolio.ts` (`listPortfolio`), `lib/documents.ts` (`listDocuments`), `lib/commitments.ts` (`deleteCommitment`), `lib/tasks.ts` (`acceptTask`), `lib/governance.ts` (`addPendingItem`, `resolvePendingItem`) |
| Tipos exportados sin uso | 99 | 34 de ellos en `lib/api-client.ts` (alias del contrato) |

Cautelas: (1) `knip` se ejecutó sin archivo de configuración y solo sobre `apps/web`; las pruebas `e2e/web-lib.spec.ts` importan módulos de `lib/` y no cuentan como puntos de entrada, así que parte de los exports puede ser falso positivo. (2) Los exports de `ui/*` son la API completa de shadcn y se conservan a propósito. (3) Antes de borrar `lib/plan.ts#exportPlan`/`importPlan` hay que comprobar que la exportación e importación de Excel de Planificación sigue funcionando por otro camino: la documentación las describe como funciones activas. La eliminación de código sin uso es de la fase 10 y exige esa comprobación.

## 9. Estructura

| Medida | Resultado |
| --- | ---: |
| Vistas `*-view.tsx` | 40 |
| Archivos de diálogo (`*-dialog.tsx`) | 45 |
| Paneles/sheets/drawers | 15 |
| `PageHeader` / `PageLayout` | 43 / 42 |
| `EmptyState` / `ErrorState` / `Skeleton` | 46 / 45 / 75 |
| `ConfirmDialog`/`ReasonDialog` | 62 |
| Vistas sin `PageLayout` | 3: `chat-view` (pantalla completa por diseño), `data-view` y `markdown-view` (componentes) |
| Archivos de `components/` y `lib/` sin importadores | 0 |

## 10. Lo que no pudo ejecutarse y por qué

| Herramienta pedida | Estado | Motivo |
| --- | --- | --- |
| Stylelint | No ejecutada | No está instalada ni configurada en el proyecto y el CSS propio es un único archivo (`globals.css`, 310 líneas); instalarla modificaría `package.json`, fuera del alcance de solo lectura. La regla útil (colores crudos y valores arbitrarios) se cubrió con `analisis-estatico.mjs` |
| Storybook | No aplica | El proyecto no lo usa; introducirlo es una decisión de la fase 3 y requiere justificar la dependencia |
| Playwright, Playwright MCP, Chrome DevTools MCP, Lighthouse, axe-core | No ejecutados | Corresponden a la auditoría visual (fase 2): necesitan la aplicación en ejecución con usuarios y datos de prueba. Esta fase solo inventaría |
| Medición de solicitudes HTTP duplicadas en red | No ejecutada | Requiere la aplicación en ejecución; aquí solo hay análisis estático (§6) |
| `jscpd` u otro detector de duplicación por contenido | No ejecutado | No está instalado; la duplicación se estimó por nombres de componente. Sigue pendiente medir duplicación de bloques de JSX |
| `npm run lint`, `typecheck`, `build` | No ejecutados | No cambia código; el worktree no tiene `node_modules` propio (se resuelve el del directorio padre) y la fase no los necesita |
| `knip` en `apps/api`, `apps/mcp`, `packages/api-client` | No ejecutado | Fuera del alcance del frontend |
| Cuántas veces carga cada pantalla datos al montar, tamaño de bundles, rendimiento de tablas y gráficos | No medido | Requiere ejecución y build; va a la fase 9 |
