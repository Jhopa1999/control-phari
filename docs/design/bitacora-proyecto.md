# Bitácora del proyecto: notas con trazabilidad y periodos de restricción (BL-095)

Estado: especificación funcional y técnica de las fases 1 y 2 (se entregan juntas). La especificación visual la entrega el agente `disenador` en `docs/design/bitacora-proyecto-ui.md` antes de implementar (regla `25-marca-gibo`). Las reglas viven en `apps/api`; la web solo presenta.

Fuera de alcance: cualquier IA, integraciones externas, indicadores de días bloqueados en Panel o Portafolio (fase 4, BL-097) y consulta avanzada/exportación (fase 3, BL-096).

## 1. Problema

GIBO sabe qué cambió (auditoría, `GET /tasks/:id/history`), pero no guarda qué se dijo ni por qué:

- `Task.blockedReason` y `Request.blockedReason` son un único campo: se sobrescriben en cada bloqueo y se limpian al desbloquear. Una restricción que dura 20 días pierde sus notas y su historia de bloqueos anteriores.
- No hay comentarios en solicitudes ni en tareas. La coordinación queda en el chat (basado en membresía, mensajes borrables y fuera de la ficha) o fuera de GIBO.
- «Novedades» (`issues`) se retiró a propósito; no se resucita. Esta funcionalidad cubre la necesidad de forma integrada.

## 2. Objetivo

Un registro permanente pegado a cada proyecto (solicitud) y a cada tarea, con notas fechadas y firmadas, referencias entre tareas y una línea de tiempo que mezcla esas notas con los eventos que el sistema ya audita. Las restricciones (bloqueos) se registran como periodos con inicio, fin, duración y notas de seguimiento.

## 3. Decisiones tomadas (el usuario delegó con «toma tu mejor criterio»)

| # | Decisión | Adoptado |
|---|----------|----------|
| D1 | Quién escribe | Cualquiera que pueda ver la solicitud según `RequestScopeService` (incluido el integrante). |
| D2 | Edición | Solo el autor, dentro de `EDICION_MINUTOS` (15). Cada edición guarda la versión anterior; cualquiera que lee la nota puede ver «editada» y sus versiones. |
| D3 | Borrado | Solo lógico, por el autor (sin límite de tiempo) o por `JEFE_AREA`. Queda «Nota eliminada por {persona} el {fecha}» y el evento en auditoría. Nadie borra de forma definitiva. |
| D4 | Nota de cierre al desbloquear | Opcional, con parámetro `CIERRE_RESTRICCION_OBLIGATORIO` (0). |
| D5 | Eventos del sistema en la línea de tiempo | Visibles por defecto, con filtro para ocultarlos. |
| D6 | Proyectos cerrados | Solo lectura (`CERRADA` y `RETIRADA`, más solicitudes eliminadas): 409 al escribir. Reabrir habilita de nuevo. |
| D7 | MCP | Exponer solo la lectura (línea de tiempo del proyecto, de la tarea y periodos de restricción). Escritura excluida con motivo. |

## 4. Funcionalidad

### 4.1 Notas

- Se escriben en la **solicitud** (`requestId`) o en una **tarea** (`requestId` + `taskId`; la tarea debe pertenecer al plan de esa solicitud).
- **Tipos** (`type`): `COMENTARIO` (por defecto), `DECISION`, `AVANCE`, `RESTRICCION`. `RESTRICCION` solo se usa dentro de un periodo de restricción (4.3); la API lo asigna sola al escribir en un periodo abierto y lo rechaza fuera de uno.
- Texto de 1 a `NOTA_MAX_CARACTERES` (4000), recortado, sin HTML. Mismo formato mínimo y render seguro que el chat (reutilizar el parser y el componente de render del chat).
- **Respuestas en hilo**: `parentId` a una nota raíz del mismo objeto (un solo nivel). Las respuestas no tienen tipo propio (heredan `COMENTARIO`).
- **Menciones** `@persona`: solo personas activas que pueden ver la solicitud; las demás se ignoran y la web avisa al escribir. Generan notificación (4.5).
- **Referencias** a `PRY-0042`, `PRY-0042-F2`, `PRY-0042-T07`, `ACT-0007`, `DOC-0012`: la web las muestra como chip/ficha resuelta con el alcance de quien mira (`GET /codes/{code}`, como el chat). La API guarda en `project_note_refs` las **tareas y solicitudes citadas** (resueltas por código). Una nota que cita una tarea aparece **también en la bitácora de esa tarea** como «Mencionada desde {PRY-xxxx o PRY-xxxx-Tyy}» (sin duplicar la nota). Una cita a una tarea o solicitud que la persona que lee no puede ver no revela su título.
- **Editar** (D2): guarda la versión previa en `project_note_revisions` con fecha y autor de la edición; recalcula menciones y referencias; no renotifica a quien ya fue mencionado.
- **Eliminar** (D3): `deletedAt`, `deletedByUserId`; el texto deja de devolverse (salvo en el historial de versiones, que también se oculta para notas eliminadas); se registra en auditoría.
- **Límite de envío**: `ENVIO_MAX_POR_MINUTO` (20) por persona, 429 con mensaje en español.

