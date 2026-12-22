# Modelo de datos

> Documento generado a partir del código. Mantener sincronizado con los cambios en `apps/api` y `apps/web`.

Fuente: `apps/api/prisma/schema.prisma` (Prisma ORM v7, PostgreSQL). El nombre entre
paréntesis en cada entidad es el de la tabla (`@@map`). Prisma se usa **solo** en el
backend.

Nota sobre "enums lógicos": varios estados (`operationalState`, `Plan.status`,
`Task.status`, `Asset.status`, `Document.status`, `GateCheck.status`, estados de
diarios/compromisos) se guardan como `String`, no como enum de Prisma. Son
máquinas de estado que escriben solo los *helpers* de estado del backend, nunca un DTO
libre.

## Fundaciones (identidad, procesos, permisos, auditoría)

### CatalogItem (`catalog_items`) — funcionalidad base
Maestra genérica reutilizable (no es una maestra de negocio concreta).
- Campos clave: `catalog`, `code`, `label`, `description` (texto opcional que explica qué significa la opción y cuándo elegirla; se muestra bajo la opción en los desplegables del triage), `active`, `sortOrder`.
- Restricciones: único `(catalog, code)`; índices por `catalog`, `active`, `sortOrder`.

### Area (`areas`)
Área organizativa (p. ej. Analítica) que agrupa procesos.
- Campos clave: `code` (único, estable), `name`, `active`, `sortOrder`.
- Restricciones: único `code`; índices por `active`, `sortOrder`.
- Relaciones: `processes` (1:N con `Process`).

### Requester (`requesters`)
- Maestro de solicitantes: `name`, `email?` (BL-099: nulo en los históricos, obligatorio por API al crear o editar, guardado en minúsculas y sin espacios), `nameKey` (clave normalizada, sin tildes ni
  mayúsculas; **única junto con `areaId`**: el mismo nombre puede repetirse en otra área, D23), `areaId` (FK requerida a `Area`, `onDelete: Restrict`), `active`.
- `Request.requesterId` (FK nullable) lo referencia; `requesterName`/`requesterArea` se
  conservan como copia del maestro y como dato histórico.

### Process (`processes`)
Proceso del área (BI, Integraciones, IA). El proceso de coordinación multiproceso FMAA (kind = COORDINATION) fue retirado: queda como fila inactiva (ver «Retiro de FMAA»). El valor COORDINATION del enum kind se conserva por compatibilidad del contrato y está obsoleto.
- Campos clave: `code` (MAYÚSCULAS, estable), `name`, `framework?`, `kind`, `areaId`
  (FK requerida al `Area`), `active`, `sortOrder`.
- Restricciones: único `code`; índices por `active`, `sortOrder`.
- Relaciones: `area` → `Area` (`onDelete: Restrict`); raíz de alcance de casi todo
  (grants, requests, tasks, assignments, diarios, semanales, reuniones,
  compromisos, activos, eventos de auditoría).

### Retiro de FMAA (migración `20261222090000_retirar_fmaa`)
Migración de solo datos. Reasigna el dueño de los activos con dueño FMAA, borra las visibilidades FMAA, desactiva los grants FMAA de quien conserva otro grant activo con el mismo rol y deja FMAA con `active = false`. No borra ninguna fila histórica (solicitudes, bitácoras, reuniones, asignaciones). Guarda lo que cambia en `asset_fmaa_retiro_respaldo` (`tipo`: `DUENO`, `VISIBILIDAD`, `GRANT`, `PROCESO`), tabla que no está en `schema.prisma` y se elimina en una migración posterior. Es idempotente y no hace nada si FMAA no existe.

Nuevo dueño del activo, en este orden: (1) proceso de visibilidad real y activo de menor `sort_order` (deja de ser visibilidad porque pasa a ser dueño); (2) proceso principal real de la solicitud de origen; (3) proceso real activo de menor `sort_order` del área. Sin ningún proceso real la migración falla y se revierte entera.

Orden de despliegue (ver `.kiro/steering/70-despliegue.md`): respaldo gestionado, preflight, ensayo en copia (`ensayo_migracion`), migración, código. No desplegar sin pedirlo el usuario.

Preflight de solo lectura (antes de migrar; si aparece algo vivo que la migración no resuelve, detener y consultar):

```sql
WITH f AS (SELECT id FROM processes WHERE code = 'FMAA' AND kind = 'COORDINATION')
SELECT 'activos con dueño FMAA' AS concepto, count(*) FROM assets WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'visibilidades FMAA', count(*) FROM asset_process_visibilities WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'solicitudes con principal FMAA', count(*) FROM requests WHERE main_process_id IN (SELECT id FROM f)
UNION ALL SELECT 'participantes FMAA', count(*) FROM request_participants WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'tareas FMAA', count(*) FROM tasks WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'asignaciones de capacidad FMAA', count(*) FROM assignments WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'bitácoras FMAA', count(*) FROM daily_logs WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'reportes semanales FMAA', count(*) FROM weekly_reports WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'issues FMAA', count(*) FROM issues WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'compromisos FMAA', count(*) FROM commitments WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'reuniones FMAA', count(*) FROM meetings WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'conversaciones de chat FMAA', count(*) FROM chat_conversations WHERE process_id IN (SELECT id FROM f)
UNION ALL SELECT 'grants activos FMAA', count(*) FROM grants WHERE active AND process_id IN (SELECT id FROM f);

-- Grants activos sobre FMAA que la migración NO desactiva (el usuario no tiene otro
-- grant activo con el mismo rol en un proceso real). Si aparece un líder, un
-- integrante o un jefe, detener y consultar.
SELECT u.identifier, r.code AS rol
FROM grants g
JOIN users u ON u.id = g.user_id
JOIN roles r ON r.id = g.role_id
JOIN processes f ON f.id = g.process_id AND f.code = 'FMAA' AND f.kind = 'COORDINATION'
WHERE g.active AND NOT EXISTS (
  SELECT 1 FROM grants g2 JOIN processes p2 ON p2.id = g2.process_id
  WHERE g2.user_id = g.user_id AND g2.role_id = g.role_id AND g2.active
    AND g2.id <> g.id AND p2.active AND p2.kind <> 'COORDINATION');
```

Verificación tras migrar (debe dar 0, 0 y respaldo poblado): activos con dueño FMAA, `processes.active` de FMAA, y `SELECT tipo, count(*) FROM asset_fmaa_retiro_respaldo GROUP BY tipo`. Comparar los conteos del preflight de solicitudes, bitácoras, reuniones y asignaciones: no deben cambiar.

Rollback (SQL, no migración; probado en una copia). Solo restaura el dueño de un activo si todavía tiene el dueño asignado por la migración:

```sql
BEGIN;
UPDATE processes SET active = true, updated_at = CURRENT_TIMESTAMP
WHERE id IN (SELECT process_id FROM asset_fmaa_retiro_respaldo WHERE tipo = 'PROCESO');
UPDATE assets a SET process_id = r.process_id, updated_at = CURRENT_TIMESTAMP
FROM asset_fmaa_retiro_respaldo r
WHERE r.tipo = 'DUENO' AND r.asset_id = a.id AND a.process_id = r.nuevo_process_id;
INSERT INTO asset_process_visibilities (id, asset_id, process_id)
SELECT gen_random_uuid(), r.asset_id, r.process_id
FROM asset_fmaa_retiro_respaldo r
WHERE r.tipo = 'VISIBILIDAD'
ON CONFLICT (asset_id, process_id) DO NOTHING;
UPDATE grants SET active = true, updated_at = CURRENT_TIMESTAMP
WHERE id IN (SELECT grant_id FROM asset_fmaa_retiro_respaldo WHERE tipo = 'GRANT');
COMMIT;
```

Los cambios hechos por usuarios entre la migración y el rollback (p. ej. un activo editado después) no se deshacen. No restaures un dump completo sin hablarlo con el usuario.

### User (`users`)
Identidad funcional de una persona (no es credencial por sí misma).
- Campos clave: `identifier`, `name`, `active`, `passwordHash?` (solo lo usa el login
  JWT; nunca se expone).
- `isAdmin` (`is_admin`, default `false`): rol de sistema ADMIN, global e
  independiente de los grants por proceso.
- `mustChangePassword` (`must_change_password`, default `false`): cambio de contraseña
  obligatorio en el próximo uso. Lo activa el jefe de área
  (`POST /users/force-password-change`) y lo limpian el cambio de contraseña y el
  restablecimiento por correo. Migración aditiva e idempotente
  `20261119090000_user_must_change_password`; ni la migración ni el seed marcan a nadie.
- Restricciones: único `identifier`; índice por `active`.
- Relaciones: grants, y numerosas FKs como actor/responsable/autor en los flujos
  (triage, planes, tareas, disponibilidad, diarios, reuniones, activos, gobierno…).

### Role (`roles`)
Catálogo cerrado de 3 perfiles. El `code` gobierna la autorización.
- Campos clave: `code` (`JEFE_AREA`, `LIDER_PROCESO`, `INTEGRANTE`), `name`.
- Restricciones: único `code`.

### Grant (`grants`)
Asignación de un usuario a un rol dentro de un proceso (corazón del alcance). Revocar =
`active=false` (soft-delete).
- Campos clave: `userId`, `roleId`, `processId`, `active`.
- Restricciones: único `(userId, roleId, processId)`; índices por `userId`,
  `processId`, `roleId`, `active`.
- Relaciones: `User`, `Role`, `Process` (todas `onDelete: Restrict`).

### AuditEvent (`audit_events`)
Registro append-only de cada mutación (inmutable, sin `updatedAt`). Además de los verbos
de mutación (`CREATE`, `UPDATE`, `DELETE`, `REVOKE`) registra eventos de seguridad del
acceso: `PASSWORD_CHANGE_REQUIRED`, `PASSWORD_CHANGE_CLEARED` y `PASSWORD_CHANGED`
(exigencia, retiro y cambio de contraseña obligatorio, sobre `USER`, solo con el
indicador en `before`/`after`), `LOGIN_FAILED` (fallo de inicio de sesión) y `PASSWORD_RESET_THROTTLED`
(solicitud de recuperación bloqueada por el límite). Con identificador inexistente,
`objectId` es `identificador:<huella>` (no es un UUID de usuario).
- Campos clave: `actorUserId?`, `action`, `objectType`, `objectId`, `scopeProcessId?`,
  `before?` (JSON), `after?` (JSON), `createdAt`.
