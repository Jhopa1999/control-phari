# 06. Estándares de tablas y formularios

Fases 6, 7 y 8 del encargo (secciones 10, 11 y 12). Especifica cómo debe ser toda tabla y todo formulario de GIBO, la matriz de estados y el orden para llevar las vistas actuales al estándar. Parte de lo ya implementado (`ui/table.tsx`, `data-table.tsx`, `toolbar.tsx`, `form-sections.tsx`, `field.tsx`) y de `docs/design/design-system-desktop.md` §3 y §7. Tokens en [04](04-sistema-de-diseno.md), componentes en [05](05-estandares-componentes.md). No modifica código.

**Restricción que gobierna este documento.** Se cambia la presentación. No se cambian validaciones, reglas de negocio, permisos ni contratos de API (sección 18 del encargo). Donde una mejora tocaría alguno de ellos, se dice y se remite a [11](11-decisiones-abiertas.md).

## 1. Estado actual (verificado)

| Medida | Valor | Fuente |
| --- | --- | --- |
| Vistas con `DataTable` / `ui/table` directo | 22 archivos / 21 archivos (19 vistas) | `resultados-estaticos.md` §5 |
| Densidades | `compact` 32, `default` 40, `twoline` 52; cabecera de 36 | `ui/table.tsx` |
| Cabecera fija | Con `scrollLabel`: `max-h-[calc(100dvh-15rem)]` | `ui/table.tsx` |
| Paginación | 25 por página, opciones 50 y 100 | `data-table.tsx` |
| Móvil | Bajo 768 px las tablas pasan a tarjetas (`DataCardList`) | `data-card-list.tsx` |
| Desbordamiento horizontal | 0 de 598 mediciones | 03 §2 |
| Formularios | `Field`, `FormSectionsLayout`, `FormCard`, `FormActionBar`, `DialogBody` | `form-sections.tsx` |
| Diálogos | 45 archivos `*-dialog.tsx`; 62 usos de `ConfirmDialog`/`ReasonDialog` | `resultados-estaticos.md` §9 |
| Formularios largos | Acta de reunión: 33 campos (H-045); Triage y Priorización: unos 2000 px en una columna (H-018) | 08 |
| Filas visibles | Sin dato medido con 25 filas a 1366×768; el diseño calcula 12 (estándar) | 04 §6.2 |

## 2. Estándar de tabla

### 2.1 Cuándo una tabla es una tabla

- Una tabla muestra registros del mismo tipo con atributos comparables. Si cada elemento tiene un contenido distinto (cuerpos de texto, formularios), es lista o tarjeta.
- Una tabla con una a dos columnas útiles es una lista (`SelectableList` o `description-list`). No ocupa el ancho completo por llenar espacio (sección 10 del encargo).
- Una tabla con más de 8 columnas usa prioridades de columna (§2.4); nunca se oculta una columna que sea la única fuente de un dato de decisión.

### 2.2 Anatomía

De arriba abajo, siempre en la misma tarjeta (`overflow-hidden rounded-xl border bg-card shadow-card`):

1. **Barra de herramientas** (`Toolbar`): búsqueda, hasta 4 filtros, «Más filtros», `ResultCount`, «Limpiar filtros», acciones secundarias (exportar). En selección de filas la reemplaza la barra de lote.
2. **Cabecera de columnas** (36 px, fija en tablas que pueden crecer).
3. **Cuerpo**: filas de la densidad elegida.
4. **Pie**: paginación (`DataTablePagination`) con rango y total, cuando hay más de una página o más de 25 filas posibles.

Estados vacío, error y carga viven dentro de la misma tarjeta, sin cambiar de contenedor.

### 2.3 Columnas, alineación y formato

| Tipo de dato | Alineación | Formato | Ancho |
| --- | --- | --- | --- |
| Identificador (`IdChip`) | Izquierda, primera columna o delante del título | `PRY-0012-T07`, forma corta si el proyecto está a la vista | Ancho del chip |
| Título | Izquierda, `CellTitle` (una línea; segunda línea `meta` solo en `twoline`) | Truncado con `title` con el texto completo | `min-w-56`, `max-w-md` |
| Estado y prioridad | Izquierda | `StatusBadge` / `PriorityBadge` con etiqueta e icono | Contenido |
| Persona | Izquierda | Avatar de 24 px + nombre; sin correo salvo en Equipo | `max-w-56` |
| Fecha | Izquierda | Formato único de `lib/format.ts`; relativa («vence en 2 d») solo como complemento y nunca como único dato | 8 a 10 caracteres |
| Número, horas, porcentaje | **Derecha** | `tabular-nums`; unidad en la cabecera o junto al valor; mismo número de decimales por columna | Contenido |
| Texto largo (descripción, motivo) | Izquierda | `line-clamp-2` en `twoline`; el resto en el detalle | `max-w-md` |
| Acciones | Derecha, última | `RowActions`: principal con etiqueta y el resto en «…» | Ancho del botón |