### 4.2 Línea de tiempo

- `GET /requests/{id}/timeline` y `GET /tasks/{id}/timeline` devuelven, ordenado por fecha descendente y paginado por cursor:
  - notas (con sus respuestas agrupadas bajo la raíz);
  - notas de otros objetos que citan este (marcadas como referencia);
  - **eventos del sistema** derivados de la auditoría existente, sin tabla nueva: cambios de estado de la solicitud, triage, priorización, aprobación, plan enviado/autorizado/devuelto, bloqueo y desbloqueo de solicitud y tarea, cambio de estado de tarea (revisión, aprobación, devolución, terminada, reabierta), cambio de responsable y de fechas de tarea, cierre y reapertura. Reutilizar `task-history.ts` para describir cambios de tarea. Cada evento trae un texto corto en español, autor, fecha y código visible.
  - apertura y cierre de **periodos de restricción** (4.3) como eventos destacados.
- Filtros: `include=notes,system,restrictions` (por defecto todos), `type` de nota, `scope=project|project+tasks` (en la solicitud; por defecto `project+tasks`), `taskId`.
- Lectura: quien puede ver la solicitud. Responde 404 fuera de alcance.

### 4.3 Periodos de restricción (fase 2)

- Cada vez que una **tarea** pasa a `BLOQUEADA` (`PATCH /tasks/:id/status`) o una **solicitud** se bloquea (`POST /requests/:id/block`), la API abre **en la misma transacción** un `restriction_period` con inicio, quién bloqueó y el motivo (el `blockedReason` del cambio). El motivo se registra además como primera nota `RESTRICCION` del periodo.
- Mientras el periodo esté abierto, cualquier nota escrita en ese objeto **dentro del periodo** se asocia a él (o la persona elige «Nota de seguimiento de la restricción»; ver la UI). Tipo `RESTRICCION`.
- Al **desbloquear** (tarea sale de `BLOQUEADA` o `POST /requests/:id/unblock`), en la misma transacción se cierra el periodo: fin, quién desbloqueó y nota de cierre opcional (D4; la API acepta `closingNote` en esos endpoints; si el parámetro la exige y falta, 400 con mensaje en español).
- Un objeto tiene como máximo un periodo abierto (restricción única parcial). Si el estado cambia a `TERMINADA` u otro sin pasar por desbloqueo, el periodo se cierra igual con «cerrado por cambio de estado».
- `Task.blockedReason` y `Request.blockedReason` **no cambian**: siguen mostrando el motivo vigente. Lo nuevo es aditivo.
- **Duración**: días calendario desde el inicio hasta el fin (o hasta hoy si sigue abierto), con un decimal en la API y redondeo en la web.
- `GET /requests/{id}/restrictions` y `GET /tasks/{id}/restrictions`: todos los periodos (abiertos primero), con duración y conteo de notas. En la solicitud, `scope=project+tasks` incluye los de sus tareas.
- **Datos históricos**: la migración crea periodos para los bloqueos **vigentes** hoy (tareas en `BLOQUEADA` y solicitudes con `blockedAt` sin resolver), tomando el inicio de la auditoría si existe o, si no, de `blockedAt`/`updatedAt`, marcados `origen = MIGRACION`. Los bloqueos pasados ya cerrados no se reconstruyen.

### 4.4 Permisos (resumen)

| Acción | Quién |
|--------|-------|
| Leer línea de tiempo, notas y restricciones | Quien ve la solicitud (`RequestScopeService`) |
| Escribir nota o respuesta | Igual, si la solicitud no está cerrada/retirada/eliminada |
| Editar | El autor, dentro de 15 min |
| Eliminar (lógico) | El autor o `JEFE_AREA` |
| Ver versiones | Quien puede leer la nota |
| Abrir/cerrar periodo | Automático, con los permisos de los endpoints de estado y bloqueo existentes |

`ADMIN` no amplía el alcance (mismo criterio que el resto de solicitudes).

### 4.5 Notificaciones

- Tipos nuevos: `PROJECT_NOTE_MENTION` (te mencionaron) y `PROJECT_NOTE_ON_MY_TASK` (nota nueva en una tarea de la que eres responsable, o en un periodo de restricción de esa tarea).
- Agrupadas como el chat: una notificación no leída por tipo y objeto se actualiza en vez de duplicarse.
- El autor no se notifica a sí mismo; un fallo al notificar no revierte la nota.
- Enlace: la ficha del objeto con la pestaña Bitácora abierta y la nota resaltada.

