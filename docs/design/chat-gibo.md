# Chat GIBO: mensajería entre personas (BL-091)

Estado: especificación funcional y técnica. La especificación visual la entrega el agente `disenador` en `docs/design/chat-gibo-ui.md` antes de implementar (regla `25-marca-gibo`). El cálculo, la autorización y las reglas viven en `apps/api`; la web solo presenta.

Fuera de alcance por decisión del usuario: IA de cualquier tipo, integraciones externas (WhatsApp u otras) y agentes externos. Se retoman después.

## 1. Problema y objetivo

GIBO no tiene ninguna forma de comunicación entre personas: la coordinación del equipo ocurre fuera de la plataforma y no queda ligada a solicitudes, tareas ni reuniones.

Objetivo: que quienes usan GIBO se comuniquen dentro de la plataforma, al estilo de Teams o Slack (mensajes directos, grupos y canales en tiempo real), con las conversaciones ligadas al trabajo del portal y respetando sus permisos.

## 2. Decisiones tomadas (el usuario delegó con «a tu criterio»)

| # | Decisión | Adoptado |
|---|----------|----------|
| D1 | Con quién puede escribir cada persona | Con cualquier usuario activo de GIBO. |
| D2 | Quién crea conversaciones | Cualquiera crea mensajes directos, grupos y canales privados. Solo `JEFE_AREA` y `LIDER_PROCESO` crean canales públicos. |
| D3 | Canales automáticos por proceso | Sí, en la fase 1, gobernados por un parámetro (encendido por defecto). |
| D4 | El jefe lee canales privados ajenos | No. Ni jefe ni `ADMIN` leen conversaciones de las que no son miembros. La moderación (fase 3) actúa solo sobre mensajes reportados. |
| D5 | Retención | Indefinida al inicio, con el parámetro preparado (`RETENCION_DIAS`, 0 = indefinida; la purga se implementa cuando se defina un valor). |
| D6 | Ventana de edición | 15 minutos (parámetro). Borrar el propio mensaje se permite siempre. |

## 3. Fases

| Fase | Contenido |
|------|-----------|
| **1. Núcleo (esta entrega)** | Mensajes directos, grupos, canales públicos y privados, canales automáticos por proceso, tiempo real por SSE, no leídos, menciones con notificación, códigos vivos, editar y eliminar, móvil. |
| 2. Trabajo | Canal de proyecto desde la solicitud, «Compartir en el chat» desde solicitud/tarea/reunión, adjuntos en S3, hilos, reacciones, fijados. |
| 3. Comodidad | Búsqueda de texto completo, presencia, «escribiendo…», silenciar y No molestar, resumen diario por correo, reporte y moderación. |
| 4. Alcance | Web Push en navegador y celular. |

El modelo de la fase 1 ya deja columnas o tablas listas para las fases 2 y 3 cuando no cuesta (por ejemplo `requestId`, `parentId`), pero no se implementa su comportamiento.

## 4. Fase 1: funcionalidad

### 4.1 Conversaciones

- **DIRECTO**: dos personas. Único por pareja (abrir uno existente lo reutiliza). Sin nombre; se muestra el de la otra persona. No se puede salir ni añadir gente (para eso se crea un grupo).
- **GRUPO**: privado, de 3 a 20 miembros (parámetro `GRUPO_MAX_MIEMBROS`). Nombre opcional (por defecto, los nombres de los miembros). Cualquier miembro añade personas; cada uno puede salir.
- **CANAL**: con nombre obligatorio (único por visibilidad pública, 2 a 60 caracteres) y descripción opcional.
  - `PUBLICO`: cualquier usuario activo lo explora, ve sus mensajes y se une o sale. Opción «solo anuncios»: publican solo el dueño, `JEFE_AREA` y `LIDER_PROCESO`; el resto lee.
  - `PRIVADO`: solo por invitación de un miembro dueño.
  - **De proceso (automático)**: uno por proceso activo, público dentro del alcance del proceso, de nombre «#{nombre del proceso}». Miembros = usuarios activos con grant activo en el proceso. Se sincroniza al conceder, revocar o reactivar un grant, al activar o desactivar un proceso y al desactivar un usuario, más una reconciliación idempotente al arrancar la API. Nadie sale ni añade gente a mano; no se puede renombrar ni archivar. Visibilidad: solo sus miembros (aunque se marque como canal de proceso, no lo ve todo el portal). Si el parámetro `CANALES_PROCESO` se apaga, deja de sincronizar y los canales existentes quedan archivados en solo lectura.