Reglas:

- La alineación de la cabecera sigue a la de la columna (número a la derecha, texto a la izquierda).
- Un valor vacío se muestra con guion largo «—» y `aria-label` «sin dato» cuando el contexto lo exige; nunca celda en blanco.
- Los textos extensos nunca ensanchan la tabla: truncado con `title` o `line-clamp`, y el contenido completo se ve en el detalle.
- Las fechas y números usan un único formateador por tipo. Una vista que formatea por su cuenta se migra (verificar con búsqueda de `toLocaleDateString` y `Intl.` en `app/`).

### 2.4 Columnas por prioridad

Contenedor con `@container` (ya está en `ui/table.tsx`).

| Prioridad | Visible desde | Ejemplos |
| --- | --- | --- |
| P1 identidad, estado, acción | siempre | Código, título, estado, acciones |
| P2 | contenedor ≥ 896 px (`@4xl`) | Proceso, responsable, fecha |
| P3 | contenedor ≥ 1200 px | Activo, creado por, registro |

### 2.5 Densidad y filas

| Densidad | Fila | Cuándo |
| --- | --- | --- |
| `compact` | 32 px | Una línea por celda: auditoría, maestras, catálogos |
| `default` | 40 px | Valor por defecto: una línea con badge o chip |
| `twoline` | 52 px | Título con segunda línea: solicitudes, documentos, portafolio, aprobaciones |

Hover `bg-muted/40`, seleccionada `bg-primary-subtle` más casilla marcada, sin cebra. Si un contenido no cabe en 52 px, se mueve una parte a otra columna.

### 2.6 Ordenamiento

- Solo las columnas ordenables llevan botón (`SortableTableHead`, 36 px) con icono de dirección y `aria-sort` en la columna activa.
- Un clic alterna ascendente, descendente y, si la vista lo soporta, sin orden. El orden por defecto se explica en `ResultCount` («ordenado por fecha, más reciente primero»).
- Orden estable: empates por código.

### 2.7 Búsqueda y filtros

- La búsqueda va primero, con etiqueta accesible (`Label` visible o `sr-only`). La excepción de etiqueta oculta está justificada en `design-system-desktop.md` §6 y se revisa con axe.
- Filtros con etiqueta dentro del campo, 36 px, en una fila desde `md`. El valor elegido se ve en el campo; los filtros del panel «Más filtros» muestran un contador.
- Los filtros se aplican al cambiar y nunca ensanchan el alcance de datos de la persona (regla de `RequestScopeService`: solo intersectan).
- «Limpiar filtros» solo aparece si hay filtros activos y deja el foco en la búsqueda.
- Un filtro que depende de un botón «Aplicar» (Maestras, H-030) pasa a aplicar al elegir, salvo que el costo de la consulta lo impida.
- Una nota larga sobre el alcance sale de la fila y va a un icono `Info` con tooltip o a un bloque plegable.

### 2.8 Paginación, volumen y virtualización

- Toda lista que pueda superar 25 filas se pagina. Las listas del servidor usan paginación del servidor; las cargadas completas, `useClientTable`.
- `DataTablePagination` va al pie de toda tabla o lista a ancho completo. `ListPager` se usa solo en la columna compacta de 320 px de las listas maestro-detalle. Cada componente atiende a un contexto distinto y no se fusionan, porque fusionarlos cambia el comportamiento (ola 3b).
- Altura de 44 px (`h-11`) sin prefijo: es una excepción táctil solo en las tarjetas móviles y su pie (`row-actions.tsx` pie y menú móvil, `data-card-list.tsx` orden y skeleton del pie, botón «Revocar» de la tarjeta de Equipo). Los botones de `ficha-view.tsx` y las opciones de `actividad-form-dialog.tsx` bajan a 36 y 32 px con `sm:`, así que también son táctiles. Los controles de `task-dialog.tsx` (fase) y el campo de `searchable-select.tsx` miden 44 px también en escritorio, lo que contradice la escala 32/36/40 de [04 §6.1](04-sistema-de-diseno.md). No se cambian en la ola 3 y quedan por decidir en la ola 5 (formularios).
- **Virtualización: no por ahora.** La paginación de 25 resuelve el volumen medido. Capacidad (8659 nodos DOM, H-008) es una matriz y no una tabla paginable; se trata con reserva de altura y con agrupación, no con virtualización.
- Criterio para reevaluarla: una página que renderice más de 200 filas, o un DOM de la vista por encima de 5000 nodos con datos de volumen real. Hoy no hay medición con miles de filas (03 §6); se hace antes de decidir.
- Encabezados fijos: ya implementados con `scrollLabel`. Columnas fijas: solo para tablas de más de 8 columnas con una columna de identidad (Capacidad, Portafolio); se evalúa por vista, no como regla general.

