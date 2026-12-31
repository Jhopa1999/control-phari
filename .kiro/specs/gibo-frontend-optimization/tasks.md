# Plan de implementación: optimización integral del frontend y la experiencia de usuario de GIBO

Las tareas siguen el orden de la sección 15 del encargo (12 fases) y llevan, entre paréntesis, la ola de `docs/gibo-frontend-optimization/10-plan-de-implementacion.md`. Cada tarea es pequeña y verificable, y declara archivos esperados, riesgo, verificación, dependencias y requisitos. Las rutas de código son relativas al repositorio. Los requisitos están en `requirements.md` y el diseño en `design.md`.

## Reglas de ejecución

1. **Una rama por ola** desde la rama de integración; un PR por ola, o por grupo de módulos dentro de una ola. Las tareas no hacen pushes ni abren PR: la integración la hace el responsable.
2. **Regla de avance (obligatoria).** No se inicia la tarea o el módulo siguiente mientras exista un error crítico introducido por los cambios de la tarea anterior. Error crítico: error de funcionalidad, accesibilidad (violación crítica o seria de axe), seguridad o permisos, o un flujo de los 23 pasos que deja de pasar. Se corrige, se repite la verificación de la tarea y solo entonces se avanza.
3. **Puerta de calidad** (`design.md`): cada PR pasa `npm run typecheck`, `npm run build`, lint de la web, specs e2e de lo tocado, `npm run check:tokens`, regresión visual, axe, `flujos-por-rol.mjs`, documentación y `npm run check:encoding`.
4. **Puerta de módulo** (`design.md`): tras intervenir un módulo se ejecuta la app, se navegan sus pantallas, se prueban sus flujos, se captura «después», se compara con «antes», se corrige y se verifica que no se afectaron otros módulos.
5. **Decisiones.** Una tarea marcada `Requiere D-xx` queda fuera del PR mientras la decisión esté abierta; el resto de la ola avanza. D-10 y D-14 se piden antes de la ola 0.
6. **Solo presentación.** Ninguna tarea toca `apps/api`, `apps/mcp`, `packages/`, permisos, validaciones, contratos ni base de datos. Si una tarea lo necesita, se detiene y se pide autorización (Requisito 2).
7. **Documentación.** Cada PR que cambia la interfaz actualiza `docs/aplicacion/frontend-pantallas.md` y `changelog.json` (D-14), las matrices 08 y 09 y la evidencia en `evidencias/despues/`.
8. **Verificación una sola vez.** Se hacen todas las ediciones de la tarea y luego se corre la verificación en modo de una pasada (sin modo de observación). Si falla, se corrige todo lo visible y se repite. Nunca se omite ni se deselecciona una prueba existente.
9. **Commit.** Mensaje convencional en español con tildes, escrito en un archivo UTF-8 sin BOM y enviado con `git commit -F archivo`; indica qué verificación se ejecutó y su resultado.
10. **Escala.** Riesgo: Bajo, Medio, Alto. Esfuerzo orientativo del plan: S (horas), M (días), L (semana o más).

## Tareas

### Fase 1. Inventario y diagnóstico integral (olas 0 y 1)

- [x] 1.1 Inventariar módulos, rutas, pantallas, diálogos y componentes
  - Archivos: `docs/gibo-frontend-optimization/02-inventario-modulos-y-pantallas.md`, `herramientas/inventario-rutas.mjs`
  - Riesgo: Bajo. Hecho: 49 de 49 rutas y 22 módulos con estado de revisión.
  - Verificación: cobertura de rutas en 02 §4.1.
  - _Requisitos: 1.1_

- [x] 1.2 Diagnóstico, matriz de hallazgos y calificaciones iniciales
  - Archivos: `03-diagnostico-inicial.md`, `08-matriz-de-hallazgos.md`, `09-matriz-de-calificaciones-iniciales.md`, `modulos/*.md`, `evidencias/antes/`
  - Riesgo: Bajo. Hecho: 598 mediciones, 220 pantallas con axe, 44 hallazgos, promedio 88,9.
  - _Requisitos: 1.1 a 1.4, 16.1_

- [x] 1.3 Propuesta de sistema de diseño, estándares, plan y decisiones
  - Archivos: `04` a `07`, `10` y `11` de `docs/gibo-frontend-optimization/`
  - Riesgo: Bajo. Hecho.

- [ ] 1.4 Obtener respuesta de D-10 y D-14 del propietario
  - Archivos: `docs/gibo-frontend-optimization/11-decisiones-abiertas.md` (se registran respuesta y fecha)
  - Riesgo: Bajo. Dependencias: ninguna. Bloquea: 1.7, 1.8 y todos los PR.
  - Verificación: respuesta registrada por decisión. Sin respuesta, 1.7 usa la alternativa del ejecutor de auditoría y los PR no tocan `docs/aplicacion`.
  - _Requisitos: 2.4, 19.2, 19.4_

- [x] 1.5 Revisar las capturas pendientes de M01, M17 y M22 y de otras pantallas sin revisión una a una
  - Hecho en la ola 0: informe en `docs/gibo-frontend-optimization/14-revision-capturas-pendientes.md`; hallazgos nuevos propuestos al final de 08 (HP-01 a HP-07, sin ID H-0XX hasta aceptarlos). Las notas de 09 se recalculan en la ola 7.
  - Archivos: `modulos/acceso-cuenta.md`, `modulos/auditoria-permisos.md`, `modulos/asistente.md`, `08-matriz-de-hallazgos.md`, `09-matriz-de-calificaciones-iniciales.md`
  - Alcance: Inicio de sesión y cuenta, Auditoría, Mis permisos, Documentos, Procesos, Solicitantes, Documentos de cierre, SMTP, Tokens, Agentes de IA y Asistente.
  - Riesgo: Bajo. Esfuerzo: S a M.
  - Verificación: cada captura revisada tiene una línea en su informe; los hallazgos nuevos entran en 08 con severidad y la nota se recalcula con la regla.
  - _Requisitos: 1.2, 1.5_

- [ ] 1.6 Medir las líneas base que el análisis no contó
  - Archivos: `docs/gibo-frontend-optimization/herramientas/resultados-estaticos.md` (sección nueva), `herramientas/analisis-estatico.mjs` (solo si hace falta una métrica)
  - Medir: usos de `gap-5`, `p-5` y `p-6`; clasificación de los 176 `rounded-lg` por componente (control, contenedor, intermedio); 9 usos de `h-11` sin prefijo; estado inicial del menú en sesión limpia (¿están `workspace` y `activos` plegados?); `toLocaleDateString` e `Intl.` en `app/`; `autoFocus` (8 archivos); `tabIndex` positivo.
  - Riesgo: Bajo. Dependencias: ninguna.
  - Verificación: tabla con cifra, comando y fecha para cada métrica; las cifras alimentan los umbrales de 1.8.
  - _Requisitos: 3.5, 3.6, 4.4_

- [x] 1.7 Congelar las capturas «antes» de regresión y calibrar el umbral visual
  - Hecho en la ola 0: `e2e/visual/visual.spec.ts` (90 capturas, sin `helpers.ts`), líneas base Linux en `e2e/visual/__screenshots__` generadas con `herramientas/visual-docker.ps1`, calibración de 20 corridas y umbrales en 12 («Calibración de regresión visual»), job `visual` en CI.
  - Archivos: `e2e/visual/visual.spec.ts`, `e2e/visual/helpers.ts`, `e2e/visual/__screenshots__/` (solo si D-10 autoriza), `playwright.config.ts` (proyecto `visual`), `docs/gibo-frontend-optimization/evidencias/antes/INDICE.md`
  - Riesgo: Medio (falsos positivos). Dependencias: 1.4.
  - Pasos: crear el proyecto `visual` con la matriz de `design.md` (90 capturas); fijar reloj, animaciones, fuentes y máscaras; correr 20 veces sobre el mismo commit en Linux de CI; elegir `threshold` y `maxDiffPixelRatio` sin falsos positivos.
  - Alternativa sin D-10: congelar con `herramientas/ejecutor-auditoria-visual.mjs` y comparar a mano.
  - Verificación: 20 ejecuciones consecutivas con 0 diferencias; líneas base subidas.
  - _Requisitos: 15.1 a 15.6_