### 4.6 Tiempo real

Reutilizar el bus de eventos del chat (`ChatEventsService` o su interfaz) con eventos `project_note.created`, `project_note.updated`, `project_note.deleted`, `restriction.opened`, `restriction.closed`, enviados por el mismo stream SSE del usuario a las personas que tienen la ficha abierta (suscripción por solicitud desde la web, o envío a quienes pueden verla; elegir lo más simple que no filtre datos fuera de alcance). Si no es posible sin complicar, la pestaña refresca al volver a tener foco y cada 30 s mientras está visible.

## 5. Modelo de datos (migración aditiva)

| Tabla | Campos clave |
|-------|--------------|
| `project_notes` | `id`, `requestId`, `taskId?`, `type`, `body`, `authorUserId`, `parentId?`, `restrictionPeriodId?`, `editedAt?`, `deletedAt?`, `deletedByUserId?`, `createdAt` |
| `project_note_revisions` | `id`, `noteId`, `body`, `editedByUserId`, `editedAt` |
| `project_note_refs` | `noteId`, `refRequestId?`, `refTaskId?` (al menos uno), único por nota y objeto |
| `project_note_mentions` | `noteId`, `userId` |
| `restriction_periods` | `id`, `requestId`, `taskId?`, `startedAt`, `startedByUserId?`, `reason`, `endedAt?`, `endedByUserId?`, `closingNote?`, `closedBy` (`DESBLOQUEO`, `CAMBIO_ESTADO`), `origin` (`SISTEMA`, `MIGRACION`) |

Índices: notas por (`requestId`, `createdAt` desc), por (`taskId`, `createdAt` desc) y por `restrictionPeriodId`; refs por `refTaskId` y `refRequestId`; periodos por `requestId`, `taskId` y abiertos (índice único parcial: un abierto por objeto). Sin borrado en cascada desde `users`, `requests` ni `tasks` (Restrict); si una tarea se elimina del plan, sus notas quedan en la bitácora de la solicitud con la tarea marcada como eliminada (verificar cómo se borran tareas hoy y elegir la opción que no pierda notas; documentarla).

Parámetros en Maestras (`PROJECT_NOTE_PARAM`, valor en la etiqueta, insertados por la migración con `ON CONFLICT DO NOTHING`, defecto también en el código): `EDICION_MINUTOS` (15), `NOTA_MAX_CARACTERES` (4000), `ENVIO_MAX_POR_MINUTO` (20), `CIERRE_RESTRICCION_OBLIGATORIO` (0).

Auditoría: tipos `PROJECT_NOTE` y `RESTRICTION_PERIOD` en el enum de `audit.service.ts` y en el DTO de listado. Se audita editar, eliminar y abrir/cerrar periodos (crear una nota no se audita aparte: la nota es su registro).