### 2.9 Acciones por registro y masivas

- Acción principal del registro: abrir el detalle desde el título (un clic).
- Acciones secundarias: `RowActions` (ver [05 §2.1](05-estandares-componentes.md)). Con una acción, botón `sm`; con dos o más, menú «Más acciones».
- Acciones destructivas por fila nunca son la acción visible principal; van en el menú y piden confirmación.
- Acciones masivas: **solo donde ya existen** (aprobar en lote en Aprobaciones). Barra de lote `rounded-lg bg-primary-subtle` con «N seleccionadas» (`role="status"`), acción y «Limpiar selección». No se crean acciones masivas nuevas (función nueva).

### 2.10 Estados de la tabla

| Estado | Presentación |
| --- | --- |
| Cargando | `TableSkeleton` con el número de filas de la densidad; sin saltos de altura |
| Sin datos | `EmptyState size="compact"`: frase, una línea de cómo empezar, sin repetir la acción de la cabecera |
| Sin resultados del filtro | `EmptyState size="inline"` con «Limpiar filtros» |
| Error | `ErrorState` con «Reintentar», distingue 403 de red |
| Recarga | Se mantiene la tabla con `opacity-60` y contador; no se vacía |
| Datos parciales | Aviso en línea sobre la tabla con qué falta; los datos presentes se muestran |
| Fila seleccionada | Fondo, casilla marcada y `aria-selected` |
| Sin permisos | `NoAccessNotice` en lugar de la tabla; la API no se llama (D-02) |

## 3. Cómo se llevan las 19 vistas al estándar

Orden por número de filas esperadas y riesgo (la ola 4 de [10](10-plan-de-implementacion.md) lo ejecuta en PR de 4 a 5 vistas). Cada vista de la lista se migra a `DataTable`, conserva sus columnas y su orden y se compara con la captura anterior.

| Grupo | Vistas (según `resultados-estaticos.md` §5) | Riesgo |
| --- | --- | --- |
| A, mayor volumen | Documentos (historial), Controles (validaciones), Capacidad (tablas), Panel (Inicio), Mi trabajo | Medio |
| B, administración | Áreas, Procesos, Documentos de cierre, Tokens, Agentes de IA (2) | Bajo |
| C, restantes | Actividades recurrentes (3), Indicadores, Ejecución de la ficha, Perfil, Compromisos de Reuniones | Bajo a medio |

Criterios de aceptación de cada vista migrada: columnas y datos iguales; nada nuevo oculto; densidad definida; paginación si puede superar 25 filas; filas visibles medidas a 1366×768 y 1440×900; axe sin violaciones nuevas; captura antes/después.

## 4. Estándar de formulario

### 4.1 Cuándo diálogo, panel o página

| Contexto | Contenedor |
| --- | --- |
| Confirmación o motivo de una línea | Diálogo `sm` (`ConfirmDialog`, `ReasonDialog`) |
| Alta o edición de 3 a 5 campos | Diálogo `md` |
| 6 a 10 campos | Diálogo `lg`, dos columnas desde `sm` |
| Formulario con más de 10 campos o varias secciones | Página (`PageLayout width="form"`) con `FormSectionsLayout` y `FormActionBar` |
| Ver o editar sin salir de la lista | Maestro-detalle |
| Editar rápidamente un campo | En línea, solo si ya existe en la vista |

Un diálogo no abre otro. Si hay dos pasos, son pasos del mismo diálogo o una página. El acta de reunión (33 campos en un diálogo, H-045) y el alta de solicitud (diálogo hoy; página propuesta en `design-system-desktop.md` §16) pasan a página o a secciones con navegación interna según D-11.

### 4.2 Anatomía de un formulario de página