- [x] 1.8 Crear `scripts/check-tokens.mjs` en modo aviso
  - Hecho en la ola 0 con cuatro categorías (sombras arbitrarias, `text-[Npx]`, colores directos, `max-w-[`) y línea base versionada (`scripts/check-tokens.baseline.json`): sale con 1 solo si una categoría empeora. Paso en el job `verify` de CI. Las demás reglas de la lista se añaden en la ola 2, cuando pasa a bloqueante.
  - Archivos: `scripts/check-tokens.mjs`, `scripts/check-tokens.test.mjs`, `package.json` (script `check:tokens`; requiere D-10)
  - Reglas y umbral inicial (hoy): paleta cruda 0; `text-[10px]`/`text-[11px]` 9; `max-w-[...]` 75; `shadow`, `shadow-sm`, `shadow-md`, `shadow-lg` 17; `bg-black`/`bg-white` directos 3; `ui/table` fuera de `DataTable` 21 archivos. Reutiliza la lógica de `herramientas/analisis-estatico.mjs`; sin dependencias nuevas.
  - Riesgo: Bajo. Dependencias: 1.4, 1.6.
  - Verificación: `npm run test:scripts` pasa; `npm run check:tokens` devuelve las cifras de línea base y código 0 (modo aviso); una prueba demuestra que un umbral superado devuelve código distinto de 0 en modo bloqueante.
  - _Requisitos: 3.7, 18.2_

- [x] 1.9 Corregir H-001: `aria-controls` hacia panel inexistente en las pestañas de Bitácora (crítico)
  - Archivos: `apps/web/src/components/ui/tabs.tsx`, vista de Bitácora bajo `apps/web/src/app/seguimiento/bitacora/` (confirmar con `grep`)
  - Cambio: montar el panel inactivo con `forceMount` y ocultarlo, o no emitir `aria-controls`. Sin cambio visual.
  - Riesgo: Bajo. Esfuerzo: S. Dependencias: ninguna.
  - Verificación: axe sin `aria-valid-attr-value` en las 6 pantallas afectadas (jefe y líder, claro y oscuro); spec e2e de Bitácora y `accessibility.spec.ts` pasan.
  - _Requisitos: 6.5, 11.2_

- [x] 1.10 Corregir H-005 y H-006: nombres accesibles y objetivos de puntero
  - Archivos: `apps/web/src/components/stat-tile.tsx`, vistas de Mi trabajo, Actividades recurrentes y Portafolio (nombres de tiles y enlaces), 9 enlaces de Mi trabajo con alto menor de 24 px
  - Cambio: `aria-label` que empieza por el texto visible («Vencidas, 0. Ir al grupo»); alto mínimo de 24 px en los 9 enlaces de Mi trabajo con integrante.
  - Riesgo: Bajo. Esfuerzo: S. Dependencias: ninguna.
  - Verificación: axe sin `label-content-name-mismatch` ni `target-size` en las 10 pantallas en claro y 2 en oscuro; sin cambio visible en captura; specs de las vistas tocadas pasan (cuidado con selectores por nombre).
  - _Requisitos: 11.2, 11.3_

- [x] 1.11 Corregir H-032, H-033, H-034, H-031 y H-022
  - Archivos: `apps/web/src/components/app-shell.tsx` (`nav aria-label="Acciones globales"`), vista de Documentos de cierre (nombres distintos por sección), `apps/web/src/components/app-sidebar.tsx` (`priority` del logotipo y 11 px a 12 px), vistas de Reuniones y Chat (9 usos de `text-[10px]`/`text-[11px]` a `text-xs`), vista de Planificación (texto del estado inicial)
  - Riesgo: Bajo. Esfuerzo: S. Dependencias: ninguna.
  - Verificación: axe sin `region` en las pantallas con barra; Lighthouse sin la advertencia de LCP del logotipo; capturas de menú, Reuniones y Chat sin chips desbordados; 0 usos de 10 y 11 px; `npm run check:tokens` baja de 9 a 0 en esa regla.
  - _Requisitos: 3.4, 5.4, 9.4, 11.2, 11.6, 11.7_

- [x] 1.12 Puerta de la ola 1 y cierre de M13
  - Archivos: `modulos/bitacora-semanal.md`, `08-matriz-de-hallazgos.md`, `09-matriz-de-calificaciones-iniciales.md`, `evidencias/despues/` (índice inicial), `docs/aplicacion/frontend-pantallas.md` y `changelog.json` (D-14)
  - Hecho en la ola 1: H-001, H-005, H-006, H-022, H-031, H-032, H-033 y H-034 cerrados (08, sección «Hallazgos cerrados por la Ola 1»); notas antes/después en docs/gibo-frontend-optimization/15-notas-antes-despues-ola-1.md. Variaciones frente a lo planeado: H-032 con `<header>` en lugar de `<nav>`; el logotipo vive en `brand.tsx`; el texto de 11 px no estaba en Reuniones; la regresión visual muestra además el cambio de 1 px del contador de la campana (H-031). 09 y M13 se recalculan en la ola 7.
  - Riesgo: Bajo. Dependencias: 1.9 a 1.11.
  - Verificación: puerta de calidad completa; `npm run test:e2e` pasa; H-001, H-005, H-006, H-031, H-032, H-033, H-034 y H-022 pasan a «cerrado» con evidencia; M13 sin crítico abierto.
  - _Requisitos: 11.1, 11.2, 13.1, 13.2_

### Fase 2. Definición del sistema de diseño (ola 2, PR 2a)

- [x] 2.1 Agregar los tokens nuevos a `globals.css`
  - Archivos: `apps/web/src/app/globals.css`
  - Cambio: `--overlay`, `--shadow-pop`, `--shadow-modal` en `:root` y `.dark`; `--container-reading/form/fluid` en `@theme`; `--color-overlay` en `@theme inline`; `@utility shadow-pop` y `shadow-modal`. Ninguna variable existente cambia.
  - Riesgo: Bajo. Dependencias: 1.12.
  - Verificación: `npm run build` y typecheck pasan; las 171 variables previas conservan su valor (diff); contraste del texto sobre el velo medido en los dos temas.
  - _Requisitos: 3.1, 3.8, 3.9_

- [x] 2.2 Sustituir velo, sombras y colores directos por tokens
  - Archivos: `apps/web/src/components/ui/dialog.tsx`, `ui/sheet.tsx`, `ui/dropdown-menu.tsx`, `ui/select.tsx`, `ui/tooltip.tsx`, `app-sidebar.tsx` (`before:bg-white` por `before:bg-sidebar-accent-foreground`), y los 17 usos de `shadow*` (localizar con `check:tokens`)
  - Riesgo: Medio (cambia el píxel). Dependencias: 2.1.
  - Verificación: `check:tokens` en 0 para sombras y colores directos; capturas de diálogo, panel, menú desplegable y tooltip en los dos temas; la barra activa del menú no cambia.
  - _Requisitos: 3.2, 6.9_

- [x] 2.3 Pasar `PageLayout` y los `max-w-[...]` a utilidades con nombre
  - Archivos: `apps/web/src/components/page-layout.tsx`, vistas con `max-w-[...]` (75 usos, lista de `check:tokens`)
  - Cambio: `max-w-[1760px]` a `max-w-fluid`, `[960px]` a `max-w-form`, `[720px]` a `max-w-reading`; equivalentes: `[28rem]` a `max-w-md`, `[18rem]` a `max-w-2xs`, `[16rem]` a `max-w-3xs`, `[400px]` a `max-w-100`, `[14rem]` a `max-w-56`, `[560px]` a `max-w-140`, `[24rem]` a `max-w-sm`, `[26rem]` a `max-w-104`. Si una utilidad no existe en la versión instalada, se conserva el valor con un comentario.
  - Riesgo: Medio. Dependencias: 2.1.
  - Verificación: `check:tokens` muestra ≤ 15 `max-w-[...]`; una captura por vista afectada sin diferencia de ancho; los anchos de `DialogContent` no cambian.
  - _Requisitos: 3.3, 4.5_

- [ ] 2.4 Aplicar la regla de radios y alturas
  - Archivos: componentes de `apps/web/src/components/` y `ui/` señalados por la clasificación de 1.6; `ui/table.tsx` (`h-[52px]` a `h-13`); las 9 líneas con `h-11` (por ejemplo `equipo-view.tsx`, `task-dialog.tsx`, `data-card-list.tsx`)
  - Cambio: corregir solo los usos que contradicen la regla por rol; retirar `rounded` y `rounded-none` salvo celdas pegadas a un borde; decidir por línea si `h-11` es intencional y documentarlo con un comentario.
  - Riesgo: Medio. Dependencias: 1.6, 2.1.
  - Verificación: lista de cambios por componente con su captura; ninguna variante táctil (`max-sm:`, `max-md:`, `pointer-coarse:`) modificada; los controles de escritorio miden 32, 36 o 40 px (`getBoundingClientRect` en 5 pantallas).
  - _Requisitos: 3.5, 3.6, 10.7_