- Restricciones/índices: por `(objectType, objectId)`, `actorUserId`, `scopeProcessId`,
  `createdAt` y, para la lectura paginada (filtro + orden `createdAt` desc),
  `(objectType, createdAt desc)`, `(actorUserId, createdAt desc)` y
  `(scopeProcessId, createdAt desc)`.

### AuthToken (`auth_tokens`)
Token de un solo uso para los flujos de credencial por correo (reestablecimiento de
contraseña e invitación/activación de cuenta). El valor en claro (alta entropía,
`randomBytes` ≥ 32 bytes) viaja solo en el correo; en BD se guarda únicamente su
SHA-256.
- Campos clave: `userId`, `purpose` (`PASSWORD_RESET` / `USER_INVITATION`), `tokenHash`
  (SHA-256), `expiresAt`, `usedAt?` (marca el consumo de un solo uso), `createdAt`.
- Relaciones: `User` (`onDelete: Cascade`).
- Índices: por `userId`, `tokenHash`.
### SmtpConfig (`smtp_config`)
Configuración SMTP editable en runtime (fila única / singleton). Permite al ADMIN cambiar
el servidor de correo sin tocar `.env` ni reconstruir.
- Campos clave: `host`, `port`, `secure` (default `false`), `username?`,
  `passwordCiphertext?` (`password_ciphertext`), `fromAddress` (`from_address`),
  `fromName?` (`from_name`), `updatedByUserId?` (`updated_by_user_id`).
- El password se guarda **cifrado** (AES-256-GCM, formato `iv.tag.ciphertext` base64) con
  la clave `SETTINGS_ENCRYPTION_KEY`; nunca en claro ni devuelto al frontend.
- La URL base del frontend (`APP_WEB_URL`) NO se persiste aquí: es responsabilidad del
  entorno.
- Relaciones: `updatedBy` → `User` (`onDelete: SetNull`).

### AiGlobalConfig (`ai_global_config`)
Configuración global de IA editable en runtime (fila única / singleton). El ADMIN enciende
o apaga la IA y elige el modo de credenciales sin tocar código. Arranca apagada.
- Campos clave: `enabled` (default `false`), `credentialMode` (`credential_mode`, default
  `iam-role`; otro valor: `access-keys`), `awsAccessKeyId?` (`aws_access_key_id`),
  `awsSecretAccessKeyCipher?` (`aws_secret_access_key_ciphertext`), `updatedByUserId?`
  (`updated_by_user_id`).
- En modo `access-keys` el secret se guarda **cifrado** (AES-256-GCM, formato
  `iv.tag.ciphertext` base64) con la clave `SETTINGS_ENCRYPTION_KEY`; nunca en claro ni
  devuelto al frontend. En modo `iam-role` no se guardan claves (el SDK resuelve el rol de
  la instancia).
- Relaciones: `updatedBy` → `User` (`onDelete: SetNull`, relación `AiGlobalConfigUpdatedBy`).

### AiAgentConfig (`ai_agent_config`)
Configuración por agente de IA (uno por `code`, p. ej. `TRIAGE`). Todo editable desde el
Admin. Arranca apagado. No guarda secretos (las credenciales viven en `AiGlobalConfig`). La API crea las filas `TRIAGE` (sugerencia de triage) y `ASISTENTE` (asistente conversacional del portal, con más tokens y tiempo) al arrancar si faltan (`ensureDefaultAgents`, valores en `ai-defaults.ts`, el mismo origen que usa el seed); ambas nacen apagadas; el Admin solo edita agentes existentes.
- Campos clave: `code` (único), `displayName` (`display_name`), `enabled` (default
  `false`), `region` (default `us-east-2`), `model`, `basePrompt` (`base_prompt`, texto),
  `temperature` (default `0.2`), `maxTokens` (`max_tokens`, default `1024`), `timeoutMs`
  (`timeout_ms`, default `20000`), `updatedByUserId?` (`updated_by_user_id`).
- Restricciones/índices: `code` único e indexado.
- Relaciones: `updatedBy` → `User` (`onDelete: SetNull`, relación `AiAgentConfigUpdatedBy`).

### AiModel (`ai_model`)
Catálogo de modelos de IA (Bedrock) gestionable desde el Admin, con las capacidades de cada
modelo. Sustituye a la lista cerrada en código. La API siembra los modelos por defecto al
arrancar (`ensureDefaults`, valores en `bedrock-model-catalog.ts`) sin pisar cambios del admin.
- Campos clave: `modelId` (`model_id`, único; id invocable/perfil de inferencia), `label`,
  `tier` (`default`/`premium`/`other`), `enabled` (default `true`), `supportsTemperature`,
  `supportsTools`, `supportsVision`, `supportsDocuments`, `supportsPromptCache` (default `false`; la migración `20261104120000_ai_model_prompt_cache` la activa en los Claude 4.5 sembrados), `sortOrder`.
- Reglas: un agente solo puede usar un modelo existente y habilitado; si el modelo no soporta
  `temperature` (p. ej. Claude 5.x) la invocación la omite; si el modelo no soporta `supportsPromptCache`, el asistente no envía puntos de caché de prompt.
- Restricciones/índices: `model_id` único; índice por (`enabled`, `sort_order`).
- Precios: `inputUsdPerMTok` / `outputUsdPerMTok` (`input_usd_per_mtok`, `output_usd_per_mtok`,
  USD por millón de tokens, nullables) para estimar el costo del consumo.

### AiUsage (`ai_usage`)
Una fila por llamada al modelo de IA: base del presupuesto mensual y de los reportes de costo.
Solo métricas, nunca el contenido de prompts ni respuestas.
- Campos clave: `createdAt`, `userId?` (FK a `User`, `onDelete: SetNull`), `agentCode`
  (p. ej. `TRIAGE`), `modelId`, `inputTokens`, `outputTokens`, `cacheReadInputTokens`,
  `cacheWriteInputTokens`, `costUsd?` (null si el modelo no tiene precio), `durationMs`.
- Índices: `createdAt`; (`userId`, `createdAt`); (`agentCode`, `createdAt`).

Presupuesto: `AiGlobalConfig` suma `monthlyBudgetUsd?` (`monthly_budget_usd`, default `100`,
`null` = sin tope) y `budgetAlertPct` (`budget_alert_pct`, default `80`).

### AiProposal (`ai_proposal`)
Propuesta de acción del asistente: el asistente nunca ejecuta una escritura, la registra aquí y la
persona la confirma o descarta. Privada de su usuario.
- Campos clave: `conversationId` (FK a `AiConversation`, `onDelete: Cascade`), `messageId?` (turno del
  asistente al que pertenece), `userId` (FK a `User`, `onDelete: Cascade`), `toolName`, `summary`
  (frase para la persona), `args` (JSON con los argumentos exactos de la tool, sin el resumen),
  `status` (`PENDIENTE` por defecto, `EJECUTANDO`, `CONFIRMADA`, `FALLIDA`, `DESCARTADA`; `EXPIRADA`
  se calcula al leer a las 24 h), `resultText?`, `errorText?`, `createdAt`, `resolvedAt?`.
- Índices: `conversationId`; (`userId`, `status`).

### AiConversation (`ai_conversation`) y AiMessage (`ai_message`)
Conversaciones del asistente de IA. **Privadas de su usuario**: solo el dueño las lee o borra.
- `AiConversation`: `userId` (FK a `User`, `onDelete: Cascade`), `title` (inicio del primer
  mensaje, máx. 60), `createdAt`, `updatedAt`. Índice (`userId`, `updatedAt`).
- `AiMessage`: `conversationId` (FK, `onDelete: Cascade`), `role` (`user`/`assistant`), `text`,
  `tools?` (JSON con el resumen `{name, label, status}` de las herramientas consultadas y, solo para
  uso interno, `memory` —renglones con los ids de lo que devolvió— y `args`; la API no los expone—, en el
  turno; no guarda los resultados), `createdAt`. Índice (`conversationId`, `createdAt`).

### AiAttachment (`ai_attachment`)
Adjuntos del chat del asistente (imágenes y documentos). **Privados de quien los sube.** El original
vive en S3 (`storageKey`, prefijo `asistente/{userId}/`) y aquí queda el **texto extraído**, que la
persona revisa y puede corregir antes de enviarlo y que es lo único que recibe el modelo.
- Campos: `userId` (FK, `onDelete: Cascade`), `conversationId?` y `messageId?` (FK, `onDelete: Cascade`;
  `null` = subido y aún sin enviar), `fileName`, `contentType`, `sizeBytes`, `kind`
  (`imagen`/`documento`), `storageKey`, `extractedText`, `truncated` (el texto se recortó al máximo),
  `createdAt`. Índices (`userId`, `messageId`), (`messageId`), (`conversationId`).
- Un adjunto sin enviar de más de 24 h se borra (fila y archivo) la siguiente vez que su dueño sube otro;
  al eliminar una conversación se borran también los archivos de sus adjuntos en S3.


## Flujo de demanda

### Request (`requests`)
Ficha de la demanda; núcleo del flujo.
- ID visible (solo lectura): `number` (entero, único, de la secuencia de Postgres
  `requests_number_seq`; `@default(autoincrement())`) y `code` (texto único,
  `PRY-` + `number` con 4 dígitos mínimo: `PRY-0012`). Los asigna
  `RequestService.create`; ningún DTO de entrada los acepta. Las solicitudes
  eliminadas lógicamente conservan su número y nunca se reutiliza. Ver
  «Regla de numeración de IDs visibles».
- Eliminación lógica: `deletedAt?` y `deletedByUserId?` (las consultas filtran
  `deletedAt = null`). `requesterId?` referencia al maestro de solicitantes.
- `createdByUserId?`: usuario que registró la solicitud (UUID sin relación, como
  `deletedByUserId`/`closedByUserId`). Permite que el creador siempre vea su
  solicitud en el alcance de lectura aunque aún no tenga proceso principal.
- Campos clave: `title`, `registeredAt`, datos del solicitante (`requesterArea?`,
  `requesterName?`, `functionalOwner?`), `targetDate?`, `referenceUrl?`,
  `expectedResult?`, `mainProcessId?` (proceso principal; **nullable**: la
  solicitud se registra sin proceso y lo adquiere en el triage al `CONTINUAR`),
  `assetId?` (activo base sobre el que se
  trabaja la solicitud, P1; nullable hasta que la mesa lo asocie),
  `operationalState` (default `REGISTRADA`),
  `initialCommitmentDate?`, `changeJustification?`.
