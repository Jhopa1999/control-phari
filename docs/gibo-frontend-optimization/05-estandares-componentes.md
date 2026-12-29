# 05. Estándares de componentes compartidos

Fase 4 del encargo (sección 7, «Componentes»). Fija cómo debe verse y comportarse cada componente compartido, qué parte ya cumple y qué falta. Los tokens están en [04](04-sistema-de-diseno.md); tablas y formularios, con más detalle, en [06](06-estandares-tablas-y-formularios.md); la estructura de página, en [07](07-estructura-global.md). No modifica código.

Fuentes verificadas: archivos de `apps/web/src/components/` y `components/ui/` (se citan por nombre), `resultados-estaticos.md` y la matriz [08](08-matriz-de-hallazgos.md).

## 1. Reglas comunes a todos los componentes

1. **Un componente, un lugar.** Si dos archivos distintos necesitan lo mismo, vive en `components/` y se importa. Duplicados detectados hoy: `ChatThread`, `Composer`, `ConversationList` (en `assistant/` y `chat/`), `CodeCell` (2), `ProgressBar` (2), `ProgressCell` (2), `GroupHeading` (3), `RequirementRow` (2), `DueBadge`, `Avatar`, `Field`, `Safe`, `Form`.
2. **Variantes con `cva`.** Tamaños y tonos se declaran en el componente; las vistas no añaden clases de altura, radio o sombra.
3. **Solo tokens semánticos.** Sin paleta cruda, sin HEX, sin `bg-black`/`bg-white`.
4. **Estados mínimos.** Todo componente interactivo define: reposo, hover, foco visible (`outline-2` con `--ring`), activo o seleccionado, `disabled` o `aria-disabled`, cargando (`aria-busy`) y error cuando aplique.
5. **Nunca solo color.** Estado, prioridad, selección y error llevan texto, icono o forma además del tono.
6. **Objetivos de puntero.** Escritorio: tres alturas (32, 36, 40 px). Táctil (`pointer-coarse`) o móvil: mínimo 40 a 44 px.
7. **Acciones no disponibles.** Un botón que no se puede usar por una regla de negocio es `unavailable` (`aria-disabled`, enfocable, con motivo en `DisabledReason`). `disabled` se reserva para carga y bloqueo técnico. No se cambia esa mecánica.
8. **Movimiento.** `motion-reduce:` en todo `animate-*` y `transition-*` decorativo (hoy 50 `motion-reduce:` frente a 27 animaciones; se revisan las que quedan sin él).
9. **Texto en español con tildes**, sin cadenas técnicas del API a la vista (H-003 muestra un 403 en bruto).

## 2. Catálogo de componentes

Estado: **Conforme** (cumple el estándar), **Ajuste** (cumple parcialmente; se indica qué) o **Falta** (no existe como componente compartido).

### 2.1 Acciones

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Botón | `ui/button.tsx` | Variantes `default`, `secondary`, `outline`, `ghost`, `ghost-destructive`, `destructive`, `link`, `sidebar`. Tamaños `sm` 32, `default` 36, `lg` 40, `icon` 36, `icon-sm` 32. Una acción primaria (`default`) por vista o diálogo; `loading` y `unavailable` ya existen | Conforme. Corregir uso: jerarquía de acciones de fila (H-020, BL-029): afirmativa `default` o `sm`, negativa `outline`, el resto en menú «…». `destructive` solo dentro de confirmaciones |
| Acciones de fila | `row-actions.tsx` | Una acción principal con etiqueta y el resto en «Más acciones»; icono con `aria-label` y tooltip; siempre visibles | Aplicado en Activos, Maestras, Áreas, Procesos y Equipo (H-021, ola 3a): una acción principal en línea y las acciones de estado en «Más acciones» con `placement: 'menu'`; excepción: una acción destructiva única de la tabla (p. ej. «Revocar») queda visible. El defecto de `splitActions` (2 en línea) sigue vigente en el resto de las vistas hasta la ola 4 |
| Enlace | `ui/button.tsx` (`link`), `next/link` | `text-link`, subrayado al hover, nunca `text-primary` | Conforme (0 usos de `text-primary` como texto) |
| Barra de acciones de formulario | `form-sections.tsx` (`FormActionBar`) | Fija al pie, estado «cambios sin guardar» a la izquierda, secundaria y primaria a la derecha | Conforme como componente; faltaba usarla en Triage y Priorización (H-017) |

