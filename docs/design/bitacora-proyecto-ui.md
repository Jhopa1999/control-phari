# BL-095 · Bitácora del proyecto: especificación visual y de interacción (fases 1 y 2)

Solo especificación: no hay código de la app en este cambio. Diseña sobre el contrato funcional `docs/design/bitacora-proyecto.md` (reglas, secciones 4 a 8; criterios de la sección 9). No cambia ninguna regla de negocio: permisos, ventana de edición, borrado, tipos, menciones válidas, periodos de restricción, duración y notificaciones los resuelve `apps/api`; la web solo los presenta. Todo dato que el contrato no trae figura en la sección 13 y en los puntos abiertos (sección 15). Los puntos abiertos están resueltos en la sección 16.

Alcance: pestaña «Bitácora» en la ficha de la solicitud y en el detalle de la tarea; caja de escritura con tipo, menciones, referencias y vista previa; línea de tiempo con notas, respuestas, eventos del sistema y eventos de restricción; filtros; bloque «Restricciones» con periodos abiertos y cerrados; campo opcional «Nota de cierre» al desbloquear una tarea; versiones de una nota; edición y borrado; estados vacío, carga, error y solo lectura; móvil y tema claro y oscuro. Fuera de alcance: IA, adjuntos, búsqueda de texto, exportación, indicadores en Panel y Portafolio (BL-096 y BL-097).

Ejemplo usado en todas las pantallas (nombres ficticios): el proyecto `PRY-0042` «Migración del tablero de ventas». La tarea `PRY-0042-T07` «Configurar acceso al servidor de pruebas» (responsable: Ana Torres, integrante) está `BLOQUEADA` desde el jueves 3 de diciembre de 2026 («Falta el acceso al servidor de pruebas»). Rafael Ortiz es jefe de área y Julián Gómez es líder del proceso. Una restricción anterior de la misma tarea duró del 9 al 13 de noviembre de 2026. Hoy ficticio: jueves 17 de diciembre de 2026, 10:42. La persona que mira es Ana Torres, salvo que se indique otra.

## Archivos previstos

Nuevos, en `apps/web/src/components/bitacora/`:

| Archivo | Contenido |
| --- | --- |
| `bitacora-panel.tsx` | Contenedor de la pestaña. Carga la línea de tiempo y las restricciones, arma el diseño en dos columnas o apilado y conserva el borrador. Lo usan la ficha y el detalle de la tarea. |
| `bitacora-composer.tsx` | Caja de escritura nueva (tipo, texto, menciones, referencias, vista previa, publicar). |
| `reply-composer.tsx` | Caja corta de respuesta (sin tipo); comparte el campo de texto con `bitacora-composer.tsx`. |
| `bitacora-textarea.tsx` | `Textarea` con patrón combobox para `@` y `#`; lo usan las tres cajas (nueva, respuesta, edición). |
| `reference-listbox.tsx` | Sugerencias de `#` (solicitudes y tareas). Mismo patrón que `MentionListbox`. |
| `bitacora-feed.tsx` | Filtros, grupos por día, botón «Cargar más antiguos» y aviso de novedades. |
| `bitacora-filters.tsx` | Barra de filtros. |
| `note-item.tsx` | Nota raíz con sus respuestas, menú de acciones, marca «editada» y estado «eliminada». |
| `note-editor.tsx` | Edición en el sitio de una nota. |
| `note-type-badge.tsx` | Insignia de tipo con icono y etiqueta. |
| `note-versions-dialog.tsx` | Diálogo de versiones. |
| `system-event-item.tsx` | Evento del sistema (una línea). |
| `restriction-event-item.tsx` | Evento destacado «Restricción abierta» y «Restricción cerrada» dentro de la línea de tiempo. |
| `restrictions-block.tsx` | Bloque «Restricciones»: abiertas arriba y cerradas plegadas. |
| `restriction-period-card.tsx` | Tarjeta de un periodo abierto y fila de un periodo cerrado. |
| `closing-note-field.tsx` | Campo «Nota de cierre»; lo usa el formulario de estado del detalle de la tarea. |
| `use-bitacora.ts` | Estado y acciones de la pestaña: carga, páginas, filtros, publicar, editar, eliminar, novedades y refresco. |

Nuevos en `apps/web/src/lib/`: `bitacora.ts` (funciones sobre el cliente tipado generado, sin tipos copiados a mano) y `bitacora-format.ts` (solo presentación: duración «14 días», etiqueta del periodo, texto de «Mencionada desde»).

Nuevo en `apps/web/src/components/`: `rich-text.tsx`. Se extraen de `chat/message-body.tsx` `renderInline` y el armado de bloques (párrafo, lista, bloque de código). `MessageBody` pasa a llamar a `RichText` y no cambia ni una línea de su aspecto. `RichText` recibe `surface: 'bubble' | 'bubble-own' | 'plain'`; la bitácora usa `plain`.

Modificados (cambios aditivos y mínimos):

| Archivo | Cambio |
| --- | --- |
| `app/demanda/solicitudes/[id]/ficha-view.tsx` | Las secciones actuales («Ficha de la solicitud», `Stepper`, ejecución y cierre) pasan a la pestaña «Ficha» sin cambiar su contenido; se añade la pestaña «Bitácora» (sección 2). Lee `?tab=` y `?nota=`. |
| `app/seguimiento/tareas/task-detail.tsx` | Pestaña «Bitácora» entre «Resumen» e «Historial»; `initialTab` admite `'bitacora'`; campo «Nota de cierre» en la tarjeta «Actualizar estado» (sección 6). |
| `app/seguimiento/plan/plan-view.tsx` | Un enlace «Bitácora del proyecto» en la zona de acciones de la solicitud elegida (sección 2.3). |
| `components/chat/mention-listbox.tsx` | Prop opcional `className` para colocar el listado (hoy fija `inset-x-3 md:inset-x-6`). Sin cambio para el chat. |
| `components/chat/code-card.tsx` | Sin cambios. La bitácora lo reutiliza dentro de `RichText` (hasta 3 fichas por nota, como el chat). |
| `components/status-badge.tsx` | Sin cambios. |

`ChatProvider` vive en `app-shell.tsx`, así que `CodeCard` (que usa `useChat().resolveCodeCached`) funciona en toda pantalla autenticada. El implementador comprueba que `resolveCodeCached` no dependa de que el módulo Chat esté habilitado; si dependiera, se extrae a un hook `useCodeResolver` sin cambiar el comportamiento del chat.

## 1. Decisiones de diseño

| # | Decisión | Motivo |
| --- | --- | --- |
| 1 | La pestaña «Bitácora» de la solicitud vive en la ficha (`FichaView`), que ya sirve a `/demanda/solicitudes/:id` y a `/seguimiento/portafolio/:id`. Planificación no lleva pestaña propia: enlaza a esa ficha. | La ficha es la única pantalla que muestra el proyecto completo y la comparten Solicitudes y Portafolio. Planificación es una vista de plan con selector de solicitud y un panel lateral de tarea; allí la bitácora del proyecto no cabe sin competir con el plan. |
| 2 | En la tarea, orden «Resumen · Bitácora · Historial · Evidencia». | Resumen y Bitácora son lo que se consulta a diario. «Historial» sigue siendo la auditoría campo por campo y no cambia. |
| 3 | La línea de tiempo es un registro de entradas con autor y fecha, no un chat con burbujas. Orden: la más reciente primero. La caja de escritura va arriba. | Es un libro de trazabilidad: se lee en orden cronológico inverso y se cita. Con la caja arriba no hay que desplazarse hasta el final de una lista larga para escribir. |
| 4 | Dos columnas en escritorio de la ficha (línea de tiempo a la izquierda, «Restricciones» a la derecha); una columna en móvil y en el panel lateral de la tarea. | A 1440 px hay espacio para ver la restricción abierta mientras se escribe. En el panel de 40 rem y en móvil no cabe. |
| 5 | El motivo vigente del bloqueo sigue donde está (`BlockedReasonBox` en «Resumen»). La bitácora añade la historia, no la sustituye. | Contrato: `blockedReason` no cambia. |
| 6 | Los textos de los eventos del sistema los entrega la API en español. La web no los compone. | Evita duplicar reglas y reutiliza `task-history.ts` de la API. |
| 7 | Nunca solo color: cada tipo de nota y cada evento de restricción lleva icono y etiqueta. | Marca GIBO y WCAG 1.4.1. |
| 8 | La web no deduce permisos. Usa `canEdit`, `canDelete`, `writeBlockedReason` y `closingNoteRequired` que entrega la API. | Lección del chat. |
| 9 | Una sola caja de texto reutilizada (`bitacora-textarea.tsx`) para nota nueva, respuesta y edición. | Mismo comportamiento de `@` y `#` en los tres sitios. |
| 10 | El campo «Nota de cierre» solo aparece en el formulario de estado del detalle de la tarea. | No existe hoy un diálogo de desbloqueo de tarea ni de solicitud (sección 6.4). |

## 2. Ubicación y navegación

### 2.1 Ficha de la solicitud (Solicitudes y Portafolio)

`FichaView` ya muestra: `PageHeader` con código, estado, prioridad y fecha; el aviso de «Solicitud devuelta»; la sección «Ficha de la solicitud»; el `Stepper` y, en dos columnas, la ejecución y el cierre. Se mantiene todo eso y, bajo el aviso de devuelta, se inserta una barra de pestañas:

```
<Tabs value={tab} onValueChange={setTab}>
  <TabsList aria-label="Secciones de la solicitud" className="overflow-x-auto">
    <TabsTrigger value="ficha">Ficha</TabsTrigger>
    <TabsTrigger value="bitacora">Bitácora [Badge danger «1»]</TabsTrigger>
  </TabsList>
  <TabsContent value="ficha"> ...contenido actual sin cambios... </TabsContent>
  <TabsContent value="bitacora" forceMount className="data-[state=inactive]:hidden"> <BitacoraPanel .../> </TabsContent>
</Tabs>
```