- Campos de gobierno (fase 7): `governanceRoute?`, flag de bloqueo transversal
  (`blockedReason?`, `blockedAt?`, `blockedByUserId?`, `blockedResolvedAt?`,
  `blockedResolvedByUserId?`).
- Restricciones/índices: por `mainProcessId`, `operationalState`, `registeredAt`,
  `governanceRoute`, `blockedAt`, `assetId`.
- Relaciones: `mainProcess?` (opcional, N:1 con `onDelete: Restrict`), `asset?` (activo base, N:1 con `onDelete: Restrict`,
  relación `RequestAsset`), participantes, triages, evaluaciones de prioridad,
  aprobaciones, `plan?` (1:1 efectivo), asignaciones, actividades/reuniones/
  compromisos relacionados, activos de origen (`assets`, relación
  `AssetOriginRequest`), gates y validaciones de gobierno.

### RequestParticipant (`request_participants`)
Puente N:M `Request ↔ Process` (procesos participantes); el proceso principal siempre
se materializa aquí (BR-001). Se puebla en el **triage**, cuando se fija el
proceso principal: una solicitud recién registrada no tiene participantes.
- Restricciones: único `(requestId, processId)`; índice por `processId`.

### Triage (`triages`)
Clasificación y decisión del triage.
- `routeCode?` está **DEPRECADO** (dato histórico): la «Ruta» (maestra `TRIAGE_ROUTE`) era redundante con el proceso principal y ya no se captura; la columna y la maestra se conservan para triages antiguos y se muestran como «Ruta (histórica)». «Multiproceso» es una etiqueta derivada de tener más de un `RequestParticipant`.
- Campos clave: `routeCode?` (deprecado), `demandTypeCode?`, `criticalityCode?`, `sizeCode?`,
  `dataAvailabilityCode?`, `totalEffortHours?`, `mainResponsibleUserId?`, `decision`,
  `decidedAt`, `decidedByUserId`, `dependencies?`, `notes?`, `decisionReason?` (columna `decision_reason`:
  motivo de la decisión; obligatorio, mínimo 10 caracteres, con `DEVOLVER` y `RECHAZAR`; `null` con
  `CONTINUAR` y en los triages anteriores).
- Índices: por `requestId`, `decidedByUserId`, `mainResponsibleUserId`.

### PriorityEvaluation (`priority_evaluations`)
Evaluación ponderada de 8 criterios (histórico; vigente = la última por `evaluatedAt`).
- Campos clave: `impact`, `alignment`, `riskControl`, `urgency`, `scope`,
  `dataAvailability`, `feasibility`, `reuse`, `score` (lo calcula el backend),
  `justification?`, `evaluatedAt`, `evaluatedByUserId`.
- Índices: por `requestId`, `evaluatedByUserId`.

### Approval (`approvals`)
Decisión de autorización del compromiso (append-only, sin `updatedAt`).
- Campos clave: `decision`, `reason?`, `previousState`, `resultingState`, `decidedAt`,
  `decidedByUserId`.
- Índices: por `requestId`, `decidedByUserId`, `decidedAt`.

## Plan y ejecución

### Plan (`plans`)
Plan de trabajo de una Request comprometida (1:1 efectivo con Request).
- Campos clave: `requestId`, `periodStart?`, `periodEnd?`, `commitmentDate?`, `risks?`,
  `mitigations?`, `status` (default `BORRADOR`), datos de envío/autorización/devolución.
- Línea base de entrega: `baselineDate?` (`baseline_date`) la fija `PlanService.authorize` al
  autorizar el plan, con `commitmentDate ?? periodEnd ?? última fecha fin de las tareas`, y no
  se mueve si luego se edita `commitmentDate`. Es la referencia del vencimiento en el
  portafolio. La migración `20261114120000_plan_baseline_date` rellena los planes ya
  autorizados con la misma regla.
- Restricciones: único `requestId`; índice por `status`.
- Contadores de ID visible: `phaseSeqNext` y `taskSeqNext` (columnas `phase_seq_next` y
  `task_seq_next`, enteros, default 1) = **siguiente** número de fase y de tarea del plan.
  Solo crecen: se incrementan con una sola sentencia `UPDATE … RETURNING` (`increment`
  de Prisma) dentro de la transacción de creación, que bloquea la fila del plan.

### PlanPhase (`plan_phases`)
Fase del plan (ordenada por `order` 0-based; la inicial es la de `order` mínimo).
- Campos clave: `planId`, `name`, `startDate?`, `endDate?`, `deliverable?`, `order`,
  `code` (ID visible `PRY-0012-F2`, texto único, solo lectura, inmutable; no cambia al
  reordenar).
- Restricciones: único `(planId, order)`; único `code`; índice por `planId`.

### Task (`tasks`)
Tarea del plan.
- Campos clave: `phaseId`, `processId?`, `title`, `responsibleUserId?`, `startDate?`,
  `endDate?`, `estimateHours?`, `isMilestone`, `description?`, `acceptanceCriteria?`,
  `status` (default `POR_HACER`), `progress`, `frameworkPhaseRequired?`, `blockedReason?` (columna `blocked_reason`, motivo vigente del bloqueo; solo tiene valor con `status = BLOQUEADA`), `reviewRequestedAt?` (columna `review_requested_at`, BL-036 E3: momento en que la tarea pasó a `EN_REVISION`; se fija al entrar, se limpia al salir y queda `null` en las tareas que ya estaban en revisión al desplegar, para las que la API usa `updatedAt` como respaldo aproximado; migración aditiva `20261112120000_task_review_requested_at`), `accepted`,
  `acceptedAt?`, `acceptedByUserId?`, `evidenceUrl?`.
- ID visible: `code` (`PRY-0012-T07`, texto único, solo lectura, inmutable). La tarea no
  cambia de fase (`UpdateTaskDto` no tiene `phaseId`), así que el código es estable.
- Restricciones/índices: único `code`; por `phaseId`, `responsibleUserId`, `status`.

#### Regla de numeración de IDs visibles
- Formato: solicitud `PRY-0012` (prefijo `PRY`, 4 dígitos mínimo, crece a 5+ sin truncar),
  fase `PRY-0012-F2` (sin relleno) y tarea `PRY-0012-T07` (2 dígitos mínimo, crece a 3+).
  El prefijo vive en una sola constante de la API (`VISIBLE_CODE_PREFIX` en
  `apps/api/src/modules/plan/visible-code.ts`, que también concentra el formato).
- Inmutables, de solo lectura y **nunca reutilizados**: los contadores solo crecen, borrar
  una fase o tarea no libera su número y los huecos son aceptables (transacción revertida,
  solicitud eliminada). Fase y tarea llevan el código de la solicitud de su plan.
- Se asignan en todos los puntos de creación: solicitud (`RequestService.create`), fase
  manual (`PhaseService.create`), tarea manual (`TaskService.create`) y fases/tareas
  importadas (`PlanService.importPlan`). La importación **reemplaza** el contenido del plan
  y reserva de una vez N números de fase y N de tarea: las filas nuevas reciben números
  **nuevos que continúan el contador**; el `code` que traiga el archivo se ignora.
- Búsqueda: `GET /plans/{planId}/tasks?q=` coincide con el título o con el código (completo,
  parcial o forma corta `T07`/`F2`, sin distinguir mayúsculas).

### TaskEvidence (`task_evidences`)
Archivo de evidencia de una tarea; el binario vive en el bucket S3 maestro y aquí solo el metadato.
- Campos clave: `taskId`, `fileName`, `contentType`, `sizeBytes`, `storageKey` (único), `uploadedByUserId`, `createdAt`.
- Relaciones: pertenece a `Task` (borrado en cascada) y a `User` (quien la subió).

### TaskDependency (`task_dependencies`)
Dependencia dirigida entre dos tareas del mismo plan (append-only).
- Campos clave: `dependentTaskId`, `predecessorTaskId`.
- Restricciones: único `(dependentTaskId, predecessorTaskId)`; índice por
  `predecessorTaskId`.

## Capacidad

### MonthlyAvailability (`monthly_availabilities`)
Disponibilidad de horas de una persona en un mes (una fila por persona/mes).
- Campos clave: `userId`, `month` (`@db.Date`, primer día del mes UTC), `availableHours`.
- Restricciones: único `(userId, month)`; índice por `month`.

### Assignment (`assignments`)
Horas comprometidas de una persona en un mes, en un proceso (opcionalmente ligadas a
una Request). Se agregan por periodo/proceso (varias filas por persona/mes).
- Campos clave: `userId`, `month`, `processId`, `requestId?`, `committedHours`,
  `description?`.
- Índices: por `(userId, month)`, `processId`, `requestId`.

### WorkSchedule (`work_schedules`)
Versión del horario de trabajo de una persona (capacidad semanal, BL-087). `userId`
nulo = plantilla por defecto para quien no tiene horario propio. Un cambio crea una
versión nueva con su `effectiveFrom`; para una fecha rige la versión más reciente que no
la supere.
- Campos clave: `userId?` (FK a `users`, `RESTRICT`), `effectiveFrom` (`@db.Date`),
  `useDefault` (la persona vuelve a la plantilla desde esa fecha; versión sin días),
  `createdAt`, `createdByUserId?`.
- Restricciones: único `(userId, effectiveFrom)`; índice por `userId`. Para la plantilla
  (`user_id` nulo) Postgres no detecta el duplicado y el servicio lo comprueba en la
  transacción.

### WorkScheduleDay (`work_schedule_days`)
Día de trabajo de una versión. Si falta un día, no se trabaja.
- Campos clave: `scheduleId` (FK con borrado en cascada), `weekday` (ISO, 1 = lunes),
  `startMinute`, `endMinute`, `breakMinutes` (minutos desde medianoche; el contrato usa
  `HH:mm`).
- Restricciones: único `(scheduleId, weekday)`; `CHECK` de `weekday` 1 a 7,
  `start_minute` 0 a 1439, `end_minute` 1 a 1440 y mayor que el inicio, y almuerzo de 0
  a menos que la jornada.

### CapacityException (`capacity_exceptions`)
Festivo o medio día. `userId` nulo = global (fase 1); con valor, ausencia de la persona
(fase 2, sin endpoint todavía).
- Campos clave: `userId?` (FK a `users`, cascada), `dateFrom`, `dateTo` (`@db.Date`,
  rango inclusivo), `workPercent` (0 a 100), `reason` (1 a 120 caracteres), `createdAt`,
  `updatedAt`, `createdByUserId?`.
