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

## 3.1 Línea base ejecutada en la ola 0

Fecha: 2026-12-22. Rama `feat/bl-102-ola-0` sobre `d140df1`, con el commit de D-01 (`POST /users` solo para el jefe; solo cambia ese permiso) ya aplicado. Windows, Node 24, `npm ci` propio del worktree. La e2e usó el entorno aislado (Postgres 5434, API 3101 en `AUTH_MODE=dev-header`, web 3100 con `next dev`) con el seed y los datos de `herramientas/datos-prueba`, no la base solo con seed de la CI. Comandos con `cmd /c` desde la raíz del worktree.

| Comando | Duración | Resultado |
| --- | ---: | --- |
| `npm run typecheck` | 30 s | Código 0 |
| `npm run lint --workspace apps/web` | 40 s | Código 0, sin avisos |
| `npm run test:unit` (Jest de la API) | 186 s | 2774 de 2775 pruebas en 205 suites. Falla `plan-excel.service.spec.ts` por tiempo de espera de 5000 ms; sola pasa 4 de 4. Se registra como intermitente bajo carga. La segunda corrida, al cierre de la ola, pasó 2775 de 2775 |
| `npm run test:mcp` | 11 s | 87 de 87 |
| `npm run test:scripts` | 2 s | 11 de 11 (incluye las 3 de `check-tokens.test.mjs`) |
| `npm run check:encoding` | 3 s | Código 0 |
| `npm run check:tokens` | 1 s | Código 0 (línea base: sombras arbitrarias 1, `text-[Npx]` 9, colores directos 1, `max-w-[...]` 75) |
| `npm run build` | 46 s | Código 0 con `NEXT_PUBLIC_API_BASE_URL` definida, como en la CI. Sin esa variable la web falla al prerenderizar (`/_not-found`, `/inicio`): es la comprobación de configuración de `apps/web/src/lib/api-client.ts`, no un defecto |
| `npx --yes knip@6.57.0 --workspace apps/web --no-progress --no-config-hints` | 40 s | Código 1, la misma salida que `herramientas/salida-knip-apps-web.txt`: 1 archivo, 1 dependencia, 99 exportaciones y 99 tipos sin uso |
| `npx playwright test` (suite funcional completa, 60 specs, 649 pruebas) | 20,4 min | 606 pasan, 10 fallan, 24 omitidas por la propia spec, 9 sin ejecutar (pruebas en serie tras un fallo) |

Fallos de la e2e y repetición aislada (`--last-failed` y luego `--repeat-each=3` sobre los 11 casos):

| Spec y línea | Suite completa | `--repeat-each=3` | Lectura |
| --- | --- | --- | --- |
| `bitacora-integracion.spec.ts:213` | Falla | 0 de 3 | Persistente con estos datos |
| `capacidad-semanal-aceptacion.spec.ts:245` | Falla | 0 de 3 | Persistente: espera 83 % y recibe 118 %, porque los datos de auditoría añaden asignaciones a la misma persona |
| `catalogs.spec.ts:149` | Falla | 0 de 3 | Persistente |
| `cierre-documentos.spec.ts:452` | Falla | 0 de 3 | Persistente (`Cannot read properties of undefined (reading 'id')` al preparar datos) |
| `cierre-documentos.spec.ts:577` | Falla | 0 de 3 | Persistente (misma causa) |
| `reuniones-participantes.spec.ts:192` | Falla | 0 de 3 | Persistente: la spec supone que el integrante no es de Integraciones y los datos de auditoría lo hacen miembro |
| `semanal-validaciones.spec.ts:260` | Sin ejecutar | 0 de 3 | Persistente |
| `semanal-borrador.spec.ts:99` | Falla | 1 de 3 | Intermitente |
| `semanal-validaciones.spec.ts:83` | Falla | 3 de 3 | Intermitente (pasa sola) |
| `shell-navigation.spec.ts:55` | Falla | 3 de 3 | Intermitente (pasa sola) |
| `shell-navigation.spec.ts:101` | Falla | 3 de 3 | Intermitente (pasa sola) |

Diagnóstico posterior (paso previo de la Ola 2): los 7 persistentes no son bugs de producto. Seis dependen de los datos de auditoría o del procedimiento de limpieza y uno es una cascada intermitente; dos specs frágiles se corrigieron. Detalle, causas y cómo correr la e2e para comparar en [16](16-diagnostico-fallos-e2e-linea-base.md).

