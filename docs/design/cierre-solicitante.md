# Cierre de proyecto con documentos requeridos y aceptación del solicitante (BL-099 a BL-101)

Estado: especificación funcional y técnica de las tres entregas (A, B y C). La especificación visual de cada entrega la escribe el agente `disenador` antes de implementar la web (regla `25-marca-gibo`). Las reglas viven en `apps/api`; la web solo presenta. Los puntos que la especificación deja al implementador se marcan «a validar contra el código».

Fuera de alcance: cualquier IA, integraciones externas (WhatsApp u otras), solicitantes externos a la organización.

## 1. Problema y objetivo

Hoy el cierre exige un solo documento aprobado de la categoría «Cierre de proyecto», que además es texto Markdown (no archivos). No hay forma de definir qué documentos pide cada proceso, el solicitante no participa en el cierre y GIBO no mide su satisfacción. El maestro de solicitantes no tiene correo, así que no hay a quién escribir.

Objetivo: que cada proyecto termine con la documentación que su proceso exige, que el solicitante reciba un único correo de cierre, entre sin tener usuario, apruebe o devuelva el trabajo, y deje su opinión del servicio, con todo registrado y consultable cuando lo necesite.

## 2. Decisiones tomadas (respuestas del usuario y criterio del equipo)

| # | Decisión |
|---|----------|
| D1 | Los documentos de cierre son **archivos** (PDF, Word, Excel, PowerPoint, imágenes, zip) y **enlaces externos**. El Markdown sigue existiendo para otros usos de Documentos. |
| D2 | Cuando el solicitante acepta, el proyecto queda **«Aceptado por el solicitante»** y pasa al jefe de área, que da el **cierre total con un clic** (se mantiene la aprobación actual de cierre). |
| D3 | Los solicitantes son **internos** por ahora: se permiten adjuntos en el correo hasta un tope configurable; si se excede, el correo lleva enlaces seguros en lugar de adjuntos. |
| D4 | El **correo del solicitante es obligatorio** en el maestro. Los correos de los solicitantes existentes los **carga el usuario a mano**: sin importación masiva. GIBO muestra quién no tiene correo. |
| D5 | Para actuar en el portal público se **verifica la identidad con un código de 6 dígitos** enviado al correo registrado. |
| D6 | **Sin aceptación tácita.** Si el solicitante no responde: recordatorios y aviso al jefe (entrega C). |
| D7 | La nueva regla aplica a los proyectos **en ejecución** cuando se vayan a cerrar. Los ya cerrados no se tocan. Un cierre que ya esté solicitado y pendiente de aprobación al desplegar sigue con la regla anterior. |
| D8 | En proyectos multiproceso se exige la **unión** de los documentos del proceso principal y de los participantes. |
| D9 | El enlace del portal **no vence** por defecto (parámetro de vigencia, 0 = no vence). Quien vuelve pide un código nuevo. |
| D10 | Solo el **solicitante principal** acepta o devuelve. Las personas en copia pueden consultar tras verificarse. |
| D11 | **Ninguna acción cambia datos con un GET** (los escáneres de correo abren los enlaces solos). |
| D12 | **No se crea un estado nuevo de la solicitud**: «Pendiente de aceptación del solicitante» y «Aceptado por el solicitante» se derivan de la última ronda de aceptación, igual que los estados funcionales del cierre actual. |

## 3. Flujo de punta a punta

1. El equipo termina las tareas y carga los documentos requeridos de su proceso (checklist).
2. Cada documento pasa por la aprobación documental que ya existe (jefe de área).
3. Con tareas terminadas y todos los documentos requeridos aprobados (`VIGENTE`), se habilita **«Enviar a aceptación del solicitante»** (jefe o líder del proceso principal).
4. Se envía **un correo**: Para el solicitante, CC los involucrados, con el PDF de resumen y los documentos como adjuntos (o enlaces si exceden el tope), más el botón «Revisar y responder».
5. El solicitante abre el portal público, ve el resumen, se verifica con código, y **acepta o devuelve** (con motivo). En la misma visita responde la **encuesta**.
6. Si **acepta**: se genera la constancia en PDF, se avisa al jefe, y el jefe da el cierre total. Si **devuelve**: el proyecto sigue en ejecución, el motivo queda en la bitácora y se avisa al jefe, líder y responsables.
7. El enlace sigue vivo: el solicitante puede volver a consultar el expediente.