- Índice por `(dateFrom, dateTo)`; `CHECK` de porcentaje, fechas y largo del motivo.

## Trabajo y coordinación

### DailyLog (`daily_logs`)
Cabecera de registro diario por proceso + fecha + autor.
- Campos clave: `authorUserId`, `processId`, `date` (`@db.Date`), `status`
  (default `BORRADOR`), `submittedAt?`, `dayNotes?`, y los datos de revisión:
  `reviewedAt?`/`reviewedByUserId?` y `returnedAt?`/`returnedByUserId?`/`returnReason?`
  (la última devolución se conserva hasta el siguiente envío).
- Restricciones: único `(authorUserId, processId, date)`; índices por `processId`,
  `date`, `status`.

### DailyLogActivity (`daily_log_activities`)
Actividad de un registro diario (con clasificación de maestra `ACTIVITY_CLASS`).
- Campos clave: `dailyLogId`, `classificationCode`, referencias opcionales
  (`projectRequestId?`, `taskId?`, `assetRef?`, `requesterRef?`,
  `assetId?`). La columna `related_issue_id` (`relatedIssueId`) se **conserva en la BD pero ya no se expone ni se escribe**: la API la rechaza y la pantalla ya no la ofrece, `hours`, `evidenceUrl?`, `nextStep?`, `nextStepDate?` (estos dos últimos ya no se capturan ni se muestran en la UI; se conservan en BD).
- `hours` es `DECIMAL(4,2)` (antes entero; la migración `20261116130000_worklog_hours_decimal`
  convirtió la columna conservando los valores) con CHECK `0 ≤ hours ≤ 24` y múltiplo de 0,25.
  Default 0 («sin horas»). Clasificaciones nuevas del sistema: `REUNION` y `RECURRENTE`
  (solo vía sugerencia del día, con vínculo de origen).
- Índices: por `dailyLogId`, `classificationCode`, `taskId`, `projectRequestId`,
  `relatedIssueId`, `assetId`.

### DailyLogSuggestionLink (`daily_log_suggestion_links`)
Vínculo entre una sugerencia de tiempo de la Bitácora y su origen. Una fila por
(autor, origen): `ACEPTADA` (con la actividad creada) o `DESCARTADA` (sin actividad).
- Campos clave: `authorUserId`, `sourceKey` (`MEETING:<uuid>`, `OCCURRENCE:<uuid>` o
  `TASK:<uuid>:<YYYY-MM-DD>`; la construye solo el servidor), `kind` (`MEETING`/`OCCURRENCE`/`TASK`),
  `status` (`ACEPTADA`/`DESCARTADA`), `workDate` (`@db.Date`), `activityId?` (único),
  `meetingId?`, `occurrenceId?`, `taskId?`, `createdAt`.
- Restricciones: único `(authorUserId, sourceKey)` (evita contar dos veces un origen entre
  los diarios del autor, a prueba de carreras); único `activityId`; CHECK de `kind`, de
  `status` y de `(status = 'ACEPTADA') = (activity_id IS NOT NULL)`; índice
  `(authorUserId, workDate)`.
- FKs: autor y actividad con `ON DELETE CASCADE` (borrar la actividad hace reaparecer la
  sugerencia); reunión, ocurrencia y tarea con `ON DELETE SET NULL`.

### WeeklyReport (`weekly_reports`)
Registro semanal anclado al lunes; consolida por lectura los diarios del proceso.
- Campos clave: `authorUserId`, `processId`, `weekStart` (`@db.Date`), `status`
  (default `BORRADOR`), `submittedAt?`, y secciones de texto (`results?`, `proposals?`,
  `blockers?`, `commitmentsText?`, `decisions?`) y los mismos campos de revisión y
  devolución que `DailyLog`.
- Restricciones: único `(authorUserId, processId, weekStart)`; índices por `processId`,
  `weekStart`.

### Issue (`issues`)
Novedad (un registro por incidente que se edita hasta resolver). **Módulo retirado**:
ya no hay pantalla, API ni tools de MCP (menú, `/issues`, tools `issue.*` y asistente se
quitaron en el cambio «retirar Novedades»), pero **la tabla, sus filas, la columna
`daily_log_activities.related_issue_id`, el catálogo `ISSUE_TYPE` y el tipo de auditoría
`ISSUE` se conservan sin cambios** para no perder datos ni historial. El Panel de demanda
dejó de contarlas. El borrado físico queda en `docs/BACKLOG.md` (BL-050).
- Campos clave: `processId`, `reportedByUserId`, `date`, `typeCode` (default `BLOQUEO`),
  referencias opcionales (`relatedRequestId?`, `relatedTaskId?`, `relatedAssetRef?`,
  `assetId?`), `title`, `detail?`, `impact?`, `resolverUserId?`, `targetDate?`,
  `resolution?`, `state` (default `EN_CURSO`).
- Índices: por `processId`, `reportedByUserId`, `state`, `typeCode`, `assetId`.

### Meeting (`meetings`)
Reunión (estado inicial `BORRADOR`); participantes N:M con `User`.
- Campos clave: `processId`, `title`, `state`, `relatedRequestId?`,
  `responsibleUserId?`, `meetingDate`, `meetingTime?` (texto `HH:mm`),
  `durationMinutes?` (entero; CHECK nulo o entre 15 y 1440 y múltiplo de 15; obligatorio al
  cerrar el acta; las reuniones anteriores quedan en NULL),
  `relatedProjectRequestId?`, `agenda?`, `decisions?`, `notes?`,
  `externalParticipants` (`external_participants`, `text[]` con default vacío: nombres de
  participantes que no tienen usuario en GIBO; migración
  `20261128090000_reuniones_participantes_externos`),
  `minutesSentAt?` (`minutes_sent_at`, `timestamp`) y `minutesSentCount?`
  (`minutes_sent_count`, entero): fecha y cantidad de personas del último envío del acta por
  correo; nulos si nunca se envió (migración `20261129090000_reuniones_envio_acta_correo`).
- Los participantes N:M pueden ser de cualquier proceso; el responsable, del proceso de la reunión.
- Índices: por `processId`, `state`, `meetingDate`.

### MeetingParticipant (`meeting_participants`)
Puente N:M `Meeting ↔ User` (append-only).
- Restricciones: único `(meetingId, userId)`; índice por `userId`.

### Commitment (`commitments`)
Compromiso (vencimiento requerido; reunión fuente opcional).
- Campos clave: `processId`, `title`, `state` (default `EN_CURSO`), `relatedRequestId?`,
  `responsibleUserId?`, `assignedUserId?`, `dueDate`, `relatedProjectRequestId?`,
  `sourceMeetingId?`, `expectedResult?`, `result?`, `blockers?`, y las marcas de
  idempotencia de los avisos de vencimiento `dueSoonNotifiedAt?`, `dueTodayNotifiedAt?`,
  `overdueNotifiedAt?` (se reinician al cambiar el vencimiento o el destinatario, o al reabrir).
- Índices: por `processId`, `state`, `assignedUserId`, `responsibleUserId`,
  `sourceMeetingId`, `dueDate` y `(dueDate, state)`.

## Activos y documentos

### Asset (`assets`)
Activo genérico, compartido y gobernado. `processId` es el proceso propietario/origen
(FK requerida), siempre visible; la visibilidad adicional vive en la tabla puente
`AssetProcessVisibility`. Los atributos por-solicitud (tipo, tecnología, fuente,
frecuencia) se retiraron del modelo: pertenecen a cada solicitud, no al activo. Sin
borrado físico: retiro = cambio de estado. La escritura (crear/editar/cambiar estado)
está reservada al jefe de área.
- ID visible (solo lectura, no se reutiliza): `number` (entero, único, de la secuencia
  `assets_number_seq`; `@default(autoincrement())`). El código `ACT-0007` **no se guarda**:
  se calcula con `formatAssetCode` (4 dígitos mínimo) al mapear el DTO.
- Campos clave: `processId` (propietario), `requestId?`, `ownerUserId?`, `name`,
  `status` (default `BORRADOR`), `documentationRef?`, `generalDescription?` (descripción
  general del activo), `dependencies?`.
- Índices: por `processId`, `requestId`, `status`.
- Relaciones: `process` (propietario), `request?` (solicitud de origen, relación
  `AssetOriginRequest`), `owner?`, `requestsAssociated` (solicitudes que usan este
  activo como base, inversa de `Request.asset`, relación `RequestAsset`), `visibilities`
  (procesos que pueden ver/usar el activo), documentos, actividades de bitácora y
  novedades (módulo retirado; ver `Issue`).

### AssetProcessVisibility (`asset_process_visibilities`)
Tabla puente N:M Activo↔Proceso: procesos que pueden ver y usar (asociar) un activo
genérico, además del proceso propietario (`Asset.processId`), que siempre se considera
visible. Solo el jefe de área define este conjunto al crear/editar el activo.
- Campos clave: `assetId`, `processId`.
- Índices: único `(assetId, processId)`; índice por `processId`.
- Relaciones: `asset` (`onDelete: Cascade`), `process` (`onDelete: Restrict`).

### Document (`documents`)
Metadatos de un documento Markdown; FK requerida al activo. El contenido vive en las
versiones.
- ID visible (solo lectura, no se reutiliza): `number` (entero, único, de la secuencia
  `documents_number_seq`; `@default(autoincrement())`). El código `DOC-0012` no se
  guarda: se calcula con `formatDocumentCode`.
- Campos clave: `assetId`, `title`, `categoryCode?`, `status` (default `BORRADOR`),
  `currentVersionId?` (apunta a la última versión).
- Aprobación documental: `submittedAt?`/`submittedByUserId?` (envío a aprobación),
  `reviewedAt?`/`reviewedByUserId?`/`reviewReason?` (última aprobación o rechazo).
- `requestId?`: proyecto (solicitud) al que pertenece el documento; la documentación de
  cierre usa la categoría `CIERRE`.
- `requirementId?` (BL-099): FK a `ClosureDocumentRequirement` (`onDelete: Restrict`); el documento cubre ese requisito en el proyecto `requestId`. Índice único parcial `documents_requirement_request_active_key` sobre `(request_id, requirement_id)` donde `requirement_id` no es nulo y el estado no es `RECHAZADO` ni `ARCHIVADA`: un solo documento activo por requisito y proyecto (solo en la migración; Prisma no lo expresa).
- Índices: por `assetId`, `status`, `categoryCode`, `requirementId`.

