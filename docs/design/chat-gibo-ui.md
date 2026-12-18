# BL-091 · Chat GIBO: especificación visual y de interacción (fase 1)

Solo especificación: no hay código de la app en este cambio. Diseña sobre el contrato funcional `docs/design/chat-gibo.md` (reglas, secciones 4 a 9, y criterios de la sección 11). No cambia ninguna regla de negocio: permisos, ventana de edición, límites, menciones válidas, no leídos y agrupación de notificaciones los resuelve `apps/api`; la web solo los presenta. Todo dato que el contrato no trae figura en la sección 13 y en los puntos abiertos (sección 15).

Alcance de la fase 1: app «Chat» en `/chat`, entrada en el selector de apps, icono con contador en la cabecera de todas las pantallas, lista de conversaciones, hilo, compositor, menciones, códigos vivos, panel de detalles, diálogos de nueva conversación y de explorar canales, y los estados vacío, carga, error y reconexión. Fuera de alcance (fases 2 a 4): adjuntos, hilos, reacciones, fijados, compartir desde solicitud/tarea/reunión, búsqueda de texto, presencia, «escribiendo…», silenciar, resumen por correo, reporte de mensajes y Web Push. Nada de IA ni de integraciones externas.

Ejemplo usado en todas las pantallas (nombres ficticios): Rafael Ortiz, Ana Torres y Julián Gómez conversan en el grupo «Equipo BI»; existen el canal público «#anuncios-gibo» (solo anuncios), el canal de proceso «#Gestión de demanda» y un directo con Rafael. La persona que mira es Ana Torres (integrante). Hoy ficticio: jueves 17 de diciembre de 2026, 10:42.

## Archivos previstos

Nuevos, en `apps/web/src/app/chat/`:

| Archivo | Contenido |
| --- | --- |
| `page.tsx` | Título «Chat», protege con el módulo `chat`, lee `searchParams` (`c`, `m`, `archivadas`) y monta `ChatView`. |
| `chat-view.tsx` | Contenedor de tres columnas; decide qué columnas se ven según el ancho y `c`. |
| `layout.tsx` | Solo exporta `viewport` con `interactiveWidget: 'resizes-content'` (punto abierto 9). |

Nuevos, en `apps/web/src/components/chat/`:

| Archivo | Contenido |
| --- | --- |
| `chat-provider.tsx` | Proveedor en `AppShell`: un solo SSE por pestaña, contador, estado de conexión, respaldo por sondeo. Expone `useChat()` y `useChatUnread()`. |
| `chat-trigger.tsx` | Icono de la cabecera con contador (sección 2.3). |
| `connection-banner.tsx` | Aviso de conexión (sección 9.4). |
| `conversation-list.tsx`, `conversation-row.tsx` | Lista, filtro, búsqueda y fila. |
| `chat-avatar.tsx` | Avatar de persona, grupo o canal. |
| `thread-header.tsx`, `message-list.tsx`, `message-item.tsx`, `message-actions.tsx`, `message-editor.tsx` | Hilo. |
| `message-body.tsx`, `code-card.tsx` | Render seguro del texto, menciones y códigos vivos. |
| `composer.tsx`, `mention-listbox.tsx` | Compositor y menciones. |
| `details-panel.tsx`, `member-list.tsx` | Panel de detalles y miembros. |
| `new-conversation-dialog.tsx`, `add-members-dialog.tsx`, `people-picker.tsx`, `explore-channels-dialog.tsx`, `rename-dialog.tsx` | Diálogos. |

Nuevos en `apps/web/src/lib/`: `chat.ts` (funciones sobre el cliente tipado generado y el SSE con `fetch` y `credentials: 'include'`; sin tipos copiados a mano) y `chat-format.ts` (solo presentación: hora de la fila, separador de día, iniciales, `99+`, parser de formato mínimo).

Modificados (cambios aditivos y mínimos):

| Archivo | Cambio |
| --- | --- |
| `lib/navigation.ts` | `AppId` pasa a `'demanda' \| 'chat'`; nueva `NavApp` «Chat»; nuevo `ModuleKey` `chat`; un grupo de menú con `appId: 'chat'`. |
| `components/app-shell.tsx` | Envuelve con `ChatProvider` y añade `<ChatTrigger />` junto a la campana. |
| `components/mobile-nav.tsx` | Añade `<ChatTrigger />` junto a la campana; la marca se oculta por debajo de 400 px (punto abierto 2). |
| `components/app-switcher.tsx`, `app/aplicaciones/aplicaciones-view.tsx` | Pastilla de no leídos en el ítem y la tarjeta de «Chat» (sección 2.1). |
| `components/status-badge.tsx` | Solo si faltara un `kind` para el estado de la ficha de un código; se reutilizan los existentes de solicitud, fase y tarea. |

## 1. Decisiones de diseño

| # | Decisión | Motivo |
| --- | --- | --- |
| 1 | Una sola pantalla `/chat` con tres columnas en escritorio (lista 320 px, hilo, detalles 320 px) y navegación por URL (`?c=`) en móvil. | Es el modelo mental de Teams y Slack; cada conversación tiene URL propia, el botón «Atrás» funciona y el enlace de las notificaciones (`/chat?c=…&m=…`) abre el punto exacto. |
| 2 | Burbujas: las propias a la derecha en `bg-primary-subtle`, las ajenas a la izquierda en `bg-card`, sobre un fondo de hilo `bg-background`. | Mismo patrón que el asistente del portal (`bg-primary-subtle` para lo propio) y coherente con «Lienzo Claro»: tarjetas que flotan sobre el lienzo. A 375 px una burbuja se lee mejor que una fila a todo ancho. |
| 3 | Un solo orden de lista (por último mensaje) con filtro «Todas / Directos / Grupos / Canales», no tres secciones. | Una lista cronológica evita buscar en tres sitios cuando se espera una respuesta; el filtro cubre la agrupación que pide el contrato. |
| 4 | Contador de la cabecera en `bg-primary`; si hay menciones sin leer, en `bg-destructive`. | La campana ya usa `bg-destructive`; un segundo círculo rojo igual no se distinguiría. El rojo queda para lo que requiere atención (mención). |
| 5 | Detalles de la conversación: columna fija desde 1280 px; por debajo, `Sheet` derecho. En móvil, pantalla completa. | A 1024 px el menú lateral ya ocupa 256 px; tres columnas no caben. |
| 6 | Nunca solo color: cada estado lleva texto o icono (no leído = número y negrita; mención = «@» y texto para lector de pantalla; error de envío = icono y texto). | Marca GIBO y WCAG 1.4.1. |
| 7 | La web no calcula permisos: el hilo y el compositor leen banderas de la API (`canEdit`, `canPost`, `postBlock`…). | `00-estandar-portales`: las reglas de negocio no se duplican (sección 13). |
| 8 | Sin `PageHeader` en `/chat`: el `h1` «Chat» vive en el encabezado de la lista. | La pantalla aprovecha toda la altura para el hilo; un `PageHeader` con descripción restaría unos 90 px y el chat no tiene filtros de página. Sigue habiendo un único `h1`. |
| 9 | Sin formato enriquecido en el compositor (sin barra de herramientas). Una línea de ayuda en escritorio. | El contrato fija un formato mínimo en texto plano; una barra de herramientas prometería más de lo que la fase 1 entrega. |

## 2. Integración global

### 2.1 App «Chat» en el selector (`/aplicaciones` y `AppSwitcher`)

Entrada nueva en `NAV_APPS` (después de «Demanda» y antes de las «Próximamente»):

| Campo | Valor |
| --- | --- |
| `id` | `'chat'` |
| `name` | «Chat» |
| `icon` | `MessagesSquare` (lucide) |
| `shortDescription` | «Mensajes directos, grupos y canales.» |
| `description` | «Conversa con tu equipo dentro de GIBO: mensajes directos, grupos y canales por proceso.» |
| `homeHref` | `/chat` |
| `moduleKey` | `chat` (los tres roles de área y `ADMIN`) |

- `AppSwitcher` (cabecera y cajón): el ítem se pinta igual que los demás (icono en `bg-primary-subtle text-link`, nombre, descripción corta). Con no leídos, una pastilla a la derecha del nombre: `rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums`, con texto para lector de pantalla «, N mensajes sin leer» dentro del nombre accesible. Sin no leídos no hay pastilla. El estado «aplicación actual» (`Check`, `aria-current`) no cambia.
- `/aplicaciones` (`AppCard`): tarjeta normal (no `featured`). El mismo texto «N sin leer» como pastilla junto al título, no dentro del enlace extendido: va en el mismo `h3` como `<span>` para no crear un segundo enlace. Ejemplo: `Chat  [3 sin leer]`.
- Ambos leen `useChatUnread()` (devuelve 0 si no hay proveedor), sin recibir props nuevas.
- Menú lateral con la app «Chat» activa: un grupo `{ id: 'chat', appId: 'chat', label: 'Chat' }` con un ítem `{ href: '/chat', label: 'Conversaciones', moduleKey: 'chat', icon: MessagesSquare }`. Sin pastilla en el menú (punto abierto 8).
- Miga de pan (`WorkspaceCrumbs`): «Workspace › Chat», sin cambios de código.

### 2.2 Ruta, título y protección

- Ruta `/chat`. `metadata.title`: «Chat». Parámetros: `c` (id de conversación, UUID), `m` (id de mensaje al que saltar), `archivadas=1` (lista de archivadas).
- Sin permiso del módulo: `NoAccessNotice` existente. Con `c` inexistente o ajeno la API responde 404; el hilo muestra el error de la sección 9.3.

### 2.3 Icono con contador en la cabecera (`ChatTrigger`)

```
 Escritorio (≥ 1024 px, barra h-12)
 ... [ Buscar ]                      [✦ Asistente] [💬³] [🔔²] [Ana ▾]
                                                   ↑ nuevo, a la izquierda de la campana

 Móvil (< 1024 px, barra h-14)
 [☰] [GIBO]                    [🔍] [✦] [💬³] [🔔²]  [◐] [Ana]
```

Orden de derecha a izquierda de los controles de acción: campana, chat, asistente. Es un enlace (`Link` a `/chat`), no un menú: el chat es una pantalla, no un desplegable.

| Prop | Tipo | Notas |
| --- | --- | --- |
| `className` | `string?` | Igual que `NotificationBell`. |