## 4. Entrega A (BL-099): correo del solicitante, documentos requeridos y checklist

### 4.1 Correo del solicitante

- Campo `email` en `Requester`: nulo en la base (filas históricas), **obligatorio** al crear o editar por la API (400 con mensaje en español si falta o no es un correo válido). Normalizado a minúsculas y sin espacios.
- En Administración > Solicitantes: columna «Correo», filtro «Sin correo» y edición del campo. Quien hoy puede editar solicitantes (`JEFE_AREA`, `ADMIN`) puede cargar el correo. El usuario los carga a mano; no hay importación.
- Indicador en la ficha de la solicitud y en el formulario de triage: «Falta el correo del solicitante» (aviso, no bloquea hasta la entrega B).
- Al crear una solicitud con un solicitante sin correo, el formulario muestra el aviso.

### 4.2 Documentos requeridos

- Tabla `closure_document_requirements`: `id`, `scope` (`BASE` o `PROCESO`), `processId` (nulo si `BASE`), `name` (único por alcance), `instructions` (texto de ayuda), `guideFileKey`/`guideFileName` opcionales (archivo guía o plantilla descargable), `sortOrder`, `active`, fechas. Tabla `closure_requirement_exclusions` (`requirementId`, `processId`) para que el jefe **desactive un documento base en un proceso**.
- La migración **inserta tres requisitos base**: «Arquitectura», «Acta de cierre» y «Manual técnico» (con `ON CONFLICT DO NOTHING`; el seed no corre en producción).
- Un requisito **base** se exige a todo proyecto salvo que esté excluido en **todos** los procesos involucrados. Un requisito de **proceso** se exige a los proyectos donde ese proceso es el principal o participante (D8).
- **Quién define:** solo `JEFE_AREA`. Crear, editar, ordenar, activar o desactivar, excluir y adjuntar el archivo guía. Cualquier otro rol (incluido `ADMIN`, líder e integrante) recibe 403 en las escrituras. Lectura para los tres roles de área, para que vean qué se pide.
- Pantalla en Administración: **«Documentos de cierre»**, con la lista base y una sección por proceso. Los demás roles la ven en solo lectura.
- Capacidad nueva `closure.requirements.manage` (solo `JEFE_AREA`) en el catálogo de capacidades y en `capability-matrix.ts`; su prueba compara con el `@Roles` real.
- Auditoría: `CLOSURE_REQUIREMENT` (crear, editar, excluir, activar o desactivar).

### 4.3 Documentos como archivos

- Una versión de documento puede ser de tipo `TEXTO` (Markdown actual), `ARCHIVO` o `ENLACE`. `ARCHIVO`: el archivo va al almacenamiento privado existente (`StorageService`, mismo bucket y clave `proyectos/{requestId}/cierre/{documentId}/v{n}/...`); `ENLACE`: URL http o https. A validar contra el código: cómo extender `DocumentVersion` (hoy `content` es obligatorio) sin romper lo existente.
- Reutilizar la validación de tipos y tamaño de las evidencias (`evidence-file.ts`). Parámetros en Maestras (`CIERRE_PARAM`): `ARCHIVO_MAX_MB` (25) y `TIPOS_ARCHIVO` (pdf, doc, docx, xls, xlsx, ppt, pptx, png, jpg, zip, txt, md).
- Descarga por URL prefirmada de corta vida, con el alcance de quien pide.
- Un documento cubre un requisito cuando está ligado a él (`requirementId` en `Document`) y su estado es `VIGENTE`. Cargar otra versión no cambia el estado (regla existente); para aprobar hay que volver a enviarlo.
- Un solo documento activo por requisito y proyecto (índice único parcial; si se rechaza o archiva, se puede crear otro).
- Los permisos para cargar, enviar a aprobación y aprobar son **los que ya tiene Documentos** (incluidos los cambios recientes: el líder de cualquier proceso autorizado del activo carga documentos). A validar contra el código; no se inventan reglas nuevas.