- [ ] 2.5 Documentar la escala de espaciado y de capas en el sistema de diseño
  - Archivos: `docs/gibo-frontend-optimization/04-sistema-de-diseno.md`, `docs/aplicacion/frontend-pantallas.md` (D-14)
  - Riesgo: Bajo. Dependencias: 1.6.
  - Verificación: la escala y los z-index documentados coinciden con lo medido en 1.6; los enlaces entre documentos resuelven.
  - _Requisitos: 4.4, 17.1_

- [x] 2.6 Activar `check:tokens` como bloqueante para las reglas cerradas y puerta de la ola 2a
  - PR 2a: cinco categorías nuevas, excepción `token-exception: motivo` y línea base reducida. Quedan fuera de este PR las tareas 2.4 (radios y alturas) y 2.5 (escala de espaciado); el espaciado solo se mide.
  - Archivos: `scripts/check-tokens.mjs`, `.github/workflows/*.yml` (paso de `check:tokens`; requiere D-10), `docs/gibo-frontend-optimization/09-matriz-de-calificaciones-iniciales.md`
  - Riesgo: Medio (bloquea PR). Dependencias: 2.2 a 2.4.
  - Verificación: puerta de calidad completa; `check:tokens` bloqueante para sombras, `text-[1Xpx]` y colores directos; regresión visual completa revisada; H-038 cerrado en lo que corresponde; 598 mediciones sin desbordamiento nuevo.
  - _Requisitos: 3.7, 10.2, 13.1_

### Fase 3. Optimización de la estructura global (ola 2, PR 2b; módulo M02)

- [x] 3.1 Menú lateral: plegado por defecto y pie compacto (H-010)
  - Archivos: `apps/web/src/components/app-sidebar.tsx`, hook `use-collapsed-nav-groups`, `apps/web/src/lib/navigation.ts` (solo lectura de `NAV_GROUPS`; no se reagrupa ni renombra)
  - Cambio: abrir por defecto el grupo con la ruta activa y el primero de la app; pie de una línea en producción; si no basta, cabecera de grupo de 24 px. El grupo con la ruta activa siempre queda abierto.
  - Hecho en el PR 2b: todo grupo plegable nace plegado salvo el de la ruta activa (apertura efímera; preferencia en `navOpenGroups`) y el pie de desarrollo pasa de 103 a 65 px. No hizo falta la cabecera de 24 px: a 1440×900 el menú del jefe no se desplaza en ninguna ruta medida. I-10 verificado (resuelto en 2a).
  - Riesgo: Medio. Dependencias: 2.6, 1.6 (estado inicial real). La parte de agrupación requiere D-06; esta tarea no reagrupa.
  - Verificación: a 1366×768 y 1440×900, con el jefe, sesión limpia y sin desplazar el menú, se ven las cabeceras de grupo de la app activa y «Workspace» (`getBoundingClientRect` del último ítem visible); el menú coincide con los módulos del servidor en jefe, líder e integrante.
  - _Requisitos: 5.1, 5.2, 5.5, 5.9_

- [x] 3.2 Barra superior: contexto en rutas transversales (H-007)
  - Archivos: `apps/web/src/components/workspace-crumbs.tsx`, `apps/web/src/lib/navigation.ts` (resolución de contexto, línea ≈ 415)
  - Cambio: `/perfil` y `/cambiar-contrasena` muestran «Workspace › Cuenta»; `/asistente*` y las rutas fuera del menú resuelven su sección; Gobierno y Administración ya resuelven por ruta.
  - Hecho en el PR 2b: `resolveWorkspaceLocation` y `OFF_MENU_ROUTES` en `navigation.ts`; la ubicación sale solo de la ruta.
  - Riesgo: Bajo. Dependencias: 2.6.
  - Verificación: captura de cada ruta transversal con jefe, líder, integrante y administrador sin heredar la última app; spec e2e de navegación pasa.
  - _Requisitos: 5.3_

- [x] 3.3 Ancho `wide` para pantallas grandes (H-011)
  - Adelantada al PR 2a (D-07 decidido): `width="wide"` en Solicitudes, Capacidad semanal, Activos, Documentos, Áreas y Maestras. Capacidad mensual, horarios y mi semana siguen en `fluid`.
  - Archivos: `apps/web/src/app/globals.css` (`--container-wide: 137.5rem`), `components/page-layout.tsx`, vistas de tablas con P3 y Capacidad
  - Riesgo: Medio. Dependencias: 3.1. **Requiere D-07.**
  - Verificación: capturas a 1920×1080 y 2560×1440 de Solicitudes y Capacidad; las tablas de pocas columnas no se alargan; formularios y lectura siguen en 960 y 720 px.
  - _Requisitos: 4.5, 10.1_

- [ ] 3.4 Revisar el patrón de encabezado en las 43 vistas con `PageHeader`
  - Archivos: `apps/web/src/components/page-header.tsx` y las vistas que lo usan; informe en `docs/gibo-frontend-optimization/07-estructura-global.md`
  - Cambio: quitar descripciones que repiten el título o el menú; confirmar que el código visible está en el encabezado o en `meta`; filtros globales en `Toolbar`; sin acciones duplicadas entre cabecera y vacío (Bitácora, Reporte semanal).
  - Riesgo: Bajo. Dependencias: 3.1.
  - Verificación: medición de `h1` 20 px y cabecera 56 px en el 100 % de las pantallas; lista de pantallas con descripción eliminada y motivo.
  - _Requisitos: 4.2, 5.6, 5.7_

- [ ] 3.5 Puerta de módulo M02 (workspace y estructura global)
  - Archivos: `modulos/workspace-shell.md`, `08`, `09`, `evidencias/despues/`, `docs/aplicacion/frontend-pantallas.md` y `changelog.json` (D-14; incluye la corrección de las cifras del menú de H-043)
  - Riesgo: Bajo. Dependencias: 3.1 a 3.4.
  - Verificación: puerta de módulo y de calidad completas; 598 mediciones sin desbordamiento; Lighthouse de las 8 pantallas sin empeorar; `flujos-por-rol.mjs` 23 de 23 y permisos sin cambio; H-007, H-010 y H-011 (si D-07) cerrados con evidencia.
  - Avance: no se inicia la fase 4 con un error crítico abierto.
  - Estado de la ola 2 (PR 2a + 2b): las filas de la tabla de la ola 2 de `10` están implementadas (H-038, H-010, H-007, H-011, I-10). Siguen abiertas 2.4 y 2.5 (radios, alturas y escala de espaciado, pendientes desde la 2a), 3.4 y la parte de 3.5 que pide 598 mediciones y Lighthouse de las 8 pantallas: no se ejecutaron en el PR 2b.
  - _Requisitos: 5.1 a 5.9, 13.1, 13.2, 16.1, 16.4_

### Fase 4. Estandarización de componentes compartidos (ola 3)

- [x] 4.1 Componente `Avatar` compartido
  - Avance (ola 3b): hecho. `components/avatar.tsx` con `sm`/`md`/`lg` (24/32/40 px) y `labelled`. El menú de usuario conserva 32 y 40 px; el panel de compromisos pasa de 28 a 24 px (cambio visual declarado, capturas `compromisos-*`).
  - Archivos: `apps/web/src/components/avatar.tsx` (nuevo), `user-menu.tsx`, `compromisos-mis-reuniones-panel` (retirar copias locales), usos de avatar en vistas
  - Cambio: tamaños 24, 32 y 40 px; iniciales en `text-link` sobre `primary-subtle`; `aria-hidden` si el nombre va al lado y `aria-label` si va solo.
  - Riesgo: Bajo. Dependencias: 3.5.
  - Verificación: typecheck; capturas del menú de usuario y del panel de compromisos sin cambio; axe sin nombres duplicados.
  - _Requisitos: 6.1_

- [x] 4.2 Mover `ProgressBar`, `ProgressCell`, `CodeCell`, `GroupHeading` y `RequirementRow` a `components/`
  - Avance (ola 3b): hecho salvo `RequirementRow`. `progress-bar.tsx` (`ProgressBar` de bloque y `ProgressCell` en línea), `code-cell.tsx` y `group-heading.tsx`. El `ProgressCell` de Mi trabajo es un control editable y se queda; el `GroupHeading` de la búsqueda global lleva `id` y se queda local; las dos `RequirementRow` no son equivalentes (ola 5).
  - Archivos: `apps/web/src/components/progress-bar.tsx`, `code-cell.tsx`, `group-heading.tsx`, `requirement-row.tsx` (nuevos o movidos); `utilization-bar.tsx`, `task-progress.tsx`; vistas que tenían copias locales
  - Cambio: barra de 8 px con `role="progressbar"`, `aria-valuenow` y valor numérico al lado; sin cambio de comportamiento.
  - Riesgo: Medio (varias vistas). Dependencias: 4.1.
  - Verificación: búsqueda sin copias locales; specs e2e de Capacidad, Planificación y Portafolio pasan; capturas antes y después de cada vista afectada.
  - _Requisitos: 6.1, 6.8_