- Visible solo con el módulo `chat` permitido y sesión iniciada; si no, no se pinta (igual que la campana).
- Contenedor: `buttonVariants({ variant: 'ghost', size: 'icon' })` con `relative`; icono `MessagesSquare` (`aria-hidden`). `LabelTooltip` «Chat» solo en escritorio.
- Insignia (misma geometría que la campana): `absolute -right-1 -top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 text-[11px] font-semibold leading-none tabular-nums ring-2 ring-card`.
  - Sin menciones sin leer: `bg-primary text-primary-foreground` (4,84:1 documentado).
  - Con menciones sin leer: `bg-destructive text-destructive-foreground` y el número es el de no leídos totales (no el de menciones).
  - `99+` por encima de 99. Con 0 no se pinta.
- Nombre accesible, que contiene el texto visible de la insignia (WCAG 2.5.3): «Chat», «Chat, 5 sin leer» o «Chat, 5 sin leer, 2 con mención». Con más de 99: «Chat, 99+ sin leer».
- En `/chat` lleva `aria-current="page"` y fondo `bg-accent`.
- Anuncio a lectores de pantalla: el proveedor tiene una región `role="status" aria-live="polite" aria-atomic="true"` con `sr-only`. Cuando el total sube y la persona **no** tiene abierta una conversación visible, anuncia pasados 2 s sin más cambios: «Tienes 3 mensajes sin leer en el chat.» o, si subieron las menciones, «Te mencionaron en el chat.». No anuncia al bajar ni durante la carga inicial.
- Estados de carga y error: mientras llega el primer valor no se pinta insignia (el icono sí). Si `GET /chat/unread` falla, no se pinta insignia y no se muestra error (la pantalla `/chat` lo explicará); se reintenta con el estado de conexión de la sección 9.4.

## 3. Estructura de `/chat`

Contenedor `ChatView`: una tarjeta `overflow-hidden rounded-xl bg-card shadow-card` con tres columnas separadas por `border-l border-border/60`. El hilo usa `bg-background` para que las burbujas ajenas (`bg-card`) floten sobre el lienzo.

Alturas: la página no se desplaza; solo la lista y el hilo.

| Ancho | Altura del contenedor | Columnas visibles |
| --- | --- | --- |
| ≥ 1280 px (`xl`) | `h-[calc(100dvh-5rem)]` (barra h-12 + `py-4` del `main`), mínimo `min-h-[32rem]` | Lista 320 px · Hilo · Detalles 320 px (abiertos por defecto, se pueden cerrar) |
| 1024 a 1279 px | igual | Lista 288 px · Hilo. Detalles en `Sheet` |
| 768 a 1023 px | `h-[calc(100dvh-5.5rem)]` (barra móvil h-14 + `py-4`) | Lista 288 px · Hilo. Detalles en `Sheet` |
| < 768 px | `h-[calc(100dvh-3.5rem)]`, a sangre (`-mx-4 -my-4`, sin radio ni sombra) | Lista **o** hilo, según `c`. Detalles en `Sheet` a pantalla completa |

```
 ≥ 1280 px
┌────────────┬────────────────────────────────────────────────────────────────────────────┐
│ Menú       │ ┌─ Lista 320 ──────┬─ Hilo ──────────────────────────┬─ Detalles 320 ───┐ │
│ lateral    │ │ Chat   [✎] [🧭]  │ (EE) Equipo BI · 3 miembros  [i]│ Detalles      [✕]│ │
│ (marino)   │ │ [Buscar…      ]  │ ┌ banner de conexión (si aplica)┤ ...              │ │
│            │ │ (Todas)Directos… │ │                                │                  │ │
│            │ │ ─────────────    │ │    Hoy                         │                  │ │
│            │ │ ▌Equipo BI    ③  │ │ (RO) Rafael Ortiz              │                  │ │
│            │ │  Rafael: Listo…  │ │ ┌──────────────────┐ 10:38     │                  │ │
│            │ │ ...              │ │ └──────────────────┘           │                  │ │
│            │ │                  │ │          ┌─────────────┐ 10:40 │                  │ │
│            │ │                  │ │          └─────────────┘       │                  │ │
│            │ │                  │ │ [ Escribe un mensaje…   ] [➤]  │                  │ │
│            │ └──────────────────┴─────────────────────────────────┴──────────────────┘ │
└────────────┴────────────────────────────────────────────────────────────────────────────┘
```

Sin conversación elegida (escritorio, `c` ausente): el hilo muestra el estado «Elige una conversación» (sección 9.2) y no hay columna de detalles. Al entrar a `/chat` sin `c` no se abre ninguna conversación automáticamente (abrir la última movería el contador sin que la persona lo decida).

## 4. Lista de conversaciones (`ConversationList`)

```
┌──────────────────────────────┐
│ Chat                [✎] [🧭] │  h1 «Chat» · botones icono 36 px (44 px táctil)
│ [🔍 Buscar conversaciones  ] │
│ (Todas)(Directos)(Grupos)(Canales)
├──────────────────────────────┤
│▌(EB) Equipo BI      10:42  │  ← seleccionada: bg-primary-subtle + barra izquierda
│      Rafael: Listo, lo…  ②│
│ (RO) Rafael Ortiz     Ayer │
│      Tú: Gracias           │
│ (#)  anuncios-gibo    lun  │
│      Julián: Nuevo hor… ⑤ │  ⑤ = no leídos
│ (#)  Gestión de demanda  12 jul
│      Sin mensajes todavía  │
├──────────────────────────────┤
│ Ver conversaciones archivadas│
└──────────────────────────────┘
```

| Prop de `ConversationList` | Tipo | Notas |
| --- | --- | --- |
| `selectedId` | `string \| null` | Para `aria-current`. |
| `onNewConversation`, `onExploreChannels` | `() => void` | Abren los diálogos. |
| `className` | `string?` | |

- Encabezado: `h1` «Chat» (`font-heading text-base font-bold`), a la derecha dos botones icono `ghost`: `SquarePen` «Nueva conversación» y `Compass` «Explorar canales» (`aria-label` igual al texto, `LabelTooltip`; 36 px, `pointer-coarse:min-h-11 min-w-11`).
- Búsqueda: `Input` con `aria-label` «Buscar conversaciones», placeholder «Buscar conversaciones», icono `Search`. Filtra en el cliente por nombre sobre las conversaciones ya cargadas (no busca en mensajes; eso es fase 3). Se limpia con el botón `X` «Borrar búsqueda».
- Filtro: `SegmentedRadio` con las opciones «Todas», «Directos», «Grupos», «Canales» (`name="chat-filtro"`, `labelledBy` apunta a un `sr-only` «Tipo de conversación»). `optionClassName="pointer-coarse:min-h-11"`.
- Lista: `<ul aria-label="Conversaciones">`, `overflow-y-auto`, sobre `bg-card`. Cada fila es un `<li>` con un `Link` a `/chat?c={id}`.
- Pie: botón `link` «Ver conversaciones archivadas» (lleva a `?archivadas=1`). En esa vista el encabezado cambia a un botón «Volver a conversaciones» (`ArrowLeft`) y el `h1` sigue siendo «Chat»; el título de la lista pasa a un `h2` «Archivadas». Las filas archivadas llevan el icono `Archive` y el texto «Archivada» en la línea 2.

### 4.1 `ConversationRow`

| Prop | Tipo | Notas |
| --- | --- | --- |
| `conversation` | tipo generado de `GET /chat/conversations` | Sin tipos copiados a mano. |
| `selected` | `boolean` | `aria-current="true"`. |

- Altura mínima 64 px (`min-h-16`), `px-3 py-2`, `gap-3`. Hover `hover:bg-muted/60`. Seleccionada: `bg-primary-subtle` y barra izquierda `before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r before:bg-primary` (la barra y `aria-current` son la pista que no depende del color).
- `ChatAvatar` de 40 px a la izquierda:

| Tipo | Contenido | Estilo |
| --- | --- | --- |
| Directo | Iniciales de la otra persona (2 letras, mayúsculas) | `rounded-full bg-primary-subtle text-link text-sm font-semibold` |
| Grupo | Icono `Users` | `rounded-full bg-primary-subtle text-link` |
| Canal público | Icono `Hash` | `rounded-lg bg-primary-subtle text-link` |
| Canal privado | Icono `Hash` con `Lock` pequeño (12 px) abajo a la derecha | igual |
| Canal «solo anuncios» | Icono `Megaphone` | igual |

  Un solo tono para todos los avatares (punto abierto 12). El avatar es decorativo (`aria-hidden`); el tipo se dice en el nombre accesible de la fila.
- Línea 1: nombre (`truncate text-sm`, `font-semibold` si hay no leídos, `font-medium` si no). Directo: nombre de la otra persona, con « (inactivo)» si está inactiva. Grupo sin nombre: los nombres de los miembros separados por coma, truncados. Canal: sin la almohadilla en el texto (el icono la aporta) salvo el canal de proceso, cuyo nombre ya lo trae el API como «#Gestión de demanda»; se muestra tal cual. A la derecha, la hora del último mensaje (`text-xs text-muted-foreground tabular-nums`): hoy `HH:mm`; ayer «Ayer»; en los últimos 6 días el día abreviado («lun»); antes «12 jul»; con otro año «12 jul 2025».
- Línea 2: vista previa (`truncate text-meta text-muted-foreground`). Formato: directo propio «Tú: texto»; grupo o canal ajeno «Rafael: texto»; mensaje eliminado «Mensaje eliminado»; mensaje del sistema el texto tal cual; sin mensajes «Sin mensajes todavía». Saltos de línea y formato mínimo se muestran como texto plano en una línea.
- A la derecha de la línea 2, hasta dos pastillas (mismo estilo de la insignia de la cabecera pero sin anillo):
  - Menciones sin leer: `@ 2` en `bg-destructive text-destructive-foreground`.
  - No leídos: `5` en `bg-primary text-primary-foreground`. Con menciones, la cuenta de no leídos las incluye.
  - `99+` por encima de 99.
- Nombre accesible del enlace (lo arma el componente; sin duplicar la lectura del contenido visible): «{nombre}, {tipo}, {N} sin leer, {M} con mención, último mensaje {hora relativa}: {vista previa}», donde `{tipo}` es «mensaje directo», «grupo», «canal público», «canal privado» o «canal de proceso». Se omiten los fragmentos vacíos. Esto cumple WCAG 2.5.3 porque contiene el texto visible de nombre y de las pastillas.
- Los mensajes de canales sin mención suben el contador, no generan notificación (contrato 4.4): la fila lo refleja igual que cualquier no leído.