- **Archivar** (canales no automáticos): el dueño o el `JEFE_AREA`. Archivado = solo lectura, fuera de la lista principal.
- **Roles de miembro**: `DUENO` (quien crea; puede renombrar, editar descripción, invitar y quitar miembros, archivar, ceder la propiedad) y `MIEMBRO`. Si el último dueño sale, la propiedad pasa al miembro más antiguo.

### 4.2 Mensajes

- Texto de 1 a 4000 caracteres (parámetro `MENSAJE_MAX_CARACTERES`), recortado. Formato mínimo: saltos de línea, `**negrita**`, `_cursiva_`, `` `código` ``, bloques ```` ``` ````, listas con `- ` y enlaces http/https automáticos. La API guarda el texto plano tal cual (sin HTML) y la web lo renderiza con un parser propio que nunca inyecta HTML.
- **Menciones**: `@persona` (autocompletar entre los miembros), `@canal` (todos los miembros; solo dueño, `JEFE_AREA` o `LIDER_PROCESO`, y no en canales de más de `MENCION_CANAL_MAX` personas sin ese rol) y `@aqui` (miembros con el chat abierto). La API resuelve y guarda las menciones; ignora las de personas que no son miembros.
- **Códigos vivos**: `PRY-0042`, `PRY-0042-F2`, `PRY-0042-T07`, `ACT-0007` y `DOC-0012` en el texto. La web los muestra como chip/ficha; la ficha (título y estado) se pide a la API con el alcance de quien mira (reutilizar `GET /codes/{code}` y `RequestScopeService`; sin permiso, solo el código, sin título).
- **Editar**: solo el autor, dentro de `EDICION_MINUTOS` (15). Queda «editado».
- **Eliminar**: el autor siempre. Borrado lógico (`deletedAt`), se muestra «Mensaje eliminado», se vacía el texto en la respuesta y se registra en auditoría.
- **Mensajes del sistema** (sin autor): alta y baja de miembros, renombrar, archivar. Solo texto informativo.
- **Paginación**: por cursor (id del mensaje), 50 por página, del más reciente hacia atrás; y «posteriores a» un id para recuperar tras reconectar.
- **Límite de envío**: `ENVIO_MAX_POR_MINUTO` (30) por persona; al superarlo, 429 con mensaje en español.

### 4.3 Lectura y no leídos

- Por miembro se guarda `lastReadMessageId`. No leídos = mensajes de otros posteriores a ese id y no eliminados.
- Al abrir la conversación y llegar al final, la web marca como leído (`POST .../read` con el id).
- En mensajes directos se muestra «Leído» bajo el último mensaje propio cuando la otra persona ya lo leyó. No hay «leído por» en grupos ni canales.
- Contador total de no leídos en la cabecera del portal (todas las pantallas) y por conversación en la lista. Las menciones se destacan aparte.

### 4.4 Notificaciones (centro de notificaciones existente)

- Tipos nuevos: `CHAT_MENTION` (te mencionaron) y `CHAT_DIRECT_MESSAGE` (mensaje directo o de grupo nuevo).
- Agrupación: mientras exista una notificación no leída del mismo tipo y conversación para la persona, se actualiza (contador y último remitente: «3 mensajes nuevos de Rafael») en lugar de crear otra.
- Los mensajes de canales sin mención no generan notificación; solo suben el contador del chat.
- El autor no se notifica a sí mismo. Un fallo al notificar nunca revierte el envío.
- Al leer la conversación se marcan como leídas sus notificaciones de chat.
- Enlace de la notificación: `/chat?c={conversationId}` (y `&m={messageId}` en menciones).

## 5. Tiempo real

- **Envío por REST, recepción por SSE**: `GET /chat/stream` con un canal por usuario. Autenticación igual que el resto (cookie `portal_session`; Bearer también se acepta). Al ser `GET` no exige CSRF.
- Eventos (`event:` + JSON en `data:`): `message.created`, `message.updated`, `message.deleted`, `conversation.updated` (nombre, miembros, archivado), `conversation.read` (otra sesión tuya leyó, o la otra persona leyó en un directo), `unread.changed` (total). Cada evento lleva un `id` incremental en memoria; en reconexión la web, además, pide «mensajes posteriores al último que tiene» por conversación abierta y refresca el resumen de no leídos (fuente de verdad: la API).
- Latido (comentario SSE) cada 25 s. Cabeceras `Cache-Control: no-cache`, `X-Accel-Buffering: no`.
- **Bus en memoria** (`ChatEventsService`, un `EventEmitter` o `Subject` de RxJS por usuario) dentro de la API. Producción tiene una sola instancia de API (`compose.prod.yaml`). Se encapsula tras una interfaz para cambiarlo por `LISTEN/NOTIFY` de PostgreSQL si algún día hay varias instancias. No se añade Redis.
- **Respaldo**: si el SSE falla repetidamente, la web consulta el resumen cada 20 s.
- Reutilizar el patrón SSE del asistente (`apps/api/src/modules/assistant`) y las trampas ya documentadas (memoria `control-phari-trampas-api-web-sse-y-contrato`): el `fetch`/`EventSource` fuera del cliente tipado lleva `credentials: 'include'`.
- **Nginx de producción**: el streaming del asistente ya pasa por él. El preflight del despliegue confirma `proxy_buffering off` (o `X-Accel-Buffering: no`) y un `proxy_read_timeout` suficiente para `/api/chat/stream`; si hay que tocar `infra/nginx/nginx.conf` del servidor (archivo solo-servidor), el PR lo declara.

## 6. Modelo de datos (migración aditiva)

| Tabla | Campos clave |
|-------|--------------|
| `chat_conversations` | `id`, `type` (`DIRECTO`, `GRUPO`, `CANAL`), `visibility` (`PUBLICO`, `PRIVADO`; nulo en directos y grupos), `name`, `description`, `processId` (canal de proceso, único), `requestId` (reservado fase 2), `announceOnly`, `directKey` (único; `minUserId:maxUserId` para directos), `createdByUserId`, `archivedAt`, `lastMessageAt`, `createdAt`, `updatedAt` |
| `chat_members` | `conversationId`, `userId` (único por par), `role` (`DUENO`, `MIEMBRO`), `lastReadMessageId`, `joinedAt`, `leftAt` (salida lógica), `mutedUntil` (reservado fase 3) |
| `chat_messages` | `id`, `conversationId`, `authorUserId` (nulo = sistema), `kind` (`USUARIO`, `SISTEMA`), `body`, `parentId` (reservado fase 2), `editedAt`, `deletedAt`, `deletedByUserId`, `createdAt` |
| `chat_mentions` | `messageId`, `userId`, `kind` (`PERSONA`, `CANAL`, `AQUI`) |

Índices: mensajes por (`conversationId`, `createdAt` desc, `id`); miembros por `userId` con `leftAt` nulo; conversaciones por `lastMessageAt`. Restricciones CHECK de tipo/visibilidad coherentes. Sin borrado en cascada desde `users` (Restrict).

Parámetros en Maestras (`CHAT_PARAM`, valor en la etiqueta, mismo patrón que `AUTH_PARAM` y `CAPACITY_PARAM`), insertados por la migración con `ON CONFLICT DO NOTHING` (el seed no corre en producción) y con valor por defecto en el código: `CANALES_PROCESO` (1), `EDICION_MINUTOS` (15), `MENSAJE_MAX_CARACTERES` (4000), `GRUPO_MAX_MIEMBROS` (20), `ENVIO_MAX_POR_MINUTO` (30), `MENCION_CANAL_MAX` (50), `RETENCION_DIAS` (0).

Auditoría: tipos de objeto `CHAT_CONVERSATION` y `CHAT_MESSAGE` en el enum de `audit.service.ts` y en el DTO de listado. Se audita: crear, renombrar, archivar y cambiar miembros de conversaciones; eliminar mensajes. No se audita cada envío (el mensaje ya es su propio registro).

## 7. API (módulo `chat` en `apps/api/src/modules/chat`)

Todos con `CurrentUserGuard`, `@ApiOperation` con resumen en español, DTO con `@ApiProperty` y respuestas sin campos sensibles. Ninguna regla en la web.

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/chat/conversations` | Mis conversaciones (no archivadas por defecto; `?archived=true`), con último mensaje, no leídos, menciones sin leer y, en directos, la otra persona. Orden por `lastMessageAt`. |
| GET | `/chat/unread` | Total de no leídos y de menciones (para la cabecera). |
| POST | `/chat/direct` | `{ userId }`: abre o reutiliza el directo con esa persona. |
| POST | `/chat/conversations` | Crea grupo o canal (`type`, `name`, `description`, `visibility`, `announceOnly`, `memberIds`). |
| GET | `/chat/conversations/{id}` | Detalle y miembros (solo miembros; canal público también para quien explora). |
| PATCH | `/chat/conversations/{id}` | Renombrar, descripción, solo anuncios, archivar o desarchivar (según rol). |
| POST | `/chat/conversations/{id}/members` | Añadir miembros. |
| DELETE | `/chat/conversations/{id}/members/{userId}` | Quitar a alguien (dueño) o salir (uno mismo). |
| POST | `/chat/conversations/{id}/join` | Unirse a un canal público. |
| GET | `/chat/channels` | Explorar canales públicos (`q`, paginado). |
| GET | `/chat/conversations/{id}/messages` | Mensajes por cursor (`before`, `after`, `limit`). |
| POST | `/chat/conversations/{id}/messages` | Enviar (`body`). 403 si solo anuncios y no puede publicar; 409 si archivada; 429 por límite. |
| PATCH | `/chat/messages/{id}` | Editar el propio dentro de la ventana (409 fuera de ella). |
| DELETE | `/chat/messages/{id}` | Eliminar el propio (borrado lógico). |
| POST | `/chat/conversations/{id}/read` | `{ messageId }`: marcar leído hasta ese mensaje. |
| GET | `/chat/people` | Personas activas para iniciar un directo o añadir miembros (`q`). Devuelve id, nombre y si está activo; nunca credenciales ni datos de contacto. |
| GET | `/chat/stream` | SSE del usuario (sección 5). |