### 4.4 Checklist y regla de cierre

- `GET /requests/{id}/closure` devuelve ahora, además de lo actual, la **lista de requisitos del proyecto** con su documento (si hay) y estado: *Pendiente, Cargado, En aprobación, Rechazado, Aprobado*, más el progreso.
- La regla de «documentación de cierre» deja de ser «al menos un documento» y pasa a ser **«todos los requisitos aprobados»**. Los bloqueos de `evaluate` nombran qué falta («Falta aprobar: Manual técnico»). Un cierre ya solicitado antes del despliegue conserva la regla anterior (D7).
- Los requisitos de un proyecto se calculan en vivo mientras no esté cerrado; al enviarlo a aceptación (entrega B) se guarda una **instantánea**, para que cambios posteriores de configuración no alteren proyectos ya enviados o cerrados.
- Web: bloque «Documentos de cierre» en el panel de cierre (`closure-panel.tsx`) con barra de progreso, carga de archivo o enlace por requisito, envío a aprobación y archivo guía. «Mi trabajo» muestra a cada persona los documentos pendientes de su proceso. Una notificación `CLOSURE_DOCS_PENDING` (agrupada) avisa a los líderes del proceso cuando la última tarea se termina y aún faltan documentos.
- MCP: tools de **lectura** para la configuración de requisitos y el checklist de un proyecto. Escrituras excluidas con motivo.

### 4.5 Criterios de aceptación de la entrega A

- [ ] Solo `JEFE_AREA` crea, edita y excluye requisitos; líder, integrante y `ADMIN` reciben 403; los tres roles de área los leen.
- [ ] Un proyecto de Integraciones con un requisito propio «Contrato de datos» exige los tres base más ese; uno de BI, los tres base más su plantilla; uno multiproceso exige la unión.
- [ ] Un requisito base excluido en todos los procesos involucrados deja de exigirse.
- [ ] Se sube un PDF a un requisito, se envía a aprobación, el jefe lo aprueba y el requisito pasa a *Aprobado*. Un enlace también cubre un requisito.
- [ ] No se puede solicitar el cierre mientras falte algún requisito; el mensaje dice cuál.
- [ ] Un cierre pendiente antes del despliegue se resuelve con la regla anterior.
- [ ] Crear o editar un solicitante sin correo, o con uno inválido, da 400; los existentes sin correo aparecen con el filtro «Sin correo».
- [ ] «Mi trabajo» muestra los documentos pendientes del proceso de quien entra.
- [ ] Móvil, claro y oscuro, axe sin violaciones serias.

## 5. Entrega B (BL-100): envío, portal público, aceptación y encuesta

### 5.1 Botón y correo