### 4.2 Orden y actualización

El orden es el de la API (por `lastMessageAt`). Con `message.created` la fila sube a la primera posición sin animación de salto: solo cambia el contenido; si la persona está leyendo la lista (el puntero sobre ella o el foco dentro), la reordenación se pospone hasta que salga, para no mover el objetivo bajo el cursor. La conversación abierta y visible no suma no leídos.

## 5. Hilo (`Thread`)

### 5.1 Encabezado (`ThreadHeader`)

```
┌──────────────────────────────────────────────────────────────┐
│ [←]  (EB)  Equipo BI                                    [ⓘ] │
│            Grupo · 3 miembros                                │
└──────────────────────────────────────────────────────────────┘
```

| Prop | Tipo | Notas |
| --- | --- | --- |
| `conversation` | detalle de `GET /chat/conversations/{id}` | |
| `detailsOpen` | `boolean` | Estado del panel o del `Sheet`. |
| `onToggleDetails` | `() => void` | |
| `onBack` | `() => void` | Solo `< 768 px`. |

- Altura `h-14`, `bg-card`, `border-b border-border/60`, `px-3`. Botón «Volver a conversaciones» (`ArrowLeft`, `ghost`, 44 px) solo por debajo de 768 px; es un `Link` a `/chat`.
- `h2` con el nombre (`truncate font-semibold`), con `tabIndex={-1}` para recibir el foco al abrir en móvil. Segunda línea (`text-meta text-muted-foreground truncate`): directo «Mensaje directo» (o «Persona inactiva»); grupo «Grupo · 3 miembros»; canal «Canal público · 23 miembros» o «Canal privado · 4 miembros»; canal de proceso «Canal del proceso · 23 miembros»; con descripción en canales, se añade « · {descripción}» truncada. Singular: «1 miembro».
- Botón de detalles: icono `Info`, `aria-label` «Detalles de la conversación», `aria-pressed` en escritorio ≥ 1280 px (abre y cierra la columna) y `aria-haspopup="dialog"` por debajo (abre el `Sheet`). 36 px, 44 px táctil. En directos también existe (muestra a la persona).

### 5.2 Lista de mensajes (`MessageList`)