### Notification (`notifications`)
Notificación por usuario del centro de notificaciones.
- Campos clave: `userId` (FK a `User`, `onDelete: Cascade`), `type` (p. ej.
  `TASK_ASSIGNED`, `CLOSURE_REQUESTED`), `title`, `message`, `link?` (ruta interna),
  `requestId?`, `readAt?`, `createdAt`.
- Índices: `(userId, readAt)` y `(userId, createdAt)`.

### ProjectClosure (`project_closures`)
Solicitud de cierre formal de un proyecto (una fila por intento; se conserva como
evidencia).
- Campos clave: `requestId` (FK a `Request`), `status` (`PENDIENTE`/`APROBADO`/`RECHAZADO`),
  `requestedByUserId`, `requestedAt`, `decidedByUserId?`, `decidedAt?`, `decisionReason?`.
- `documentationRule` (BL-099, default `REQUISITOS`): regla de documentación con la que se solicitó el cierre. La migración añadió la columna con `ANTERIOR` para las filas existentes (conservan la regla de «al menos un documento `CIERRE` aprobado», D7) y luego cambió el default a `REQUISITOS`.
- `Request.closedAt?`/`closedByUserId?` registran quién y cuándo cerró el proyecto.

### ClosureDocumentRequirement (`closure_document_requirements`)
Documento requerido para el cierre (BL-099). Solo el jefe de área lo define; no se borra (se desactiva).
- Campos clave: `scope` (`BASE` o `PROCESO`), `processId?` (FK a `Process`, `Restrict`; nulo si es `BASE`, obligatorio si es `PROCESO`, restricción `CHECK`), `name`, `nameKey` (normalizada), `instructions?`, guía opcional (`guideFileKey?`, `guideFileName?`, `guideContentType?`, `guideSizeBytes?`), `sortOrder`, `active`.
- Nombre único por alcance con índices únicos parciales (solo en la migración): entre los base (`name_key`) y por proceso entre los de proceso (`process_id`, `name_key`).
- La migración `20261223090000_cierre_documentos_requeridos` inserta los tres requisitos base (Arquitectura, Acta de cierre, Manual técnico) con `ON CONFLICT DO NOTHING`, los parámetros `CIERRE_PARAM` y no borra ni reescribe datos.
### ClosureRequirementExclusion (`closure_requirement_exclusions`)
Exclusión de un requisito base en un proceso. Campos: `requirementId` (FK, `Cascade`), `processId` (FK, `Restrict`); único `(requirementId, processId)`. Un base deja de exigirse a un proyecto solo si está excluido en todos los procesos involucrados (principal y participantes).
### DocumentVersion (`document_versions`)
Versión inmutable de contenido (append-only; editar crea una nueva versión).
- Campos clave: `documentId`, `versionNumber`, `content` (`@db.Text`, default `''`), `authorUserId`.
- Tipo (BL-099): `kind` (`TEXTO` por defecto, `ARCHIVO` o `ENLACE`), `fileKey?`, `fileName?`, `contentType?`, `sizeBytes?` (archivo en el almacenamiento privado, clave `proyectos/{requestId}/cierre/{documentId}/v{n}/…`) y `linkUrl?` (URL http/https). `content` sigue siendo `NOT NULL` y vale `''` en archivos y enlaces para no romper lo existente. Una restricción `CHECK` exige `fileKey` y `fileName` en `ARCHIVO` y `linkUrl` en `ENLACE`.
- Restricciones: único `(documentId, versionNumber)`; índices por `documentId`,
  `authorUserId`.

## Gobierno de la demanda

### GateCheck (`gate_checks`)
Punto de control del ciclo de gobierno (una fila por `(requestId, gateCode)` para los 5
gates).
- Campos clave: `requestId`, `gateCode`, `status` (default `PENDIENTE`), `conditionText`,
  `authorityText`, `waiverReason?`, `decidedAt?`, `decidedByUserId?`.
- Restricciones: único `(requestId, gateCode)`; índices por `requestId`, `status`.

### GatePendingItem (`gate_pending_items`)
Faltante registrado de un gate no cumplido (qué falta, quién lo resuelve, fecha de
revisión).
- Campos clave: `gateCheckId`, `description`, `ownerUserId?`, `reviewDate?`, `resolved`,
  `resolvedAt?`.
- Índices: por `gateCheckId`, `resolved`.

### ValidationRecord (`validation_records`)
Registro de una prueba/validación con su evidencia.
- Campos clave: `requestId`, `gateCheckId?`, `validationTypeCode`, `testCase`,
  `version?`, `environment?`, `resultCode`, `blocking`, resolución del bloqueo
  (`blockingResolved`, `blockingResolvedAt?`, `blockingResolvedByUserId?`), evidencia
  (`evidenceRef?`, `evidenceDocumentId?`, `evidenceDocumentVersionId?`),
  `executedByUserId`, `executedAt`, `notes?`.
- Índices: por `requestId`, `gateCheckId`, `validationTypeCode`, `resultCode`,
  `blocking`, `blockingResolved`.

## Actividades recurrentes

### RecurringActivity (`recurring_activities`)

Definición de una actividad que se repite con una cadencia (qué se repite y cada cuánto).
- Campos clave: `title`, `description?`, `activityType` (código de la maestra
  `RECURRING_ACTIVITY_TYPE`), `cadence` (valor lógico `Recurrence`), `intervalCount`
  (cada cuántos períodos; por defecto 1), `startDate` (`@db.Date`, ancla de la cadencia),
  `endDate?` (`@db.Date`), `anticipationDays?` (si es nulo, usa el default del entorno),
  responsable (`responsibleKind` USER/AREA con `responsibleUserId?`/`responsibleAreaId?`),
  `active`, `estimatedHours` (`Decimal(6,2)`, esfuerzo por ocurrencia, obligatorio al
  crear), `prepDays` (días antes del día objetivo en que la ocurrencia se habilita; si el
  alta no lo informa, 2 para SEMANAL y 5 para el resto) y `requiresEvidence` (por defecto
  `false`; si es `true` completar exige al menos un adjunto). `anticipationDays` queda
  como horizonte técnico de generación y no se edita desde el portal.
- Relaciones: `responsibleUser`/`responsibleArea` (`onDelete: Restrict`), `occurrences`.
- CHECK: `estimated_hours > 0` y `prep_days >= 0`.
- Regla de integridad: un `CHECK` garantiza **exactamente un responsable** (USER con
  `responsibleUserId` y sin área, o AREA con `responsibleAreaId` y sin usuario).
- Índices: por `active`, `responsibleUserId`, `responsibleAreaId`, `activityType`,
  `cadence`.

### RecurringActivityOccurrence (`recurring_activity_occurrences`)

Instancia concreta de una definición para un día objetivo; es lo que una persona realiza
y marca como completada.
- Campos clave: `activityId`, `targetDate` (`@db.Date`), `status` (valor lógico
  `OccurrenceStatus`, inicial `PENDIENTE`), `completedAt?`, `completedByUserId?`,
  `completionComment?`, `periodLabel?` (etiqueta legible del período, p. ej. `2024-W03`),
  `reminderSentAt?` (marca de envío del recordatorio por correo; si está puesta, el cron
  de recordatorio no reenvía), `estimatedHours` (snapshot de las horas de la definición
  al generarse; se actualiza mientras siga PENDIENTE), `actualHours?` (horas reales al
  completar), `startedAt?`/`startedByUserId?` (quién y cuándo la tomó),
  `cancelledAt?`/`cancelReason?` (si se canceló por un cambio de fechas o una pausa) y
  `windowNotifiedAt?`/`dueNotifiedAt?`/`overdueNotifiedAt?` (marcas de idempotencia de
  los avisos internos).
- Relaciones: `activity` (`onDelete: Cascade`), `completedBy` y `startedBy`
  (`onDelete: Restrict`).
- CHECK: `estimated_hours > 0` y `actual_hours` nulo o `> 0`.
- Unicidad: `(activityId, targetDate)` único — el motor genera con `skipDuplicates`, así
  que es idempotente y no duplica la ocurrencia de un mismo día.
- Índices: por `status`, `targetDate`, `(status, targetDate)`, `completedByUserId`,
  `startedByUserId`, `activityId`.

### RecurringOccurrenceEvidence (`recurring_occurrence_evidences`)

Archivo adjunto (informe, reporte) de una ocurrencia. El binario vive en S3; aquí solo el
metadato (mismo patrón que `TaskEvidence`).
- Campos clave: `occurrenceId`, `fileName`, `contentType`, `sizeBytes`, `storageKey`
  (único), `uploadedByUserId`, `createdAt`.
- Relaciones: `occurrence` (`onDelete: Cascade`), `uploadedBy` (`onDelete: Restrict`).
- Índice: por `occurrenceId`.

## Tokens de acceso personales

### AccessToken (`access_tokens`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | uuid | PK. |
| `userId` | uuid | FK a `users` (dueño). Índice. |
| `name` | texto (80) | Nombre dado por la persona. |
| `tokenHash` | texto | sha256 hexadecimal del valor; único. El valor en claro no se guarda. |
| `expiresAt` | timestamp | Vencimiento. |
| `lastUsedAt` | timestamp, opcional | Se actualiza como máximo cada 5 minutos. |
| `revokedAt`, `revokedByUserId` | opcionales | Quién y cuándo lo revocó (FK a `users`). |
| `createdAt` | timestamp | |

El estado (`ACTIVE`, `EXPIRING`, `EXPIRED`, `REVOKED`) no se guarda: lo calcula la API.

## Chat de GIBO (BL-091)

Cuatro tablas aditivas. Sin borrado en cascada desde `users` (todas las FK a `users` son `RESTRICT`); los miembros y mensajes sí caen con su conversación.

### ChatConversation (`chat_conversations`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | uuid | PK. |
| `type` | texto | `DIRECTO`, `GRUPO` o `CANAL` (`CHECK`). |
| `visibility` | texto, opcional | `PUBLICO` o `PRIVADO`; solo en canales (`CHECK` coherente con `type`). |
| `name`, `description` | texto, opcional | Nombre de 2 a 60 caracteres, obligatorio en canales y nulo en directos (`CHECK`). |
| `processId` | uuid, opcional, único | Canal automático del proceso (FK a `processes`, `RESTRICT`). Solo en `CANAL`. |
| `requestId` | uuid, opcional | Reservado para la fase 2 (canal de proyecto); sin comportamiento. |
| `announceOnly` | booleano | Canal de solo anuncios. |
| `directKey` | texto, opcional, único | `minUserId:maxUserId`; obligatorio en `DIRECTO` y nulo en el resto (`CHECK`). |
| `createdByUserId` | uuid, opcional | FK a `users`; nulo en los canales que crea el sistema. |
| `archivedAt`, `lastMessageAt` | timestamp, opcionales | Archivada = solo lectura. Índice por `lastMessageAt`. |
| `createdAt`, `updatedAt` | timestamp | Índice por (`type`, `visibility`). |