Errores 400/403/404/409/429 con mensajes en español. Una conversación de la que no eres miembro responde 404 (no revela su existencia), salvo canales públicos explorables.

## 8. MCP, contrato y documentación (mismo PR)

- `npm run contracts:generate` y versionar `openapi.json`, `schema.d.ts` y la copia del api-client.
- MCP: **todas** las operaciones de `/chat/*` se excluyen en `apps/mcp/src/tools/exclusions.ts` con el motivo «mensajería entre personas; se usa desde la web en esta fase». `GET /chat/stream` además no es compatible con una tool. La prueba de cobertura del MCP debe seguir pasando.
- Documentación: `modulos-backend.md` (sección `chat`), `modelo-datos.md`, `frontend-pantallas.md`, `autenticacion-autorizacion.md` (reglas de visibilidad del chat y capacidad nueva), entrada en `changelog.json`.
- Capacidades (`/me/permissions`): añadir `chat.channel.public.create` (jefe y líder) al `CAPABILITY_CATALOG` y a `capability-matrix.ts`; su prueba compara con el `@Roles` real.
- Módulo de navegación `chat` en `MODULE_MATRIX` (los tres roles de área; `ADMIN` también, porque también conversa) y su entrada en el selector de apps del workspace GIBO (`/aplicaciones`).