No se corrigió ninguno: ninguno toca código de esta ola y los persistentes dependen de los datos de auditoría, que la CI no carga. La comparación de olas siguientes se hace contra esta tabla, en el mismo entorno.

Al reiniciar el entorno aislado para la regresión visual (`arrancar-entorno.ps1 -Reiniciar`) se recreó la base, así que ya no existen los 4 usuarios `auditoria.l.*` de la prueba de H-002 (13 §6). La comprobación de D-01 en la API aislada dio líder 403, administrador 403 y jefe 201; el usuario creado por el jefe y su evento de auditoría se borraron de la base aislada. No se tocó ninguna otra base.

## 3.2 Calibración de regresión visual

- Proyecto `visual` de Playwright (`e2e/visual/visual.spec.ts`): 90 capturas (20 pantallas × claro y oscuro × 1440×900 y 1366×768 con el jefe, más 5 pantallas con el integrante y 5 con el administrador).
- Entorno: contenedor `mcr.microsoft.com/playwright:v1.63.0-noble` (Linux, Chromium de Playwright 1.63.0) contra la web y la API del entorno aislado, con `herramientas/visual-docker.ps1`. Base recién creada (seed y datos de prueba, sin restos de la e2e). Líneas base generadas una vez con `-Actualizar`.
- Estabilidad: `page.clock.setFixedTime(2026-12-22T15:00:00Z)`, `reducedMotion: 'reduce'`, `animations: 'disabled'`, `caret: 'hide'`, CSS sin transiciones, `document.fonts.ready`, espera a que no queden esqueletos (`.animate-pulse`) ni regiones `aria-busy`, y máscara de `time`, textos con hora (`H:MM`), avatares y contador de notificaciones.
- Ajustes antes de calibrar: la primera generación falló en Triage a 1366×768 («Failed to take two consecutive stable screenshots») porque capturaba durante la carga; se añadió la espera de esqueletos. Las horas de Auditoría cambian con el momento de la carga de datos; se añadió su máscara.
- Calibración: 20 corridas seguidas sobre el mismo árbol con el criterio más estricto, `threshold: 0.1` y `maxDiffPixelRatio: 0`, de modo que cualquier píxel distinto se habría contado.

| Corridas | Capturas por corrida | Con diferencia | Otros errores | Razón máxima de píxeles distintos | Duración por corrida |
| ---: | ---: | ---: | ---: | ---: | --- |
| 20 | 90 | 0 en las 20 | 0 en las 20 | 0 | 508 a 526 s |

Umbrales finales en `playwright.config.ts`: `threshold: 0.1` (0 diferencias en 20 con 0,1, como pide 10 §6.2 para bajar de 0,2) y `maxDiffPixelRatio: 0` (máximo observado 0 × 2, por debajo del tope de 0,002). Una 21.ª corrida con esos valores pasó 90 de 90 (8,8 min).

Riesgo abierto: las líneas base se generaron en un contenedor local, no en el runner de GitHub. El job `visual` de la CI usa la misma imagen de Chromium, pero no se pudo ejecutar porque en esta ola no se hace push; queda como verificación pendiente en el primer PR. Si el runner da diferencias de antialias, se sube `maxDiffPixelRatio` hasta el doble de lo medido, sin pasar de 0,002, y se anota aquí. El job fija la fecha de los datos con `faketime` (`VISUAL_FECHA`), porque el cargador de datos usa fechas relativas a hoy.

## 3.3 Medición de volumen de la ola 4 (tarea 5.5)

Medición de tablas y listas por vista con datos de volumen, sin implementar virtualización (BL-102, PR 4d). Entorno aislado (Postgres en el puerto 5434, API en 3101, web en 3100, `AUTH_MODE=dev-header`) con `datos-prueba/cargar-datos.mjs` más `datos-prueba/cargar-volumen.mjs`: 60 usuarios, 58 solicitantes, 300 solicitudes, 100 activos con 100 documentos, 150 opciones de maestras, 60 compromisos, 40 actividades recurrentes, 10 diarios del jefe y 34 tareas del jefe en un plan autorizado. Medido con `herramientas/medir-volumen.mjs` en Chromium con el jefe de área (el administrador en SMTP y Tokens), a 1440×900 y 1366×768. Umbral de decisión: se propone virtualizar solo si una vista supera 200 filas renderizadas o 5000 nodos DOM.