- Parámetros de URL: `?tab=bitacora` abre la pestaña; `&nota=<uuid>` resalta una nota (sección 5.8). Cambiar de pestaña actualiza `tab` con `router.replace` (sin entradas nuevas en el historial). Sin parámetro: `ficha`. Un valor desconocido se trata como `ficha`.
- `BitacoraPanel` se monta la primera vez que se abre la pestaña y después queda montado (`forceMount` más `hidden`): el borrador y la posición de lectura sobreviven al cambio de pestaña. Hasta la primera apertura no se hace ninguna petición.
- Insignia en la pestaña: si hay restricciones abiertas en el alcance del proyecto, `Badge variant="danger"` con `OctagonAlert` y el número, y `sr-only` « restricción abierta» o « restricciones abiertas». Sin abiertas, sin insignia. Como el panel no se monta hasta abrir la pestaña, el número lo trae un `GET /requests/{id}/restrictions` ligero que `FichaView` pide al cargar (solo cuenta los periodos abiertos). Si falla, no se muestra la insignia y no se avisa.
- `h1`: el título de la solicitud, sin cambios. Dentro de la pestaña: `h2` «Bitácora» (visible, sobre la caja de escritura, ver 3.1), `h2` «Restricciones» y `h3` por día.
- Título del navegador: sin cambios.
- Portafolio: la misma ficha con la miga «Portafolio › título»; la pestaña se comporta igual. Un enlace de notificación apunta a `/seguimiento/portafolio/:id?tab=bitacora&nota=…` si la persona tiene el módulo `portfolio`, y a `/demanda/solicitudes/:id?tab=bitacora&nota=…` en otro caso (usa `resolveDestination` del buscador de códigos para decidirlo).

### 2.2 Detalle de la tarea (página y panel lateral)

```
Resumen    Bitácora (4)    Historial (9)    Evidencia (2)
```

- `TabsTrigger value="bitacora"` con el contador de notas vivas en el mismo formato de «Historial (n)» y «Evidencia (n)». Mientras no se sabe, solo «Bitácora» (no se acusa de lo que no se sabe). `task-detail.tsx` pide la primera página de la línea de tiempo al montar, como hoy pide el historial; el contador sale de `totals.notes`.
- `initialTab` admite `'bitacora'` (enlaces de notificación: `/seguimiento/tareas?taskId=…&tab=bitacora&nota=…`).
- En «Resumen», cuando la tarea está `BLOQUEADA`, bajo `BlockedReasonBox` se añade un enlace de texto «Ver el seguimiento en la Bitácora» (`Button variant="link"`) que cambia a la pestaña. Se oculta si no hay restricción abierta.
- En el panel lateral de Planificación (40 rem) y en la página `/seguimiento/tareas` el contenido es una sola columna.

### 2.3 Planificación

`plan-view.tsx` no recibe pestañas ni bloque propio. En la zona de acciones de la solicitud elegida se añade un enlace de texto con icono `NotebookPen`: «Bitácora del proyecto», que abre la ficha con `?tab=bitacora` (mismo destino que 2.1). Si la persona no tiene ni `portfolio` ni `requests`, el enlace no se muestra. Las tareas de Planificación ya abren el panel lateral con `TaskDetail`, que trae su pestaña «Bitácora».

## 3. Pestaña «Bitácora» de la solicitud

### 3.1 Estructura (escritorio, ≥ 1024 px)

1. `h2` «Bitácora» con la descripción «Notas, decisiones y avances del proyecto y de sus tareas, junto con lo que ocurre en el sistema.».
2. Columna izquierda (`min-w-0`, flexible): caja de escritura, barra de filtros, línea de tiempo.
3. Columna derecha (22 rem, `lg:sticky lg:top-4`, alto máximo con desplazamiento propio): bloque «Restricciones».

Lo que destaca: la restricción abierta (tarjeta con tono de peligro) y, en la línea de tiempo, las notas de tipo restricción y los eventos de apertura y cierre.

### 3.2 Pantalla a 1440 px, claro (pestaña de la ficha `PRY-0042`)

```
+------------------------------------------------------------------------------------------------------------------+
| Portafolio > Migración del tablero de ventas                                                                     |
| Migración del tablero de ventas                                                         [Ver auditoría]          |
| [PRY-0042] [En ejecución] [P2 · Alta]  Registro: 2 nov 2026                                                      |
|                                                                                                                  |
| Ficha    Bitácora [(!) 1]                                                                                        |
|          =========                                                                                               |
+------------------------------------------------------------------+-----------------------------------------------+
| Bitácora                                                         | Restricciones                                 |
| Notas, decisiones y avances del proyecto y de sus tareas,        |                                               |
| junto con lo que ocurre en el sistema.                           | +-------------------------------------------+ |
|                                                                  | |#(!) Restricción abierta         14 días   | |
| +--------------------------------------------------------------+ | |#[PRY-0042-T07] Configurar acceso al       | |
| | Nueva nota en PRY-0042                                       | | |#servidor de pruebas                       | |
| | Tipo  (o) Comentario ( ) Decisión ( ) Avance                 | | |# Desde el jue 3 dic 2026 · Ana Torres     | |
| | +----------------------------------------------------------+ | | |# Motivo: Falta el acceso al servidor de   | |
| | | Qué pasó, qué se decidió o qué sigue. Usa @ para         | | | |# pruebas.                                 | |
| | | mencionar y # para citar una tarea.                      | | | |# 3 notas de seguimiento                   | |
| | +----------------------------------------------------------+ | | |# [Agregar nota de seguimiento]            | |
| | [@ Mencionar] [# Citar] [Vista previa]      0 / 4.000        | | | |# [Abrir la tarea]                         | |
| |                                         [Publicar nota]      | | | +-------------------------------------------+ |
| | Ctrl+Enter publica. Enter agrega una línea.                  | |                                               |
| +--------------------------------------------------------------+ | v Restricciones cerradas (1)                  |
|                                                                  | | 9 nov → 13 nov 2026 · 4 días                | |
| Mostrar [x Notas] [x Eventos del sistema] [x Restricciones]      | | PRY-0042-T07 · Cerrada por Julián Gómez     | |
| Tipo [Todos v]  Alcance [Proyecto y tareas v]  Tarea [Todas v]   | | Nota de cierre: Llegó el acceso por VPN.    | |
|                                                  Limpiar filtros | +-----------------------------------------------+
|                                                                  |                                               |
| Hoy                                                              |                                               |
| +--------------------------------------------------------------+ |                                               |
| |(JG) Julián Gómez  [Decisión]            17 dic 2026, 10:12   | |                                               |
| |  En la tarea [PRY-0042-T07] Configurar acceso al servidor... | |                                               |
| |  Pedimos el acceso a Infraestructura y lo escalamos con      | |                                               |
| |  @Rafael Ortiz. Revisamos mañana. Ver [PRY-0042-T05].        | |                                               |
| |  +--------------------------------------------------------+  | |                                               |
| |  | [PRY-0042-T05] Cargar datos de ventas      [En curso]  |  | |                                               |
| |  +--------------------------------------------------------+  | |                                               |
| |  [Responder (1)]                          [...]              | |                                               |
| |    (AT) Ana Torres                         17 dic, 10:30     | |                                               |
| |      Gracias, quedo atenta.                                  | |                                               |
| +--------------------------------------------------------------+ |                                               |
| | (i) Plan autorizado · Rafael Ortiz · 17 dic 2026, 09:05      | |                                               |
| |     [PRY-0042]                                               | |                                               |
|                                                                  |                                               |
| Mié 16 dic 2026                                                  |                                               |
| +--------------------------------------------------------------+ |                                               |
| |#(!) Seguimiento de la restricción · (RO) Rafael Ortiz  16:20 | |                                               |
| |#  Sigo la solicitud con Infraestructura. Respuesta esperada | |                                               |
| |#  el viernes.                           [PRY-0042-T07]       | |                                               |
| +--------------------------------------------------------------+ |                                               |
|                                                                  |                                               |
|                                         [Cargar más antiguos]    |                                               |
+------------------------------------------------------------------+-----------------------------------------------+
```

Notación: `#` es el borde izquierdo de 4 px en `border-danger` (más el fondo de la tarjeta); `(JG)` es el avatar de iniciales (`ChatAvatar`); `(!)` es `OctagonAlert`; `(i)` es `Info`; `[...]` es el botón de acciones; `|` es el borde de la tarjeta.

### 3.3 Medidas y espacio

- Columna izquierda: `flex min-w-0 flex-col gap-4`. Columna derecha: `flex flex-col gap-4`. Rejilla: `grid items-start gap-x-6 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem]`.
- Tarjetas: `bg-card rounded-xl shadow-card p-4`. La línea de tiempo no es una tarjeta única: cada nota es una tarjeta (`rounded-xl`, `shadow-sm`, sin borde marcado) separada 12 px de la siguiente; los eventos del sistema van sin tarjeta, sobre el fondo.
- Ancho de lectura: el texto de la nota no pasa de `max-w-prose` dentro de la tarjeta.
- Entre 768 y 1023 px: una columna; «Restricciones» va primero (abiertas arriba), luego la caja y la línea de tiempo.

## 4. Caja de escritura (`BitacoraComposer`)

### 4.1 Props

| Prop | Tipo | Notas |
| --- | --- | --- |
| `target` | `{ kind: 'request'; requestId: string; code: string } \| { kind: 'task'; taskId: string; code: string }` | Define el título «Nueva nota en {código}» y el endpoint. |
| `openPeriod` | `{ id: string } \| null` | Periodo abierto del objeto (solo para tareas y para la solicitud bloqueada). Activa la opción «Seguimiento de la restricción». |
| `limits` | `{ maxChars: number }` | De la API (`NOTA_MAX_CARACTERES`). |
| `writeBlockedReason` | `string \| null` | Si no es null, la caja se sustituye por un aviso (sección 9.3). |
| `onPublished` | `(note) => void` | Inserta la nota arriba de la línea de tiempo. |
| `presetType` | `'RESTRICCION' \| null` | Lo fija «Agregar nota de seguimiento» antes de enfocar la caja. |