- Contenedor: `<ol role="log" aria-live="polite" aria-relevant="additions" aria-label="Mensajes de {nombre}">` con `overflow-y-auto bg-background px-3 py-4 md:px-6`, `flex-1`. Cada mensaje es un `<li>`.
- Carga inicial y carga de mensajes anteriores: el contenedor lleva `aria-live="off"` y `aria-busy="true"` mientras se cargan los primeros 50 o las páginas previas, y vuelve a `polite` después. Así el lector no lee 50 mensajes de golpe ni los anteriores que se anteponen. Solo los mensajes que llegan al final por tiempo real se anuncian, en el formato «{autor}: {texto}».
- Posición al abrir: si hay no leídos, el hilo se desplaza al separador «Mensajes nuevos» (sección 5.4); si no, al final. Con `m` en la URL salta a ese mensaje y lo resalta 2 s con `ring-2 ring-primary` (no se usa animación; el anillo se quita al cabo de 2 s y el mensaje queda enfocado con `tabIndex={-1}`).
- Anclado al final: si la persona está a menos de 80 px del final, los mensajes nuevos la mantienen abajo; si no, aparece el botón flotante de nuevos (sección 5.5) y no se mueve el hilo.
- Historial: al llegar al borde superior (`IntersectionObserver`), se piden 50 anteriores, conservando la posición de lectura. Alternativa para teclado y para cuando el observador no actúe: un botón `ghost` «Cargar mensajes anteriores» al inicio de la lista, siempre presente mientras haya más. Al agotarse el historial: texto centrado `text-meta text-muted-foreground` «Aquí empieza la conversación.» (en un directo: «Aquí empieza tu conversación con {nombre}.»; en un canal: «Aquí empieza el canal #{nombre}.»).
- Separador de día (`<li>` con `<time dateTime>`): píldora centrada `rounded-full bg-muted px-3 py-0.5 text-xs font-medium text-muted-foreground`, textos «Hoy», «Ayer» o «lunes 14 de diciembre» (con año si no es el actual). `sticky top-2` para que el día se vea mientras se desplaza.
- Agrupación: mensajes consecutivos del mismo autor con menos de 5 minutos entre sí y del mismo día se agrupan: el nombre y el avatar solo en el primero; separación `gap-0.5` dentro del grupo y `mt-3` entre grupos.

### 5.3 Mensaje (`MessageItem`)

| Prop | Tipo | Notas |
| --- | --- | --- |
| `message` | tipo generado de `GET .../messages` | Incluye `canEdit` y `canDelete` (sección 13). |
| `mine` | `boolean` | |
| `showAuthor`, `showAvatar` | `boolean` | Primero del grupo. `showAvatar` solo en grupos y canales. |
| `deliveryState` | `'sent' \| 'sending' \| 'failed'` | Solo para mensajes propios enviados en esta sesión. |
| `isLastOwnRead` | `boolean` | Muestra «Leído» (solo directos). |

```
 ajeno, primero del grupo                      propio
 (RO) Rafael Ortiz                                   
      ┌─────────────────────────────────┐              ┌────────────────────────────┐
      │ Revisen PRY-0042 antes del cierre│              │ Listo, lo reviso hoy.      │
      │ ┌─────────────────────────────┐ │              │             10:40 · editado│
      │ │ PRY-0042  Migración de BI  ◖Aprobada◗ │       └────────────────────────────┘
      │ └─────────────────────────────┘ │                                      Leído
      │                         10:38   │
      └─────────────────────────────────┘
```

- Fila: `flex gap-2`; ajeno a la izquierda con avatar de 32 px (o hueco de 32 px en mensajes agrupados); propio a la derecha (`justify-end`, sin avatar).
- Burbuja: `max-w-[85%] sm:max-w-[75%] xl:max-w-[36rem] rounded-xl px-3 py-2 text-sm wrap-break-word`.
  - Ajena: `bg-card text-card-foreground shadow-sm`.
  - Propia: `bg-primary-subtle text-foreground` (par ya usado por el asistente).
  - Del sistema: sin burbuja; línea centrada `text-meta text-muted-foreground` con icono `Info` de 14 px, por ejemplo «Rafael añadió a Julián al grupo.». Sin hora visible: la hora va en `<time class="sr-only">`.
  - Con mención para la persona que mira: `ring-1 ring-primary` en la burbuja, una etiqueta `AtSign` + «Te mencionó» en `text-xs font-medium text-link` sobre el texto (la burbuja no depende del anillo para decirlo).
- Autor: `text-xs font-semibold text-foreground`, encima de la burbuja (solo ajeno, solo en grupos y canales, solo el primero del grupo). Si está inactivo: «Rafael Ortiz (inactivo)». En un directo no se repite el nombre (lo dice el encabezado).
- Pie de la burbuja: `<time dateTime title="{fecha completa}">` `HH:mm` (`text-xs text-muted-foreground tabular-nums`, alineado a la derecha) y, si procede, « · editado» (`title` con la hora de edición). La hora se ve siempre, no solo al pasar el puntero.
- Cuerpo: `MessageBody` (sección 7). Mensaje eliminado: burbuja con `border border-dashed border-border-strong bg-transparent` y texto `italic text-muted-foreground` con icono `Ban` de 14 px: «Mensaje eliminado». Sin hora de edición ni acciones.
- Estado de envío (solo propios, esta sesión):
  - `sending`: pie «Enviando…» con `Clock` (14 px), sin hora.
  - `failed`: pie en `text-danger` con `CircleAlert`: «No se envió.» más dos botones `link` «Reintentar» y «Descartar» (44 px táctil). La burbuja conserva el texto. `role="alert"` en el pie.
  - Enviado: la hora normal.
- «Leído»: bajo la última burbuja propia de un directo cuando la otra persona ya leyó (evento `conversation.read`): texto `text-xs text-muted-foreground`, alineado a la derecha, con `CheckCheck` de 14 px: «Leído». Si aún no: nada (no hay «Entregado»). No existe en grupos ni canales.
- `<li>` con `id="m-{id}"`, `tabIndex={-1}` y `aria-label` solo en mensajes del sistema; el resto se lee por su contenido: autor, texto y hora. Para lectores, el autor es un `<span class="sr-only">` «Rafael Ortiz dice:» antes del texto en cada mensaje (también los agrupados), y «Tú dices:» en los propios.

### 5.4 Separador «Mensajes nuevos»

Línea horizontal `border-t border-primary` con una píldora centrada `bg-primary-subtle text-link text-xs font-semibold` «Mensajes nuevos». Se pinta antes del primer mensaje no leído (según `lastReadMessageId` al abrir) y se quita cuando la persona sale de la conversación o pasan 30 s de lectura al final. `<li role="separator" aria-label="Mensajes nuevos">`.

### 5.5 Botón de nuevos mensajes

Botón flotante `absolute bottom-3 left-1/2 -translate-x-1/2` sobre el hilo: `Button size="sm"` (`bg-primary text-primary-foreground shadow-card`, `rounded-full`, 44 px táctil) con `ArrowDown` y texto «1 mensaje nuevo» o «3 mensajes nuevos». Al activarlo, desplaza al final y devuelve el foco al hilo. Sin movimiento animado si `prefers-reduced-motion`.

### 5.6 Marcado como leído

La web llama a `POST .../read` con el id del último mensaje visible cuando coinciden tres cosas: la conversación está abierta, la pestaña está visible (`document.visibilityState`) y el final del hilo está a la vista. Si no, no se marca. Antes de la llamada baja el contador de la lista de forma local; si la llamada falla, no se muestra error (se reintenta al siguiente evento o al volver el foco), porque el contador oficial lo da la API.

### 5.7 Acciones del mensaje (`MessageActions`)

Solo en mensajes **propios** no eliminados (en la fase 1 no hay acciones sobre mensajes ajenos). Botón `ghost` `icon-sm` con `MoreHorizontal`, `aria-label` «Acciones del mensaje», pegado al borde superior de la burbuja por fuera (a su izquierda). En escritorio se ve con `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100`; con puntero grueso (`pointer-coarse:opacity-100`) siempre se ve, con área táctil de 44 px (`after:absolute after:-inset-2`). Menú (`DropdownMenu`):

| Ítem | Condición | Efecto |
| --- | --- | --- |
| «Copiar texto» | siempre | Copia el texto plano; `toast.success('Texto copiado')`. Si no se puede: `toast.error('No se pudo copiar el texto.')`. |
| «Editar» | `canEdit` | Abre el editor en la propia burbuja. |
| «Eliminar» | `canDelete` | Abre `ConfirmDialog`. |

Si `canEdit` es falso (pasó la ventana), el ítem «Editar» no se muestra; no hay ítem deshabilitado ni explicación, porque la ventana es de 15 minutos y no es una acción que la persona espere siempre.

**Editor en línea** (`MessageEditor`): la burbuja se reemplaza por un `Textarea` (`aria-label` «Editar mensaje», mismo límite que el compositor) con dos botones debajo: «Guardar» (`size="sm"`) y «Cancelar» (`variant="ghost"`). Enter guarda, Mayús+Enter agrega una línea y Escape cancela (en móvil, Enter agrega una línea y se guarda con el botón). El foco entra al textarea con el cursor al final. Guardar vacío o igual al original deja «Guardar» con `aria-disabled`. Errores en `InlineNotice tone="danger" role="alert"` bajo el editor con el mensaje de la API; el caso 409 se ve como «Ya pasó el tiempo para editar este mensaje.» (texto de la API; si llega otro, se muestra el suyo) y el editor se cierra. Al terminar, el foco vuelve al `<li>` del mensaje.

**Eliminar**: `ConfirmDialog` con título «¿Eliminar este mensaje?», descripción «Se mostrará «Mensaje eliminado» a todas las personas de la conversación. No se puede deshacer.», botón «Eliminar» (destructivo) y «Cancelar». Al confirmar, la burbuja pasa a «Mensaje eliminado»; el foco va al `<li>` de ese mensaje. Si falla: `toast.error` con el mensaje de la API y el mensaje no cambia.

## 6. Compositor (`Composer`)

```
┌──────────────────────────────────────────────────────────────┐
│ ┌ @ sugerencias (si hay) ──────────┐                          │
│ │ (RO) Rafael Ortiz                │                          │
│ │ (JG) Julián Gómez                │                          │
│ └──────────────────────────────────┘                          │
│ ┌──────────────────────────────────────────────────┐  ┌────┐ │
│ │ Escribe un mensaje…                              │  │ ➤  │ │
│ └──────────────────────────────────────────────────┘  └────┘ │
│ Enter envía, Mayús+Enter agrega una línea. @ menciona.   0/4000│
└──────────────────────────────────────────────────────────────┘
```

| Prop | Tipo | Notas |
| --- | --- | --- |
| `conversationId` | `string` | El borrador se guarda por conversación en memoria del proveedor (punto abierto 6). |
| `members` | miembros del detalle | Para las menciones. |
| `limits` | `{ maxLength: number }` | De la API (sección 13). |
| `postBlock` | `'ARCHIVED' \| 'ANNOUNCE_ONLY' \| 'NOT_MEMBER' \| 'PEER_INACTIVE' \| null` | Si no es `null`, se muestra el aviso en lugar del compositor. |
| `canMentionChannel` | `boolean` | Habilita «@canal». |
| `onSend` | `(input: { body: string; mentionUserIds: string[] }) => Promise<void>` | |

- Contenedor: `bg-card border-t border-border/60 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-6`.
- `Textarea` que crece de 1 a 6 líneas (`min-h-11 max-h-36`, `resize-none`), `aria-label` «Mensaje para {nombre}» (directo: «Mensaje para Rafael Ortiz»; grupo o canal: «Mensaje para Equipo BI»), placeholder «Escribe un mensaje…». Botón «Enviar mensaje» a la derecha: `Button size="icon"` (`bg-primary text-primary-foreground`, icono `SendHorizontal`, `aria-label` «Enviar mensaje», 44 px táctil), con `aria-disabled` si el texto, recortado, está vacío o supera el límite.
- Enter: en puntero fino (escritorio) envía y Mayús+Enter agrega una línea. En puntero grueso (táctil) Enter agrega una línea y se envía con el botón (punto abierto 5). Durante la composición con IME (`isComposing`) Enter no envía.
- Línea de ayuda (solo ≥ 768 px y con puntero fino): `text-xs text-muted-foreground` «Enter envía, Mayús+Enter agrega una línea. Usa @ para mencionar.» enlazada con `aria-describedby` del textarea. Al estar en canal con `canMentionChannel` no cambia el texto.
- Contador: aparece cuando el texto supera el 80 % del límite: «3 250 / 4 000» (`text-xs tabular-nums text-muted-foreground`, formato de miles con espacio fino). Si excede: `text-danger` y el mensaje «El mensaje supera el límite de 4 000 caracteres por 37.» en un `<p role="alert">` bajo el campo y el botón deshabilitado. Con `aria-live` solo en el cruce de 100 %, no en cada pulsación.
- Envío optimista: al enviar, el texto se vacía, se añade la burbuja en `sending`, el foco **se queda** en el textarea y el hilo se ancla al final. La API confirma y la burbuja pasa a hora normal (la identifica por `clientId`; ver sección 13). Fallo: la burbuja pasa a `failed` (sección 5.3); el borrador no se restaura en el campo.
- Errores al enviar (la API responde en español y se muestra tal cual):
  - 429 (límite por minuto): `InlineNotice tone="warning" role="alert"` sobre el compositor «Estás enviando demasiado rápido. Espera unos segundos.» con la burbuja en `failed`.
  - 403 (solo anuncios) y 409 (archivada): se refresca el detalle y se sustituye el compositor por el aviso que corresponda (5.8).
  - 400/validación: aviso bajo el campo `role="alert"`.
  - Sin red: `failed` + el banner de la sección 9.4.
- `Escape` con el listado de menciones abierto lo cierra; con el listado cerrado no hace nada (no borra el borrador).

### 6.1 Avisos que sustituyen al compositor (`postBlock`)

`InlineNotice` dentro del mismo contenedor, sin textarea (el foco no se pierde: al aparecer, el foco pasa al `h2` del hilo).

| `postBlock` | Tono, icono | Texto | Acción |
| --- | --- | --- | --- |
| `ARCHIVED` | `neutral`, `Archive` | «Esta conversación está archivada. Solo puedes leerla.» | Ninguna. Si `canArchive`: botón `outline` «Desarchivar». |
| `ANNOUNCE_ONLY` | `info`, `Megaphone` | «Solo el dueño y las jefaturas pueden publicar en este canal.» | Ninguna. |
| `NOT_MEMBER` | `info`, `Hash` | «Estás viendo este canal sin ser miembro.» | Botón primario «Unirme al canal». |
| `PEER_INACTIVE` | `neutral`, `UserX` | «Esta persona está inactiva. Ya no puedes escribirle.» | Ninguna. |

`role="note"` (por defecto de `InlineNotice`); solo `role="status"` cuando el aviso aparece por un evento en tiempo real con la conversación abierta.

## 7. Menciones y contenido enriquecido

### 7.1 Menciones al escribir (`MentionListbox`)

Se abre al escribir `@` al inicio del texto o tras un espacio o salto de línea, y se cierra con un espacio sin coincidencia, con Escape o al perder el foco. Se coloca encima del compositor, ancho `min(24rem, 100%)`, `rounded-xl bg-card shadow-card ring-1 ring-border`, máximo 6 opciones visibles con desplazamiento.

| Prop | Tipo | Notas |
| --- | --- | --- |
| `query` | `string` | Texto tras el `@`. Comparación sin distinguir mayúsculas ni tildes. |
| `options` | `MentionOption[]` | `{ kind: 'persona' \| 'canal' \| 'aqui'; id; label; description? }` |
| `activeId` | `string` | Opción resaltada. |
| `onSelect` | `(option: MentionOption) => void` | |

```
┌ Mencionar ───────────────────────┐
│ ➜ @canal   Avisar a los 23 miembros      │  solo si canMentionChannel
│   @aqui    Avisar a quienes tienen el chat abierto │
│ (RO) Rafael Ortiz                │
│ (JG) Julián Gómez                │
└──────────────────────────────────┘
```

- Opciones: primero las especiales («@canal» si `canMentionChannel`; «@aqui» siempre en canales y grupos), luego los miembros activos que coinciden, ordenados por nombre. Sin coincidencias: una opción deshabilitada «Nadie coincide con «{texto}».». En directos solo se ofrece la otra persona.
- La palabra clave se escribe `@aqui` (sin tilde): es un código del contrato y se lee carácter a carácter, por eso se presenta en `font-mono`. La búsqueda encuentra «aqui» y «aquí».
- Opción: `min-h-9` (`pointer-coarse:min-h-11`), avatar de 24 px o icono (`Users` para «@canal», `Radio` para «@aqui»), nombre (`text-sm`), descripción (`text-meta text-muted-foreground`). Activa: `bg-accent`; la opción activa no depende solo del color: lleva `aria-selected="true"` y el indicador `➜`/chevron de 4 px a la izquierda.
- Patrón ARIA de combobox en el textarea: `role="combobox"`, `aria-expanded`, `aria-controls` (id del `role="listbox"`), `aria-autocomplete="list"` y `aria-activedescendant` (id de la opción activa). Cada opción es `role="option"` con `aria-selected`. Región `sr-only` `aria-live="polite"` que anuncia «{n} sugerencias» o «Sin coincidencias» al cambiar la consulta.
- Teclado: ↑ y ↓ mueven la opción activa (con vuelta circular), Enter o Tab selecciona, Escape cierra. Con el listado abierto Enter **no** envía el mensaje.
- Al seleccionar, se inserta `@Nombre Apellido ` (con un espacio final) o `@canal ` / `@aqui ` y el cursor queda tras él. El texto de la mención es texto plano en el borrador; las personas elegidas se mandan además como `mentionUserIds` (punto abierto 4). Si la persona edita el texto de la mención y deja de coincidir, esa mención deja de enviarse como persona.
- Cuando el servidor ignora a una persona que ya no es miembro, el mensaje se ve sin resaltado de mención; no hay mensaje de error.

### 7.2 Render de menciones en el hilo

Dentro del cuerpo, cada mención resuelta (el DTO trae `mentions: { userId \| kind, label }[]`) se pinta como `<span class="rounded bg-primary-subtle px-1 font-medium text-link">@Rafael Ortiz</span>`. `@canal` y `@aqui` igual. La mención a la persona que mira añade `font-semibold` y el texto para lector «(tú)» como `sr-only`. En la burbuja propia (`bg-primary-subtle`), la mención usa `bg-card/70` para no desaparecer sobre el fondo.

### 7.3 `MessageBody`: formato mínimo y render seguro

Parser propio que produce nodos de React; **nunca** `dangerouslySetInnerHTML`. Un `<script>` o HTML se muestra literal.

| Sintaxis | Render |
| --- | --- |
| Saltos de línea | `whitespace-pre-wrap` |
| `**negrita**` | `<strong class="font-semibold">` |
| `_cursiva_` | `<em>` |
| `` `código` `` | `<code class="rounded bg-muted px-1 py-0.5 font-mono text-xs">` |
| Bloque ```` ``` ```` | `<pre>` en `rounded-md bg-muted p-2 font-mono text-xs overflow-x-auto`, con `role="region" aria-label="Bloque de código" tabIndex={0}` para desplazarlo con teclado |
| Lista con `- ` | `<ul class="list-disc pl-5">` |
| Enlaces `http(s)://` | `<a class="text-link underline underline-offset-2 break-all" target="_blank" rel="noopener noreferrer">` más `<span class="sr-only"> (se abre en una pestaña nueva)</span>` y un icono `ExternalLink` de 12 px `aria-hidden` |
| Códigos vivos | `IdChip` en línea (sección 7.4) |
| Menciones | Sección 7.2 |

`font-mono` aquí es legítimo: son fragmentos que se leen carácter a carácter. El texto de código dentro de la burbuja propia mantiene `bg-muted`; si el contraste no alcanza 4,5:1 sobre `bg-primary-subtle` en alguno de los temas, usar `bg-card/70` (verificación en la sección 14).

### 7.4 Códigos vivos (`PRY-0042`, `PRY-0042-F2`, `PRY-0042-T07`, `ACT-0007`, `DOC-0012`)

- En el texto: cada código se reemplaza por `IdChip variant="full"` copiable (es un botón; no está dentro de otro control). No hay forma corta en el chat porque mezcla proyectos.
- Ficha (`CodeCard`) bajo el cuerpo, una por código distinto, hasta 3 por mensaje; si hay más, solo el chip en el texto para los demás.

| Prop | Tipo | Notas |
| --- | --- | --- |
| `code` | `string` | |

```
┌───────────────────────────────────────────────┐
│ PRY-0042  Migración del tablero de BI  ◖Aprobada◗ │
└───────────────────────────────────────────────┘
```

  - Se resuelve con `GET /codes/{code}` solo cuando el mensaje entra en pantalla (`IntersectionObserver`) y se cachea por código en el proveedor durante la sesión (varios mensajes con el mismo código hacen una sola petición).
  - Cargando: `Skeleton` de 40 px de alto con `aria-hidden`; el chip del texto ya está visible.
  - Encontrado: `Link` a `resolveDestination(...)` (el mismo destino que la búsqueda global de códigos), `flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1.5 text-meta hover:bg-muted`, con `IdChip copyable={false}`, título (`truncate font-medium text-foreground`) y `StatusBadge` del tipo de objeto. En la burbuja propia el fondo es `bg-card/70`. Nombre accesible: «{código}, {título}, {estado}». El enlace abre en la misma pestaña.
  - Sin permiso (403) o inexistente (404): **no hay ficha**; solo el chip en el texto con su código. Sin mensaje de error y sin revelar si existe.
  - Error de red o 5xx: no hay ficha y no se reintenta de forma visible; se reintenta una vez al volver la conexión.

## 8. Panel de detalles y diálogos

### 8.1 Panel de detalles (`DetailsPanel`)

Columna de 320 px (`xl`) o `Sheet` derecho (`w-full sm:w-[360px]`, `closeLabel` «Cerrar detalles»).

```
┌ Detalles de la conversación ─ [✕] ┐
│ (EB)  Equipo BI                   │
│       Grupo · privado             │
│ [Renombrar]                       │
│                                   │
│ Descripción                       │
│ Coordinación del equipo de BI.    │
│ [Editar descripción]              │
│                                   │
│ Miembros (3)       [+ Añadir]     │
│ (AT) Ana Torres (tú)   Dueña      │
│ (RO) Rafael Ortiz         [Quitar]│
│ (JG) Julián Gómez         [Quitar]│
│                                   │
│ [Archivar canal]                  │
│ [Salir de la conversación]        │
└───────────────────────────────────┘
```

| Prop | Tipo | Notas |
| --- | --- | --- |
| `conversation` | detalle de la API | Con `permissions` (sección 13). |
| `onClose` | `() => void` | |

- Secciones con `h3` («Descripción», «Miembros»). Directo: solo el avatar grande (56 px), nombre y «Mensaje directo»; sin miembros, sin acciones.
- Etiquetas de tipo como badges: «Público», «Privado», «Solo anuncios» (con `Megaphone`), «Canal de proceso» (con `Workflow`), «Archivado» (con `Archive`). Estilo: `StatusBadge`-like con tonos semánticos `bg-neutral-subtle text-neutral`; «Solo anuncios» `info`.
- «Renombrar» y «Editar descripción» solo si `permissions.canRename`; abren `RenameDialog` (`size="sm"`, campos «Nombre» y, en canales, «Descripción»).
- Miembros: `<ul aria-label="Miembros">`, fila de 48 px: avatar 32 px, nombre (`text-sm`; «(tú)» y « (inactivo)» cuando aplique), etiqueta «Dueño» o «Dueña» según el campo de la API (si no hay, «Dueño») como badge `neutral`. Botón `ghost` `sm` «Quitar» con `aria-label` «Quitar a {nombre}» solo si `canRemoveMembers` y el miembro no es uno mismo; abre `ConfirmDialog` «¿Quitar a {nombre}?» / «Saldrá de la conversación y dejará de ver los mensajes nuevos.» / «Quitar». Más de 10 miembros: aparece `Input` «Buscar miembro» y la lista se desplaza (`max-h-72`).
- «+ Añadir» (`Button variant="outline" size="sm"`, `UserPlus`) solo si `canInvite`: abre `AddMembersDialog`.
- «Archivar canal» / «Desarchivar canal» (`variant="outline"`, `Archive`) solo si `canArchive`; confirma con `ConfirmDialog` «¿Archivar este canal?» / «Quedará en solo lectura y saldrá de la lista principal. Podrás desarchivarlo después.» / «Archivar».
- «Salir de la conversación» (`variant="outline"`, `LogOut`, texto `text-danger`) solo si `canLeave`; confirma con «¿Salir de la conversación?» / «Dejarás de recibir sus mensajes. En un grupo o canal privado necesitarás que te vuelvan a añadir.» / «Salir». En canales públicos: «Podrás volver a unirte desde Explorar canales.». Tras salir se navega a `/chat`.
- Canal de proceso: `InlineNotice tone="info"` arriba: «Los miembros de este canal se sincronizan con los permisos del proceso. No se puede salir, añadir personas, renombrar ni archivar.». Ninguna de esas acciones se pinta (no se deshabilitan: las banderas de la API vienen en falso y el aviso explica por qué).
- Si el canal de procesos queda archivado por apagar el parámetro: el aviso cambia a «Este canal quedó archivado porque los canales de proceso están desactivados. Solo puedes leerlo.».
- Al cambiar `conversation.updated` (nombre, miembros) el panel se actualiza en vivo. Los mensajes del sistema del hilo reflejan los cambios.

### 8.2 `NewConversationDialog`

`Dialog size="md"`, título «Nueva conversación», descripción `sr-only` «Elige qué quieres crear.». Primero un `SegmentedRadio` «Tipo» con «Mensaje directo», «Grupo» y «Canal».

```
┌ Nueva conversación ──────────────────────── [✕] ┐
│ Tipo   (Mensaje directo)(Grupo)(Canal)           │
│                                                  │
│ Persona                                          │
│ [🔍 Buscar persona                             ] │
│  ( ) Rafael Ortiz                                │
│  ( ) Julián Gómez                                │
│                                                  │
│                       [Cancelar] [Abrir conversación]
└──────────────────────────────────────────────────┘
```

| Tipo | Campos | Botón principal | Validación (solo guía; la API valida) |
| --- | --- | --- | --- |
| Mensaje directo | `PeoplePicker` de una persona (radio). Elegir una persona y activar «Abrir conversación» abre o reutiliza el directo (si existía, no hay aviso: simplemente se abre). | «Abrir conversación» | Sin persona: `aria-disabled` y texto «Elige a una persona.» bajo la lista al intentar enviar. |
| Grupo | «Nombre del grupo (opcional)» con ayuda «Si lo dejas vacío, se usan los nombres de los miembros.»; `PeoplePicker` múltiple con contador «2 de 19 personas». | «Crear grupo» | Menos de 2 personas elegidas: «Elige al menos 2 personas para crear un grupo.». Más del máximo: la lista deshabilita las opciones restantes y el contador dice «Un grupo admite hasta 20 personas contigo.». |
| Canal | «Nombre del canal» (obligatorio, 2 a 60 caracteres); «Descripción (opcional)» (`Textarea` de 2 líneas, máx. 250); «Visibilidad» con `RadioCards` «Público» («Cualquier persona del portal puede encontrarlo y unirse.») y «Privado» («Solo entran las personas que invites.»); `Switch` «Solo anuncios» visible solo con «Público» (ayuda «Solo el dueño, las jefaturas de área y los líderes de proceso publican; el resto lee.»); `PeoplePicker` múltiple «Invitar personas (opcional)». | «Crear canal» | Nombre fuera de rango: «El nombre debe tener entre 2 y 60 caracteres.». |

- La opción «Público» se muestra **deshabilitada** (`aria-disabled`, con `DisabledReason`) cuando la persona no tiene la capacidad `chat.channel.public.create` (de `/me/permissions`): «Solo los jefes de área y los líderes de proceso crean canales públicos.». «Privado» queda elegido por defecto. La web solo lee la capacidad; la API vuelve a validar (403).
- Errores del servidor (400, 403, 409 por nombre repetido, 429): `InlineNotice tone="danger" role="alert"` en la parte superior del diálogo con el mensaje de la API; los campos conservan lo escrito. Errores de campo con `aria-invalid` y `aria-describedby` al mensaje.
- Éxito: se cierra, la conversación creada se abre en el hilo y el foco va a su compositor (móvil: a su `h2`). Sin toast (la navegación ya lo confirma).
- Foco inicial: el primer control (el grupo de tipo). Al cerrar, Radix devuelve el foco al botón que lo abrió.

### 8.3 `PeoplePicker`

| Prop | Tipo | Notas |
| --- | --- | --- |
| `mode` | `'single' \| 'multiple'` | Radio o casilla. |
| `value` | `string[]` | Ids elegidos. |
| `onChange` | `(ids: string[]) => void` | |
| `excludeIds` | `string[]` | Quien ya es miembro y uno mismo. |
| `max` | `number?` | Tope de elegidos. |
| `label` | `string` | Etiqueta visible del grupo. |

- `Input` «Buscar persona» (`aria-label`), con retardo de 250 ms, que consulta `GET /chat/people?q=`. Debajo, `<ul role="listbox" aria-multiselectable>` de máximo 8 filas visibles (`max-h-64 overflow-y-auto`), cada una de 48 px con avatar de 32 px, nombre y casilla o radio nativo.
- Las personas elegidas (múltiple) se muestran arriba del campo como chips `rounded-full bg-primary-subtle text-link px-2 py-1 text-sm` con botón `X` «Quitar a {nombre} de la selección».
- Estados: cargando «Buscando…» (con `aria-live="polite"`); vacío «No se encontró a nadie con «{texto}».»; sin texto, se listan las primeras personas de la API y una línea final `text-meta text-muted-foreground` «Escribe para buscar a otras personas.»; error `InlineNotice danger` «No fue posible buscar personas.» con botón «Reintentar».
- La API no devuelve datos de contacto; el picker solo muestra nombre.

### 8.4 `AddMembersDialog`

`Dialog size="md"`, título «Añadir personas», descripción «Elige a quién sumar a {nombre}.». Contiene un `PeoplePicker` múltiple (excluye a los miembros actuales; `max` = el hueco que queda hasta 20 en grupos). Botones «Cancelar» y «Añadir» (con el número: «Añadir 2»). Errores como en 8.2. Éxito: se cierra, el panel de detalles se actualiza y llega el mensaje del sistema «Ana añadió a Julián.».

### 8.5 `ExploreChannelsDialog`

`Dialog size="lg"`, título «Explorar canales», descripción `sr-only` «Canales públicos a los que puedes unirte.».

```
┌ Explorar canales ───────────────────────────────── [✕] ┐
│ [🔍 Buscar canales                                   ] │
│ ┌────────────────────────────────────────────────────┐ │
│ │ (📢) anuncios-gibo   ◖Solo anuncios◗                │ │
│ │      Novedades de la plataforma.                    │ │
│ │      23 miembros                          [Unirme]  │ │
│ ├────────────────────────────────────────────────────┤ │
│ │ (#)  mejores-practicas                              │ │
│ │      12 miembros                       ✓ Ya eres miembro [Abrir] │
│ └────────────────────────────────────────────────────┘ │
│                                         [Cargar más]    │
└─────────────────────────────────────────────────────────┘
```

- Búsqueda con retardo de 250 ms a `GET /chat/channels?q=`, paginada: botón `outline` «Cargar más» al final.
- Cada canal es una fila (`<li>`) con avatar de canal, nombre (`font-medium`), badges, descripción (`line-clamp-2 text-meta text-muted-foreground`), «{n} miembros» y a la derecha: «Unirme» (primario, `size="sm"`) si no es miembro; «Abrir» (`outline`) con `Check` y el texto «Ya eres miembro» si lo es. El nombre del canal es un enlace «Ver canal» que abre el hilo en modo vista previa (compositor sustituido por el aviso `NOT_MEMBER`).
- Unirse: el botón pasa a «Uniéndote…» y queda deshabilitado; al terminar se cierra el diálogo, se abre el hilo, `toast.success('Te uniste a #nombre')` y el foco va al compositor. Si falla: `toast.error` con el mensaje de la API y el botón vuelve a «Unirme».
- Estados: cargando 4 filas `Skeleton`; sin canales «No hay canales públicos todavía.» (descripción «Los jefes de área y los líderes de proceso pueden crearlos.»); sin coincidencias «Ningún canal coincide con «{texto}».»; error con `ErrorState size="compact"` y «Reintentar».

## 9. Estados

### 9.1 Lista

| Estado | Presentación |
| --- | --- |
| Cargando | 6 filas `Skeleton` de 64 px (círculo de 40 px y dos barras), `aria-busy="true"` en el `<ul>`, texto `sr-only` «Cargando conversaciones…» en una región `role="status"`. |
| Vacío (sin conversaciones) | `EmptyState` con `MessagesSquare`: título «Aún no tienes conversaciones.», descripción «Escribe a alguien de tu equipo o únete a un canal para empezar.», acción primaria «Nueva conversación», secundaria «Explorar canales» (`outline`). |
| Vacío por filtro | `EmptyState size="compact"` «No hay conversaciones en esta categoría.» con acción `link` «Ver todas». |
| Vacío por búsqueda | `EmptyState size="compact"` «Ninguna conversación coincide con «{texto}».» con acción `link` «Borrar búsqueda». |
| Vacío de archivadas | `EmptyState size="compact"` «No tienes conversaciones archivadas.». |
| Error | `ErrorState` (`size="compact"`) en el cuerpo de la lista con «Reintentar»; 403 sin reintentar, 401 con «Iniciar sesión». El encabezado y los botones de la lista siguen visibles. |

### 9.2 Hilo

| Estado | Presentación |
| --- | --- |
| Sin conversación elegida (≥ 768 px) | En el hilo, `EmptyState` con `MessagesSquare`: «Elige una conversación», «Selecciona una de la lista o empieza una nueva.», acción «Nueva conversación». |
| Cargando | Encabezado con `Skeleton` del nombre; en el cuerpo 5 burbujas `Skeleton` alternadas izquierda y derecha (ancho 40 a 70 %), `aria-busy="true"`. El compositor aparece deshabilitado (`aria-disabled`), sin texto de motivo. |
| Vacío (sin mensajes) | Centrado en el cuerpo: `EmptyState size="compact"` con `MessagesSquare`: «Todavía no hay mensajes.» y «Escribe el primero para empezar la conversación.». El compositor activo. En un canal «solo anuncios» sin permiso: «Todavía no hay anuncios.» (sin segunda línea). |
| Error al cargar el hilo | `ErrorState` en el cuerpo, con el encabezado visible solo si el detalle cargó. 404 (no existe o ya no eres miembro): título «No se encontró esta conversación.», mensaje «No existe o ya no formas parte de ella.», sin «Reintentar» y con el botón `outline` «Volver a la lista» (`Link` a `/chat`). 403: texto estándar de `ErrorState`. Red o 5xx: «Reintentar». |
| Error al cargar mensajes anteriores | Bajo el botón del historial, `InlineNotice tone="danger" role="alert"` «No fue posible cargar los mensajes anteriores.» con acción «Reintentar». Los mensajes cargados siguen visibles. |
| Usuario deja de ser miembro mientras mira | Llega `conversation.updated`: el hilo pasa a solo lectura con el aviso `NOT_MEMBER` si es un canal público, o se cierra con el error 404 de arriba si es privado. |

### 9.3 Detalle y diálogos

Cada diálogo trae sus propios errores (8.2 a 8.5). Un fallo de carga del detalle de miembros en el panel: `ErrorState size="compact"` dentro del panel con «Reintentar».

### 9.4 Conexión en tiempo real (`ConnectionBanner`)

Estados de `useChat().connection`:

| Estado | Cuándo | Presentación |
| --- | --- | --- |
| `live` | SSE abierto | Nada. |
| `connecting` | Primera conexión | Nada. |
| `reconnecting` | SSE caído; reintentos con espera creciente (1, 2, 5, 10, 20 s); solo se muestra tras 3 s sin conexión para no parpadear | `InlineNotice tone="warning" role="status"` con `Loader2` girando (sin giro con `prefers-reduced-motion`): «Reconectando… Los mensajes nuevos pueden tardar en aparecer.» |
| `polling` | Fallos repetidos del SSE; la web consulta cada 20 s | `InlineNotice tone="warning" role="status"`: «Sin conexión en tiempo real. Actualizamos cada 20 segundos.» con botón `outline` «Reintentar ahora». |
| `offline` | `navigator.onLine === false` | `InlineNotice tone="danger" role="alert"` con `WifiOff`: «Sin conexión a internet. No puedes enviar mensajes hasta que vuelva.» El botón «Enviar mensaje» queda con `aria-disabled` y el texto escrito se conserva. |
| Recuperada | Vuelve de cualquier estado anterior | `InlineNotice tone="success" role="status"`: «Conexión restablecida.» 3 s y desaparece. Tras reconectar, la web pide mensajes posteriores al último de cada conversación abierta y refresca el resumen de no leídos, sin mover la posición de lectura. |

- Ubicación: banda a todo el ancho entre el encabezado del hilo y la lista de mensajes (con `px-3 py-2`, sin radio), y también bajo el encabezado de la lista cuando no hay hilo (móvil en la lista). Solo existe en `/chat`: en el resto de pantallas el contador sencillamente no se actualiza hasta recuperar la conexión, y no se muestra aviso (el chat no es la tarea en curso).
- Un mensaje que falló por red conserva «Reintentar» (sección 5.3) incluso tras recuperar la conexión; no se reenvía solo, para no duplicar mensajes si el primer intento sí llegó.

## 10. Tokens, tema claro y oscuro

Solo tokens semánticos; ningún `bg-blue-*`, `text-gray-*` ni HEX.

| Elemento | Claro («Lienzo Claro») | Oscuro («Dark Tech») |
| --- | --- | --- |
| Contenedor de `/chat`, lista, encabezados, compositor, detalles | `bg-card`, `shadow-card`, `rounded-xl` solo en el contenedor | `bg-card` (superficie derivada del marino) |
| Fondo del hilo | `bg-background` (`#EBF0F7`) | `bg-background` (`#08152E`) |
| Burbuja ajena | `bg-card text-card-foreground shadow-sm` | igual; se separa del hilo por ser más clara que el fondo |
| Burbuja propia | `bg-primary-subtle text-foreground` | igual |
| Texto secundario, horas | `text-muted-foreground` | igual |
| Enlaces y menciones (texto azul) | `text-link` (nunca `text-primary`) | `text-link` (cian en oscuro) |
| Pastilla de no leídos | `bg-primary text-primary-foreground` | igual |
| Pastilla y anillo de mención | `bg-destructive text-destructive-foreground` | igual |
| Seleccionada en la lista | `bg-primary-subtle` + barra `bg-primary` | igual |
| Errores de envío | `text-danger` con `CircleAlert` | igual |
| Avisos | `InlineNotice` y sus tonos | igual |
| Foco | `focus-visible:outline-2 outline-offset-2 outline-ring` (el de `Button`); en filas `focus-visible:outline-offset-[-2px]` | igual |

- Cada par de color de esta tabla ya existe en el portal (asistente, campana, `InlineNotice`, `StatusBadge`). Los pares nuevos son tres: `text-link` sobre `bg-primary-subtle` en el tema oscuro (menciones y enlaces en la burbuja propia), `text-muted-foreground` sobre `bg-primary-subtle` (hora de la burbuja propia) y `bg-muted` sobre `bg-primary-subtle` (bloques de código en la burbuja propia). El implementador los mide en los dos temas con el medidor de contraste del proyecto antes de dar por buena la vista y anota el ratio en el PR; si alguno no llega a 4,5:1 (texto) o 3:1 (iconos y bordes de controles), usa la alternativa indicada en cada sección (`bg-card/70`) o sube a `text-foreground`.
- Radios: `rounded-xl` en el contenedor y las burbujas; `rounded-lg` en fichas y bloques; `rounded-full` en avatares, pastillas y chips.
- Sin sombra propia en las filas (el contenedor ya la tiene). `shadow-sm` solo en burbujas ajenas.
- `forced-colors`: las burbujas llevan `forced-colors:border` (borde `ButtonText`); la barra de selección se sustituye por `forced-colors:outline`.
- Movimiento: ninguna animación esencial. El desplazamiento suave, el giro de `Loader2` y los anillos temporales respetan `motion-reduce`.

## 11. Accesibilidad

- Landmarks: el contenido está en el `main#contenido` del shell. Dentro: la lista es una `<nav aria-label="Conversaciones">`, el hilo una `<section aria-labelledby>` apuntando al `h2` del hilo, los detalles un `<aside aria-label="Detalles de la conversación">`.
- Encabezados: `h1` «Chat» (lista), `h2` nombre de la conversación (hilo), `h3` secciones del panel.
- Lista de mensajes: `role="log"` con `aria-live="polite"`, `aria-relevant="additions"` y las reglas de la sección 5.2 para no leer la carga inicial ni el historial.
- Foco: al abrir una conversación por acción de la persona, escritorio → compositor; móvil → `h2` del hilo (no abre el teclado virtual). Al enviar, el foco se queda en el compositor. Tras eliminar, al mensaje. Tras cerrar el `Sheet` de detalles o un diálogo, al control que lo abrió (`useDialogReturnFocus` donde el disparador desaparezca, como al salir de una conversación: el foco va al `h1` de la lista). Al volver de un hilo en móvil, a la fila que se abrió.
- Teclado: Tab recorre filtro, filas, hilo y compositor en ese orden; en el hilo cada mensaje propio tiene su botón de acciones (Tab) y los enlaces y chips de códigos se alcanzan en el orden de lectura. Atajos: ninguno global nuevo en la fase 1 (evita choques con lectores de pantalla); `Escape` cierra menciones, editor, diálogos y `Sheet`.
- Nombres accesibles: todos los botones solo-icono llevan `aria-label` (sección por sección); los nombres incluyen el texto visible (WCAG 2.5.3). Los contadores se leen como texto («5 sin leer»), nunca solo como número.
- Estados no solo con color: no leído (negrita + número), mención («@» + texto), seleccionada (barra + `aria-current`), error de envío (icono + texto), conexión (icono + texto).
- Objetivos táctiles de 44 px (`pointer-coarse:min-h-11`) en filas, botones, opciones de menciones y casillas. Entre objetivos adyacentes, `gap-1` como mínimo.
- Zoom y reflujo: con texto al 200 % y a 320 px de ancho no hay desplazamiento horizontal de la página; los bloques de código se desplazan dentro de su región.
- `prefers-reduced-motion`, `forced-colors` y tema oscuro cubiertos (sección 10). Axe sin violaciones serias en lista, hilo con mensajes de todos los tipos, menciones abiertas, diálogos y `Sheet`.
- Idioma: toda la interfaz en español con tildes; el contenido de los mensajes se deja tal cual.

## 12. Móvil (375 px)

```
 Lista (c ausente)                       Hilo (c presente)
┌─────────────────────────────┐          ┌─────────────────────────────┐
│ [☰] [🔍][✦][💬³][🔔²] [◐][A]│          │ [☰] [🔍][✦][💬³][🔔²] [◐][A]│
├─────────────────────────────┤          ├─────────────────────────────┤
│ Chat              [✎] [🧭]  │          │ [←] (EB) Equipo BI      [ⓘ]│
│ [🔍 Buscar conversaciones ] │          │      Grupo · 3 miembros     │
│ (Todas)(Directos)(Grupos)…  │          ├─────────────────────────────┤
│ ─────────────────────────── │          │            Hoy              │
│ (EB) Equipo BI        10:42 │          │ (RO) Rafael Ortiz           │
│      Rafael: Listo…      ②  │          │ ┌─────────────────────┐     │
│ (RO) Rafael Ortiz      Ayer │          │ │ Revisen PRY-0042    │     │
│      Tú: Gracias            │          │ └─────────────────────┘     │
│ …                           │          │        ┌──────────────┐     │
│                             │          │        │ Listo, lo…   │     │
│ Ver conversaciones archivadas│         │        └──────────────┘     │
└─────────────────────────────┘          │ [ Escribe un mensaje…  ] [➤]│
                                         └─────────────────────────────┘
```

- La barra superior móvil conserva su alto de `h-14`. Con el icono de chat hay siete controles de 40 px; sumados a los huecos caben en 351 px de ancho útil solo si la marca se oculta por debajo de 400 px (`BrandName` con `hidden min-[400px]:flex`); el logo sigue en el cajón (punto abierto 2).
- Lista y hilo a pantalla completa, alternados con `?c=`. «Atrás» del navegador y la flecha del encabezado vuelven a la lista. La lista recuerda su posición de desplazamiento.
- Todos los botones y filas de 44 px (`pointer-coarse`). Botón «Enviar» de 44 px. El área de escritura mide 44 px y crece a 6 líneas.
- Burbujas hasta el 85 % del ancho; avatar de 32 px en ajenas de grupos y canales. Sin línea de ayuda del compositor.
- Teclado virtual: la ruta `/chat` declara `interactiveWidget: 'resizes-content'` para que el compositor suba con el teclado donde el navegador lo soporte; el contenedor usa `dvh` y el compositor respeta `env(safe-area-inset-bottom)`.
- Detalles en `Sheet` a pantalla completa. Los diálogos usan su comportamiento móvil existente (`Dialog` con `max-w` y desplazamiento interno); el selector de personas ocupa el ancho completo y la lista se desplaza dentro.
- Acciones del mensaje siempre visibles (no hay hover) en el borde superior de la burbuja propia.
- Escritorio con puntero táctil (tabletas): `pointer-coarse` activa los mismos tamaños.

## 13. Datos que la API debe entregar (dependencias de la presentación)

La web no calcula ninguna de estas reglas. Son campos de respuesta que la fase 1 de la API debe incluir para que esta especificación se implemente sin lógica de negocio en el cliente. Ninguno cambia las reglas del contrato `chat-gibo.md`.

| Dónde | Campo | Para qué |
| --- | --- | --- |
| `GET /chat/conversations/{id}` | `permissions: { canPost, canRename, canInvite, canRemoveMembers, canArchive, canLeave, canMentionChannel }` | Controlar el compositor, el panel y las menciones sin reglas en la web. |
| mismo | `postBlock: 'ARCHIVED' \| 'ANNOUNCE_ONLY' \| 'NOT_MEMBER' \| 'PEER_INACTIVE' \| null` | Qué aviso sustituye al compositor. |
| mismo | `limits: { maxMessageLength: number }` | Contador y bloqueo del botón (parámetro `MENSAJE_MAX_CARACTERES`). |
| mismo | `members[]: { userId, name, role, isActive }` y `isProcessChannel`, `processName`, `announceOnly`, `archivedAt` | Lista de miembros y etiquetas. |
| `GET .../messages` y `POST .../messages` | `canEdit`, `canDelete` por mensaje | Mostrar «Editar» y «Eliminar» (la API sigue respondiendo 409 si la ventana vence entre medias). |
| mismo | `mentions: { kind, userId?, label }[]`, `clientId?` (eco del enviado), `editedAt` | Resaltar menciones y conciliar el envío optimista. |
| `POST .../messages` (entrada) | `clientId?: string` (UUID generado en la web) y `mentionUserIds?: string[]` | Conciliar el mensaje optimista con el real y resolver sin ambigüedad las menciones por nombre (punto abierto 4). Opcionales: la API sigue resolviendo `@canal` y `@aqui` por el texto y valida pertenencia. |
| `GET /chat/conversations` | `unreadCount`, `mentionCount`, último mensaje con `authorName`, `kind` y `deleted`; en directos, la otra persona con `isActive` | Filas de la lista. |
| `GET /chat/unread` | `unreadTotal`, `mentionTotal` | Contador y color de la cabecera. |
| `GET /chat/channels` | `joined: boolean`, `memberCount` | Botón «Unirme» o «Abrir». |
| `/me/permissions` | capacidad `chat.channel.public.create` | Habilitar «Público» en el diálogo de canal. |

## 14. Criterios de aceptación visuales

Complementan los de `chat-gibo.md` sección 11 (funcionales). Se verifican a 1280 px y 375 px, en claro y oscuro.

1. «Chat» aparece en el selector de apps del encabezado y en `/aplicaciones` para los cuatro roles con el módulo, con el icono `MessagesSquare`, el nombre y la descripción de la sección 2.1; al abrirla se llega a `/chat` y la miga dice «Workspace › Chat». Un rol sin el módulo no la ve.
2. El icono de chat está a la izquierda de la campana en la cabecera de escritorio y en la móvil, en todas las pantallas del portal, y no aparece sin sesión.
3. La insignia del chat no se pinta con 0, muestra `99+` por encima de 99, es `bg-primary` sin menciones y `bg-destructive` con menciones; su nombre accesible contiene el número visible («Chat, 5 sin leer»).
4. A 375 px la barra superior muestra los siete controles sin desborde ni cortes, con la marca oculta por debajo de 400 px.
5. A 1280 px `/chat` muestra tres columnas (320 px, flexible, 320 px); a 1024 px dos columnas y los detalles en `Sheet`; a 375 px una sola columna alternando lista e hilo con `?c=`. La página no se desplaza en conjunto en ningún ancho.
6. Cada fila de la lista muestra avatar, nombre, hora, vista previa y, si procede, pastilla de no leídos y de menciones; la seleccionada tiene `bg-primary-subtle`, barra izquierda y `aria-current="true"`; la fila mide al menos 64 px.
7. El filtro «Todas / Directos / Grupos / Canales» filtra la lista; la búsqueda filtra por nombre; los vacíos de cada caso muestran los textos de la sección 9.1.
8. Las burbujas propias van a la derecha en `bg-primary-subtle`, las ajenas a la izquierda en `bg-card` sobre `bg-background`; ninguna supera el 85 % del ancho a 375 px ni 36 rem a 1280 px; todas muestran la hora siempre.
9. Los mensajes consecutivos del mismo autor (menos de 5 min) se agrupan con un solo nombre y avatar; hay separador de día con «Hoy» y «Ayer».
10. Con no leídos, el hilo se abre en «Mensajes nuevos»; al llegar un mensaje con el hilo desplazado hacia arriba aparece «N mensajes nuevos» sin mover la lectura.
11. El compositor crece hasta 6 líneas, envía con Enter en escritorio y con el botón en móvil, conserva el foco tras enviar, muestra el contador desde el 80 % y bloquea el envío al exceder con el mensaje «El mensaje supera el límite de 4 000 caracteres por N.».
12. Escribir `@` abre el listado de menciones con patrón combobox (`aria-activedescendant`), se navega con ↑ ↓, se selecciona con Enter o Tab, Enter no envía con el listado abierto, y «@canal» solo aparece con `canMentionChannel`.
13. Un mensaje con `<script>alert(1)</script>` se ve como texto literal; un enlace `https://…` abre en pestaña nueva con `rel="noopener noreferrer"` y texto para lector de pantalla; un bloque de código se desplaza con teclado.
14. Un código `PRY-0042` en un mensaje se ve como `IdChip`; con permiso aparece la ficha con título y estado, y sin permiso no aparece ficha ni mensaje de error.
15. Un mensaje propio dentro de la ventana ofrece «Copiar texto», «Editar» y «Eliminar»; fuera de la ventana, solo «Copiar texto» y «Eliminar»; los mensajes ajenos no tienen menú. Eliminar pide confirmación y deja «Mensaje eliminado» con icono `Ban`.
16. Un directo muestra «Leído» bajo el último mensaje propio leído por la otra persona; grupos y canales no.
17. Estados del envío: «Enviando…» con `Clock`, «No se envió.» con «Reintentar» y «Descartar», y 429 con «Estás enviando demasiado rápido. Espera unos segundos.».
18. Los avisos que sustituyen al compositor (archivada, solo anuncios, no miembro, persona inactiva) usan los textos exactos de la sección 6.1 y el compositor no está presente en ese momento.
19. El panel de detalles muestra solo las acciones que las banderas de la API permiten; en un canal de proceso no hay «Salir», «Añadir», «Renombrar» ni «Archivar» y se ve el aviso informativo.
20. El diálogo «Nueva conversación» ofrece los tres tipos, deshabilita «Público» con su motivo si falta la capacidad y muestra los errores de la API en un `InlineNotice` con `role="alert"` sin perder lo escrito.
21. «Explorar canales» lista los canales públicos con «Unirme» o «Ya eres miembro», busca con retardo, pagina con «Cargar más» y tras unirse abre el canal con un toast «Te uniste a #nombre».
22. Estados: lista y hilo cargan con `Skeleton`; los errores usan `ErrorState` con los textos de la sección 9; un 404 de conversación ofrece «Volver a la lista» y no «Reintentar».
23. Reconexión: tras 3 s sin SSE aparece «Reconectando…»; con sondeo, «Sin conexión en tiempo real. Actualizamos cada 20 segundos.»; sin internet, «Sin conexión a internet. No puedes enviar mensajes hasta que vuelva.» y el envío queda deshabilitado; al volver, «Conexión restablecida.» 3 s, sin perder el texto escrito ni los mensajes.
24. Solo tokens semánticos (sin `bg-blue-*`, `text-gray-*`, HEX); `text-link` para texto azul; `font-mono` solo en códigos (IdChip, `@aqui`, código en mensajes). Los tres pares nuevos de la sección 10 miden 4,5:1 (texto) en claro y oscuro y el PR anota los ratios.
25. Axe sin violaciones serias en `/chat` (lista, hilo con todos los tipos de mensaje, menciones abiertas, `Sheet` y diálogos) en claro y oscuro; `role="log"` no lee la carga inicial ni el historial; los lectores anuncian los mensajes nuevos con el formato «{autor}: {texto}».
26. Con `prefers-reduced-motion` no hay giro ni desplazamiento animado; con `forced-colors` las burbujas, filas seleccionadas y pastillas siguen distinguiéndose por borde o contorno.

## 15. Puntos abiertos

Cada punto lleva una recomendación. Se resuelven adoptándola (sección 16).

1. **Burbujas o filas a todo el ancho.** Recomendación: burbujas (propias a la derecha en `bg-primary-subtle`, ajenas a la izquierda en `bg-card`), como el asistente del portal.
2. **Barra superior móvil con siete controles.** Con el icono de chat son siete de 40 px; a 375 px solo caben si se libera espacio. Recomendación: ocultar la marca (`BrandName`) por debajo de 400 px; el logo sigue en el cajón del menú. No se quita el conmutador de tema porque el menú de usuario no lo ofrece.
3. **Banderas de permiso en la respuesta de la API** (`permissions`, `postBlock`, `canEdit`, `canDelete`, `limits`). Recomendación: que la API las devuelva; así la web no replica ventana de edición, solo anuncios ni jerarquía de roles. No altera ninguna regla de `chat-gibo.md`.
4. **Cómo se identifican las personas mencionadas.** Los nombres pueden llevar espacios y repetirse. Recomendación: el texto guarda `@Nombre Apellido` y la petición añade `mentionUserIds` (ids elegidos en el listado); la API valida que sean miembros y sigue resolviendo `@canal` y `@aqui` por el texto.
5. **Enter en dispositivos táctiles.** Recomendación: en puntero grueso Enter agrega línea y se envía con el botón; en puntero fino Enter envía y Mayús+Enter agrega línea.
6. **Borradores.** Recomendación: un borrador por conversación en memoria del proveedor (se pierde al recargar). No se usa `localStorage` para no guardar texto de conversaciones en el navegador.
7. **Contador en el título de la pestaña** («(3) Chat · GIBO»). Recomendación: no en la fase 1; es la función de Web Push de la fase 4.
8. **Pastilla de no leídos en el menú lateral.** Recomendación: no; la cabecera, el selector de apps y la lista ya lo muestran, y el menú marino tiene un contraste de pastillas por medir.
9. **Teclado virtual en móvil.** Recomendación: `viewport.interactiveWidget = 'resizes-content'` solo en el `layout.tsx` de `/chat`, con contenedor `dvh` y `env(safe-area-inset-bottom)`.
10. **Lista unificada con filtro frente a secciones colapsables.** Recomendación: lista unificada con el filtro «Todas / Directos / Grupos / Canales».
11. **Límite de la descripción de un canal.** El contrato no fija uno. Recomendación: 250 caracteres, validados en el DTO de la API (`@MaxLength(250)`); la web solo muestra el `maxLength` del campo.
12. **Avatares.** No hay fotos en el portal. Recomendación: iniciales y un único tono (`bg-primary-subtle text-link`) para todas las personas; los tipos se distinguen por forma (círculo/cuadrado redondeado) e icono.
13. **Fichas de códigos por mensaje.** Recomendación: hasta 3 fichas por mensaje; el resto solo con el chip del texto.
14. **Pantalla sin `PageHeader`.** Recomendación: el `h1` «Chat» vive en el encabezado de la lista (decisión 8); es una excepción acotada a esta pantalla.
15. **Marcado de leído.** Recomendación: solo con la pestaña visible y el final del hilo a la vista, y nunca al abrir una conversación en segundo plano.
16. **Acciones sobre mensajes ajenos.** Recomendación: ninguna en la fase 1 (el reporte es de la fase 3).

## 16. Resoluciones

Se adopta la recomendación de cada punto abierto. Ninguna contradice `docs/design/chat-gibo.md`; las que añaden campos a la API (3, 4 y 11) amplían la sección 7 sin cambiar ninguna regla y quedan registradas aquí para que `desarrollador` las incluya en el contrato.

| # | Resolución adoptada |
| --- | --- |
| 1 | Burbujas: propias a la derecha (`bg-primary-subtle`), ajenas a la izquierda (`bg-card`) sobre `bg-background`. |
| 2 | La marca se oculta por debajo de 400 px en la barra móvil; los siete controles permanecen. |
| 3 | La API devuelve `permissions`, `postBlock`, `limits`, y `canEdit`/`canDelete` por mensaje; la web no replica reglas. |
| 4 | El texto guarda `@Nombre Apellido` y el envío añade `mentionUserIds` opcional; la API valida pertenencia. |
| 5 | Enter envía con puntero fino; con puntero grueso agrega una línea y se envía con el botón. |
| 6 | Borradores por conversación en memoria del proveedor, sin almacenamiento del navegador. |
| 7 | Sin contador en el título de la pestaña en la fase 1. |
| 8 | Sin pastilla en el menú lateral. |
| 9 | `interactiveWidget: 'resizes-content'` solo en el `layout.tsx` de `/chat`. |
| 10 | Lista unificada con filtro de cuatro opciones. |
| 11 | Descripción de canal de 250 caracteres como máximo, validada en la API. |
| 12 | Avatares con iniciales y un único tono; el tipo se distingue por forma e icono. |
| 13 | Hasta 3 fichas de códigos por mensaje. |
| 14 | `h1` «Chat» en el encabezado de la lista, sin `PageHeader`. |
| 15 | Marcado de leído solo con pestaña visible y final del hilo a la vista. |
| 16 | Sin acciones sobre mensajes ajenos en la fase 1. |