## 9. Web (`apps/web`)

- **App «Chat»** en el selector de apps, ruta `/chat`, con lista (Directos, Grupos, Canales), conversación y panel lateral de detalles y miembros. Explorar canales y crear conversación en diálogos.
- **Icono de chat con contador** en la cabecera del portal en todas las pantallas (junto a la campana), alimentado por `GET /chat/unread` y el SSE. El SSE se abre una sola vez por pestaña (proveedor en el `AppShell`).
- Móvil: lista y conversación a pantalla completa, botones de 44 px.
- Cliente tipado generado para todo salvo el SSE (`fetch` con `credentials: 'include'`).
- Marca GIBO en claro y oscuro, solo tokens semánticos, textos en español con tildes, accesible (lista de mensajes con `role="log"` y `aria-live="polite"`, foco gestionado al enviar y al abrir).
- Especificación visual previa: `docs/design/chat-gibo-ui.md` (agente `disenador`).

## 10. Seguridad

- Toda decisión de acceso en la API. Ni jefe ni `ADMIN` leen conversaciones ajenas.
- Texto sin HTML; render seguro en la web; enlaces solo http/https con `rel="noopener noreferrer"`.
- Sin datos de contacto ni credenciales en respuestas.
- Límite de envío por persona.
- Usuario desactivado: sale de todas sus conversaciones (`leftAt`), sus tokens SSE dejan de valer al cerrar la conexión siguiente; sus mensajes se conservan y su nombre se muestra con «(inactivo)».