- [ ] 4.3 Unificar `DueBadge` y `Field`
  - Avance (ola 3b): revisado y no unificado. El `DueBadge` de Portafolio usa otro enum, otro texto y no lleva icono (se renombra a `PortfolioDueBadge`); el `Field` de la ficha de activo es un par `dt/dd` y no un campo de formulario (se renombra a `SummaryField`). Sustituirlos cambia píxeles: se decide en la ola 4.
  - Archivos: `apps/web/src/components/due-badge.tsx`, `field.tsx`, vistas `portafolio-view` y `ficha-activo-view` (retirar copias locales)
  - Riesgo: Bajo. Dependencias: 4.2.
  - Verificación: typecheck; capturas de Portafolio y de la ficha de activo sin diferencia; axe sin violaciones nuevas.
  - _Requisitos: 6.1_

- [x] 4.4 Unificar la paginación o documentar la regla de uso
  - Avance (ola 3b): regla escrita en 05 §2.4 y 06 §2.8: `DataTablePagination` en tablas a ancho completo y `ListPager` solo en la columna de 320 px de maestro-detalle. También la regla de `h-11` (06 §2.8).
  - Archivos: `apps/web/src/components/list-pager.tsx`, `data-table.tsx` (`DataTablePagination`), `server-list.tsx`; `docs/gibo-frontend-optimization/05-estandares-componentes.md`
  - Riesgo: Medio. Dependencias: 4.3.
  - Verificación: una implementación o una regla escrita; rango y total «1 a 25 de 143» en todas las listas; se oculta con una sola página; specs de listados pasan.
  - _Requisitos: 6.4, 7.6_

- [x] 4.5 `RowActions` en Activos, Maestras, Áreas, Procesos y Equipo (H-021)
  - Archivos: `apps/web/src/components/row-actions.tsx`, vistas de Activos (catálogo), Maestras, Áreas, Procesos y Equipo
  - Cambio: una acción principal con etiqueta y el resto en «Más acciones»; la acción destructiva nunca es la visible principal.
  - Riesgo: Bajo a medio (selectores de e2e). Dependencias: 4.4.
  - Verificación: specs de cada vista pasan sin cambios de selector no justificados; captura antes y después; teclado: el menú «…» abre con Enter y cierra con Esc.
  - _Requisitos: 6.2_

- [x] 4.6 Jerarquía de acciones en Aprobaciones (H-020, BL-029)
  - Avance (ola 3b): hecho. Planes, Documentación y Cierres siguen el patrón de Compromisos (afirmativa `default` + `Check`, negativa `outline`, resto en «…»). Línea base visual nueva `aprobaciones-*` (página completa, jefe).
  - Archivos: vista de Aprobaciones (`apps/web/src/app/administracion/revision/`; confirmar con `grep`), `row-actions.tsx`
  - Cambio: afirmativa rellena, negativa con contorno, el resto en «…». `destructive` solo dentro de confirmaciones. Sin tocar la aprobación en lote.
  - Riesgo: Medio. Dependencias: 4.5.
  - Verificación: flujos 05 (aprobación) y 08 (autorizar plan) por la interfaz con el jefe; spec de aprobaciones pasa; captura antes y después.
  - _Requisitos: 6.3_

- [x] 4.7 Revisar `motion-reduce:` y estados mínimos de los componentes compartidos
  - Avance (ola 3b): revisado. Todas las `animate-*` de `apps/web/src` van con `motion-reduce:` en la misma clase; `Avatar` y las barras no animan. El contraste del foco está calculado desde los tokens (≥ 3,37:1) y no medido con herramienta: queda para la ola 7.
  - Archivos: componentes con `animate-*` y `transition-*` (27 animaciones frente a 50 `motion-reduce:`), `ui/button.tsx`, `ui/input.tsx`, `ui/select.tsx`, `ui/tabs.tsx`
  - Riesgo: Bajo. Dependencias: 4.1.
  - Verificación: 0 animaciones sin `motion-reduce:`; foco visible en cada componente interactivo (captura con teclado); contraste del foco medido.
  - _Requisitos: 6.6, 6.7_

- [ ] 4.8 Puerta de la ola 3
  - Avance (ola 3b): verificación local hecha (ver mensaje de commit). Falta CI en verde y la revisión independiente del PR 3b.
  - Archivos: `08`, `09`, `evidencias/despues/`, `docs/aplicacion/frontend-pantallas.md` y `changelog.json`
  - Riesgo: Bajo. Dependencias: 4.1 a 4.7.
  - Verificación: puerta de calidad completa; `npm run test:e2e` pasa; regresión visual solo con diferencias aprobadas; H-020, H-021 e I-04 cerrados con evidencia.
  - _Requisitos: 6.1 a 6.9, 13.2_

### Fase 5. Optimización de tablas (ola 4)

- [x] 5.1 Crear `DataTable` y migrar el grupo B (PR 4a)
  - Archivos: `apps/web/src/components/data-table.tsx` (`DataTable`), `stat-tile.tsx` (`hintLines`, HP-07), vistas de Áreas, Procesos, Documentos de cierre (`requisitos-table`), Tokens y Agentes de IA (2 tablas) bajo `apps/web/src/app/administracion/`, `scripts/check-tokens.mjs` (regla `tabla-directa`), su prueba y la línea base.
  - Cambio: columnas, datos, orden, acciones y prioridades iguales; densidad definida (`compact`, `twoline` en Tokens y Catálogo de modelos); estados cargando, error, vacío y sin resultados por `DataView`; paginación solo donde puede superar 25 filas (Tokens, en servidor).
  - Avance (PR 4a): hecho. El plan de la ola reordena los PR: 4a componente y grupo B, 4b las 22 vistas que ya usan el patrón más H-023 y H-030, 4c grupo C y 4d grupo A y cierre. `tabla-directa` parte de 42 apariciones.
  - Riesgo: Bajo. Dependencias: 4.8.
  - Verificación: specs `plan-gestionar-procesos`, `cierre-documentos-ui`, `perfil-tokens` y `accessibility`; proyecto `visual` sin diferencias salvo las previstas; evidencia antes y después por tabla en `docs/gibo-frontend-optimization/evidencias/despues/ola-4a/`.
  - _Requisitos: 7.1 a 7.6, 7.9_
- [x] 5.2 Unificar las 22 vistas que ya usan el patrón, H-023 y H-030 (PR 4b)
  - Archivos: las vistas con `DataView` + `Table` (lista en el plan de la ola 4), Portafolio (anchos y `line-clamp-2`, H-023) y Maestras (filtro que aplica al elegir y código en gris, H-030; el nombre legible depende de D-17)
  - Avance (PR 4b): hecho. 16 tablas pasan a `DataTable` con el mismo DOM (Capacidad ×3, Activos, Documentos, Aprobaciones ×4, Solicitudes, Auditoría, Bitácora, Plan ×2, Portafolio y Maestras); `DataTable` suma `wrapBody` y `CellTitle` suma `lines`. Quedan sin migrar 11 tablas que no usan `DataView` o llevan `aria-label` (Horarios ×2, datos faltantes, pestañas Documentos y Solicitudes del activo, SMTP, Solicitantes, Equipo ×2, Mis permisos ×2): migrarlas cambia su contenedor o su DOM y se resuelve en el 4d. `tabla-directa` baja de 42 a 26. Portafolio (H-023) y Maestras (H-030, D-17: selector de catálogo, filtros al elegir, código en gris; el nombre legible queda diferido).
  - Riesgo: Bajo a medio. Dependencias: 5.1.
  - Verificación: igual que 5.1; solo cambian las capturas `portafolio-*` y `maestras-*`.
  - _Requisitos: 7.1 a 7.6, 7.8, 7.9_