### 2.2 Entrada de datos

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Campo (etiqueta, ayuda, error) | `field.tsx` | Etiqueta encima, ayuda `text-meta` de una línea, error con icono bajo el campo, `aria-describedby`, `aria-invalid`; obligatorio con asterisco `aria-hidden` y `aria-required` | Ajuste: existe también un `Field` local en `ficha-activo-view`; unificar |
| Input, Textarea | `ui/input.tsx`, `ui/textarea.tsx` | Altura 36 px, `rounded-md`, borde `--input` (3:1), foco 2 px, `aria-invalid:border-danger`, solo lectura `bg-muted/60` | Conforme |
| Selector | `ui/select.tsx`, `searchable-select.tsx` | Mismo alto y borde que el Input; lista `shadow-pop`, ancho máximo `min(40rem, disponible)`; con más de 10 opciones, `SearchableSelect` | Ajuste: `shadow-md` por `shadow-pop` |
| Selección múltiple de filtro | `multi-select-filter.tsx` | O dentro del filtro, Y entre filtros; contador de seleccionados | Conforme |
| Casilla, interruptor, radio | `ui/checkbox.tsx`, `ui/switch.tsx`, `radio-cards.tsx`, `segmented-radio.tsx` | Área clicable mínima de 24 px en escritorio, etiqueta clicable, `has-[:focus-visible]` en tarjetas de opción | Conforme. `radio-cards` y `segmented-radio` concentran 14 valores arbitrarios; tokenizar anchos |
| Periodo y fecha | `period-fieldset.tsx`, `input[type=date]` | Formato de salida único con las utilidades de `lib/format.ts` | Ajuste: revisar que ninguna vista formatee fechas por su cuenta |
| Buscador | `list-search-bar.tsx`, `Toolbar` + `SearchInput`, `global-code-search.tsx` | Un solo patrón: `Toolbar` con búsqueda primero, 256 px (`xl:w-72`), `Label` accesible. `Ctrl/⌘+K` para el buscador global | Ajuste: `ListSearchBar` solo en 2 archivos y varias vistas usan campos propios |
| Filtros | `toolbar.tsx`, `FilterField`, `MultiSelectFilter` | Hasta 4 filtros visibles con etiqueta dentro del campo; el resto en «Más filtros» con contador; «Limpiar filtros» solo con filtros activos; `ResultCount` a la derecha | Conforme como patrón; falta adopción (H-030 Maestras, H-026 Controles) |