1. `PageHeader` con título de la acción («Nueva solicitud») y, en detalle, migas.
2. Cuerpo con tarjetas de sección (`FormCard`, `rounded-xl border bg-card shadow-card p-4`), cada una con `h2` y su rejilla.
3. Rejilla de campos: `grid-cols-1 gap-x-6 gap-y-3 lg:grid-cols-2`; campos largos con `lg:col-span-2`. Máximo 2 columnas.
4. Navegación interna a la izquierda desde `xl` cuando hay más de 3 secciones.
5. `FormActionBar` fija al pie: estado a la izquierda («Cambios sin guardar»), «Cancelar» y la acción principal a la derecha.

### 4.3 Campo

| Elemento | Regla |
| --- | --- |
| Etiqueta | Encima del control, `text-sm font-medium`, en infinitivo o sustantivo claro («Responsable», no «Resp.»). No se usa el placeholder como etiqueta |
| Obligatorio | Asterisco `aria-hidden` y `aria-required`; leyenda «* obligatorio» una sola vez al inicio |
| Ayuda | Una línea `text-meta`; si es más larga, icono `Info` con tooltip; nunca un bloque de texto entre campos |
| Valor predeterminado | El que ya establece la regla de negocio; no se cambia. Cuando un campo tiene valor por defecto, se ve (no un placeholder gris que parece un valor) |
| Error | Bajo el campo, `text-meta text-danger` con icono; borde `danger`; `aria-invalid` y `aria-describedby`. Dice qué falla y cómo corregirlo («Indica una fecha posterior a hoy»), no «Valor inválido» |
| Longitud y formato | Se muestran contador o ejemplo cuando la regla ya existe en el servidor (por ejemplo, límite de caracteres) |

### 4.4 Agrupación y orden

- Orden natural del trabajo: identificar (qué), clasificar (de quién, con qué), planificar (cuándo), detallar (texto libre), adjuntos.
- Campos obligatorios primero dentro de cada sección; los opcionales después o en una sección «Opcional» plegada.
- Campos relacionados juntos (fecha de inicio y fin, rango; responsable y proceso).
- Lo opcional y raro pasa a un segundo paso o a una sección plegada, nunca desaparece (no se elimina funcionalidad).

### 4.5 Validación

**La lógica no cambia.** Lo que se estandariza es cuándo y cómo se muestra el resultado de la validación que ya existe:

1. Al enviar, se valida todo; el foco va al primer campo con error y se muestra `FormError` (`role="alert"`) con la lista de errores enlazados a su campo.
2. Un campo con error corregido limpia su mensaje al cambiar.
3. La validación al salir del campo (`onBlur`) solo se aplica donde ya existe hoy; no se añaden reglas.
4. Los errores del servidor se muestran junto al campo cuando el contrato nombra el campo y en `FormError` cuando no.
5. Los mensajes técnicos no llegan al usuario (H-003).

El cambio de **textos** de mensajes de error y ayudas, sin tocar reglas, es el alcance de D-12.

### 4.6 Acciones y confirmaciones

| Acción | Presentación |
| --- | --- |
| Principal («Guardar», «Crear») | `Button` por defecto, a la derecha; «Guardando…» con spinner durante el envío; sin velo sobre el formulario |
| Secundaria («Cancelar») | `outline`, a su izquierda |
| Destructiva | `destructive` solo en el diálogo de confirmación `sm`; el texto nombra el objeto («Eliminar el documento DOC-0034») |
| Reversible | `toast` con «Deshacer» donde ya existe (`confirmacion-deshacer.md`) |
| Cierre con cambios sin guardar | Confirmar antes de descartar. Hoy hay control de cambios en algunos formularios (`horario-form-dialog`, `configuracion-smtp-view`, `ia-agentes-view`); la cobertura no está inventariada. Se mide en la ola 5 y, si falta, se agrega a los formularios de página y a los diálogos de más de 5 campos |
| Navegar fuera con cambios | `beforeunload` o aviso de navegación en formularios de página |

#### Inventario de la protección contra pérdida de cambios (ola 5, tarea 6.5)

Leído en el código de `apps/web/src` (búsqueda de `dirty`, `beforeunload`, «Descartar» y `ConfirmDialog`). Es un inventario, no un cambio: añadir confirmaciones al cerrar y `beforeunload` es un comportamiento nuevo que D-12 (solo textos) no autoriza, y `page.goto` tras escribir en las specs podría chocar con el aviso del navegador. La tarea 6.5 queda con el inventario hecho y la protección diferida hasta que haya una decisión de producto.