### 4.2 Contenido

- Título `h3` «Nueva nota en PRY-0042» (con `IdChip` si el código cabe; si no, texto). Para una tarea: «Nueva nota en PRY-0042-T07».
- Selector de tipo, etiqueta «Tipo» (`Label` ligada al grupo). En ≥ 640 px es `SegmentedRadio` (radios nativos); en < 640 px es `Select` de ancho completo con `min-h-11`. Opciones, en este orden y con estas etiquetas exactas:

| Valor | Etiqueta | Icono | Tono |
| --- | --- | --- | --- |
| `RESTRICCION` | Seguimiento de la restricción | `OctagonAlert` | `danger` |
| `COMENTARIO` | Comentario | `MessageSquare` | `neutral` |
| `DECISION` | Decisión | `Gavel` | `info` |
| `AVANCE` | Avance | `TrendingUp` | `success` |

  - La opción «Seguimiento de la restricción» solo existe si `openPeriod` no es null, y entonces es la opción preseleccionada. Sin periodo abierto, el valor inicial es «Comentario» y la opción no aparece (la API rechaza `RESTRICCION` fuera de un periodo).
  - Cuando hay periodo abierto y la persona elige otro tipo, la nota se publica con ese tipo y con `restrictionPeriodId` del periodo (queda asociada a la restricción, como pide el contrato 4.3). Debajo del selector, `text-meta text-muted-foreground`: «La nota queda asociada a la restricción abierta.».
  - Los iconos del selector van `aria-hidden`; la etiqueta ya dice el tipo.
- Campo de texto (`BitacoraTextarea`): `Textarea` de 3 filas que crece hasta 12 y luego se desplaza; etiqueta visible «Nota» (`Label`), marcador de obligatorio no (se valida al publicar). Marcador de posición: «Qué pasó, qué se decidió o qué sigue. Usa @ para mencionar y # para citar una tarea.». Patrón combobox (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `aria-activedescendant`), igual que `composer.tsx` del chat.
- Barra de acciones, en una fila que se ajusta:
  - `Button variant="ghost" size="sm"` «@ Mencionar» (inserta `@` en el cursor y abre el listado).
  - `Button variant="ghost" size="sm"` «# Citar» (inserta `#` y abre el listado de referencias).
  - `Button variant="ghost" size="sm" aria-pressed` «Vista previa» (alterna el recuadro de la sección 4.5).
  - Contador `tabular-nums text-xs text-muted-foreground` «1.250 / 4.000» visible desde el 80 % del límite (`formatThousands`), con región `role="status"` `sr-only` que anuncia solo al cruzar el 90 % y el 100 %.
  - `Button` primario «Publicar nota» a la derecha. En proceso: «Publicando…» con `loading`.
- Línea de ayuda `text-meta text-muted-foreground`, solo con puntero fino: «Ctrl+Enter publica. Enter agrega una línea.». Con puntero grueso no se muestra (se publica con el botón).

### 4.3 Teclado y envío

- `Enter` agrega una línea (a diferencia del chat: una nota es un texto largo). `Ctrl+Enter` o `Cmd+Enter` publica. Con el listado de sugerencias abierto, `Enter` y `Tab` eligen la opción activa y no publican; `Escape` cierra el listado.
- Validación al publicar, no al escribir:
  - Texto vacío o solo con espacios: `FormError` bajo el campo «Escribe la nota antes de publicarla.» y el foco vuelve al campo.
  - Más del límite: «La nota supera el límite de 4.000 caracteres por {n}.» (`role="alert"`, `text-danger`, con `CircleAlert`). El botón «Publicar nota» queda `unavailable` con `aria-describedby` apuntando a ese texto.
- Éxito: el campo se vacía, el tipo vuelve a su valor inicial, el foco se queda en el campo y una región `role="status"` anuncia «Nota publicada.». No se usa `toast`.
- Error de la API (400, 403, 409, 429, red): `InlineNotice tone="danger" role="alert"` sobre la barra de acciones con el mensaje del servidor en español; lo escrito se conserva. El 429 usa el mensaje de la API («Estás enviando notas muy rápido. Espera un momento e inténtalo de nuevo.» como texto sugerido si la API no manda uno).

### 4.4 Menciones (`@`)

- Se abre al escribir `@` al inicio o tras un espacio. Reutiliza `MentionListbox` (título «Mencionar», `ChatAvatar xs`, mensaje vacío «Nadie coincide con «{texto}».»). Solo personas: la bitácora no ofrece `@canal` ni `@aqui`, así que `MentionOption.kind` es siempre `persona`.
- Fuente de las personas: la búsqueda de personas del chat (`listChatPeople`) con `requestId` del proyecto para que la API devuelva solo quien puede ver la solicitud (dependencia 13.4). El texto guarda `@Nombre Apellido` y la petición añade `mentionUserIds` con los ids elegidos (mismo mecanismo y `pickedMentionIds` del chat).
- Aviso al escribir: si el texto contiene un `@Nombre` que no corresponde a ninguna persona elegida del listado, bajo el campo `text-meta text-muted-foreground`: «@{nombre} no es una persona de la lista: no recibirá aviso.». Si se mencionó a alguien que la API ignora al publicar (`ignoredMentions` en la respuesta), `InlineNotice tone="warning" role="status"` encima de la nota recién publicada: «Publicada. No se avisó a {nombres}: no pueden ver este proyecto.».
- El listado se coloca encima del campo con la prop `className` nueva (`absolute inset-x-0 bottom-full`), ancho `min(24rem, 100%)`.

### 4.5 Referencias (`#`) y vista previa

- `#` abre `ReferenceListbox`, título «Citar», que busca con la búsqueda global del portal (`searchText`, mínimo 2 caracteres, solo resultados de solicitud y tarea, con el alcance de quien escribe). Cada opción: `IdChip` (`copyable={false}`), título en una línea con `truncate` y `StatusBadge` del estado. Al elegir, se inserta el código completo (`PRY-0042-T07`) más un espacio, sin el `#`.
- También se pueden escribir los códigos a mano (`PRY-0042`, `PRY-0042-F2`, `PRY-0042-T07`, `ACT-0007`, `DOC-0012`); se reconocen igual (`extractCodes`).
- Mensaje vacío del listado: «Nada coincide con «{texto}».». Con menos de 2 caracteres: «Escribe al menos 2 letras o parte del código.».
- «Vista previa»: bajo el campo, recuadro `rounded-lg bg-muted/40 p-3` con el título `sr-only` «Vista previa de la nota» y el cuerpo en `RichText surface="plain"`. En la vista previa, los códigos se ven solo como `IdChip` (sin fichas resueltas, para no pedir `GET /codes/{code}` por cada pulsación). Con el campo vacío: «No hay nada que mostrar todavía.».
- Formato admitido: el mismo del chat (negrita, cursiva, código, listas y enlaces `http` o `https`). Un `<script>` se ve como texto literal.

## 5. Línea de tiempo

### 5.1 Barra de filtros (`BitacoraFilters`)

```
Mostrar  [x Notas] [x Eventos del sistema] [x Restricciones]
Tipo [Todos v]   Alcance [Proyecto y tareas v]   Tarea [Todas v]              Limpiar filtros
```

- «Mostrar»: tres botones de alternancia (`aria-pressed`, `Button variant="outline" size="sm"` con `Check` visible cuando está activo; no solo color). Por defecto los tres activos (D5). Se transmite como `include=notes,system,restrictions`. Si se desactivan los tres, se vuelve a activar el último que se tocó y `role="status"` anuncia «Debe quedar al menos un tipo de entrada.».
- «Tipo» (`Select`): «Todos», «Comentario», «Decisión», «Avance», «Seguimiento de la restricción». Solo afecta a las notas.
- «Alcance» (`Select`, solo en la solicitud): «Proyecto y tareas» (por defecto, `scope=project+tasks`) y «Solo el proyecto» (`scope=project`).
- «Tarea» (`Select`, solo en la solicitud con alcance «Proyecto y tareas»): «Todas» más las tareas que tienen entradas, con `IdChip` en texto «PRY-0042-T07 · Configurar acceso…». Las opciones salen de `taskOptions` de la respuesta (dependencia 13.5).
- «Limpiar filtros»: `Button variant="link"`, visible solo si algún filtro no está en su valor inicial. Devuelve todo al valor por defecto y mueve el foco al primer filtro.
- Cada cambio vuelve a pedir la primera página. Mientras carga, la lista conserva lo anterior con `aria-busy="true"` y opacidad normal (sin parpadeo).
- Resumen para lectores de pantalla bajo la barra, `role="status"` `sr-only`: «Mostrando {n} entradas.».

### 5.2 Agrupación y ritmo

- Grupos por día con `h3` visible `text-meta font-semibold uppercase`: «Hoy», «Ayer», o «Mié 16 dic 2026» (`dayLabel` de `chat-format`). Cada grupo es una `<ol>`.
- Orden dentro del día: la fecha más reciente primero.
- Paginación por cursor con el botón «Cargar más antiguos» (`Button variant="outline"`), centrado. No hay desplazamiento infinito: el pie de la página siempre se alcanza con el teclado. En carga: «Cargando…» con `loading`. Al terminar la última página: el botón desaparece y aparece `text-meta text-muted-foreground` «No hay entradas más antiguas.».
- Tras cargar más, el foco pasa al primer elemento nuevo (`tabIndex={-1}` en su `li`) y se anuncia «Se cargaron {n} entradas más antiguas.».