- Botón **«Enviar a aceptación del solicitante»** en el panel de cierre. Lo ven y lo usan `JEFE_AREA` y `LIDER_PROCESO` del proceso principal. Habilitado cuando: tareas terminadas, todos los requisitos aprobados, el solicitante tiene correo y no hay otra ronda enviada sin responder. Antes de enviar, un diálogo muestra Para, CC, los adjuntos y su tamaño total.
- **Un solo correo.** Para: el solicitante. CC: los involucrados, sin duplicados y sin inactivos: creador de la solicitud, responsable principal, líderes de los procesos participantes, responsables de las tareas del plan y el jefe de área que aprueba. Tope de CC editable (`CC_MAX`, 30).
- Plantilla preestablecida, **editable desde Administración** (asunto y cuerpo con variables como `{codigo}`, `{titulo}`, `{solicitante}`, `{enlace}`), con vista previa. Texto por defecto en español: se da cierre a la solicitud, qué adjunta y cómo responder. Marca GIBO.
- Adjuntos: **PDF de resumen** del proyecto (ficha, fechas, objetivo y resultado esperado, fases y tareas, lista de documentos), generado con `pdfmake` como el acta, más los documentos de tipo `ARCHIVO`. Si la suma supera `ADJUNTOS_MAX_MB` (15), se adjunta solo el resumen y los documentos van como enlaces del portal. Los de tipo `ENLACE` y `TEXTO` se listan en el portal.
- El envío SMTP ocurre **fuera** de la transacción. Si falla, la ronda queda en borrador, se muestra el error en español y se puede reintentar; no cambia ningún estado.
- Mientras la ronda está enviada y sin responder, los documentos requeridos y el plan quedan en solo lectura (409).

### 5.2 Rondas de aceptación (modelo)

Tabla `closure_acceptances`: `id`, `requestId`, `tokenHash` (SHA-256; el token nunca se guarda en claro), `status` (`ENVIADA`, `ACEPTADA`, `DEVUELTA`, `REEMPLAZADA`), `sentAt`, `sentByUserId`, `recipientEmail`, `ccJson` (nombre y correo), `requirementsSnapshotJson`, `summaryPdfKey`, `decidedAt`, `decisionReason`, `verifiedEmail`, `verifiedAt`, `verifiedIp`, `certificateKey`. Un proyecto puede tener varias rondas (si se devuelve y se reenvía, la anterior queda `DEVUELTA` y la nueva es otra fila con otro token). Índice único parcial: una ronda `ENVIADA` por solicitud.

Tabla `closure_verification_codes`: `acceptanceId`, `recipientEmail`, `codeHash`, `expiresAt`, `attempts`, `consumedAt`.

### 5.3 Portal público

- Página web pública `/cierre/{token}` (fuera del shell autenticado, como `/restablecer-contrasena`; el cierre de sesión y la redirección a login no deben aplicarle), con `noindex` y sin enlaces externos.
- API pública bajo `/public/closure/{token}/...`, sin `CurrentUserGuard`. Un token inválido responde 404 sin revelar nada.
  - `GET /public/closure/{token}`: resumen sin archivos (código, título, solicitante, fechas, objetivo, fases y tareas, nombres de los documentos, estado de la ronda y los correos **enmascarados** de los destinatarios). Sin cambiar datos.
  - `POST /public/closure/{token}/verification`: `{ recipientId }` (elegido de la lista enmascarada, no escrito a mano) envía el código de 6 dígitos.
  - `POST /public/closure/{token}/verification/confirm`: `{ recipientId, code }`. Si es correcto, marca **«confirmado por el usuario»** (fecha, hora, IP) y abre una sesión corta (cookie `HttpOnly`, `Secure`, `SameSite=Lax`, 12 h; escritura exige `X-Portal-Csrf: 1`).
  - Con sesión: descarga de documentos (URL prefirmada), `POST .../decision` (`ACEPTAR` o `DEVOLVER` con motivo de 10 a 1000 caracteres, solo el solicitante principal; segundo intento 409), `GET` y `PUT .../survey`.
- Límites: máximo `OTP_ENVIOS_POR_HORA` (3) códigos por ronda y correo, `OTP_INTENTOS` (5) intentos por código, `OTP_MINUTOS` (10) de vigencia, limitación por IP; respuestas con el mismo tiempo para evitar enumerar. Código guardado solo como hash. A validar: reutilizar `AuthThrottleService`.
- Registro de la API: **ocultar el token de la ruta en los logs** (el token va en la URL) y no registrarlo en ningún error.
- Todo queda en auditoría con actor externo: `CLOSURE_ACCEPTANCE` (envío, verificación, decisión) y `CLOSURE_SURVEY`.