### 2.3 Presentación de datos

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Tabla | `ui/table.tsx`, `data-table.tsx` | Ver [06 §2](06-estandares-tablas-y-formularios.md) | Ajuste: 19 vistas con `ui/table` directo (H-037) |
| Lista móvil | `data-card-list.tsx` | Bajo 768 px la tabla pasa a tarjetas con pie de acciones de 44 px | Conforme |
| Tarjeta | `ui/card.tsx` | `rounded-xl border bg-card shadow-card`; sin tarjetas dentro de tarjetas salvo `rounded-lg` con fondo `surface-subtle` y sin sombra | Conforme |
| Indicador (KPI) | `stat-tile.tsx` | `StatStrip` más `StatTile` de 64 px; valor 0 atenuado; tile enlace o interruptor con nombre accesible que empieza por la etiqueta visible | Ajuste: nombres accesibles que no contienen el texto visible (H-005, 22 nodos en Mi trabajo); la corrección es de texto |
| Badge de estado y prioridad | `status-badge.tsx`, `ui/badge.tsx` | `h-5`, fondo `*-subtle`, texto del tono, etiqueta e icono; P1 a P4 y estados siempre con badge | Conforme |
| Chip de código | `id-chip.tsx` | `font-mono`, copiable, contraste ≥ 4,5:1, forma corta o completa según contexto | Conforme |
| Referencia a entidad | `reference-cell.tsx`, `due-badge.tsx` | Una sola implementación de `DueBadge` | Revisado en la ola 3b: el local de Portafolio usa otro enum (`VENCIDO`, `PROXIMO_A_VENCER`, `EN_TIEMPO`), otro texto («Vencido hace N días») y no lleva icono. Sustituirlo cambia texto e icono, así que se renombra a `PortfolioDueBadge` y la unificación se decide en la ola 4 |
| Avatar | `avatar.tsx` | Tamaños 24, 32 y 40 px; iniciales en `text-link` sobre `primary-subtle`; `aria-hidden` si el nombre está al lado, `aria-label` si va solo | Hecho en la ola 3b: `size` `sm` (24), `md` (32) y `lg` (40); `labelled` da `role="img"` y `aria-label`. El menú de usuario usa 32 y 40 px. El panel de compromisos pasa de 28 a 24 px (persona en celda de tabla, 06 §2.3) |
| Lista descriptiva | `description-list.tsx` | Etiqueta `text-meta` arriba o a la izquierda, valor `text-sm`; columnas de 2 en `lg` | Conforme |
| Progreso | `utilization-bar.tsx`, `task-progress.tsx`, `ProgressBar` local (2), `ProgressCell` local (2) | Una sola barra: altura 8 px, `role="progressbar"` con `aria-valuenow` y valor numérico al lado; tono semántico más texto | Hecho en la ola 3b: `progress-bar.tsx` exporta `ProgressBar` (bloque a todo el ancho, relleno `success`, Documentos de cierre) y `ProgressCell` (80 px con valor al lado, relleno `primary`, Ejecución y Portafolio). Se conserva el texto de cada vista («n %» y «n%»). El `ProgressCell` de Mi trabajo no es una barra (envuelve el control editable `TaskProgressControl`) y se queda. No animan, no necesitan `motion-reduce` |
| Gráficos | barras propias | Ver [04 §3.2](04-sistema-de-diseno.md): unidad, periodo y denominador; no solo color | Falta como componente. No se crea uno nuevo hasta definir D-09 |
| Calendario | grilla mensual de Actividades recurrentes, matriz semanal de Capacidad | Celda mínima de 32 px, cabecera con día y fecha, hoy marcado con texto e indicador, semántica de rejilla coherente (`role="grid"` solo si hay navegación por flechas; si no, tabla) | Ajuste: Capacidad (H-024) revisa `role=grid` o `table` y reserva altura (H-008) |
| Cronograma (Gantt) | No existe | No se crea: es una función nueva (sección 9 del encargo: no crear funcionalidades sin autorización) | Fuera de alcance |

### 2.4 Navegación

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Menú lateral | `app-sidebar.tsx`, `mobile-nav.tsx` | Ver [07 §2](07-estructura-global.md) | Ajuste (H-010) |
| Barra superior | `app-shell.tsx`, `workspace-crumbs.tsx`, `header-app-switcher.tsx`, `notification-bell.tsx`, `user-menu.tsx`, `theme-toggle.tsx` | Ver [07 §3](07-estructura-global.md) | Ajuste (H-007, H-032) |
| Migas | `page-header.tsx` | Solo en detalle, una línea `text-meta`, solo ancestros; la página actual es el `h1` | Conforme |
| Pestañas | `ui/tabs.tsx` | Alto 36 px, subrayado de 2 px, `aria-controls` solo si el panel existe en el DOM | Ajuste: H-001 (crítico). Montar el panel inactivo con `forceMount` y ocultarlo, o no emitir `aria-controls` |
| Paginación | `data-table.tsx` (`DataTablePagination`), `list-pager.tsx`, `server-list.tsx` | Dentro de la tarjeta, al pie; 25 por página, opciones 50 y 100; rango y total «1 a 25 de 143»; oculta si hay una sola página | Regla escrita en la ola 3b: `DataTablePagination` va al pie de toda tabla o lista a ancho completo. `ListPager` se usa solo en la columna compacta de 320 px de las listas maestro-detalle. Cada uno atiende a un contexto distinto y no se fusionan, porque fusionarlos cambia el comportamiento |
| Menú desplegable | `ui/dropdown-menu.tsx` | Ítem de 32 px, `rounded-sm`, `shadow-pop`, atajos alineados a la derecha | Ajuste: `shadow-md` a `shadow-pop` |
| Cambio de aplicación | `app-switcher.tsx`, `header-app-switcher.tsx` | Botón-icono en la barra superior | Conforme |