### 5.3 Nota (`NoteItem`)

Props: `note` (del contrato de la sección 13), `myUserId`, `showObjectContext` (true en la solicitud con alcance «Proyecto y tareas»), `writeBlockedReason`, `highlighted`, `onReply`, `onEdit`, `onDelete`, `onShowVersions`.

```
+----------------------------------------------------------------------------+
| (JG) Julián Gómez   [Decisión]                17 dic 2026, 10:12 · editada |
|  En la tarea [PRY-0042-T07] Configurar acceso al servidor de pruebas       |
|  Pedimos el acceso a Infraestructura y lo escalamos con @Rafael Ortiz.     |
|  Revisamos mañana. Ver [PRY-0042-T05].                                     |
|  +----------------------------------------------------------------------+  |
|  | [PRY-0042-T05] Cargar datos de ventas                    [En curso]  |  |
|  +----------------------------------------------------------------------+  |
|  [Responder (1)]                                                  [...]    |
|     (AT) Ana Torres                                    17 dic, 10:30       |
|       Gracias, quedo atenta.                                               |
+----------------------------------------------------------------------------+
```

- Contenedor: `li` con `id="n-{id}"` y `tabIndex={-1}`; tarjeta `bg-card rounded-xl p-4 shadow-sm`. Una nota de tipo `RESTRICCION` añade `border-l-4 border-danger`.
- Encabezado: `ChatAvatar` `sm` (iniciales; `personLabel` para personas inactivas, como el chat), nombre en `font-semibold`, `NoteTypeBadge`, y a la derecha la fecha en `time` con `formatDateTime` (siempre fecha y hora, porque es un registro, aunque el grupo diga «Hoy»). Si `editedAt`: « · editada» como `Button variant="link"` que abre las versiones (`aria-label="Nota editada, ver versiones"`).
- Contexto del objeto (solo con `showObjectContext` y nota de una tarea): línea `text-meta text-muted-foreground` «En la tarea» seguida de `IdChip` (`variant="full"`, `copyable={false}`) y el título de la tarea como enlace (`text-link`) a `taskHref(id)`. Si la tarea fue eliminada del plan: «En la tarea {código} (eliminada del plan)» sin enlace.
- Cuerpo: `RichText surface="plain"`, `text-sm`, `wrap-break-word`. Menciones como pastilla `bg-primary-subtle text-link`; si menciona a quien mira, `font-semibold`, anillo `ring-1 ring-primary` en la tarjeta y la línea `text-xs font-medium text-link` con `AtSign` «Te mencionó» (igual que el chat). Los códigos se resuelven en fichas `CodeCard` (hasta 3). Una cita a un objeto que quien lee no puede ver queda solo como `IdChip`, sin título.
- Nota de otro objeto que cita este («Mencionada desde»): tarjeta con `border border-dashed border-border-strong bg-transparent`, sin respuestas ni menú, y encima del encabezado la línea `text-meta` con `CornerDownRight`: «Mencionada desde» + `IdChip` del origen + enlace «Abrir nota» que lleva a la bitácora del origen con `?nota=`. Esta nota no se cuenta en el contador de la pestaña.
- Si la nota está asociada a un periodo de restricción: bajo el encabezado, `text-meta` «Restricción del 3 dic 2026» (abierta) o «Restricción del 9 nov al 13 nov 2026» (cerrada).
- Acciones: botón «Responder» (`Button variant="ghost" size="sm"`, con el número de respuestas «Responder (1)») y menú de acciones `[...]` (`DropdownMenu`, `aria-label="Acciones de la nota"`, objetivo táctil 44 px con `pointer-coarse`). El menú solo existe si `canEdit` o `canDelete`: «Editar» (si `canEdit`) y «Eliminar» (si `canDelete`, texto `text-danger`). «Responder» no aparece si hay `writeBlockedReason`. Nada se deduce en la web.
- Pie de edición: si `canEdit` y `editableUntil`, `text-meta text-muted-foreground` bajo el cuerpo «Puedes editarla hasta las 10:27.» (la hora la entrega la API; la web no calcula 15 minutos).

### 5.4 Respuestas

- Un solo nivel. Bajo la raíz, `ol` con `ml-6 border-l-2 border-border pl-3`, respuestas ordenadas de la más antigua a la más reciente (se lee como conversación). `ChatAvatar xs`, nombre, fecha («17 dic, 10:30» sin año si es del año en curso) y cuerpo. Sin tipo propio (no hay insignia).
- Con más de 3 respuestas, se muestran las 2 últimas y el botón `Button variant="link"` «Ver las {n} respuestas anteriores» las despliega (`aria-expanded`).
- «Responder» abre `ReplyComposer` bajo la última respuesta: `BitacoraTextarea` de 2 filas, etiqueta `sr-only` «Respuesta a la nota de {nombre}», botones «Responder» (primario `size="sm"`) y «Cancelar». Mismo teclado que la caja principal. El foco entra en el campo. Al publicar, el foco vuelve al botón «Responder» de esa nota.
- Las respuestas de una nota eliminada se conservan.
- Las respuestas se pueden editar y eliminar con las mismas reglas (`canEdit`, `canDelete`).

### 5.5 Nota editada y nota eliminada

- «Editada»: ver 5.3. La fecha mostrada es siempre la de creación.
- Edición en el sitio (`NoteEditor`): el cuerpo se sustituye por `BitacoraTextarea` con el texto actual, botones «Guardar cambios» (primario) y «Cancelar», y el tipo no se puede cambiar. `Escape` cancela. Si el texto no cambió, «Guardar cambios» queda `unavailable` con `DisabledReason` «No hay cambios que guardar.». Error de la API (por ejemplo 409 «Ya pasó el tiempo para editar esta nota.»): `FormError` en el editor, lo escrito se conserva y la tarjeta pide a la API el estado actual de la nota; si `canEdit` pasó a falso, el menú pierde «Editar» en el siguiente render.
- Eliminada (`deleted`): tarjeta `border border-dashed border-border-strong bg-transparent`, sin cuerpo, sin menú, sin versiones:

```
+- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -+
| (/) Nota eliminada por Rafael Ortiz el 17 dic 2026, 09:10                   |
+- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -+
```

  Icono `Ban`, texto `italic text-muted-foreground`, y el nombre de quien eliminó desde la API. Si quien eliminó es la persona que mira: «Nota eliminada por ti el …». Sus respuestas siguen debajo.
- Eliminar: `ConfirmDialog tone="danger"`, título «¿Eliminar esta nota?», descripción «Quedará el aviso «Nota eliminada por {tu nombre} el {fecha}» y el texto dejará de mostrarse. La acción queda en la auditoría.», y si tiene respuestas añade «Las respuestas se conservan.»; botón «Eliminar nota». Tras eliminar, el foco pasa a la tarjeta de la nota (`tabIndex={-1}`) y se anuncia «Nota eliminada.».

### 5.6 Evento del sistema (`SystemEventItem`)

```
 (i)  Plan autorizado · Rafael Ortiz · 17 dic 2026, 09:05   [PRY-0042]
```

- `li` sin tarjeta: icono en círculo `size-6 bg-muted text-muted-foreground` (`Info` por defecto; la API manda `kind` y la web elige entre `Info`, `ArrowRightLeft` para cambios de estado, `UserRound` para responsable y `CalendarDays` para fechas; cualquier otro, `Info`), texto de la API en `text-meta text-muted-foreground`, autor, fecha y `IdChip` del objeto (`copyable={false}`; en la tarea, la forma corta `T07`).
- No se puede responder ni editar. El texto completo está en el DOM (sin `line-clamp`); en móvil se ajusta a dos líneas con `wrap-break-word`.
- Un evento que además es un enlace útil (por ejemplo, cambio de estado de una tarea desde la solicitud) lleva el `IdChip` como enlace a `taskHref`.

### 5.7 Evento de restricción (`RestrictionEventItem`)

```
+----------------------------------------------------------------------------+
|#(!) Restricción abierta · PRY-0042-T07 · 3 dic 2026, 08:15                  |
|#    Tarea bloqueada por Ana Torres.                                        |
|#    Motivo: Falta el acceso al servidor de pruebas.                        |
+----------------------------------------------------------------------------+
|#(v) Restricción cerrada · PRY-0042-T07 · 13 nov 2026, 16:40 · 4 días       |
|#    Desbloqueada por Julián Gómez.                                         |
|#    Nota de cierre: Llegó el acceso por VPN.                               |
+----------------------------------------------------------------------------+
```

- Apertura: `rounded-xl border border-danger-border bg-danger-subtle p-3`, icono `OctagonAlert` en `text-danger`, título `font-semibold` «Restricción abierta».
- Cierre: `rounded-xl border border-success-border bg-success-subtle p-3`, icono `CircleCheck` en `text-success`, título «Restricción cerrada» y la duración «· 4 días».
- Cierre por cambio de estado, sin desbloqueo: línea «Cerrada por cambio de estado a {estado}.» (texto de la API) en lugar de «Desbloqueada por».
- Cada tarjeta cuenta, en una línea, de qué objeto es: `IdChip` y, en la solicitud con alcance «Proyecto y tareas», el título de la tarea.
- El motivo y la nota de cierre se ven con `RichText surface="plain"` (mismo render seguro).
- Los periodos creados por la migración (`origin = MIGRACION`) añaden `Badge variant="neutral"` «Inicio aproximado» y la línea `text-meta` «Periodo creado al activar la bitácora; la fecha de inicio es aproximada.».
- No tiene menú ni respuestas.

### 5.8 Nota resaltada desde una notificación