- [x] 5.3 Migrar las vistas del grupo C (PR 4c)
  - Archivos: vistas de Actividades recurrentes (3), Indicadores, Ejecución de la ficha, Perfil y Compromisos de Reuniones
  - Avance (PR 4c): hecho. Nueve tablas pasan a `DataTable` (Tokens de acceso de Perfil, Compromisos de Reuniones, Definiciones, Cumplimiento ×3, Ocurrencias, Tareas de la fase de Ejecución e Indicadores ×3). Ninguna tiene una o dos columnas útiles, así que ninguna pasa a lista (D-19). Paginación en cliente con `clientTablePagination` (siempre en Compromisos y Definiciones; en las demás solo con más de 25 filas). `tabla-directa` baja de 26 a 17.
  - Riesgo: Medio. Dependencias: 5.2.
  - Verificación: igual que 5.1; las tablas de una a dos columnas útiles se presentan como lista.
  - _Requisitos: 7.1, 7.10_
- [x] 5.4 Migrar las vistas del grupo A (PR 4d)
  - Archivos: vistas de Documentos (historial), Controles (validaciones), Capacidad (horarios), Panel (Inicio) y Mi trabajo bajo `apps/web/src/app/`. `matriz-semanal.tsx` queda como excepción (ola 6a).
  - Avance (PR 4d): hecho. Doce tablas pasan a `DataTable` (historial de versiones, validaciones de Controles, Horarios y Festivos de Capacidad, datos faltantes, pestañas Documentos y Solicitudes del activo, administradores de SMTP, Solicitantes, Usuarios y Roles de Equipo y Roles de Mis permisos), con las 11 que el PR 4b dejó sin migrar. Pasan a lista (D-19) los Módulos de Mis permisos y las distribuciones del Panel. Documentos de la ficha no pagina (la API limita a 50 y avisa del resto) y Solicitudes tampoco (la API devuelve el historial completo sin tope; máximo medido con datos de volumen: 2 por activo, menos de 25), ambas como excepción a 06 §2.8. Excepciones motivadas con `token-exception`: E-1 Días de la semana (dimensión fija de 7 días), E-2 Mi trabajo (cuerpo de un grupo, sin encabezados visibles) y E-3 la matriz semanal (ola 6a, H-024). `tabla-directa` baja de 17 a 0.
  - Riesgo: Medio. Dependencias: 5.3.
  - Verificación: igual que 5.1; filas visibles medidas a 1366×768 y 1440×900 contra el presupuesto.
  - _Requisitos: 7.1 a 7.6, 7.9_
- [x] 5.5 Medir volumen y decidir la virtualización
  - Archivos: informe en `docs/gibo-frontend-optimization/herramientas/resultados-estaticos.md`
  - Cambio: cargar datos de volumen en el entorno aislado (cargador de `datos-prueba`), medir filas y nodos DOM por vista; no implementar virtualización.
  - Avance (PR 4d): hecho. Informe en `docs/gibo-frontend-optimization/12-resultados-de-pruebas-linea-base.md` §3.3 (tabla por vista con filas y nodos DOM; herramientas `datos-prueba/cargar-volumen.mjs` y `medir-volumen.mjs`). Ninguna tabla paginada supera 200 filas ni 5000 nodos; solo la matriz semanal de Capacidad (85 filas, 11 508 nodos con 73 personas) supera el umbral y se resuelve en la ola 6a (H-024). No se implementó virtualización.
  - Riesgo: Bajo. Dependencias: 5.3.
  - Verificación: tabla por vista con filas renderizadas y nodos DOM; se propone virtualizar solo si una vista supera 200 filas o 5000 nodos.
  - _Requisitos: 7.12, 12.3_

- [x] 5.6 `check:tokens` bloqueante para tablas y puerta de la ola 4
  - Archivos: `scripts/check-tokens.mjs`, `08`, `09`, `evidencias/despues/`, `docs/aplicacion/frontend-pantallas.md` y `changelog.json`
  - Riesgo: Bajo. Dependencias: 5.1 a 5.5.
  - Avance (PR 4a): la regla `tabla-directa` existe en `check:tokens` con su prueba y su línea base (42); baja en cada PR hasta 0 en el 4d.
  - Avance (PR 4d): hecho. `tabla-directa` en 0 en `check-tokens.baseline.json`, con las tres excepciones marcadas con `token-exception` (E-1, E-2 y E-3). H-037 y H-023 cerrados; H-030 cerrado salvo el nombre legible (D-17); H-012 no se confirma con datos de volumen y no se cambia (D-18). Ver `08` «Hallazgos cerrados por la Ola 4». Los fallos locales conocidos de origen (`catalogs.spec.ts:149`, `cierre-documentos.spec.ts:452`, `reuniones-participantes.spec.ts:192`, doc 16) no se atribuyen a este PR.
  - Verificación: 0 vistas con `ui/table` fuera de `DataTable`; puerta de calidad completa; `npm run test:e2e` pasa; H-037, H-023, H-030 y H-012 (si aplica) cerrados con evidencia.
  - _Requisitos: 7.1, 13.2_

### Fase 6. Optimización de formularios (ola 5)

- [x] 6.1 Triage y Priorización: acción principal visible y formulario compacto (PR 5a; H-017, H-018) — hecho en la rama `bl102-ola5-pr-c`; spec `e2e/ola5-formularios.spec.ts` (describe «PR-C»)
  - Archivos: vistas de Triage y de Priorización (`apps/web/src/app/demanda/triage/` y `apps/web/src/app/demanda/priorizacion/`; confirmar con `grep`), `form-sections.tsx` (`FormActionBar`), `master-detail.tsx`
  - Cambio: `FormActionBar` fija al pie de la columna del formulario; formulario en dos columnas desde `lg`; ficha como panel lateral. Sin tocar campos, validaciones ni datos enviados.
  - Riesgo: Medio a alto. Dependencias: 5.6. **Requiere D-11** para el panel lateral; la barra de acción puede avanzar sin D-11.
  - Verificación: botón visible sin desplazar a 1366×768; altura del formulario < 1200 px a 1440×900; flujos 02 y 03 por la interfaz con el jefe; specs de Triage y Priorización pasan; captura previa validada por el usuario antes de fusionar.
  - _Requisitos: 8.3, 8.4_

- [x] 6.2 Acta de reunión por secciones (PR 5b; H-045) — hecho en la rama `bl102-ola5-pr-b`; spec `e2e/ola5-formularios.spec.ts` (describe «PR-B»)
  - Archivos: vista de Reuniones bajo `apps/web/src/app/seguimiento/reuniones/` (formularios «Nueva acta» y «Editar acta»), `form-sections.tsx`
  - Cambio: 33 campos en secciones con navegación interna dentro del diálogo; mismos campos y mismos datos enviados.
  - Riesgo: Medio. Dependencias: 6.1. **Requiere D-11.**
  - Verificación: crear y editar un acta por la interfaz con el jefe; el cuerpo enviado a la API es idéntico al de la línea base (comparación de la petición); el teclado recorre las secciones; spec de Reuniones pasa.
  - _Requisitos: 8.5, 8.9_

- [x] 6.3 Priorización: aviso de evaluación vigente (PR 5c; H-019) — hecho en la rama `bl102-ola5-pr-a`; spec `e2e/ola5-formularios.spec.ts`
  - Archivos: vista de Priorización
  - Cambio: aviso «Una nueva evaluación reemplaza la del {fecha}»; sin precargar.
  - Riesgo: Bajo. Dependencias: 6.1. **Requiere D-03.**
  - Verificación: captura con y sin evaluación vigente; el envío no cambia.
  - _Requisitos: 8.12_

- [x] 6.4 Controles: un solo mecanismo para elegir solicitud (PR 5c; H-026) — hecho en la rama `bl102-ola5-pr-a` (búsqueda y paginación en cliente; BL-081 sigue abierto para la búsqueda en servidor)
  - Archivos: vista de Controles de gobierno (`administracion/frameworks`), `list-search-bar.tsx`
  - Cambio: lista con búsqueda y paginación en lugar de dos mecanismos (BL-081).
  - Riesgo: Medio. Dependencias: 6.3.
  - Verificación: spec de Controles pasa; elegir una solicitud por la interfaz; GC4 y GC5 siguen operando (flujo 16).
  - _Requisitos: 7.6, 13.1_

- [ ] 6.5 Inventariar y completar la protección contra pérdida de cambios — **inventario hecho** (tabla en `06` §4.6, rama `bl102-ola5-pr-c`); **protección diferida**: añadir confirmación al cerrar y `beforeunload` es un comportamiento nuevo que D-12 (solo textos) no autoriza y puede chocar con `page.goto` en las specs; pendiente de decisión de producto
  - Archivos: formularios de página y diálogos de más de 5 campos (45 `*-dialog.tsx`), informe en `docs/gibo-frontend-optimization/06-estandares-tablas-y-formularios.md`
  - Cambio: medir qué formularios ya confirman antes de descartar (`horario-form-dialog`, `configuracion-smtp-view`, `ia-agentes-view`) y añadir el aviso donde falte, con `beforeunload` en formularios de página.
  - Riesgo: Medio. Dependencias: 6.2.
  - Verificación: tabla formulario por formulario; prueba e2e nueva por patrón que escribe un campo, cierra y verifica la confirmación.
  - _Requisitos: 8.6_