### ChatMember (`chat_members`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `conversationId`, `userId` | uuid | PK compuesta; FK a `chat_conversations` (cascada) y `users` (`RESTRICT`). Índice por (`userId`, `leftAt`). |
| `role` | texto | `DUENO` o `MIEMBRO` (`CHECK`). |
| `lastReadMessageId` | uuid, opcional | Hasta qué mensaje leyó. |
| `joinedAt` | timestamp | Los no leídos cuentan desde aquí si nunca leyó. |
| `leftAt` | timestamp, opcional | Salida lógica (sigue el historial; se puede volver). |
| `mutedUntil` | timestamp, opcional | Reservado para la fase 3. |

### ChatMessage (`chat_messages`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | uuid | PK. |
| `conversationId` | uuid | FK (cascada). Índice (`conversationId`, `createdAt` desc, `id`) para la paginación por cursor. |
| `authorUserId` | uuid, opcional | Nulo = mensaje del sistema (`CHECK` con `kind`). |
| `kind` | texto | `USUARIO` o `SISTEMA`. |
| `body` | texto | Texto plano de 1 a 20000 (`CHECK`; el tope efectivo es `MENSAJE_MAX_CARACTERES`). Nunca HTML interpretado. |
| `parentId` | uuid, opcional | Reservado para hilos (fase 2). |
| `editedAt`, `deletedAt`, `deletedByUserId` | opcionales | Borrado lógico: el texto se conserva en la base y se vacía en las respuestas. |
| `createdAt` | timestamp | Índice por (`authorUserId`, `createdAt`) para el límite de envío. |

### ChatMention (`chat_mentions`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `messageId`, `userId` | uuid | PK compuesta; FK a `chat_messages` (cascada) y `users` (`RESTRICT`). |
| `kind` | texto | `PERSONA`, `CANAL` o `AQUI` (`CHECK`). |

Parámetros en la maestra `CHAT_PARAM` (ver la migración abajo y la sección `chat` de `modulos-backend.md`). Auditoría: `CHAT_CONVERSATION` y `CHAT_MESSAGE`. Notificaciones: tipos `CHAT_MENTION` y `CHAT_DIRECT_MESSAGE` (cadenas; sin cambio de esquema).

## Bitácora del proyecto (BL-095)
Cinco tablas aditivas. `taskId` y `taskCode` (y `refTaskId`/`refTaskCode`) **no llevan clave foránea** a propósito: las tareas
se borran de verdad y las notas y periodos deben sobrevivir; `taskCode` conserva el ID visible. El resto de FK (`users`,
`requests`) es `RESTRICT`.
### ProjectNote (`project_notes`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `id` | uuid | PK. |
| `requestId` | uuid | FK a `requests` (`RESTRICT`). |
| `taskId`, `taskCode` | uuid, texto | Nulos si la nota es del proyecto; ambos o ninguno (`CHECK`). Sin FK. |
| `type` | texto | `COMENTARIO`, `DECISION`, `AVANCE`, `RESTRICCION` (`CHECK`). |
| `body` | texto | 1 a 20000 (`CHECK`); el tope efectivo es `NOTA_MAX_CARACTERES`. |
| `authorUserId` | uuid | FK a `users` (`RESTRICT`). |
| `parentId` | uuid? | Nota raíz a la que responde (un nivel). |
| `restrictionPeriodId` | uuid? | FK a `restriction_periods`. |
| `editedAt`, `deletedAt`, `deletedByUserId` | fecha?, fecha?, uuid? | Edición y borrado lógico. |
| `createdAt` | fecha | Índices por (`requestId`, `createdAt` desc), (`taskId`, `createdAt` desc), `restrictionPeriodId`, `parentId`. |
### ProjectNoteRevision (`project_note_revisions`)
`id`, `noteId` (cascada), `body` (versión anterior), `editedByUserId`, `editedAt`.
### ProjectNoteRef (`project_note_refs`)
`id`, `noteId` (cascada), `refRequestId?` (FK a `requests`), `refTaskId?` y `refTaskCode?` (sin FK); al menos uno de los dos (`CHECK`); únicos por nota y objeto.
### ProjectNoteMention (`project_note_mentions`)
PK (`noteId`, `userId`); FK a `project_notes` (cascada) y `users` (`RESTRICT`).
### RestrictionPeriod (`restriction_periods`)
| Campo | Tipo | Notas |
| --- | --- | --- |
| `requestId` | uuid | FK a `requests`. |
| `taskId`, `taskCode` | uuid?, texto? | Nulos si el periodo es de la solicitud. Sin FK. |
| `startedAt`, `startedByUserId`, `reason` | fecha, uuid?, texto | Inicio, quién bloqueó y motivo («Sin motivo registrado.» si no se escribió). |
| `endedAt`, `endedByUserId`, `closingNote` | fecha?, uuid?, texto? | Cierre. |
| `closedBy` | texto? | `DESBLOQUEO` o `CAMBIO_ESTADO`; nulo si está abierto (`CHECK`: abierto si y solo si no tiene fin). |
| `origin` | texto | `SISTEMA` (por defecto) o `MIGRACION`. |
Índices únicos parciales (solo en SQL): un periodo abierto por tarea (`task_id` con `ended_at IS NULL`) y uno por solicitud sin tarea.
Parámetros en la maestra `PROJECT_NOTE_PARAM` (ver la migración abajo y la sección `project-note` de `modulos-backend.md`). Auditoría: `PROJECT_NOTE` y `RESTRICTION_PERIOD`. Notificaciones: tipos `PROJECT_NOTE_MENTION` y `PROJECT_NOTE_ON_MY_TASK` (cadenas; sin cambio de esquema).
## Enums y estados (valores lógicos, no enums de Prisma)

- **Roles** (`Role.code`, enum TypeScript `RoleCode`): `JEFE_AREA`, `LIDER_PROCESO`,
  `INTEGRANTE`.
- **Estado operativo de Request** (`operationalState`): arranca en `REGISTRADA`; avanza
  por el flujo (triage → priorización → *Comprometida* → *En planificación* → *En
  ejecución* → gates de gobierno). Lo escribe solo el helper de transición.
- **Estado de Plan** (`status`): `BORRADOR` inicial; luego envío/autorización/devolución.
- **Estado de Task** (`status`): `POR_HACER` inicial; `accepted` es un flag separado.
- **Estado de Asset** (`status`) y **de Document** (`status`): `BORRADOR` inicial.
- **Estado de gate** (`GateCheck.status`): `PENDIENTE` inicial; incluye `NO_APLICA`
  (waiver). Estados de preparación de etapa referenciados por GC4/GC5: `EN_EJECUCION`,
  `EN_VALIDACION`, `LISTA_PARA_LIBERAR`, `EN_ESTABILIZACION`, `OPERATIVA`.
- **Estados de coordinación**: diarios/semanales `BORRADOR → ENVIADO` (con `REVISADO`);
  los compromisos usan `EN_CURSO` como estado inicial de una máquina mínima
  reversible (las novedades, ya retiradas, la usaban igual).
- **Cadencia de actividad recurrente** (`RecurringActivity.cadence`, enum `Recurrence`):
  `SEMANAL`, `MENSUAL`, `TRIMESTRAL`, `SEMESTRAL`, `ANUAL`.
- **Tipo de responsable** (`RecurringActivity.responsibleKind`, enum `ResponsibleKind`):
  `USER`, `AREA`.
- **Estado de ocurrencia recurrente** (`RecurringActivityOccurrence.status`, enum
  `OccurrenceStatus`): `PENDIENTE` inicial; `EN_CURSO`, `COMPLETADA` (terminal),
  `VENCIDA` (puede cerrarse tarde a `COMPLETADA`) y `CANCELADA` (solo desde
  `PENDIENTE`; vuelve a `PENDIENTE` si la fecha coincide otra vez con la recurrencia). El
  estado que ve el usuario (`displayStatus`: PROGRAMADA, PENDIENTE, EN_CURSO, VENCE_HOY,
  VENCIDA, COMPLETADA, COMPLETADA_TARDE, CANCELADA) es derivado y no se persiste.

Varios atributos se almacenan como **código de maestra** (`CatalogItem`) y se validan en
el service, por ejemplo: `ACTIVITY_CLASS` (incluye `REUNION` y `RECURRENTE`, sembradas por
migración), `COMMITMENT_PARAM` (`DUE_YEARS_BACK` y `DUE_YEARS_AHEAD`: años que admite el
vencimiento de un compromiso, número en la etiqueta; Reuniones PR-4), `MEETING_AGENDA_TEMPLATE`
(plantillas de agenda del acta: `label` es el nombre y `description` el texto), `MEETING_MAIL_PARAM`
(`SUBJECT_TEMPLATE`, `INTRO` y `MAX_RECIPIENTS`: asunto, introducción y tope de destinatarios
del correo del acta, valor en la etiqueta), `WORKLOG_PARAM` (`CLOSED_PROJECT_GRACE_DAYS` y `WORKDAY_HOURS`, jornada diaria
en horas; 9 por defecto), `CAPACITY_PARAM` (capacidad semanal: `FACTOR_DEDICACION` 100,
`UMBRAL_HOLGURA` 70, `UMBRAL_LIMITE` 90 y `SEMANAS_VISTA` 6; valor en la etiqueta), `AUTH_PARAM` (umbrales del límite de intentos de login y de
recuperación de contraseña, `PASSWORD_MIN_LENGTH` y `ACCESS_TOKEN_MAX_DAYS`, tope en días de un token de acceso, 365 por defecto), `PASSWORD_COMMON` (contraseñas comunes
no permitidas; `code` en mayúsculas sin símbolos, `label` legible), `ISSUE_TYPE`, `RECORD_STATE`,
`GOVERNANCE_ROUTE`, `RECURRING_ACTIVITY_TYPE` y los tipos/tecnologías/fuentes/frecuencias
de los activos.
(Las familias de activos antes consumidas por el triage ya no tienen consumidores
tras el activo generico; permanecen sembradas por compatibilidad.)

## Migraciones (`apps/api/prisma/migrations/`, en orden)