### 2.5 Superposiciones

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Diálogo | `ui/dialog.tsx` | Cinco anchos (440, 560, 720, 960); `rounded-xl`; `DialogHeader`, `DialogBody` que se desplaza y `DialogFooter` con filete; velo `bg-overlay`; un diálogo no abre otro | Ajuste: velo a token, `shadow-modal` |
| Confirmación | `confirm-dialog.tsx`, `reason-dialog.tsx` | Ancho `sm`, foco en «Cancelar» si es destructiva, texto que nombra el objeto afectado y la consecuencia | Conforme (62 usos) |
| Panel lateral | `ui/sheet.tsx` | Ancho 288 px en menú móvil; para detalle, 360 a 480 px; `shadow-modal`; Esc cierra | Ajuste: velo y sombra |
| Tooltip | `ui/tooltip.tsx` | Solo texto breve y no interactivo; `max-w-xs`; nunca el único lugar de una información necesaria | Ajuste: `shadow-md` a `shadow-pop` |
| Notificación temporal | `ui/sonner.tsx` | Éxito y error con tono, texto de una línea, 4 a 6 s; los errores no se pierden (si falla una acción crítica, se muestra también en la vista) | Conforme |
| Campana de notificaciones | `notification-bell.tsx` | Contador con texto accesible; lista con código de la entidad | Conforme |

### 2.6 Retroalimentación y estados

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Alerta en línea | `inline-notice.tsx` | Tono semántico, icono y texto, `role="status"` o `alert` según urgencia | Conforme |
| Estado vacío | `empty-state.tsx` | `default` ≤ 160 px (sin acción) o 200 px (con acción), `compact` ≈ 112 px, `inline` ≈ 48 px; frase que explica qué pasa y una línea de cómo empezar; sin repetir la acción de la cabecera | Ajuste: pantallas con poca ocupación (H-012, H-022) |
| Estado de error | `error-state.tsx` | Distingue 403, 404 y red; botón «Reintentar»; mismo contenedor y alto que el vacío | Ajuste: Mi trabajo con administrador muestra el 403 de la API (H-003) |
| Sin acceso | `no-access-notice.tsx`, `module-gate.tsx`, `route-guard.tsx` | Mensaje «No tienes acceso a esta pantalla» con el motivo y un enlace a inicio | Ajuste: aplicarlo en las siete pantallas de H-004 (requiere D-02) |
| Skeleton | `ui/skeleton.tsx`, `table-skeleton.tsx`, `page-fallback.tsx` | Mismo alto que el contenido final, `motion-reduce:animate-none` | Conforme. Reservar altura en Capacidad, Mi trabajo y Planificación (H-008, H-009) |
| Motivo de bloqueo | `blocked-reason.tsx`, `disabled-reason.tsx` | Una línea al lado o debajo del botón no disponible | Conforme |

### 2.7 Estructura

| Componente | Archivo | Estándar | Estado y trabajo |
| --- | --- | --- | --- |
| Raíz de página | `page-layout.tsx` | Tres anchos (`fluid`, `form`, `reading`) como tokens `max-w-*` | Ajuste: pasar los valores arbitrarios a tokens |
| Cabecera de página | `page-header.tsx` | Ver [07 §4](07-estructura-global.md) | Conforme |
| Sección | `section.tsx` | `h2` de 16 px, disclosure opcional con `aria-expanded` y conteo en el título | Conforme |
| Maestro-detalle | `master-detail.tsx` | Lista 320, 340 y 380 px según `lg`, `xl`, `2xl`; primera pendiente preseleccionada | Ajuste: 8 valores arbitrarios; Triage y Priorización lo aplican solo en parte (H-018) |

## 3. Componentes que se crean o se retiran