- [x] 6.6 Mensajes de error, ayudas y etiquetas — en la ola 5 los formularios tocados conservan sus textos literales (las specs los afirman): lista antes/después sin cambios de mensaje; ninguna validación cambió (PR-A, PR-B y PR-C)
  - Archivos: formularios tocados en 6.1 a 6.5 y el mapeo de errores de la API en el cliente
  - Cambio: textos específicos que dicen qué falla y cómo corregirlo; sin tocar condiciones, límites ni códigos del servidor.
  - Riesgo: Medio. Dependencias: 6.5. **Requiere D-12.**
  - Verificación: lista de textos antes y después; ningún cambio de validación (las specs de validación existentes pasan sin tocarse); `npm run check:encoding` pasa.
  - _Requisitos: 8.7_

- [x] 6.7 Teclado, foco inicial y `FormError` en los formularios tocados — verificado en las specs «PR-B» y «PR-C» (orden de Tab igual al visual, foco al primer error sin quedar bajo las barras, axe)
  - Archivos: formularios tocados; los 8 archivos con `autoFocus`
  - Riesgo: Bajo. Dependencias: 6.6.
  - Verificación: el orden de tabulación coincide con el visual; foco inicial en el primer campo (o en «Cancelar» en confirmaciones destructivas); `FormError` con `role="alert"` lleva el foco al primer error.
  - _Requisitos: 8.8, 8.9, 8.11_

- [x] 6.8 Puerta de la ola 5 — puerta ejecutada en PR-C: typecheck, lint, check:tokens, check:encoding, Jest `(triage|priority)`, build de la web, e2e de los flujos tocados (274 de 274) y regresión visual en la réplica Linux; detalle en `evidencias/despues/ola-5c/README.md`
  - Archivos: `08`, `09`, `evidencias/despues/`, `docs/aplicacion/frontend-pantallas.md` y `changelog.json`
  - Riesgo: Bajo. Dependencias: 6.1 a 6.7.
  - Verificación: puerta de calidad completa; flujo de 23 pasos con 3 roles; H-017, H-018, H-045, H-019 y H-026 cerrados o con su bloqueo documentado.
  - _Requisitos: 8.1 a 8.12, 13.2_

### Fase 7. Rediseño módulo por módulo (ola 6; orden de `10` §4)

Cada tarea de módulo cierra los hallazgos que le quedan después de las fases 1 a 6 y ejecuta la **puerta de módulo**. No se inicia la siguiente con un error crítico abierto. El informe `modulos/<módulo>.md`, la nota en `09` y la evidencia «después» se actualizan en cada tarea.

- [ ] 7.1 M13 Bitácora y Reporte semanal
  - Archivos: `modulos/bitacora-semanal.md`, vistas de Bitácora y Reporte semanal (vacíos de 225 px y acciones duplicadas)
  - Restos: H-012 en Bitácora y acción duplicada entre cabecera y vacío.
  - Riesgo: Bajo. Dependencias: 6.8.
  - Verificación: puerta de módulo; flujo 23 (bitácora) por la interfaz; axe en 0 críticos y 0 serios; nota recalculada.
  - _Requisitos: 13.1, 13.4, 16.2_

- [ ] 7.2 M04 Mi trabajo y detalle de tarea
  - Archivos: vista de Mi trabajo, `modulos/mi-trabajo.md`
  - Restos: H-009 (reservar espacio de bloques tardíos), H-003 (estado «sin acceso» con administrador; **requiere D-02**), H-014 (peticiones condicionadas).
  - Riesgo: Medio. Dependencias: 7.1.
  - Verificación: puerta de módulo; flujos 09 a 14 (tarea: empezar, bloquear, desbloquear, revisión, aceptar) con integrante y líder; CLS de Mi trabajo medido; la accesibilidad sube de 68 con evidencia de axe.
  - _Requisitos: 9.2, 9.3, 9.9, 13.1_

- [ ] 7.3 M18 Equipo y permisos
  - Archivos: `modulos/equipo.md`, vista de Equipo
  - Restos: solo presentación (H-021 se cierra en la fase 4). **H-002 no es de esta tarea:** requiere D-01 y un cambio de API aparte (anexo A). Mientras D-01 siga abierta, M18 queda «no aprobado» y esta tarea cierra solo la parte visual.
  - Riesgo: Bajo. Dependencias: 7.2.
  - Verificación: puerta de módulo; la matriz de permisos y las 12 acciones prohibidas no cambian (11 de 12 rechazadas); el bloqueo de H-002 queda documentado.
  - _Requisitos: 13.6, 14.3, 19.5_

- [ ] 7.4 M19 Maestras y estructura
  - Archivos: vistas de Maestras, Áreas, Procesos, Solicitantes y Documentos de cierre
  - Restos: H-044 (confirmado como intencional, D-05, ola 6d), H-036 (ruta canónica documentada, D-04, ola 6d), H-007 en `/administracion/maestras`.
  - Riesgo: Bajo. Dependencias: 7.3.
  - Verificación: puerta de módulo; jefe, líder e integrante abren Maestras con el alcance que corresponde; no se elimina ninguna ruta.
  - _Requisitos: 13.1, 19.1_

- [ ] 7.5 M20 Configuración del sistema
  - Archivos: vistas de SMTP, Tokens de acceso y Agentes de IA
  - Restos: formularios largos con navegación interna. H-046 (administrador con agentes de IA) queda sin defecto en la ola 6d.
  - Riesgo: Medio. Dependencias: 7.4.
  - Verificación: puerta de módulo; guardar cada configuración con el administrador sin cambiar el cuerpo enviado; confirmación al descartar; si la IA no está configurada, se marca «no evaluable».
  - _Requisitos: 8.2, 8.6, 13.1_

- [ ] 7.6 M01 Acceso y cuenta
  - Archivos: `modulos/acceso-cuenta.md`, vistas de inicio de sesión, perfil y cambio de contraseña
  - Restos: hallazgos que surjan de la revisión de 1.5; el modo `jwt` se evalúa en la fase 8.
  - Riesgo: Bajo. Dependencias: 7.5.
  - Verificación: puerta de módulo; no se toca la autenticación; captura revisada pantalla por pantalla.
  - _Requisitos: 1.5, 13.1_

- [ ] 7.7 M07 Triage y M08 Priorización
  - Archivos: `modulos/triage.md`, `modulos/priorizacion.md`
  - Restos: cierre con evidencia de H-017, H-018 y H-019 (D-03), y revisión del resto de las pantallas de ambos módulos.
  - Riesgo: Medio. Dependencias: 7.6, 6.8.
  - Verificación: puerta de módulo; flujos 02 y 03 con el jefe; permisos sin cambio.
  - _Requisitos: 8.3, 8.4, 13.1_

- [ ] 7.8 M06 Solicitudes (bandeja y ficha) (PR 6b)
  - Archivos: vista de Solicitudes y ficha `/demanda/solicitudes/[id]`
  - Restos: H-027 (reorganizar columnas de la ficha y requisitos de cierre en tabla compacta), H-028 (reproducir la carga de documentos) y H-014.
  - Riesgo: Medio. Dependencias: 7.7.
  - Verificación: puerta de módulo; altura de la ficha medida contra 3114 px; flujos 01 a 20 con tres roles; alcance de datos: una persona ajena recibe 404; permisos sin cambio.
  - _Requisitos: 10.4, 13.1, 14.2_

- [ ] 7.9 M09 Aprobaciones
  - Archivos: `modulos/aprobaciones.md`
  - Restos: confirmar el cierre de H-020 con evidencia; revisar vacíos y estados.
  - Riesgo: Bajo. Dependencias: 7.8.
  - Verificación: puerta de módulo; flujos 04, 05 y 08; el líder no ve «Aprobar».
  - _Requisitos: 6.3, 13.1_