1. `20261007161124_create_catalog_items`
2. `20261008040710_fase1_fundaciones`
3. `20261008055643_fase2_demanda`
4. `20261008145320_fase3_plan`
5. `20261008173254_fase4_capacidad`
6. `20261009030758_fase5_trabajo`
7. `20261009045752_fase6_activos`
8. `20261009141516_fase7_gobierno`
9. `20261009200659_add_user_password_hash`
10. `20261013055736_triage_main_responsible_fk`
11. `20261013170314_create_auth_tokens`
12. `20261015162802_add_admin_and_smtp_config`
13. `20261016050441_add_area_and_process_area_nullable`
14. `20261016050442_backfill_analitica_area` (SQL idempotente escrito a mano: crea el
    área `ANALITICA` y asigna a ella los procesos sin área)
15. `20261016050516_make_process_area_required` (`area_id` pasa a `NOT NULL`)
16. `20261021040316_activo_base_solicitudes` (añade `requests.asset_id` + FK a `assets`)
17. `20261023023235_add_audit_event_query_indexes` (índices de lectura paginada de auditoría)
18. `20261027231656_activo_generico_gobernanza` (migración destructiva: elimina de
    `assets` las columnas `type_code`, `technology_code`, `source_code`,
    `frequency_code` y su índice; renombra `functional_description` a
    `general_description` conservando los datos; crea la tabla puente
    `asset_process_visibilities`)
19. `20261028010201_ai_config` (crea `ai_global_config` y `ai_agent_config`, aditiva)
20. `20261028021002_recurring_activities` (actividades recurrentes: tablas
    `recurring_activities` y `recurring_activity_occurrences`, con un `CHECK` escrito a
    mano que garantiza exactamente un responsable —persona o área—)
21. `20261028115118_occurrence_reminder_sent_at` (añade la columna aditiva
    `reminder_sent_at` a `recurring_activity_occurrences` para los recordatorios por correo)
22. `20261028225723_solicitantes_eliminacion_logica` (aditiva: tabla `requesters`;
    columnas `requests.requester_id`, `deleted_at`, `deleted_by_user_id`)
23. `20261028233818_notificaciones_cierre_aprobacion_documental` (aditiva: tablas
    `notifications` y `project_closures`; columnas `requests.closed_at`/`closed_by_user_id`
    y de revisión en `documents`; siembra idempotente de `DOC_CATEGORY=CIERRE` y
    `DOC_STATUS=PENDIENTE_APROBACION/RECHAZADO`)
24. `20261028234216_documento_proyecto` (aditiva: `documents.request_id` + FK a `requests`)
25. `20261101120000_ai_model_catalogo` (aditiva: tabla `ai_model`, catálogo de modelos de IA con capacidades)
26. `20261101180000_ai_consumo_presupuesto` (aditiva: tabla `ai_usage`; columnas de presupuesto en
    `ai_global_config` y de precio en `ai_model`; precios de los modelos por defecto)
27. `20261102120000_ai_conversaciones` (aditiva: tablas `ai_conversation` y `ai_message`)
28. `20261103120000_ai_propuestas` (aditiva: tabla `ai_proposal`)
    (las migraciones intermedias hasta `20261112120000_task_review_requested_at` no se detallan aquí)
41. `20261113120000_visible_ids` (IDs visibles: añade `requests.number`/`code`, la secuencia
    `requests_number_seq`, `plans.phase_seq_next`/`task_seq_next`, `plan_phases.code` y
    `tasks.code`; rellena las filas existentes de forma determinista —solicitudes por
    `registered_at, created_at, id` incluidas las eliminadas; fases por plan en orden
    `"order", id`; tareas por plan en orden `fase.order, created_at, id`—, ajusta la secuencia
    y los contadores a máximo + 1 y recién entonces pone `NOT NULL` + `UNIQUE`. Reejecutarla
    no renumera nada. Ensayada sobre copias de la BD de desarrollo y sobre un conjunto
    sintético con empates de `created_at`; consulta de verificación en
    `scripts/verificar-ids-visibles.sql`.
    **Rollback** (solo antes de que haya código en uso externo, p. ej. citado en correos):
    `DROP INDEX requests_number_key, requests_code_key, plan_phases_code_key, tasks_code_key;`
    `ALTER TABLE requests DROP COLUMN number, DROP COLUMN code;` `DROP SEQUENCE IF EXISTS
    requests_number_seq;` `ALTER TABLE plans DROP COLUMN phase_seq_next, DROP COLUMN task_seq_next;`
    `ALTER TABLE plan_phases DROP COLUMN code;` `ALTER TABLE tasks DROP COLUMN code;` y quitar la
    fila de `_prisma_migrations`; el código anterior sigue funcionando sin las columnas. Antes
    de desplegar, respaldar con `pg_dump`.)
    (las migraciones intermedias hasta `20261114130000_recurring_activity_types` no se detallan aquí)
44. `20261115120000_recurring_activity_redesign` (aditiva y segura sobre datos existentes:
    añade a `recurring_activities` `estimated_hours` (backfill 1 h), `prep_days`
    (backfill 2 si `cadence='SEMANAL'`, 5 en el resto) y `requires_evidence` (`false`);
    añade a `recurring_activity_occurrences` `estimated_hours` (heredada de su
    definición con `UPDATE … FROM`), `actual_hours`, `started_at`,
    `started_by_user_id` (FK a `users`), `cancelled_at`, `cancel_reason` y las tres
    marcas de aviso. Luego quita los `DEFAULT` temporales y agrega los `CHECK`. No borra
    filas ni cambia el estado de ninguna ocurrencia.)
45. `20261115130000_recurring_occurrence_evidence` (aditiva: crea
    `recurring_occurrence_evidences` con FK a `recurring_activity_occurrences`
    —`ON DELETE CASCADE`— y a `users`, `storage_key` único e índice por ocurrencia.)
46. `20261116120000_meeting_duration` (aditiva: `meetings.duration_minutes` nullable con
    CHECK 15–1440 y múltiplo de 15; sin backfill.)
47. `20261116130000_worklog_hours_decimal` (convierte `daily_log_activities.hours` de
    INTEGER a DECIMAL(4,2) conservando los valores y agrega el CHECK de 0–24 en pasos de 0,25.
    Verificación previa recomendada: `SELECT count(*) FROM daily_log_activities WHERE hours > 24`.)
48. `20261116140000_worklog_suggestion_links` (aditiva: crea `daily_log_suggestion_links`
    con sus únicos, CHECKs y FKs.)
49. `20261116150000_worklog_catalog_seed` (datos: `ACTIVITY_CLASS` `REUNION` y `RECURRENTE`,
    `WORKLOG_PARAM` `WORKDAY_HOURS = 9`; `ON CONFLICT DO NOTHING`, no pisa ediciones de Maestras.)
50. `20261116160000_commitment_notice_marks` (aditiva: marcas de aviso en `commitments` e
    índice `(due_date, state)`.)
51. `20261117090000_auth_param_catalog_seed` (datos: maestra `AUTH_PARAM` con los umbrales del
    límite de intentos: `LOGIN_MAX_ATTEMPTS = 5`, `LOGIN_WINDOW_MINUTES = 15`, `LOGIN_MAX_PER_IP = 30`,
    `FORGOT_MAX_ATTEMPTS = 3`, `FORGOT_WINDOW_MINUTES = 60`; `ON CONFLICT DO NOTHING`, no pisa ediciones
    de Maestras.)
52. `20261117100000_triage_decision_reason` (aditiva e idempotente: `ALTER TABLE triages ADD COLUMN IF NOT EXISTS decision_reason TEXT`; sin backfill.)
    (la migración `20261118120000_gc5_refleja_cierre_formal` no se detalla aquí)
53. `20261118140000_activos_documentos_codigo_visible` (oleada 3, PR-D; aditiva e
    idempotente: crea las secuencias `assets_number_seq` y `documents_number_seq` y la
    columna `number` en `assets` y `documents`; rellena SOLO las filas sin número, en orden
    determinista `created_at, id` y a continuación del máximo existente; lleva la secuencia
    al máximo **sin bajarla nunca** (no reutiliza números); recién entonces pone `DEFAULT
    nextval`, `NOT NULL`, `OWNED BY` e índice único `assets_number_key`/`documents_number_key`.
    Reejecutarla no cambia nada. No añade parámetros ni variables de entorno. Ensayada sobre
    una copia de la BD de desarrollo (1 135 activos y 122 documentos): aplicada dos veces
    seguidas (huella md5 de `id:number` idéntica), numeración 1..N sin huecos ni repetidos
    y en orden de `created_at`, el siguiente `INSERT` toma N+1, sobre una BD vacía aplica
    toda la cadena y `prisma migrate diff` no encuentra deriva con `schema.prisma`.
    Consulta de verificación (antes y después del despliegue):
    `scripts/verificar-ids-activos-documentos.sql`.
    **Rollback** (solo si aún no se citan los códigos fuera del portal):
    `DROP INDEX assets_number_key, documents_number_key;`
    `ALTER TABLE assets DROP COLUMN number; ALTER TABLE documents DROP COLUMN number;`
    `DROP SEQUENCE IF EXISTS assets_number_seq, documents_number_seq;` y quitar la fila de
    `_prisma_migrations`; el código anterior sigue funcionando sin las columnas. Antes de
    desplegar, respaldar con `pg_dump`.)
54. `20261125090000_password_policy_params` (oleada 5, PR A; datos, idempotente: inserta
    `AUTH_PARAM`/`PASSWORD_MIN_LENGTH = 10` y 67 ítems de la maestra `PASSWORD_COMMON`;
    `ON CONFLICT ("catalog", "code") DO NOTHING`, no pisa ediciones de Maestras ni toca
    contraseñas existentes. Verificación: `SELECT count(*) FILTER (WHERE catalog='AUTH_PARAM'
    AND code='PASSWORD_MIN_LENGTH'), count(*) FILTER (WHERE catalog='PASSWORD_COMMON') FROM
    catalog_items;` debe dar 1 y al menos 67.)