| Vista | Filas renderizadas (1440×900) | Nodos DOM 1440×900 | Nodos DOM 1366×768 | Pie de paginación |
| --- | ---: | ---: | ---: | --- |
| Panel (Inicio) | 0 (+17 en listas) | 659 | 659 | — |
| Mi trabajo | 34 | 3365 | 3365 | — |
| Actividades recurrentes | 33 | 1783 | 1783 | 1–25 de 27 actividades de esta semana |
| Bitácora | 10 | 859 | 859 | 1–10 de 10 diarios |
| Áreas | 7 | 745 | 745 | — |
| Procesos | 4 (+2 en listas) | 547 | 547 | — |
| Solicitudes | 25 (+4 en listas) | 1950 | 1950 | Mostrando 1–25 de 362 solicitudes |
| Portafolio | 25 (+4 en listas) | 2091 | 2091 | Mostrando 1–25 de 41 iniciativas |
| Planificación | 0 (+34 en listas) | 817 | 817 | — |
| Reuniones, compromisos abiertos | 0 | 533 | 533 | — |
| Documentos | 25 | 2393 | 2393 | Mostrando 1–25 de 152 documentos |
| Activos | 25 | 1917 | 1917 | Mostrando 1–25 de 165 activos |
| Ficha del activo, Solicitudes (activo con más solicitudes) | 2 | 571 | 571 | — |
| Capacidad, Horarios | 29 | 1599 | 1599 | 1–25 de 85 personas |
| Capacidad, Alertas | 85 (+9 en listas) | 11.508 | 11.508 | 1–25 de 85 personas **(supera el umbral)** |
| Maestras | 25 | 932 | 932 | 1–25 de 355 elementos |
| Equipo y permisos | 25 | 2020 | 2020 | 1–25 de 88 usuarios |
| Auditoría | 25 | 1217 | 1217 | 1–25 de 3092 eventos |
| Solicitantes | 25 | 741 | 741 | 1–25 de 65 solicitantes |
| Configuración de correo (administradores) | 25 | 607 | 607 | 1–25 de 88 usuarios |
| Tokens de acceso | 1 | 331 | 331 | — |
| Documentos de cierre | 5 | 1204 | 1204 | — |
| Indicadores | 4 | 576 | 576 | — |
| Mis permisos | 3 | 737 | 737 | 1–3 de 3 roles |

**Pestañas del activo y paginación.** `medir-volumen.mjs` recorre los 100 activos con `GET /assets/:id/requests` y mide el que tiene más solicitudes: el máximo es **2**. `cargar-volumen.mjs` no asocia solicitudes a activos (solo documentos, 1 por activo), de modo que ese dato sale de las asociaciones de la carga base. `Documentos` de la ficha no pagina porque la API limita la carga a 50 y avisa del resto; `Solicitudes` no pagina porque la API devuelve el historial completo sin tope. Ambas son excepciones a 06 §2.8. Como el máximo medido (2) no llega a 25, no se aplica `useClientTable` y no se abre pendiente de cambio; si un activo real acumulara más de 25 solicitudes, se pasaría `solicitudes-tab.tsx` a `useClientTable` con `pageSize` 25 (cambio local, sin API).

**Resultado.** Con la paginación en cliente de 25 filas (06 §2.8), ninguna tabla paginada supera 200 filas ni 5000 nodos: la que más pesa llega a 3365 nodos. La única vista que supera el umbral es **Capacidad, Alertas**: 85 filas y 11.508 nodos, porque la matriz semanal (`matriz-semanal.tsx`) pinta una fila por persona del alcance (73 con el volumen cargado) sin paginar. Esa matriz es una cuadrícula (`role="grid"`) que no es una tabla estándar y queda para la ola 6a (H-024); allí se decide entre paginar por personas, agrupar a quienes usan la plantilla por defecto o virtualizar. **No se implementó virtualización en la ola 4.**

**Límites de la medición.** Los nodos DOM incluyen el menú, la barra superior y la página completa, no solo la tabla. Compromisos abiertos de Reuniones midió 0 filas con el jefe en esta corrida (no terminó de cargar antes de medir); su tabla pagina siempre de 25 en 25 (PR 4c). La ficha de la solicitud (Ejecución) no se midió con más de 100 tareas porque la API rechaza tareas que terminan después de su fase; su tabla pagina a partir de 25 filas (PR 4c). Los datos son sintéticos y de un solo usuario. Los resultados completos están en `evidencias/despues/ola-4d/volumen/volumen.json`.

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