### 5.4 Aceptar o devolver

- **Aceptar:** la ronda queda `ACEPTADA`, se genera la **constancia de aceptación en PDF** (quién, cuándo, correo verificado, código de la solicitud, documentos), se envía a los involucrados y al jefe, y se crea la solicitud de cierre pendiente para el jefe (`ProjectClosure`, que aparece en Aprobaciones), que da el cierre total con su flujo actual. Notificación `CLOSURE_ACCEPTED_BY_REQUESTER`.
- **Devolver:** la ronda queda `DEVUELTA`, la solicitud sigue en ejecución, el motivo se registra como evento en la línea de tiempo de la **bitácora** (BL-095) y se notifica a jefe, líder y responsables (`CLOSURE_RETURNED_BY_REQUESTER`). El plan y los documentos vuelven a ser editables. Tras corregir, se envía una ronda nueva.
- Estados derivados visibles en el panel de cierre: «Pendiente de aceptación del solicitante», «Aceptado por el solicitante», «Devuelto por el solicitante».

### 5.5 Encuesta

- Una calificación general obligatoria de 1 a 5 y tres aspectos opcionales de 1 a 5 (por defecto calidad del entregable, cumplimiento de tiempos y comunicación) más un comentario de hasta 1000 caracteres. Las preguntas viven en Maestras (`CIERRE_ENCUESTA`), editables por el jefe.
- Se ofrece en la misma visita, tras aceptar o devolver, y también más tarde desde el expediente. Se puede **cambiar durante** `ENCUESTA_EDICION_DIAS` (28) días.
- Tabla `closure_survey_responses`: `acceptanceId` (único), `overall`, `aspectsJson`, `comment`, `respondedAt`, `updatedAt`.
- Los resultados se muestran en el panel de cierre de la solicitud a quienes la ven. El tablero agregado llega en la entrega C.

### 5.6 Expediente consultable

Con el enlace y un código nuevo, el solicitante (y quienes están en copia) consulta el expediente: resumen, documentos, decisión, constancia y su encuesta, siempre de la ronda de ese enlace.

### 5.7 MCP, contrato y documentación

Tools de lectura (estado de la aceptación de una solicitud, resultados de encuesta). Escrituras excluidas con motivo. Las rutas `/public/...` son públicas y sin sesión de portal: se **excluyen con motivo** del MCP. Contrato OpenAPI, cliente tipado y documentación en el mismo PR.

### 5.8 Criterios de aceptación de la entrega B

- [ ] El botón solo se habilita con tareas terminadas, requisitos aprobados y correo del solicitante.
- [ ] Se envía **un** correo con Para = solicitante y CC = involucrados sin duplicados; con adjuntos hasta el tope y con enlaces si se supera.
- [ ] Un fallo del SMTP no cambia estados y permite reintentar.
- [ ] El portal abre sin sesión y muestra el resumen; un token inválido da 404.
- [ ] Un GET nunca cambia datos (aprobar con GET no existe).
- [ ] Sin código verificado no se descarga ningún documento ni se decide; con código correcto queda «confirmado por el usuario» con fecha, hora e IP; con 5 códigos incorrectos se bloquea el código.
- [ ] Solo el solicitante principal acepta o devuelve; una persona en copia consulta pero no decide.
- [ ] Aceptar genera la constancia PDF, la envía y deja el cierre pendiente del jefe; devolver registra el motivo en la bitácora y reabre la edición.
- [ ] La encuesta se guarda y se puede editar dentro del plazo.
- [ ] El token no aparece en los logs de la API.
- [ ] Móvil, claro y oscuro, axe sin violaciones serias en el portal.

## 6. Entrega C (BL-101): seguimiento e indicadores