- `?nota=<id>`: al cargar, la línea de tiempo busca la nota en las páginas cargadas. Si no está, pide páginas siguientes hasta 5. Si la encuentra: `scrollIntoView({ block: 'center' })` (con `behavior: 'auto'` si `prefers-reduced-motion`), el foco pasa a la tarjeta, se aplica `ring-2 ring-primary` durante 4 s (en `forced-colors` se mantiene `outline`) y se anuncia «Nota de {autor} resaltada.». Si no la encuentra: `InlineNotice tone="info" role="status"` «La nota que buscabas ya no está disponible en esta lista.» con botón «Quitar el aviso» que elimina `nota` de la URL.
- Si la nota está eliminada, se resalta el aviso de «Nota eliminada por…».

### 5.9 Novedades en vivo y refresco

- El panel se actualiza por el stream SSE del chat o, si no es posible (contrato 4.6), al recuperar el foco y cada 30 s mientras la pestaña es visible. La interfaz es la misma en los dos casos.
- Las entradas nuevas de otras personas **no desplazan** lo que se está leyendo. Si hay entradas nuevas y la persona no está en lo más alto de la lista (o tiene el foco dentro de una nota o del editor), aparece, pegado arriba de la lista, el botón `Button variant="outline" size="sm"` «Mostrar {n} novedades» (`Button` con `ArrowUp`) dentro de una región `role="status"` `aria-live="polite"`: «Hay 2 novedades.». Al pulsarlo se insertan, el foco pasa a la primera nueva y se desplaza a ella. Si la persona está en lo más alto y sin foco en la lista, se insertan directamente con el anuncio «Nota nueva de {autor}.».
- La nota publicada por la propia persona se inserta siempre al instante.
- Una nota editada o eliminada por otra persona se reemplaza en el sitio sin avisar (con anuncio `sr-only` «Una nota fue actualizada.»), salvo que se esté editando esa misma nota: en ese caso se conserva el editor y se avisa con `InlineNotice tone="warning"` «Esta nota cambió mientras la editabas.».
- Cuando se abre o se cierra una restricción, el bloque «Restricciones» y la insignia de la pestaña se actualizan.

## 6. Bloque «Restricciones» y «Nota de cierre»

### 6.1 Estructura (`RestrictionsBlock`)

Props: `periods` (de la API, abiertos primero), `scope` (`'request' | 'task'`), `showObject` (true cuando el bloque está en la solicitud), `writeBlockedReason`, `onAddFollowUp(periodId)`, `onOpenTask(taskId)`.

- Encabezado `h2` «Restricciones» con `count` (número total de periodos).
- Sin periodos: `p.text-sm.text-muted-foreground` «Sin restricciones registradas.». En la tarea esto es una línea, no una tarjeta.
- Periodos abiertos: una tarjeta por periodo, ordenadas por inicio (la más antigua arriba, porque es la que más lleva bloqueada); si hay uno de la propia solicitud, va el primero.
- Periodos cerrados: `Section collapsible` «Restricciones cerradas» con contador, cerrada por defecto. Orden: la más reciente primero.

### 6.2 Periodo abierto (`RestrictionPeriodCard variant="open"`)

```
+-------------------------------------------------+
|#(!) Restricción abierta                14 días  |
|#[PRY-0042-T07] Configurar acceso al servidor    |
|#de pruebas                                      |
|# Desde el jue 3 dic 2026 · Bloqueada por        |
|# Ana Torres                                     |
|# Motivo                                         |
|# Falta el acceso al servidor de pruebas.        |
|# 3 notas de seguimiento · última el 16 dic      |
|# [Agregar nota de seguimiento]                  |
|# [Abrir la tarea]                               |
+-------------------------------------------------+
```

- Contenedor: `rounded-xl border border-danger-border bg-danger-subtle p-4` y `border-l-4 border-danger`. `h3` «Restricción abierta» con `OctagonAlert` (`text-danger`). A la derecha, la duración en `font-semibold tabular-nums`.
- Duración (la API entrega los días con un decimal; la web redondea): menos de 1 → «Menos de 1 día»; de 1 a menos de 1,5 → «1 día»; en otro caso `Math.round` → «{n} días». Se abrevia a «{n} d» solo en `title`. Un `title` con la fecha y hora de inicio.
- Objeto: en la solicitud, `IdChip` más título de la tarea (o «Toda la solicitud» si el periodo es de la solicitud). En la tarea, no se repite.
- «Desde el jue 3 dic 2026 · Bloqueada por Ana Torres» (`formatDateOnlyWithWeekday`). Si el periodo es de la migración: `Badge neutral` «Inicio aproximado».
- Motivo: etiqueta `text-meta font-medium` «Motivo» y el texto completo (`whitespace-pre-wrap wrap-break-word`, sin recortar). Sin motivo: «Sin motivo registrado.».
- Seguimiento: «3 notas de seguimiento · última el 16 dic» (`notesCount`, `lastNoteAt`). Con 0 notas: «Aún sin notas de seguimiento.».
- Acciones:
  - `Button` primario (`size="sm"`, `max-sm:min-h-11`) «Agregar nota de seguimiento». Fija el tipo «Seguimiento de la restricción» en la caja (`presetType`), desplaza la caja a la vista y le da el foco. Si `writeBlockedReason`, el botón queda `unavailable` con `DisabledReason` con ese texto.
  - Solo en la solicitud y para el periodo de una tarea: `Button variant="outline" size="sm"` «Abrir la tarea», enlace a `taskHref`.
  - En la tarea, bajo los botones: `text-meta text-muted-foreground` «Para cerrar esta restricción, cambia el estado de la tarea en Resumen.» con el enlace «Ir a Resumen» que cambia de pestaña.
- Fondo y texto: `text-foreground` sobre `bg-danger-subtle`. `text-danger` solo en el icono y el título.

### 6.3 Periodo cerrado (`RestrictionPeriodCard variant="closed"`)

```
v 9 nov → 13 nov 2026 · 4 días
    [PRY-0042-T07] · Cerrada por Julián Gómez
    Motivo: Falló la conexión con el servidor de pruebas.
    Nota de cierre: Llegó el acceso por VPN.
    2 notas de seguimiento
```

- Cada fila es un `details` con `summary` (objetivo táctil `min-h-11`): fechas «9 nov → 13 nov 2026» (de inicio a fin), duración y, en la solicitud, `IdChip` de la tarea. El resumen lleva `aria-label` completo («Restricción del 9 al 13 de noviembre de 2026, 4 días»).
- Contenido: quién cerró («Cerrada por Julián Gómez»), el motivo, la nota de cierre si existe («Sin nota de cierre.» si no) y el número de notas. Cerrada por cambio de estado: «Cerrada por cambio de estado a {estado}.» en lugar del nombre.
- `bg-card rounded-lg`, separación `divide-y`. `Badge neutral` «Inicio aproximado» si es de la migración.

### 6.4 Campo «Nota de cierre» al desbloquear

Hallazgo de la revisión del código: hoy no existe un diálogo de desbloqueo ni de una tarea ni de una solicitud. Una tarea sale de `BLOQUEADA` al elegir el siguiente estado en la tarjeta «Actualizar estado» del detalle de la tarea (`task-detail.tsx`), o con las acciones rápidas de Mi trabajo y del tablero de Planificación. La solicitud se bloquea y desbloquea solo por la API (`POST /requests/{id}/block|unblock`, para jefe y líderes), el MCP y el asistente: la web no tiene pantalla para eso.

Por eso el campo vive en un solo sitio de la web:

- **Tarjeta «Actualizar estado» del detalle de la tarea** (página y panel lateral). Cuando `task.status === 'BLOQUEADA'` y el siguiente paso elegido no es `BLOQUEADA`, aparece entre «Siguiente paso» y «Nota o enlace de evidencia»:

```
Siguiente paso
[Retomar v]
Ahora: Bloqueada.

Nota de cierre (opcional)
+----------------------------------------------------+
|                                                    |
+----------------------------------------------------+
Queda en la Bitácora al cerrar la restricción. Cuenta cómo se resolvió.   0 / 4.000

Nota o enlace de evidencia (opcional)
...
```

- Componente `ClosingNoteField`: props `{ id, value, onChange, required, maxLength, error }`. `Field` con `Textarea` de 3 filas. Etiqueta «Nota de cierre (opcional)»; con `required` (la API informa `closingNoteRequired`): «Nota de cierre (obligatoria)», `aria-required="true"` y, si queda vacía al enviar, el error «Escribe cómo se resolvió la restricción.» con el foco en el campo. Ayuda «Queda en la Bitácora al cerrar la restricción. Cuenta cómo se resolvió.». Contador visible desde el 80 % del límite, como `BlockReasonDialog`.
- Se envía como `closingNote` (recortado) en `PATCH /tasks/{id}/status`; vacío o solo espacios, no se envía. Si la API responde 400 por obligatoriedad, el mensaje del servidor aparece en el `FormError` de la tarjeta y lo escrito se conserva.
- El valor se limpia al cambiar de tarea y tras un cambio de estado exitoso; no se limpia ante un error.
- Las acciones rápidas de Mi trabajo y del tablero de Planificación **no llevan el campo** (no se crea un diálogo nuevo en esta fase): el periodo se cierra sin nota de cierre. La persona puede dejar el cierre como nota «Seguimiento de la restricción» antes de desbloquear.
- Cuando exista una pantalla web de bloqueo o desbloqueo de solicitud, usará `ClosingNoteField` con el mismo texto. Mientras tanto, la bitácora de la solicitud muestra los periodos de solicitud que cree la API, MCP o asistente, como cualquier otro.

## 7. Versiones de una nota (`NoteVersionsDialog`)

```
+--------------------------------------------------------------+
| Versiones de la nota                                    [X]  |
| Nota de Julián Gómez · 17 dic 2026, 10:12                    |
|--------------------------------------------------------------|
| Versión actual                                               |
| Editada el 17 dic 2026, 10:20 por Julián Gómez               |
| Pedimos el acceso a Infraestructura y lo escalamos con       |
| @Rafael Ortiz. Revisamos mañana.                             |
|--------------------------------------------------------------|
| Versión anterior                                             |
| Escrita el 17 dic 2026, 10:12                                |
| Pedimos el acceso a Infraestructura.                         |
|--------------------------------------------------------------|
|                                                   [Cerrar]   |
+--------------------------------------------------------------+
```