- [ ] 7.10 M11 Capacidad (PR 6a)
  - Archivos: vista de Capacidad (`apps/web/src/app/activos/capacidad/`), `modulos/capacidad.md`
  - Cambio: reservar la altura de la matriz y localizar los desplazamientos con `layout-shifts` (H-008); agrupar por plantilla y mostrar el chip solo si cambia (H-024; **requiere D-15**, la reserva de altura no); revisar `role=grid` o tabla. Datos y reglas de capacidad sin cambio.
  - Riesgo: Medio a alto. Dependencias: 7.9.
  - Verificación: puerta de módulo; Lighthouse de Capacidad ≥ 90 (3 corridas); CLS ≤ 0,1; nodos DOM antes y después; flujo 15; accesibilidad de la matriz con teclado.
  - _Requisitos: 9.3, 10.5, 12.1, 12.3_

- [ ] 7.11 M12 Portafolio, M14 Reuniones, M15 Activos y Documentos, M16 Controles
  - Archivos: `modulos/portafolio-indicadores.md`, `reuniones.md`, `activos-documentos.md`, `controles-gobierno.md`
  - Restos: H-035 (`/seguimiento/proyectos`; **requiere D-04**), H-015 (mensaje de ficha de activo), H-029 (reproducir GC4 y GC5), H-004 con **D-02** (PR 6c), H-036.
  - Riesgo: Medio. Dependencias: 7.10. Un módulo por commit; la puerta de módulo se ejecuta por cada uno antes de pasar al siguiente.
  - Verificación: puerta de módulo por módulo; flujos 16 a 20; sin rutas eliminadas.
  - _Requisitos: 9.8, 13.1, 13.2_

- [ ] 7.12 M03 Inicio, M05 Actividades recurrentes, M10 Planificación
  - Archivos: `modulos/inicio.md`, `actividades-recurrentes.md`, `planificacion.md`
  - Restos: H-022 y H-009 en Planificación, H-014 en Recurrentes y vacíos.
  - Riesgo: Bajo. Dependencias: 7.11.
  - Verificación: puerta de módulo por módulo; flujos 06 a 08 (plan, enviar, autorizar).
  - _Requisitos: 9.3, 9.4, 13.1_

- [ ] 7.13 M17 Auditoría y Mis permisos, M21 Chat, M22 Asistente
  - Archivos: `modulos/auditoria-permisos.md`, `chat.md`, `asistente.md`
  - Restos: revisar las capturas pendientes (1.5); el Asistente con IA queda «no evaluable» si la IA no está configurada.
  - Riesgo: Bajo. Dependencias: 7.12.
  - Verificación: puerta de módulo por módulo; flujos 21 y 22 (chat enviar y recibir).
  - _Requisitos: 1.2, 13.1_

- [ ] 7.14 Acceso por rol: estado «sin acceso» en el cliente (PR 6c)
  - Archivos: `module-gate.tsx`, `no-access-notice.tsx`, vistas de `/demanda/solicitudes`, `/seguimiento/portafolio`, `/seguimiento/proyectos`, `/seguimiento/semanal`, `/administracion/frameworks`, `/gobierno/mis-permisos`, `/administracion/maestras` y Mi trabajo
  - Cambio: el administrador ve «No tienes acceso a esta pantalla» y no se piden los datos; peticiones condicionadas a `/me/permissions` (H-014).
  - Riesgo: Medio. Dependencias: 7.13. **Requiere D-02.**
  - Verificación: matriz de permisos 30 × 4 con el mismo resultado de la API; el administrador sin peticiones fallidas en las 7 pantallas; los otros roles sin cambio.
  - _Requisitos: 9.2, 9.8, 9.9_

- [x] 7.15 Rutas y configuración (PR 6d)
  - Archivos: `docs/gibo-frontend-optimization/02-inventario-modulos-y-pantallas.md`, `docs/aplicacion/frontend-pantallas.md` (ruta canónica documentada)
  - Cambio: documentar la ruta canónica de las dos URL duplicadas y del placeholder; no se elimina ni se redirige.
  - Riesgo: Bajo. Dependencias: 7.14. **Requiere D-04 y D-05.**
  - Verificación: las rutas siguen abriendo; la documentación coincide con `navigation.ts`.
  - _Requisitos: 2.2, 19.1_

### Fase 8. Optimización de estados e interacciones (ola 7)

- [ ] 8.1 Evaluar las páginas de error y la sesión
  - Archivos: `apps/web/src/app/error.tsx`, `global-error.tsx`, `not-found.tsx`, `route-guard.tsx`, `docs/gibo-frontend-optimization/herramientas/resultados-flujos-lighthouse-trazas.md`
  - Cambio: provocar cada estado (error de render, 404, sesión expirada y modo `jwt`) en el entorno aislado; corregir solo la presentación.
  - Riesgo: Medio. Dependencias: 7.15.
  - Verificación: captura de cada estado; sin cadena técnica; enlace de retorno; cada estado queda con evidencia o hallazgo.
  - _Requisitos: 9.1, 9.2, 9.10_

- [ ] 8.2 Teclado, foco y `Ctrl+K`
  - Archivos: informe en `herramientas/resultados-flujos-lighthouse-trazas.md`; correcciones en los componentes que fallen
  - Cambio: recorrer con teclado Solicitudes, Triage, Aprobaciones y Mi trabajo; orden de tabulación, foco visible, Esc en diálogos y paneles, `Ctrl+K`.
  - Riesgo: Bajo a medio. Dependencias: 8.1.
  - Verificación: lista de pasos con resultado; cada falla es un hallazgo con severidad; 0 trampas de foco.
  - _Requisitos: 11.5_

- [ ] 8.3 Flujos de rechazo, devolución, escritura y acciones destructivas
  - Archivos: `e2e/estados-rechazo.spec.ts` (nuevo), `e2e/formularios-escritura.spec.ts` (nuevo), `e2e/helpers/` (reutilizar)
  - Cambio: specs nuevas para lo no cubierto; sin tocar las existentes.
  - Riesgo: Medio. Dependencias: 8.1.
  - Verificación: las specs nuevas pasan 3 veces seguidas; `npm run test:e2e` completo pasa; los 60 specs previos no cambian.
  - _Requisitos: 14.4_

- [ ] 8.4 Reproducir H-028 y H-029 a mano
  - Archivos: `08-matriz-de-hallazgos.md`
  - Cambio: reproducir el cierre con documentos y GC4 y GC5 por la interfaz; clasificar como defecto o limitación del entorno (sin S3 ni SMTP).
  - Riesgo: Bajo. Dependencias: 8.3.
  - Verificación: cada hallazgo con evidencia y clasificación; si es un defecto de funcionalidad, queda como crítico y bloquea la aprobación del módulo.
  - _Requisitos: 1.4, 16.5_

- [ ] 8.5 Elementos que aparentan ser interactivos
  - Archivos: componentes y vistas señalados por la revisión; informe en `06-estandares-tablas-y-formularios.md` §5
  - Riesgo: Bajo. Dependencias: 8.2.
  - Verificación: lista de elementos con `cursor-pointer`, hover o subrayado sin acción, y de elementos interactivos sin señal; 0 pendientes.
  - _Requisitos: 9.6_

- [ ] 8.6 Puerta de la fase de estados
  - Archivos: `08`, `09`, `evidencias/despues/`
  - Riesgo: Bajo. Dependencias: 8.1 a 8.5.
  - Verificación: matriz de estados de `06` §5 sin «no evaluado» sin motivo; puerta de calidad completa.
  - _Requisitos: 9.1, 13.2_

### Fase 9. Accesibilidad y rendimiento (ola 7)

- [ ] 9.1 axe-core completo y de diálogos
  - Archivos: `herramientas/ejecutor-auditoria-visual.mjs`, `herramientas/resumir-auditoria-visual.mjs`, `herramientas/resultados-auditoria-visual.md` (corrida «después»)
  - Cambio: repetir las 220 pantallas (173 en claro, 47 en oscuro) y los 54 diálogos con el mismo ejecutor.
  - Riesgo: Bajo. Dependencias: 8.6.
  - Verificación: 0 violaciones críticas y 0 serias; 0 nodos de `aria-valid-attr-value`, `label-content-name-mismatch`, `target-size`, `region` y `color-contrast`.
  - _Requisitos: 11.1, 11.2, 11.4_

- [ ] 9.2 Revisión manual con lector de pantalla
  - Archivos: informe en `herramientas/resultados-flujos-lighthouse-trazas.md`
  - Cambio: recorrer con lector de pantalla los 4 flujos de 8.2 y los diálogos de confirmación; registrar nombres, roles y estados anunciados.
  - Riesgo: Bajo. Dependencias: 9.1.
  - Verificación: tabla por flujo con resultado; los defectos entran como hallazgos; si no hay lector disponible, se declara «no evaluado» y no se asigna calificación.
  - _Requisitos: 1.2, 11.5_