- **Recordatorios** al solicitante a los 3, 7 y 14 días sin respuesta (con el mismo enlace; el correo no cambia datos al abrirse) y **aviso al jefe** a los 7. Sin aceptación tácita (D6). Planificador del backend con interruptor por variable de entorno (valor por defecto seguro en `compose.prod.yaml`).
- Botón **«Reenviar recordatorio»** manual y reenvío del enlace.
- **Calificación con un clic** desde el correo: las estrellas abren el portal con la calificación preseleccionada; solo se registra al confirmar (D11).
- **Panel de satisfacción** para el jefe: calificación general promedio por proceso y por mes, por aspecto, comentarios recientes, tasa de devoluciones y tiempo medio hasta la respuesta, también en la ficha del proyecto en Portafolio.
- Registro de las respuestas en el expediente y en la bitácora.

## 7. Parámetros en Maestras (`CIERRE_PARAM`, valor en la etiqueta)

`ARCHIVO_MAX_MB` (25), `TIPOS_ARCHIVO`, `ADJUNTOS_MAX_MB` (15), `CC_MAX` (30), `OTP_MINUTOS` (10), `OTP_INTENTOS` (5), `OTP_ENVIOS_POR_HORA` (3), `ENLACE_VIGENCIA_DIAS` (0), `ENCUESTA_EDICION_DIAS` (28). Cada entrega inserta los suyos con `ON CONFLICT DO NOTHING` en su migración y los lleva con valor por defecto en el código. Plantilla del correo y preguntas de la encuesta: Maestras o Administración, editables por el jefe.

## 8. Seguridad y privacidad

- Token de 256 bits, solo su hash en la base, nunca en logs. El enlace se trata como una credencial.
- Verificación por código al correo registrado: un reenvío del correo no basta para aprobar.
- Sin acciones por GET; CSRF en escrituras con cookie; limitación de intentos y de envíos; respuesta uniforme para enlaces o correos inválidos.
- Páginas sin indexar, sin recursos externos (la CSP existente no cambia).
- Se almacenan IP y agente de usuario de la verificación para trazabilidad; la política de datos personales aplica a esos campos y a los correos.
- Los documentos técnicos solo salen por correo hacia direcciones internas (D3): la lista de destinatarios sale del maestro de solicitantes y de usuarios activos de GIBO.

## 9. Despliegue

- Cada entrega con migración aditiva y respaldo, ensayo de migración sobre una copia y verificación (`70-despliegue.md`). La entrega A inserta los tres requisitos base y verifica su presencia.
- El almacenamiento reutiliza el bucket existente y las credenciales de la API; las rutas públicas pasan por el nginx actual sin cambios.
- Aviso al equipo antes de desplegar A: cambia la regla de cierre.
- Los correos de los solicitantes se cargan a mano antes de usar la entrega B.

## 10. Pruebas

- Jest: permisos de requisitos por rol, resolución de requisitos (base, proceso, participantes, exclusiones), regla de cierre con y sin requisitos, convivencia con un cierre pendiente previo, validación de correo, aceptar y devolver, código de verificación (expiración, intentos, reuso), rondas únicas, CC sin duplicados, adjuntos contra tope, instantánea de requisitos, encuesta editable, redacción del token en logs.
- `node --test` del MCP: lecturas y exclusiones.
- Playwright (1280 y 375 px): configurar requisitos como jefe y verlos como líder, subir y aprobar un documento, enviar la aceptación, abrir el portal en un contexto **sin sesión**, verificar con el código (leído de la base de pruebas o de un buzón simulado), aceptar y devolver, responder la encuesta; axe.

## 11. Fases e historias

| Entrega | Backlog | Contenido |
|---------|---------|-----------|
| A | BL-099 | Correo del solicitante, documentos requeridos por proceso, archivos, checklist y nueva regla de cierre. |
| B | BL-100 | Botón, correo, portal público con código, aceptar o devolver, constancia y encuesta. |
| C | BL-101 | Recordatorios, escalamiento, calificación con un clic y panel de satisfacción. |