| Formulario | Indicador «Cambios sin guardar» | Confirma al cerrar o descartar | `beforeunload` |
| --- | --- | --- | --- |
| `horario-form-dialog` (Capacidad) | No | Sí: `ConfirmDialog` «¿Descartar los cambios?» cuando la instantánea difiere | No |
| `configuracion-smtp-view` | Sí (`FormActionBar` con `dirty`) | No | No |
| `ia-agentes-view` (global y por agente) | Sí (`FormActionBar` con `dirty`) | No | No |
| `presupuesto-ia-form` | Sí (`FormActionBar` con `dirty`) | No | No |
| Triage (ola 5, PR-C) | No: `FormActionBar` sin `dirty`; no hay «Cancelar» y el formulario se reinicia solo al guardar | No | No |
| Priorización (ola 5, PR-C) | No: las puntuaciones no se reinician al guardar, el indicador mentiría | No | No |
| Acta de reunión (ola 5, PR-B) | No (el componente no calcula `dirty`) | No | No |

Restan por inventariar el resto de los 45 diálogos `*-dialog.tsx`; no se tocan en esta ola.

Un botón primario no disponible por regla de negocio usa `unavailable` con el motivo visible. No se oculta.

### 4.7 Teclado y foco

- Orden de tabulación = orden visual. Sin `tabIndex` positivo (hoy 0).
- `Enter` envía el formulario salvo en `textarea`; `Esc` cierra el diálogo y pide confirmación si hay cambios.
- Foco inicial en el primer campo del diálogo; en confirmaciones destructivas, en «Cancelar». Los 8 archivos con `autoFocus` se revisan.
- Foco visible siempre (`outline-2`, `--ring`), también dentro de tarjetas de opción (`has-[:focus-visible]`).
- Al abrir el diálogo el foco entra y al cerrar vuelve al disparador (Radix lo hace).

### 4.8 Aprovechamiento del espacio

- Escritorio: dos columnas en `lg`; `width="form"` limita a 960 px y alinea a la izquierda con el título.
- Los diálogos `lg` y `xl` pasan a dos columnas desde `sm`.
- Triage y Priorización: formulario en dos columnas y ficha de la solicitud como panel lateral, con la barra de acciones al pie de la columna del formulario (H-017, H-018). Es un cambio de disposición, sin tocar campos ni reglas.

## 5. Matriz de estados (sección 12 del encargo)

Cómo debe responder cada superficie. La columna «Hoy» resume lo verificado en el diagnóstico; «No evaluado» son estados que no se provocaron en la auditoría (03 §6).

| Estado | Tabla | Formulario | Vista completa | Hoy |
| --- | --- | --- | --- | --- |
| Cargando | `TableSkeleton` | Skeleton de campos; botón con `loading` | `PageFallback` con `h1` | Conforme; CLS en Capacidad (0,479) y bloques tardíos en Mi trabajo y Planificación (H-008, H-009) |
| Sin información | `EmptyState compact` | n/a | `EmptyState default` ≤ 160 px | Ajuste (H-012, H-022) |
| Error | `ErrorState` con «Reintentar» | Error junto al campo y `FormError` | `ErrorState`; `error.tsx` y `global-error.tsx` | Tabla y vista conformes; **páginas de error no evaluadas** |
| Éxito | Toast y fila actualizada | Toast; si cambia de vista, mensaje en destino | Toast | Conforme |
| Advertencia | `InlineNotice` | Aviso bajo el campo | `InlineNotice` | Conforme |
| Deshabilitado | n/a | `disabled` con motivo en la ayuda; `unavailable` si es regla | Botón `unavailable` | Conforme |
| Seleccionado | Fila y casilla | Opción de `radio-cards` con borde y marca | Ítem activo del menú con `aria-current` | Conforme |
| Hover | `bg-muted/40` | Borde más fuerte | Fondo `accent` | Conforme |
| Foco | Contorno interior de la celda | `outline-2` | `outline-2` | Por verificar con teclado (no probado) |
| Sin permisos | `NoAccessNotice` | Campos de solo lectura con motivo | `ModuleGate` | Ajuste: 7 pantallas del administrador (H-003, H-004) |
| Sesión expirada | Redirección a `/login` con mensaje | Conserva el borrador si hay cambios (por verificar) | `RouteGuard` | **No evaluado** (modo `jwt`) |
| Validación incorrecta | n/a | Ver §4.5 | n/a | Parcial: flujos de rechazo y escritura no recorridos |
| Procesando | Contador con spinner; tabla atenuada | Botón `loading`; sin velo | `aria-busy` | Conforme |
| Datos parciales | Aviso con lo que falta | Aviso | `InlineNotice` | Por revisar vista por vista |
| Operación completada | Fila nueva resaltada brevemente (sin animación si `prefers-reduced-motion`) | Cierre del diálogo y toast | Toast | Ajuste menor, solo donde ayude a ubicar el cambio |
| Interactivo aparente | Solo lo clicable parece clicable (cursor, subrayado, foco) | Etiquetas no clicables sin hover | Tarjetas sin acción sin hover | Por revisar con la lista de H-005, H-006 |