- [ ] 9.3 Lighthouse y trazas «después»
  - Archivos: `herramientas/lighthouse-produccion.mjs`, `herramientas/trazas-rendimiento.mjs`, `evidencias/despues/lighthouse/`
  - Cambio: 3 corridas por pantalla en las 8 pantallas con la compilación de producción; trazas de Chrome.
  - Riesgo: Bajo. Dependencias: 9.1.
  - Verificación: rendimiento ≥ 96 y accesibilidad, buenas prácticas y SEO en 100 en las 7 pantallas conformes; Capacidad ≥ 90; 0 tareas > 50 ms.
  - _Requisitos: 12.1, 12.2, 12.5_

- [ ] 9.4 Peticiones duplicadas del shell en producción (H-016)
  - Archivos: informe en `herramientas/resultados-estaticos.md`
  - Cambio: medir en la compilación de producción; si persisten, proponer compartir resultados (por ejemplo `listProcesses` en 14 carpetas) sin librería nueva, y registrar la propuesta para la ola 8.
  - Riesgo: Bajo. Dependencias: 9.3.
  - Verificación: cifra de peticiones duplicadas con comando y fecha; decisión registrada.
  - _Requisitos: 12.4_

### Fase 10. Pruebas funcionales (ola 7)

- [ ] 10.1 Suite completa
  - Archivos: ninguno (solo ejecución)
  - Riesgo: Bajo. Dependencias: 9.4.
  - Verificación: `npm run typecheck`, `npm run build`, lint de la web, `npm run test:unit`, `npm run test:scripts`, `npm run test:e2e` (60 specs más las nuevas) y `npm run check:encoding` pasan sin omitir ninguna prueba.
  - _Requisitos: 14.1, 14.5_

- [ ] 10.2 Flujo por roles y matriz de permisos
  - Archivos: `herramientas/flujos-por-rol.mjs`, `herramientas/permisos-por-pantalla.mjs`, `flujos/flujos.json` («después»)
  - Riesgo: Bajo. Dependencias: 10.1.
  - Verificación: 23 de 23 pasos; 30 × 4 rutas con el mismo resultado de la línea base; 11 de 12 acciones prohibidas rechazadas (12 de 12 solo si D-01 se aprobó y aplicó).
  - _Requisitos: 14.2, 14.3_

- [ ] 10.3 Resoluciones y zoom
  - Archivos: `herramientas/ejecutor-auditoria-visual.mjs`, `resultados-auditoria-visual.md`
  - Cambio: repetir las 598 mediciones (1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440, móvil, tableta, zoom 80, 100, 125 y 150 %, claro y oscuro).
  - Riesgo: Bajo. Dependencias: 10.1.
  - Verificación: 0 desbordamientos; ningún diálogo sobresale a 1280×720; 0 errores de consola nuevos.
  - _Requisitos: 10.1 a 10.3_

### Fase 11. Pruebas de regresión visual (ola 7)

- [ ] 11.1 Comparación completa antes y después
  - Archivos: `e2e/visual/`, `evidencias/despues/auditoria-visual/`, `evidencias/despues/INDICE.md`
  - Cambio: ejecutar las 90 capturas del proyecto `visual` y las 24 nocturnas; revisar cada diferencia y clasificarla como intencionada o regresión.
  - Riesgo: Medio. Dependencias: 10.3.
  - Verificación: 0 regresiones sin explicar; líneas base actualizadas solo con PR revisado; sin D-10, comparación manual de las mismas pantallas con el ejecutor, declarada como limitación.
  - _Requisitos: 15.1, 15.5, 15.6_

- [ ] 11.2 Temas y roles
  - Archivos: `evidencias/despues/auditoria-visual/{principales,oscuro,roles}/`
  - Riesgo: Bajo. Dependencias: 11.1.
  - Verificación: las pantallas con jefe, líder, integrante y administrador en claro y oscuro tienen su captura «después» y su comparación.
  - _Requisitos: 17.3_

### Fase 12. Revisión integral final (ola 7)

- [ ] 12.1 Recalcular la matriz de calificaciones con evidencia «después»
  - Archivos: `docs/gibo-frontend-optimization/09-matriz-de-calificaciones-finales.md` (nuevo), `modulos/*.md`
  - Cambio: aplicar la regla (base más deducciones) a los 22 módulos con evidencia citada; sin ajustes manuales.
  - Riesgo: Bajo. Dependencias: 11.2.
  - Verificación: cada nota enlaza una captura revisada, una medición o una prueba; veredicto «no aprobado» con cualquier crítico abierto; módulos bajo 95 con su causa documentada.
  - _Requisitos: 16.1 a 16.5_

- [ ] 12.2 Verificar los criterios de aceptación final (sección 19)
  - Archivos: `docs/gibo-frontend-optimization/12-verificacion-final.md` (nuevo)
  - Cambio: una fila por criterio del Requisito 20.1 con su evidencia, o con el motivo del incumplimiento.
  - Riesgo: Bajo. Dependencias: 12.1.
  - Verificación: 13 criterios con evidencia enlazada; `npm run check:encoding` pasa.
  - _Requisitos: 20.1_

- [ ] 12.3 Informe ejecutivo final
  - Archivos: `docs/gibo-frontend-optimization/13-informe-ejecutivo-final.md` (nuevo), `docs/aplicacion/frontend-pantallas.md` y `changelog.json`
  - Cambio: resumen de lo medido, lo estimado y lo no evaluado; promedio inicial 88,9 frente al final; hallazgos cerrados y abiertos; decisiones respondidas y pendientes; bloqueos y limitaciones.
  - Riesgo: Bajo. Dependencias: 12.2.
  - Verificación: ninguna aprobación sin evidencia; las cifras coinciden con 09 final y 08.
  - _Requisitos: 17.1, 20.2_

- [ ] 12.4 Cierre de la entrega
  - Archivos: ninguno (revisión)
  - Riesgo: Bajo. Dependencias: 12.3.
  - Verificación: árbol de trabajo limpio; PR listos para que el responsable los integre; ningún cambio en `apps/api`, `apps/mcp` ni `packages/` salvo D-01 aprobada; ningún secreto en Git.
  - _Requisitos: 2.1, 2.6_

## Anexo A. Fuera de las olas visuales (requieren autorización; no entran en los PR visuales)

- [x] A.1 H-002: restringir `POST /users` al jefe (decisión de seguridad)
  - Hecho en la ola 0 (D-01) en un commit aislado: `@Roles(JEFE_AREA)` en el método, prueba Jest de metadatos, contrato sin diferencias, MCP sin cambios. En la API aislada: líder 403, administrador 403, jefe 201 (usuario de prueba borrado). No se limpió nada en producción.
  - Archivos (solo si D-01 se aprueba): `apps/api/src/modules/user/user.controller.ts` (`@Roles(RoleCode.JEFE_AREA)`), prueba Jest del controlador, `apps/api/openapi/openapi.json`, `packages/api-client/src/generated/`, catálogo de `apps/mcp/src/tools/specs/` si afecta, `docs/aplicacion/modulos-backend.md`, `autenticacion-autorizacion.md` y `changelog.json`
  - Riesgo: Medio (permisos). Dependencias: **D-01**.
  - Verificación: `npm run test:unit`, `npm run contracts:generate` sin diferencias pendientes, `npm run test:mcp`; el líder recibe 403 y el jefe 201; limpiar los 4 usuarios `auditoria.l.*` del entorno aislado.
  - Sigue la regla `55-sincronia-api-mcp-docs.md`.

- [ ] A.2 Ola 8: arquitectura frontend (D-13; después de la aprobación visual; no puntúa en la rúbrica)
  - A.2.1 Dividir una vista de más de 1000 líneas por PR (H-039: Triage, Planificación, Capacidad, Reuniones, Activos). Verificación: specs de la vista y captura sin diferencia.
  - A.2.2 Unificar `ChatThread`, `Composer` y `ConversationList` de `assistant/` y `chat/` solo si el costo se justifica (H-040). Verificación: flujos 21 y 22.
  - A.2.3 Compartir resultados de `listProcesses` y datos del shell con `useResource` si 9.4 lo justifica (H-041). Sin SWR ni React Query sin medición.
  - A.2.4 Retirar `ui/separator.tsx` y `@radix-ui/react-separator` si Knip lo confirma (H-042; D-10). Verificación: `npm run build` y búsqueda sin usos.
  - Riesgo: Alto. Un tema por PR.

- [ ] A.3 Corregir las cifras del menú en `docs/aplicacion` (H-043)
  - Archivos: `docs/aplicacion/frontend-pantallas.md`. Va con el PR de 3.5 si D-14 está aprobada.