## 6. API

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/requests/{id}/timeline` | Línea de tiempo del proyecto (4.2). |
| GET | `/tasks/{id}/timeline` | Línea de tiempo de la tarea. |
| POST | `/requests/{id}/notes` | Nota en la solicitud (`type`, `body`, `parentId?`). |
| POST | `/tasks/{id}/notes` | Nota en la tarea (`type`, `body`, `parentId?`, `restrictionPeriodId?`). |
| PATCH | `/project-notes/{id}` | Editar (autor, ventana). |
| DELETE | `/project-notes/{id}` | Eliminar lógico (autor o jefe). |
| GET | `/project-notes/{id}/revisions` | Versiones. |
| GET | `/requests/{id}/restrictions` | Periodos de la solicitud (y de sus tareas con `scope`). |
| GET | `/tasks/{id}/restrictions` | Periodos de la tarea. |
| (existentes) | `PATCH /tasks/{id}/status`, `POST /requests/{id}/block`, `POST /requests/{id}/unblock` | Aceptan `closingNote` opcional al desbloquear; abren/cierran el periodo en la misma transacción. Sin cambio de comportamiento para quien no lo envía. |

Cada respuesta de nota incluye `canEdit` y `canDelete` calculados por la API (lección del chat: la web no deduce reglas), autor con nombre, códigos visibles del objeto y de la tarea, y `restrictionPeriodId`. Todo con `@ApiOperation` en español, DTO con `@ApiProperty`, errores 400/403/404/409/429 en español.

## 7. MCP, contrato y documentación (mismo PR)

- Contratos regenerados y versionados (verificar que no queden diferencias solo de CRLF).
- MCP: tools de lectura `project.timeline`, `task.timeline`, `project.restrictions`, `task.restrictions` y `project-note.revisions` (`access` de solo lectura, descripciones en español). Escrituras (`POST`/`PATCH`/`DELETE` de notas) excluidas con el motivo «bitácora escrita por personas desde la web en esta fase». Actualizar contador y `apps/mcp/README.md`.
- Documentación: `modulos-backend.md`, `modelo-datos.md`, `frontend-pantallas.md`, `autenticacion-autorizacion.md`, entrada en `changelog.json`.

## 8. Web

- Pestaña **«Bitácora»** en el detalle de la solicitud (las pantallas donde hoy se ve la ficha del proyecto: Portafolio/ejecución y Planificación; elegir con el diseñador dónde vive la ficha principal) y en el detalle de la tarea (`task-detail.tsx`, junto a Resumen / Historial / Evidencia; el Historial actual se mantiene).
- Caja para escribir con selector de tipo, menciones con autocompletar, referencias con autocompletar por código, vista previa del render.
- Bloque **«Restricciones»**: periodo abierto destacado arriba (desde cuándo, días, motivo, notas de seguimiento, botón «Agregar nota de seguimiento») y lista de periodos cerrados con duración.
- Al desbloquear una tarea o una solicitud, el diálogo existente ofrece el campo opcional «Nota de cierre».
- Filtros de la línea de tiempo (4.2), versiones de una nota en un diálogo, marca «editada» y «eliminada».
- Móvil, claro/oscuro, accesible (`role="feed"` o lista con `aria-live` para notas nuevas), textos en español con tildes. Cliente tipado generado.

## 9. Criterios de aceptación

- [ ] Una nota en la solicitud y otra en una tarea aparecen en sus líneas de tiempo con autor, fecha y tipo; la de la tarea aparece también en la del proyecto (`project+tasks`).
- [ ] Una nota en el proyecto que cita `PRY-xxxx-T07` aparece en la bitácora de esa tarea como «Mencionada desde…».
- [ ] Un integrante que ve la solicitud puede escribir; alguien fuera de alcance recibe 404 al leer y al escribir.
- [ ] Editar dentro de 15 min guarda la versión anterior visible; después da 409. Eliminar deja «Nota eliminada por…», solo autor o jefe (403 a otros), y queda en auditoría.
- [ ] En una solicitud `CERRADA` escribir da 409 y leer funciona.
- [ ] Bloquear una tarea abre un periodo con el motivo como primera nota; notas posteriores en esa tarea quedan en el periodo; desbloquear con nota de cierre lo cierra con fin y duración. Un segundo bloqueo abre un periodo nuevo y el primero se conserva.
- [ ] Lo mismo para la solicitud con `block`/`unblock`.
- [ ] Una tarea `BLOQUEADA` que pasa a otro estado sin desbloqueo explícito cierra su periodo con «cerrado por cambio de estado».
- [ ] La migración crea periodos `MIGRACION` para los bloqueos vigentes y la verificación de conteos coincide.
- [ ] La línea de tiempo muestra eventos del sistema (cambio de estado, plan autorizado, tarea aprobada…) y se pueden ocultar.
- [ ] Mención a una persona crea `PROJECT_NOTE_MENTION`; nota en tu tarea crea `PROJECT_NOTE_ON_MY_TASK`, agrupadas.
- [ ] Texto con `<script>` se muestra literal.
- [ ] Móvil (375 px), claro y oscuro, axe sin violaciones serias.

## 10. Pruebas

- Jest: permisos por rol y alcance, ventana de edición, versiones, borrado lógico, proyecto cerrado, refs que aparecen en la tarea citada, apertura/cierre transaccional de periodos (tarea y solicitud, doble bloqueo, cierre por cambio de estado), migración de bloqueos vigentes (consulta de verificación), armado de la línea de tiempo con eventos de auditoría, notificaciones agrupadas, límite de envío.
- `node --test` del MCP: tools de lectura y exclusiones.
- Playwright (1280 y 375 px): escribir y editar una nota, citar una tarea y verla en su bitácora, bloquear una tarea, agregar notas de seguimiento y desbloquear con nota de cierre; axe.

## 11. Despliegue

Migración aditiva con 5 tablas, parámetros `PROJECT_NOTE_PARAM` y la creación de periodos `MIGRACION` para bloqueos vigentes: el PR incluye la consulta de verificación (periodos abiertos = tareas `BLOQUEADA` + solicitudes bloqueadas sin resolver; sin duplicados) para el ensayo y la BD real. No hay archivos solo-servidor que tocar si se reutiliza el stream SSE del chat.

## 12. Fases siguientes (backlog)

- **BL-096 (fase 3):** filtros avanzados y búsqueda, «Guardar en la bitácora» desde el chat, adjuntos, exportar la bitácora a PDF y Excel.
- **BL-097 (fase 4):** indicadores de días bloqueados por proyecto, causas frecuentes y restricciones abiertas en Panel y Portafolio (esperar datos reales de unas semanas).