55. `20261125100000_solicitantes_unicidad_nombre_area` (oleada 5, PR B; aditiva e
    idempotente, sin datos: la unicidad de solicitantes pasa de `name_key` global a
    `(name_key, area_id)`. Comprueba antes si hay filas repetidas en `(name_key, area_id)`: si
    las hay (hoy no puede haberlas, el índice global lo impedía) **no** crea el índice único ni
    toca el global, solo crea `requesters_name_key_idx`, y el servicio sigue impidiendo
    duplicados nuevos. Si no las hay, crea `requesters_name_key_area_id_key` y
    `requesters_name_key_idx` y después quita `requesters_name_key_key`. No borra ni fusiona
    nada. Sin parámetros ni variables de entorno. Consulta de verificación (debe dar 0 filas):
    `SELECT name_key, area_id, count(*) FROM requesters GROUP BY 1,2 HAVING count(*) > 1;`
    **Rollback:** `CREATE UNIQUE INDEX IF NOT EXISTS requesters_name_key_key ON
    requesters(name_key);` (falla si ya hay homónimos en áreas distintas; habría que
    renombrarlos antes) y `DROP INDEX requesters_name_key_area_id_key, requesters_name_key_idx;`)


## Migración de parámetros de Reuniones (PR-4)

`20261127090000_reuniones_calidad_params`: solo datos, aditiva e idempotente (`ON CONFLICT ("catalog", "code") DO NOTHING`, no pisa lo editado en Maestras). Inserta `COMMITMENT_PARAM`/`DUE_YEARS_BACK = 1` y `DUE_YEARS_AHEAD = 5`, y las plantillas `MEETING_AGENDA_TEMPLATE`/`ACTA_SIMPLE` («Acta simple») y `SEGUIMIENTO` («Reunión de seguimiento»). `seed.ts` crea lo mismo en desarrollo, pero no corre en producción: por eso va en migración. Sin cambios de esquema. Verificación: `SELECT catalog, code, label FROM catalog_items WHERE catalog IN ('COMMITMENT_PARAM','MEETING_AGENDA_TEMPLATE') ORDER BY 1,2;` debe dar 4 filas. **Rollback:** `DELETE FROM catalog_items WHERE catalog IN ('COMMITMENT_PARAM','MEETING_AGENDA_TEMPLATE');` (el código vuelve a los valores por defecto 1 y 5 y el selector de plantillas deja de pintarse).

## Migración de tokens de acceso personales

`20261201090000_tokens_acceso_personales`: crea la tabla `access_tokens` (índice único de `token_hash`, índice por `user_id`, FK a `users`) e inserta de forma idempotente (`ON CONFLICT ("catalog", "code") DO NOTHING`) el parámetro `AUTH_PARAM`/`ACCESS_TOKEN_MAX_DAYS` = `365`. El despliegue debe aplicarla: `seed.ts` no corre en producción. **Rollback:** `DROP TABLE access_tokens;` y borrar la fila del parámetro.

## Migración de la capacidad semanal (BL-087)

`20261217150908_capacidad_semanal`: aditiva. Crea `work_schedules`, `work_schedule_days` y `capacity_exceptions` con sus índices, FK y `CHECK`, e inserta con `ON CONFLICT ("catalog", "code") DO NOTHING` la maestra `CAPACITY_PARAM`: `FACTOR_DEDICACION` = 100, `UMBRAL_HOLGURA` = 70, `UMBRAL_LIMITE` = 90 y `SEMANAS_VISTA` = 6. No toca la disponibilidad ni las asignaciones mensuales. El despliegue debe aplicarla: `seed.ts` no corre en producción. Verificación: `SELECT count(*) FROM catalog_items WHERE catalog = 'CAPACITY_PARAM';` debe dar 4. La plantilla por defecto y los festivos se cargan desde la plataforma, no en la migración. **Rollback:** `DROP TABLE capacity_exceptions, work_schedule_days, work_schedules;` y `DELETE FROM catalog_items WHERE catalog = 'CAPACITY_PARAM';` (el código usa los mismos valores por defecto).

## Migración del chat de GIBO (BL-091)

`20261218090000_chat_gibo`: aditiva. Crea `chat_conversations`, `chat_members`, `chat_messages` y `chat_mentions` con sus índices, FK (`RESTRICT` desde `users`) y `CHECK` de tipo, visibilidad, clave de directo, nombre, rol, tipo de mensaje y menciones, e inserta con `ON CONFLICT ("catalog", "code") DO NOTHING` la maestra `CHAT_PARAM`: `CANALES_PROCESO` = 1, `EDICION_MINUTOS` = 15, `MENSAJE_MAX_CARACTERES` = 4000, `GRUPO_MAX_MIEMBROS` = 20, `ENVIO_MAX_POR_MINUTO` = 30, `MENCION_CANAL_MAX` = 50 y `RETENCION_DIAS` = 0. No toca ninguna tabla existente. El despliegue debe aplicarla (`seed.ts` no corre en producción) con respaldo y ensayo previos. Verificación: `SELECT count(*) FROM catalog_items WHERE catalog = 'CHAT_PARAM';` debe dar 7. Tras migrar, la reconciliación que corre al arrancar la API crea los canales de proceso de los procesos activos. **Rollback:** `DROP TABLE chat_mentions, chat_messages, chat_members, chat_conversations;` y `DELETE FROM catalog_items WHERE catalog = 'CHAT_PARAM';` (el código usa los mismos valores por defecto).

## Migración de la bitácora del proyecto (BL-095)
`20261219090000_bitacora_proyecto`: aditiva. Crea `project_notes`, `project_note_revisions`, `project_note_refs`, `project_note_mentions` y `restriction_periods` con sus índices, FK (`RESTRICT` desde `users` y `requests`; sin FK en `task_id`) y `CHECK`, los **índices únicos parciales** de un periodo abierto por objeto, e inserta con `ON CONFLICT ("catalog", "code") DO NOTHING` la maestra `PROJECT_NOTE_PARAM`: `EDICION_MINUTOS` = 15, `NOTA_MAX_CARACTERES` = 4000, `ENVIO_MAX_POR_MINUTO` = 20 y `CIERRE_RESTRICCION_OBLIGATORIO` = 0. Además **crea periodos con `origin = 'MIGRACION'` para los bloqueos vigentes**: una por cada tarea en `BLOQUEADA` (inicio: el último evento de auditoría que la dejó bloqueada o, si no hay, `updated_at`; motivo: `blocked_reason`) y una por cada solicitud con `blocked_at` y sin `blocked_resolved_at`. Los bloqueos pasados ya cerrados no se reconstruyen. No toca ninguna tabla existente. El despliegue debe aplicarla (`seed.ts` no corre en producción) con respaldo y ensayo previos.
Verificación (las dos primeras cifras deben ser iguales; las dos últimas, 0), también al final del `migration.sql`:
```sql
SELECT
  (SELECT count(*) FROM tasks WHERE status = 'BLOQUEADA')
    + (SELECT count(*) FROM requests WHERE blocked_at IS NOT NULL AND blocked_resolved_at IS NULL) AS bloqueos_vigentes,
  (SELECT count(*) FROM restriction_periods WHERE ended_at IS NULL) AS periodos_abiertos,
  (SELECT count(*) FROM (SELECT COALESCE(task_id::text, 'R:' || request_id::text) FROM restriction_periods
     WHERE ended_at IS NULL GROUP BY 1 HAVING count(*) > 1) d) AS objetos_con_periodo_duplicado,
  (SELECT count(*) FROM restriction_periods rp WHERE rp.ended_at IS NULL AND rp.origin = 'MIGRACION'
     AND NOT ((rp.task_id IS NOT NULL AND EXISTS (SELECT 1 FROM tasks t WHERE t.id = rp.task_id AND t.status = 'BLOQUEADA'))
           OR (rp.task_id IS NULL AND EXISTS (SELECT 1 FROM requests r WHERE r.id = rp.request_id AND r.blocked_at IS NOT NULL AND r.blocked_resolved_at IS NULL)))) AS periodos_sin_bloqueo_vigente;
SELECT count(*) FROM catalog_items WHERE catalog = 'PROJECT_NOTE_PARAM'; -- 4
```
**Rollback:** `DROP TABLE project_note_mentions, project_note_refs, project_note_revisions, project_notes, restriction_periods;` y `DELETE FROM catalog_items WHERE catalog = 'PROJECT_NOTE_PARAM';` (el código usa los mismos valores por defecto) tras revertir el código.
## Migración del envío del acta por correo

`20261129090000_reuniones_envio_acta_correo`: aditiva e idempotente. Añade a `meetings` las columnas nulas `minutes_sent_at` (`TIMESTAMP(3)`) y `minutes_sent_count` (`INTEGER`) con `ADD COLUMN IF NOT EXISTS`, sin backfill. Inserta con `ON CONFLICT ("catalog", "code") DO NOTHING` la maestra `MEETING_MAIL_PARAM`: `SUBJECT_TEMPLATE` = «Acta: {título} ({fecha})», `INTRO` = «Te compartimos el acta de la reunión.» y `MAX_RECIPIENTS` = 50. `seed.ts` crea las mismas filas en desarrollo. Verificación: `SELECT code, label FROM catalog_items WHERE catalog = 'MEETING_MAIL_PARAM' ORDER BY 1;` debe dar 3 filas. **Rollback:** `DELETE FROM catalog_items WHERE catalog = 'MEETING_MAIL_PARAM';` (el código usa los mismos valores por defecto) y `ALTER TABLE meetings DROP COLUMN minutes_sent_at, DROP COLUMN minutes_sent_count;` tras revertir el código.

## Migración del correo del acta con PDF

`20261130090000_reuniones_acta_correo_pdf`: solo datos, sin cambios de esquema. Inserta con `ON CONFLICT ("catalog", "code") DO NOTHING` el parámetro `MEETING_MAIL_PARAM.FOOTER` = «Acta completa adjunta en PDF: {archivo}» (primera línea del pie del correo; `{archivo}` es el nombre del PDF adjunto). No modifica `INTRO`: el valor por defecto nuevo («Te compartimos el acta de la reunión. El documento completo va adjunto en PDF.») solo lo usa `seed.ts` y el código cuando falta la fila; un texto ya guardado en Maestras se conserva. Verificación: `SELECT code, label FROM catalog_items WHERE catalog = 'MEETING_MAIL_PARAM' ORDER BY 1;` debe dar 4 filas. **Rollback:** `DELETE FROM catalog_items WHERE catalog = 'MEETING_MAIL_PARAM' AND code = 'FOOTER';` (el código usa el mismo valor por defecto).

## Migración de nombres de rol (oleada 5, PR C)

`20261126090000_roles_nombres_con_tildes`: solo datos, idempotente. Cambia `roles.name` de «Jefe de area» a «Jefe de área» y de «Lider de proceso» a «Líder de proceso» solo si todavía tienen el nombre anterior. No toca los códigos. Verificación: `SELECT code, name FROM roles ORDER BY code;`.