| Acción | Componente | Motivo | Hallazgo |
| --- | --- | --- | --- |
| Crear (hecho, ola 3b) | `components/avatar.tsx` | Dos copias locales y sin tamaños definidos | I-04 |
| Crear (hecho, ola 3b) | `components/progress-bar.tsx` | Dos `ProgressBar` y un `ProgressCell` equivalentes | I-04 |
| Mover (hecho, ola 3b) | `CodeCell` (`code-cell.tsx`), `GroupHeading` (`group-heading.tsx`) | Repetidos entre vistas. El `GroupHeading` de `global-code-search.tsx` lleva `id` y otro marcado, así que se queda local | I-04 |
| Pendiente (ola 5) | `RequirementRow` | Las dos copias (`submit-review-dialog.tsx` y `requirements-panel.tsx`) tienen marcado, iconos y datos distintos: no son equivalentes | I-04 |
| Pendiente (ola 4) | `Field` local de `ficha-activo-view.tsx` | Es un par `dt/dd` de resumen y no el campo de formulario de `field.tsx`; se renombra a `SummaryField`. Su destino natural es `description-list.tsx` | I-04 |
| No se fusionan | `ListPager` y `DataTablePagination` | Contextos distintos; regla de uso escrita en §2.4 | I-05 |
| Fusionar con cuidado | `ChatThread`, `Composer`, `ConversationList` de `assistant/` y `chat/` | Duplicados (H-040); solo si el costo se justifica | H-040 |
| Retirar | `ui/separator.tsx` y `@radix-ui/react-separator` | Sin uso según Knip; hay que confirmar que no lo usa `radio-cards` ni nada generado | H-042 |

## 4. Cuestionamiento de cada decisión (sección 20 del encargo)

| Decisión | Ubicación y alineación | Necesaria y comprensible | Tamaño | Consistente | Facilita el trabajo; alternativa descartada |
| --- | --- | --- | --- | --- | --- |
| Una acción primaria por vista | A la derecha de la cabecera y al final del pie del diálogo | Sí: evita competir | 36 px | Igual en Solicitudes, Aprobaciones y diálogos | Dos botones rellenos: se descarta, el usuario duda cuál es el camino |
| Acciones de fila: principal + «…» | Última columna, alineada a la derecha | Sí: hoy cada módulo decide | 32 px (`icon-sm`) | Hoy unas filas tienen 3 botones y otras ninguno | Mostrar siempre todos los botones: se descarta, ensancha la tabla y no escala |
| Avatar compartido | Junto al nombre | Solo si hay una persona que mostrar; no decorativo | 24, 32, 40 | Dos copias distintas hoy | Foto de perfil: se descarta, no hay carga de imágenes de perfil en el alcance |
| Barra de progreso única | En la columna de avance o bajo el título | Sí, con valor numérico | 8 px | Hoy dos implementaciones | Solo porcentaje: se descarta cuando el contexto exige ver la proporción |
| Tooltip como complemento | Sobre el icono | Sí, sin ser fuente única | `max-w-xs` | Mismo componente | Texto largo en el tooltip: se descarta, no es accesible por teclado de forma fiable |
| Panel lateral para detalle | A la derecha, 360 a 480 px | Sí, cuando el usuario no debe perder la lista | Ancho fijo | Mismo patrón en Triage y Priorización (H-018) | Diálogo: se descarta, tapa la lista que el usuario consulta |
| Estado vacío sin botón duplicado | Centrado en la tarjeta | Sí: explica qué pasa | ≤ 160 px | Hoy 225 px en Bitácora y Reporte semanal | Mantener el botón en ambos sitios: se descarta, información repetida |
| `unavailable` en lugar de `disabled` | n/a | Sí: el usuario ve el motivo | n/a | Ya implementado | Ocultar el botón: se descarta, el usuario no sabe que existe |

## 5. Mejora incremental frente a rediseño

| Incremental | Exigiría rediseño |
| --- | --- |
| Sustituir sombras y velo por tokens | Un componente de gráficos (D-09 y librería) |
| Unificar Avatar, ProgressBar, DueBadge, Field | Cronograma (Gantt) |
| Corregir `aria-controls` de Tabs (H-001) | Cambiar el patrón de selección de solicitud en Controles (H-026) a una lista con paginación |
| Aplicar `RowActions` a cinco vistas | Unificar los componentes del asistente y del chat si cambian de comportamiento |

## 6. Qué pide autorización

- Bloquear rutas fuera del menú del administrador (`NoAccessNotice`): D-02.
- Paleta de series para gráficos: D-09.
- Retirar `ui/separator.tsx` y la dependencia: es un cambio de `package.json` (D-10).
- Unificar `assistant/` y `chat/`: D-13.