## 6. Cuestionamiento de cada decisión (sección 20 del encargo)

| Decisión | Ubicación y alineación | Necesaria y comprensible | Tamaño | Consistente | Facilita el trabajo; alternativa descartada |
| --- | --- | --- | --- | --- | --- |
| Tres densidades de fila | Cabecera y celdas con la misma base | Sí: una línea para listas simples, dos para entidades | 32/40/52 | Un atributo `data-density` | Densidad por usuario: se pospone (función nueva) |
| Números a la derecha con `tabular-nums` | Alineado a la derecha | Sí: comparar cifras | n/a | Regla por tipo de dato | Centrar: se descarta, desalinea decenas y centenas |
| Cabecera fija solo en tablas que crecen | Arriba de la región desplazable | Sí | 36 px | Con `scrollLabel` | Fija en todas: se descarta, quita altura a las cortas |
| Sin virtualización | n/a | La paginación de 25 resuelve el volumen medido | n/a | n/a | Virtualizar: se pospone hasta medir miles de filas |
| Filtros con etiqueta dentro | En línea con la búsqueda | Sí: ahorra 20 px por barra | 36 px | Mismo `FilterField` | Etiqueta encima: se descarta, consume altura |
| «Limpiar filtros» visible solo con filtros | A la derecha | Sí: evita un botón inactivo | 32 px | Mismo comportamiento | Siempre visible: se descarta, ruido |
| Acciones de fila: principal + «…» | Última columna | Sí | 32 px | Una sola regla (BL-029) | Todos los botones visibles: se descarta, no escala |
| Formulario de dos columnas máx. | Etiquetas encima | Sí: más campos sin desplazar | 460 px por columna | `width="form"` | Tres columnas: se descarta, rompe la lectura en Z y aleja el error del campo |
| `FormActionBar` fija | Al pie de la columna o de la página | Sí: la decisión queda a la vista (H-017) | 56 px | Mismo componente | Botones al final del formulario: se descarta, quedan a 2000 px |
| Navegación interna por secciones | Columna izquierda de 200 px desde `xl` | Solo con más de 3 secciones | 200 px | Mismo patrón en Configuración e IA | Pestañas: se descartan, ocultan secciones y hacen perder cambios entre pestañas |
| Errores con corrección posible | Bajo el campo | Sí | `text-meta` | Texto y forma únicos | Toast de error: se descarta, desaparece antes de corregir |
| Confirmar al descartar | Diálogo `sm` | Solo con cambios reales | n/a | Mismo diálogo | Siempre confirmar: se descarta, fatiga |

## 7. Mejora incremental frente a rediseño

| Incremental | Exigiría rediseño |
| --- | --- |
| Migrar 19 vistas a `DataTable` sin cambiar columnas | Reagrupar columnas o cambiar el modelo de una tabla compleja |
| `RowActions` en cinco vistas | Barra de acciones contextuales por fila |
| `FormActionBar` en Triage y Priorización | Convertir el alta de solicitud en página (D-11) |
| Secciones con navegación interna en el acta | Acta en pasos (asistente) |
| Textos de error más específicos (D-12) | Validación en tiempo real nueva |
| Reservar altura y agrupar en Capacidad (H-008) | Matriz de Capacidad reconstruida (D-15) |

## 8. Qué pide autorización

| Tema | Decisión |
| --- | --- |
| Bloquear en el cliente las pantallas sin permiso | D-02 |
| Precargar la evaluación vigente en Priorización | D-03 |
| Alta de solicitud como página y acta con secciones | D-11 |
| Textos de error y ayudas | D-12 |
| Reestructurar la matriz de Capacidad | D-15 |
| Agregar acciones masivas, vistas guardadas, exportaciones nuevas | D-16 (no recomendado) |