- `Dialog size="lg"`. Título «Versiones de la nota». Descripción «Nota de {autor} · {fecha}.».
- Lista `ol` con la versión actual primero (marcada «Versión actual», `Badge accent`) y las anteriores de la más reciente a la más antigua («Versión anterior», y si hay varias «Versión anterior 1», «Versión anterior 2»…). Cada versión: fecha y autor de la edición, y el cuerpo en `RichText surface="plain"`. Las versiones no se pueden restaurar.
- Carga: `Skeleton` de dos bloques. Error: `ErrorState` con «Reintentar». Una nota eliminada no ofrece este diálogo.
- Foco inicial en el título; al cerrar vuelve al enlace «editada» que lo abrió.
- En móvil el diálogo ocupa todo el alto (el `DialogContent` actual ya lo hace por debajo de `sm`).

## 8. Detalle de la tarea: pestaña «Bitácora»

### 8.1 Panel lateral de Planificación (40 rem, claro)

```
+--------------------------------------------------------------+
| [T07]                                                   [X]  |
| Configurar acceso al servidor de pruebas                     |
+--------------------------------------------------------------+
| Resumen   Bitácora (4)   Historial (9)   Evidencia (2)       |
|           ============                                       |
|                                                              |
| +----------------------------------------------------------+ |
| |#(!) Restricción abierta                       14 días    | |
| |# Desde el jue 3 dic 2026 · Bloqueada por Ana Torres      | |
| |# Motivo                                                  | |
| |# Falta el acceso al servidor de pruebas.                 | |
| |# 3 notas de seguimiento · última el 16 dic               | |
| |# [Agregar nota de seguimiento]                           | |
| |# Para cerrar esta restricción, cambia el estado de la    | |
| |# tarea en Resumen. Ir a Resumen                          | |
| +----------------------------------------------------------+ |
|                                                              |
| v Restricciones cerradas (1)                                 |
|                                                              |
| +----------------------------------------------------------+ |
| | Nueva nota en PRY-0042-T07                               | |
| | Tipo [Seguimiento de la restricción v]                   | |
| | La nota queda asociada a la restricción abierta.         | |
| | Nota                                                     | |
| | +------------------------------------------------------+ | |
| | |                                                      | | |
| | +------------------------------------------------------+ | |
| | [@ Mencionar] [# Citar] [Vista previa]       [Publicar]  | |
| +----------------------------------------------------------+ |
|                                                              |
| Mostrar [x Notas] [x Eventos del sistema] [x Restricciones]  |
| Tipo [Todos v]                                               |
|                                                              |
| Hoy                                                          |
| ... entradas ...                                             |
+--------------------------------------------------------------+
```

- Una columna: «Restricciones» (abiertas y cerradas) → caja de escritura → filtros → línea de tiempo.
- La tarea no tiene el filtro «Alcance» ni «Tarea». Muestra además las notas de otros objetos que la citan, como «Mencionada desde…» (5.3).
- En la página `/seguimiento/tareas` la misma pila, sin columna lateral (el `PageLayout` de esa página ya fija el ancho).
- Con la tarea fuera de `BLOQUEADA` y sin periodos, el bloque «Restricciones» se reduce a la línea «Sin restricciones registradas.».

### 8.2 «Resumen» con la tarea bloqueada (claro, parte)

```
+----------------------------------------------------------+
| Actualizar estado                                        |
| Siguiente paso                                           |
| [Retomar v]                                              |
| Ahora: Bloqueada.                                        |
| Nota de cierre (opcional)                                |
| +------------------------------------------------------+ |
| |                                                      | |
| +------------------------------------------------------+ |
| Queda en la Bitácora al cerrar la restricción...         |
| Nota o enlace de evidencia (opcional)                    |
| [______________________________________________]        |
| [Retomar]                                                |
+----------------------------------------------------------+
(!) Motivo del bloqueo: Falta el acceso al servidor de pruebas.
    Ver el seguimiento en la Bitácora
```

## 9. Estados

### 9.1 Carga

- Primera carga de la pestaña: `Skeleton` de la caja de escritura (alto 160 px), de dos tarjetas de nota (alto 96 px) y, en escritorio, de la tarjeta de restricciones (alto 180 px). Contenedor con `aria-busy="true"` y `role="status"` `sr-only` «Cargando la bitácora…».
- Las páginas siguientes y los filtros no reemplazan la lista por esqueletos.

### 9.2 Vacío

- Bitácora de la solicitud sin entradas (con filtros por defecto): `EmptyState` con icono `NotebookPen` en círculo `primary-subtle`, título «La bitácora está vacía», descripción «Aquí queda lo que se dice y se decide en este proyecto, con fecha y firma. Escribe la primera nota.». La caja de escritura sigue visible arriba (si hay permiso).
- Bitácora de la tarea sin entradas: título «Esta tarea aún no tiene notas», descripción «Deja aquí lo que haga falta recordar o decidir sobre la tarea.».
- Con filtros que no dejan nada: `EmptyState` compacto «Ninguna entrada coincide con los filtros.» con el botón «Limpiar filtros».

### 9.3 Solo lectura y sin permiso de escritura

- Proyecto cerrado, retirado o eliminado (`writeBlockedReason` distinto de null): en lugar de la caja de escritura, `InlineNotice tone="info"` con el texto de la API (por ejemplo «El proyecto está cerrado: la bitácora es de solo lectura.»). Si la API no manda texto: «La bitácora es de solo lectura.». Se ocultan «Responder», «Editar», «Eliminar» (los dicta `canEdit` y `canDelete`) y «Agregar nota de seguimiento» queda `unavailable` con el mismo texto como `DisabledReason`. Se conservan la lectura, los filtros, las versiones y «Cargar más antiguos».

### 9.4 Error

- Carga fallida: `ErrorState` dentro de la tarjeta, título «No fue posible cargar la bitácora.», mensaje de la API y botón «Reintentar». 404 (fuera de alcance o inexistente): título «No encontramos esta bitácora.» y descripción «Puede que ya no exista o que no tengas acceso.», sin botón de reintento.
- Error al cargar solo «Restricciones»: `InlineNotice tone="danger" role="alert"` en el bloque «No fue posible cargar las restricciones.» con «Reintentar»; la línea de tiempo sigue funcionando.
- Error al cargar más antiguos: `FormError` bajo el botón y el botón sigue disponible.
- Sin conexión (publicar): `InlineNotice` de la sección 4.3; no hay cola ni reintento automático (la nota no se pierde: queda en el campo).

## 10. Tokens, tema claro y oscuro

Solo tokens semánticos; ningún `bg-blue-*`, `text-gray-*` ni HEX.

| Elemento | Claro («Lienzo Claro») | Oscuro («Dark Tech») |
| --- | --- | --- |
| Fondo de la pestaña | `bg-background` (`#EBF0F7`) | `bg-background` (`#08152E`) |
| Tarjeta de nota, caja de escritura, filas de periodos cerrados | `bg-card rounded-xl shadow-card` (nota: `shadow-sm`) | `bg-card` (superficie derivada del marino) |
| Texto de la nota y del encabezado | `text-foreground` | igual |
| Fechas, autor secundario, ayudas, contador | `text-muted-foreground` | igual |
| Evento del sistema | icono `bg-muted text-muted-foreground`, texto `text-muted-foreground` | igual |
| Insignia «Comentario» | `Badge variant="neutral"` | igual |
| Insignia «Decisión» | `Badge variant="info"` | igual |
| Insignia «Avance» | `Badge variant="success"` | igual |
| Insignia «Seguimiento de la restricción» | `Badge variant="danger"` | igual |
| Nota de restricción | `border-l-4 border-danger` sobre `bg-card` | igual |
| Periodo abierto, apertura de restricción | `bg-danger-subtle border-danger-border`, texto `text-foreground`, icono y título `text-danger` | igual |
| Cierre de restricción | `bg-success-subtle border-success-border`, texto `text-foreground`, icono y título `text-success` | igual |
| Nota eliminada, nota «Mencionada desde» | `border border-dashed border-border-strong bg-transparent`, texto `text-muted-foreground` | igual |
| Menciones y enlaces | `text-link` (nunca `text-primary`); pastilla `bg-primary-subtle` | `text-link` (cian en oscuro) |
| Aviso «Te mencionó» y anillo | `text-link`, `ring-1 ring-primary` | igual |
| Nota resaltada | `ring-2 ring-primary` | igual |
| Insignia de la pestaña | `Badge variant="danger"` | igual |
| Botón principal | `Button` primario (`bg-primary text-primary-foreground`, 4,84:1) | igual |
| Foco | `focus-visible:outline-2 outline-offset-2 outline-ring` (el de `Button`); en filas y tarjetas enfocables `focus-visible:outline-offset-[-2px]` | igual |