## 11. Criterios de aceptación de la fase 1

- [ ] Dos personas abren un directo; un tercer intento reutiliza el mismo. Lo que una envía aparece en la otra en menos de 2 s sin recargar.
- [ ] Un grupo de 3 personas: cualquiera añade a una cuarta; superar `GRUPO_MAX_MIEMBROS` da 400.
- [ ] Un líder crea un canal público; un integrante no puede (403) pero sí uno privado.
- [ ] Un canal público aparece en «Explorar»; unirse permite escribir. Un canal privado ajeno responde 404.
- [ ] Al conceder un grant en un proceso, la persona entra a su canal; al revocarlo, sale. No se puede salir a mano de un canal de proceso.
- [ ] Con «solo anuncios», un integrante lee pero no publica (403).
- [ ] Una mención a una persona crea `CHAT_MENTION`; varios mensajes directos seguidos se agrupan en una sola notificación no leída.
- [ ] Editar dentro de 15 min funciona; después da 409. Eliminar deja «Mensaje eliminado» y un evento de auditoría.
- [ ] Un código `PRY-xxxx` citado muestra título y estado a quien puede ver la solicitud y solo el código a quien no.
- [ ] El contador de no leídos de la cabecera coincide con la suma de la lista y baja al leer.
- [ ] Tras cortar y recuperar la conexión, no se pierde ningún mensaje.
- [ ] Más de `ENVIO_MAX_POR_MINUTO` envíos en un minuto dan 429 con mensaje en español.
- [ ] Funciona en móvil (375 px) y en claro y oscuro; axe sin violaciones serias.
- [ ] Un texto con `<script>` o HTML se muestra literal, sin ejecutarse.

## 12. Pruebas

- Jest: reglas de permisos por tipo y rol, directo único, sincronización de canales de proceso con grants, ventana de edición, borrado lógico, agrupación de notificaciones, límite de envío, no leídos, paginación por cursor y el bus de eventos.
- `node --test` del MCP: exclusiones motivadas y cobertura.
- Playwright (1280 y 375 px): dos contextos de navegador (dos actores) intercambian mensajes en un directo en tiempo real; crear canal y unirse; mención y notificación; editar y eliminar.

## 13. Despliegue

- Migración aditiva con las 4 tablas y los parámetros `CHAT_PARAM`. El PR lo declara en «A revisar antes de fusionar». Despliegue con respaldo, ensayo de la migración sobre una copia y verificación (`70-despliegue.md`).
- Tras migrar, la reconciliación al arrancar crea los canales de proceso de los procesos activos.
- Preflight de nginx para el SSE (sección 5).

## 14. Riesgos

- Adopción: los canales de proceso dan contenido desde el primer día; el contador visible en todas las pantallas recuerda que hay mensajes.
- Carga en la EC2 compartida: con el tamaño actual del equipo, SSE en memoria es suficiente; vigilar conexiones abiertas y memoria tras desplegar.
- Una sola instancia de API: si se escala, cambiar el bus a `LISTEN/NOTIFY` (interfaz prevista).
- Ruido de notificaciones: agrupación por conversación desde la fase 1.