- Los pares de color ya existen en el portal (`BlockedReasonBox`, `InlineNotice`, `Badge`, chat). Los pares nuevos son cinco y el implementador los mide en los dos temas antes de dar por buena la vista y anota el ratio en el PR: `text-foreground` sobre `bg-danger-subtle`, `text-foreground` sobre `bg-success-subtle`, `text-link` sobre `bg-primary-subtle` (pastilla de mención) en oscuro, `text-muted-foreground` sobre `bg-muted/40` (vista previa) y `border-danger` de 4 px contra `bg-card` (borde no textual, mínimo 3:1). Si alguno no llega a 4,5:1 (texto) o 3:1 (bordes e iconos), sube el texto a `text-foreground` o usa `bg-card`.
- Radios: `rounded-xl` en tarjetas de nota, caja de escritura y tarjeta de periodo abierto; `rounded-lg` en fichas de códigos, vista previa y filas de periodos cerrados; `rounded-md` en insignias; `rounded-full` en avatares.
- `forced-colors`: las tarjetas llevan `forced-colors:border`; el borde izquierdo de las notas de restricción y los eventos se sustituye por un borde completo del mismo grosor más el icono y la etiqueta (que ya existen); el resaltado de una nota usa `forced-colors:outline-2`.
- Movimiento: ninguno esencial. El desplazamiento suave hasta la nota resaltada y el desvanecido del anillo respetan `motion-reduce`.
- Tipografía: títulos de sección con la clase de encabezado del portal (Montserrat 700, como `font-heading`); el resto, Inter. Monoespaciada solo en `IdChip` y en los bloques de código del texto.

## 11. Accesibilidad

- Landmarks: el contenido está en el `main#contenido` del shell. La columna izquierda es una `section aria-labelledby` apuntando al `h2` «Bitácora»; la derecha, una `aside aria-label="Restricciones del proyecto"` (en la tarea, `section`).
- Encabezados: `h1` de la página (título de la solicitud o de la tarea); `h2` «Bitácora» y «Restricciones»; `h3` por día, título de la caja de escritura y de cada tarjeta de periodo.
- Pestañas: `Tabs` de Radix (`role="tablist"`, flechas izquierda y derecha, `Inicio` y `Fin`). Cada pestaña tiene nombre accesible completo («Bitácora, 1 restricción abierta»).
- La línea de tiempo es una lista (`ol` por día), no `role="feed"`. Las novedades se anuncian con una región `role="status"` `aria-live="polite"` separada; la carga inicial y «Cargar más antiguos» no se anuncian entrada por entrada.
- Cada nota es un `li` con un nombre accesible compuesto por un `sr-only` inicial: «{autor}, {tipo}, {fecha}:» seguido del cuerpo (el chat usa «{autor} dice:»). Los iconos de tipo y de evento llevan `aria-hidden` y la etiqueta está en texto.
- Caja de escritura: combobox (`aria-expanded`, `aria-controls`, `aria-autocomplete`, `aria-activedescendant`), listado `role="listbox"` con `aria-label` «Sugerencias de menciones» o «Sugerencias para citar», opciones `role="option"` con `aria-selected`. Los errores se enlazan con `aria-describedby` y `aria-invalid`.
- Foco: al abrir la pestaña por la persona, el foco queda en la pestaña (no en la caja, para no abrir el teclado virtual). Tras publicar, en la caja. Tras eliminar, en la tarjeta. Tras «Agregar nota de seguimiento», en la caja. Al cerrar un diálogo, en el control que lo abrió (`useDialogReturnFocus` donde el disparador desaparezca). Al terminar la edición, en el enlace «editada» o en el menú de acciones.
- Teclado: nada nuevo global. `Ctrl+Enter` publica solo dentro de los campos. `Escape` cierra el listado, el editor, el campo de respuesta, los diálogos y el menú.
- Objetivos táctiles: 44 px (`pointer-coarse:min-h-11`) en menú de acciones, «Responder», filtros, sumarios de periodos cerrados y opciones de listados.
- Contraste: sección 10. El tipo, el estado de la restricción y «editada»/«eliminada» siempre llevan texto además de color.
- `lang="es"` ya está en el documento. Las fechas con `<time dateTime>` y `title` con la fecha completa.
- Axe sin violaciones serias en la pestaña de la ficha y en la de la tarea, en 1280 y 375 px, en claro y oscuro (criterio 9 del contrato).

## 12. Móvil (375 px)

```
+--------------------------------------+
| Migración del tablero de ventas      |
| [PRY-0042] [En ejecución]            |
| Ficha    Bitácora (!1)               |
|          =========                   |
+--------------------------------------+
| Bitácora                             |
| Notas, decisiones y avances del      |
| proyecto y de sus tareas...          |
|                                      |
| +----------------------------------+ |
| |#(!) Restricción abierta  14 días | |
| |# [PRY-0042-T07] Configurar...    | |
| |# Desde el jue 3 dic 2026 · Ana   | |
| |# Motivo                          | |
| |# Falta el acceso al servidor     | |
| |# de pruebas.                     | |
| |# 3 notas de seguimiento          | |
| |# [Agregar nota de seguimiento]   | |
| |# [Abrir la tarea]                | |
| +----------------------------------+ |
| v Restricciones cerradas (1)         |
|                                      |
| +----------------------------------+ |
| | Nueva nota en PRY-0042           | |
| | Tipo [Seguimiento de la rest. v] | |
| | Nota                             | |
| | +------------------------------+ | |
| | |                              | | |
| | +------------------------------+ | |
| | [@ Mencionar] [# Citar]          | |
| | [Vista previa]                   | |
| | [        Publicar nota        ]  | |
| +----------------------------------+ |
|                                      |
| [Filtros (0) v]                      |
|                                      |
| Hoy                                  |
| +----------------------------------+ |
| |(JG) Julián Gómez                 | |
| |     [Decisión]                   | |
| |     17 dic 2026, 10:12 · editada | |
| |  En la tarea [PRY-0042-T07]      | |
| |  Pedimos el acceso...            | |
| |  [Responder (1)]          [...]  | |
| +----------------------------------+ |
| (i) Plan autorizado · Rafael Ortiz   |
|     17 dic, 09:05 [PRY-0042]         |
|                                      |
|        [Cargar más antiguos]         |
+--------------------------------------+
```

- Una sola columna en este orden: «Restricciones» (abiertas; cerradas plegadas), caja de escritura, filtros y línea de tiempo.
- Las pestañas desplazan en horizontal (`overflow-x-auto`, sin barra visible) y la activa se alinea al abrir.
- Tipo: `Select` de ancho completo, `min-h-11`. Botones «@ Mencionar», «# Citar» y «Vista previa» con `min-h-11`, en una fila que se ajusta; «Publicar nota» ocupa el ancho completo. La ayuda de teclado no se muestra.
- Con puntero grueso `Enter` agrega una línea y se publica con el botón. El listado de sugerencias ocupa el ancho completo y se abre sobre el campo; su alto máximo respeta el teclado virtual (`max-h-[40dvh]`). El contenedor de la pestaña no usa `100vh`.
- Filtros: un botón «Filtros (n)» (`aria-expanded`, `n` es el número de filtros distintos del valor por defecto) que despliega la barra de la sección 5.1 en una columna. Cerrado por defecto.
- Nota: avatar `sm`; el nombre en la primera línea, la insignia y la fecha en la segunda, que se ajusta. Menú de acciones y «Responder» con 44 px. Las respuestas con `ml-3` en lugar de `ml-6`.
- Periodos cerrados: filas a todo el ancho; el sumario puede ocupar dos líneas.
- Diálogo de versiones y de confirmación: ocupan todo el alto.
- Sin desplazamiento horizontal de la página a 375 px; los códigos largos y los enlaces usan `break-all` o `wrap-break-word`.
- Indicador de desarrollo de Next: en pruebas con servidor de desarrollo puede tapar el botón «Publicar nota» a 375 px; se resuelve en la prueba (ver `e2e`), no en la interfaz.

## 13. Datos que la API debe entregar (dependencias de la presentación)

La web no calcula reglas. Si alguno de estos datos falta en el contrato, se pide a `apps/api`; no se infiere en la web.

1. **Nota:** `id`, `type`, `body` (nulo si está eliminada), `authorUserId`, `authorName`, `authorActive`, `createdAt`, `editedAt`, `editableUntil` (nulo si no se puede editar), `canEdit`, `canDelete`, `parentId`, `replies[]`, `mentions[{ userId, name }]`, `deleted` (`{ at, byUserId, byName }` o nulo), `objectCode` y `objectKind` (`REQUEST` o `TASK`), `taskId`, `taskCode`, `taskTitle`, `taskDeleted`, `restrictionPeriodId`, `mentionedFrom` (`{ code }` si es una nota de otro objeto que cita este) y `revisionCount`.
2. **Evento del sistema:** `id`, `kind`, `text` (en español), `actorName`, `at`, `code` y `taskId` si aplica.
3. **Evento de restricción:** `id`, `kind` (`OPENED` o `CLOSED`), `periodId`, `at`, `actorName`, `code`, `taskId`, `taskTitle`, `reason`, `closingNote`, `closedBy` (`DESBLOQUEO` o `CAMBIO_ESTADO`), `closedByStatusLabel`, `durationDays` y `origin`.
4. **Personas mencionables:** la búsqueda de personas del chat acepta `requestId` y devuelve solo quien puede ver esa solicitud. La respuesta de publicar incluye `ignoredMentions[]` (nombres) por si alguna se ignoró.
5. **Respuesta de la línea de tiempo (nivel superior):** `items[]` (notas, eventos del sistema y eventos de restricción, ordenados), `nextCursor`, `totals.notes`, `taskOptions[{ id, code, title }]`, `writeBlockedReason` (nulo si se puede escribir), `limits { maxChars, editMinutes }` y `closingNoteRequired`.
6. **Restricciones** (`GET .../restrictions`): por periodo `id`, `taskId`, `taskCode`, `taskTitle`, `startedAt`, `startedByName`, `reason`, `endedAt`, `endedByName`, `closingNote`, `closedBy`, `closedByStatusLabel`, `origin`, `durationDays`, `notesCount`, `lastNoteAt` e `isOpen`. En el nivel superior, `closingNoteRequired` y `writeBlockedReason`.
7. **Códigos:** `GET /codes/{code}` como hoy (sin permiso, sin ficha y sin título).
8. **Enlaces de notificación:** `?tab=bitacora&nota=<id>` en la ficha y en la tarea (contrato 4.5).
9. **Versiones** (`GET /project-notes/{id}/revisions`): `{ body, editedAt, editedByName, isCurrent }[]`.
10. **Persona que mira:** `myUserId` sale de `useActor`; se usa solo para destacar menciones y para escribir «ti» en «eliminada por ti».

## 14. Criterios de aceptación visuales

- [ ] Existe una pestaña «Bitácora» en la ficha de la solicitud (Solicitudes y Portafolio) y en el detalle de la tarea, página y panel de Planificación; «Ficha», «Resumen», «Historial» y «Evidencia» se ven y se comportan como antes.
- [ ] La pestaña de la solicitud muestra la insignia con el número de restricciones abiertas; sin abiertas, no hay insignia.
- [ ] Una nota se ve con avatar, autor, insignia de tipo (icono y etiqueta), fecha y hora, cuerpo y respuestas; la marca «editada» abre las versiones; una nota eliminada muestra «Nota eliminada por {persona} el {fecha}» sin texto.
- [ ] Un `<script>` escrito en una nota se ve como texto literal.
- [ ] `@` abre sugerencias de personas; `#` abre sugerencias de solicitudes y tareas; elegir una inserta el código; la vista previa muestra el render sin fichas resueltas.
- [ ] Un código citado se ve como `IdChip` y, en la nota publicada, como ficha con título y estado; sin permiso solo se ve el chip.
- [ ] La nota de otro objeto que cita la tarea aparece como «Mencionada desde {código}» con borde discontinuo y enlace «Abrir nota».
- [ ] Con una restricción abierta, el tipo preseleccionado es «Seguimiento de la restricción» y la nota queda asociada; sin restricción abierta esa opción no existe.
- [ ] El bloque «Restricciones» muestra el periodo abierto con desde cuándo, días, motivo completo, número de notas de seguimiento y «Agregar nota de seguimiento»; los cerrados están plegados con fechas, duración y nota de cierre.
- [ ] Los eventos «Restricción abierta» y «Restricción cerrada» se distinguen sin depender del color (icono, título y tarjeta).
- [ ] Los eventos del sistema se pueden ocultar con «Eventos del sistema»; los filtros «Tipo», «Alcance» y «Tarea» funcionan y «Limpiar filtros» los restablece.
- [ ] Al desbloquear una tarea desde su detalle aparece «Nota de cierre (opcional)»; fuera de ese caso no aparece.
- [ ] En un proyecto cerrado no hay caja de escritura ni acciones de escritura y se muestra el aviso de solo lectura; la lectura funciona.
- [ ] Una novedad de otra persona no desplaza lo que se lee: aparece «Mostrar {n} novedades».
- [ ] Una nota enlazada desde una notificación se resalta y recibe el foco.
- [ ] 375 px sin desplazamiento horizontal, objetivos táctiles de 44 px, claro y oscuro sin pares de color por debajo de 4,5:1 (texto) ni 3:1 (iconos y bordes de controles), axe sin violaciones serias.
- [ ] Todos los textos visibles están en español con tildes y coinciden con los de esta especificación.

## 15. Puntos abiertos

Cada punto lleva una recomendación. Se resuelven adoptándola (sección 16).

1. **Dónde vive la pestaña «Bitácora» de la solicitud.** Opciones: pestaña dentro de `FichaView`; pestaña en Planificación; panel lateral desde cualquier lista; ruta propia. Recomendación: pestaña en `FichaView` y enlace desde Planificación.
2. **Orden de las pestañas de la tarea.** Recomendación: «Resumen · Bitácora · Historial · Evidencia».
3. **Dónde va la «Nota de cierre».** El contrato dice «en los diálogos de desbloqueo existentes», pero no hay ninguno: la tarea se desbloquea desde la tarjeta «Actualizar estado» y las acciones rápidas, y la solicitud no tiene pantalla de bloqueo. Recomendación: el campo solo en la tarjeta «Actualizar estado» del detalle de la tarea; sin diálogo nuevo ni pantalla de bloqueo de solicitud en esta fase.
4. **Tipo de las notas durante una restricción abierta.** El contrato dice que la API asigna `RESTRICCION` sola y que la persona puede elegir «Nota de seguimiento de la restricción». Recomendación: con un periodo abierto el selector ofrece «Seguimiento de la restricción» (por defecto), «Comentario», «Decisión» y «Avance»; todas quedan asociadas al periodo. Si la API prefiere forzar `RESTRICCION`, la interfaz oculta las otras opciones y muestra el tipo fijo.
5. **Enter en la caja de escritura.** Recomendación: `Enter` agrega una línea y `Ctrl+Enter` publica (a diferencia del chat, una nota es un texto largo); con puntero grueso, solo el botón.
6. **Orden y posición de la caja.** Recomendación: la más reciente primero y la caja arriba.
7. **Lista por día frente a `role="feed"`.** Recomendación: `ol` por día más región de estado para las novedades. `role="feed"` exige gestionar `aria-posinset` y `aria-setsize` con paginación por cursor y no aporta más aquí.
8. **Personas mencionables.** La web debe avisar al escribir quién no recibirá el aviso. Recomendación: la búsqueda de personas del chat con `requestId`; si el implementador no la amplía, la respuesta de publicar trae `ignoredMentions` y se avisa después de publicar.
9. **Cómo se citan tareas.** Recomendación: `#` y botón «# Citar», con la búsqueda global existente; se insertan códigos, no títulos.
10. **Vista previa.** Recomendación: sin fichas resueltas (solo chips) para no consultar `GET /codes/{code}` por cada pulsación.
11. **Borradores.** Recomendación: en memoria del panel (sobreviven al cambio de pestaña, no a recargar). No se usa `localStorage`, como en el chat.
12. **Novedades.** Recomendación: botón «Mostrar {n} novedades» que no desplaza la lectura.
13. **Nota enlazada que no está en la primera página.** Recomendación: cargar hasta 5 páginas; si no aparece, aviso «La nota que buscabas ya no está disponible en esta lista.». Sin parámetro nuevo en la API.
14. **Redondeo de la duración.** Recomendación: menos de 1 día → «Menos de 1 día»; en otro caso, entero más cercano con «día» o «días».
15. **Periodos cerrados.** Recomendación: plegados por defecto, como filas con `details`.
16. **Insignia en la pestaña de la solicitud.** Recomendación: insignia roja con el número de restricciones abiertas (visible sin abrir la pestaña); requiere un `GET /requests/{id}/restrictions` ligero al cargar la ficha.
17. **Contador de la pestaña de la tarea.** Recomendación: cargar la primera página al montar (como el historial) y mostrar «Bitácora (n)» con `totals.notes`.
18. **Ventana de edición.** Recomendación: mostrar «Puedes editarla hasta las {hora}» con el dato de la API; no hay cuenta regresiva; si vence con el editor abierto, el 409 se muestra en el editor.
19. **Acciones rápidas sin «Nota de cierre».** Mi trabajo y el tablero de Planificación mueven una tarea de «Bloqueada» a «En curso» sin diálogo. Recomendación: no añadir diálogo; el periodo se cierra sin nota de cierre y el enlace «Ver el seguimiento en la Bitácora» ayuda a dejar el cierre como nota antes.
20. **Nota de cierre obligatoria.** El parámetro `CIERRE_RESTRICCION_OBLIGATORIO` puede activarse. Recomendación: la API informa `closingNoteRequired` y el campo cambia a «(obligatoria)»; el 400 del servidor es la red de seguridad.
21. **`CodeCard` y el módulo Chat.** Recomendación: reutilizarlo tal cual; si `resolveCodeCached` dependiera del módulo Chat habilitado, extraer un hook sin cambiar el chat.
22. **Nombre de la acción.** Recomendación: «Agregar nota de seguimiento» para el botón y «Seguimiento de la restricción» para el tipo.

## 16. Resoluciones

Todas las recomendaciones de la sección 15 se adoptan. Ninguna contradice `bitacora-proyecto.md`. Detalle de las que tocan al contrato:

1. **Pestaña de la solicitud:** pestaña «Bitácora» dentro de `FichaView`, junto a «Ficha». Planificación enlaza a ella desde la zona de acciones de la solicitud. Las dos rutas de la ficha (`/demanda/solicitudes/:id` y `/seguimiento/portafolio/:id`) la heredan sin cambios.
2. **Pestañas de la tarea:** «Resumen · Bitácora · Historial · Evidencia». «Historial» se mantiene.
3. **«Nota de cierre»:** el contrato presupone «diálogos de desbloqueo existentes». La revisión del código muestra que no los hay (la tarea se desbloquea desde el formulario de estado del detalle y desde acciones rápidas; la solicitud no tiene pantalla de bloqueo en la web). Se adopta el campo en la tarjeta «Actualizar estado» del detalle de la tarea y no se crean diálogos nuevos. La API sigue aceptando `closingNote` en los tres endpoints; las acciones rápidas y la solicitud cierran sin nota. Esto no contradice el contrato (D4: la nota es opcional) pero el paso de la web debe tenerlo presente.
4. **Tipos durante una restricción:** selector con «Seguimiento de la restricción» por defecto; las demás opciones envían su tipo con `restrictionPeriodId`. Dependencia para el backend: aceptar `COMENTARIO`, `DECISION` y `AVANCE` con `restrictionPeriodId` (contrato 4.3, «o la persona elige…»). Si el backend decide forzar `RESTRICCION`, la web oculta las otras opciones; el cambio es de una línea en `bitacora-composer.tsx`.
5. **Resto (5 a 22):** adoptadas tal como están escritas. Dependencias nuevas de datos: sección 13, en especial `requestId` en la búsqueda de personas (13.4), `taskOptions`, `totals.notes`, `writeBlockedReason`, `closingNoteRequired`, `editableUntil` y `ignoredMentions`. Si el backend no puede entregar alguna, la sección 15 indica la alternativa de la web.
