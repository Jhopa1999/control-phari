/**
 * EXCLUSIONES del catálogo del MCP: operaciones del contrato OpenAPI que NO se
 * exponen como tool, cada una con su motivo. El test de cobertura
 * (__tests__/coverage.test.ts) exige que toda operación del contrato tenga una
 * tool O una entrada aquí, y que no haya entradas obsoletas.
 *
 * Dos tipos:
 * - `permanente`: decisión de diseño estable (auth, administración, binarios...).
 * - `pendiente`: la operación debería exponerse y aún no se ha hecho. Su motivo
 *   empieza por «PENDIENTE». Están acotadas por MAX_PENDIENTES (ratchet): el
 *   tope solo puede BAJAR. Al exponer una operación hay que quitar su entrada y
 *   bajar el tope; subirlo requiere justificación explícita en el PR.
 */

/** Tipo de exclusión. */
export type ExclusionKind = 'permanente' | 'pendiente';

/** Una operación del contrato que el MCP no expone, con su motivo. */
export interface Exclusion {
  /** Operación del contrato: `'METHOD /path'`. */
  readonly operation: string;
  readonly kind: ExclusionKind;
  /** Motivo en español; las pendientes empiezan por «PENDIENTE». */
  readonly reason: string;
}

/**
 * Tope (ratchet) de exclusiones PENDIENTES. Las lecturas ya están expuestas
 * (BL-032 F1 entrega 3); quedan 46 pendientes, todas de escritura. Solo puede
 * BAJAR; el objetivo final es 0.
 */
export const MAX_PENDIENTES = 46;

function permanente(
  reason: string,
  operations: ReadonlyArray<string>,
): Exclusion[] {
  return operations.map((operation) => ({
    operation,
    kind: 'permanente',
    reason,
  }));
}

function pendiente(
  reason: string,
  operations: ReadonlyArray<string>,
): Exclusion[] {
  return operations.map((operation) => ({
    operation,
    kind: 'pendiente',
    reason: `PENDIENTE: ${reason}`,
  }));
}

export const EXCLUSIONS: ReadonlyArray<Exclusion> = [
  // ---------------------------------------------------------------- permanentes
  ...permanente(
    'Sondeo de disponibilidad para la infraestructura (balanceador/Docker); no es una capacidad de negocio. health.check cubre GET /health.',
    [
      'GET /health/ready',
    ],
  ),
  ...permanente(
    'Autenticación: el MCP no gestiona credenciales ni recuperación de contraseña; la identidad se configura por entorno (stdio) o por Bearer (HTTP).',
    [
      'POST /auth/login',
      'POST /auth/logout',
      'POST /auth/forgot-password',
      'POST /auth/reset-password',
      'POST /auth/change-password',
      'GET /auth/password-policy',
    ],
  ),
  ...permanente(
    'La gestión de tokens de acceso es una acción personal de la cuenta y un token no puede crear ni revocar tokens; se hace solo desde el perfil de la web.',
    [
      'GET /me/access-tokens',
      'POST /me/access-tokens',
      'POST /me/access-tokens/{id}/revoke',
    ],
  ),
  ...permanente(
    'Administración de credenciales; no se expone a agentes.',
    [
      'GET /admin/access-tokens',
      'POST /admin/access-tokens/{id}/revoke',
      'GET /admin/access-tokens/settings',
      'PUT /admin/access-tokens/settings',
    ],
  ),
  ...permanente(
    'Acción masiva de seguridad sobre las credenciales de otras personas (exigir el cambio de contraseña): la ejecuta el jefe de área desde la web, no un agente.',
    [
      'POST /users/force-password-change',
    ],
  ),
  ...permanente(
    'Administración de la plataforma (SMTP, banderas de administrador, configuración de IA): no se delega a un agente.',
    [
      'GET /admin/smtp-config',
      'PATCH /admin/smtp-config',
      'POST /admin/smtp-config/test',
      'GET /admin/users',
      'PATCH /admin/users/{id}/admin-flag',
      'GET /admin/ai/usage',
      'GET /admin/ai/models',
      'POST /admin/ai/models',
      'PATCH /admin/ai/models/{modelId}',
      'GET /admin/ai/config',
      'PATCH /admin/ai/config',
      'GET /admin/ai/agents/{code}',
      'PATCH /admin/ai/agents/{code}',
      'POST /admin/ai/agents/{code}/test',
    ],
  ),
  ...permanente(
    'Descarga binaria (Excel, PDF del acta, contenido de documento o evidencia): una tool MCP devuelve texto JSON, no archivos. El contenido del acta ya lo da meeting.get.',
    [
      'GET /documents/{id}/versions/{versionId}/content',
      'GET /documents/{id}/versions/{versionId}/download',
      'GET /closure/requirements/{id}/guide',
      'GET /documents/{id}/content',
      'GET /requests/{requestId}/plan/export-excel',
      'GET /meetings/{id}/minutes.pdf',
      'GET /requests/{requestId}/plan/template-excel',
      'GET /tasks/{taskId}/evidence/{evidenceId}/download',
      'GET /recurring-activities/occurrences/{id}/evidence/{evidenceId}/download',
    ],
  ),
  ...permanente(
    'Mensajería entre personas (chat de GIBO, BL-091); se usa desde la web en esta fase. Las conversaciones son privadas de sus miembros y un agente no debe leerlas ni escribir en ellas.',
    [
      'GET /chat/conversations',
      'GET /chat/unread',
      'POST /chat/direct',
      'POST /chat/conversations',
      'GET /chat/conversations/{id}',
      'PATCH /chat/conversations/{id}',
      'POST /chat/conversations/{id}/members',
      'DELETE /chat/conversations/{id}/members/{userId}',
      'POST /chat/conversations/{id}/join',
      'GET /chat/channels',
      'GET /chat/conversations/{id}/messages',
      'POST /chat/conversations/{id}/messages',
      'POST /chat/conversations/{id}/read',
      'PATCH /chat/messages/{id}',
      'DELETE /chat/messages/{id}',
      'GET /chat/people',
    ],
  ),
  ...permanente(
    'Flujo en tiempo real (text/event-stream) del chat: una tool MCP devuelve una respuesta JSON, no un flujo abierto. Mensajería entre personas; se usa desde la web en esta fase.',
    [
      'GET /chat/stream',
    ],
  ),
  ...permanente(
    'Bitácora del proyecto (BL-095): bitácora escrita por personas desde la web en esta fase. Las notas se escriben, editan y eliminan desde la ficha; un agente solo las lee con project.timeline, task.timeline, project.restrictions, task.restrictions y project-note.revisions.',
    [
      'POST /requests/{id}/notes',
      'POST /tasks/{id}/notes',
      'PATCH /project-notes/{id}',
      'DELETE /project-notes/{id}',
    ],
  ),
  ...permanente(
    'Subida multipart/form-data de un archivo: una tool MCP no transporta binarios.',
    [
      'POST /documents/upload',
      'POST /documents/{id}/versions/upload',
      'POST /closure/requirements/{id}/guide',
      'POST /tasks/{taskId}/evidence',
      'POST /recurring-activities/occurrences/{id}/evidence',
    ],
  ),
  ...permanente(
    'Definir qué documentos exige el cierre (BL-099) es decisión exclusiva del jefe de área y se hace desde Administración en la web: un agente solo lee la configuración con closure.requirements y el checklist de un proyecto con closure.checklist. Quitar el archivo guía acompaña a la subida multipart, que no se expone.',
    [
      'POST /closure/requirements',
      'PATCH /closure/requirements/{id}',
      'PUT /closure/requirements/{id}/exclusions',
      'DELETE /closure/requirements/{id}/guide',
    ],
  ),
  ...permanente(
    'Quitar un adjunto de una actividad recurrente acompaña a la subida multipart (que no se expone): el agente no gestiona archivos que no puede subir.',
    [
      'DELETE /recurring-activities/occurrences/{id}/evidence/{evidenceId}',
    ],
  ),
  ...permanente(
    'El asistente de IA del portal es un CLIENTE del MCP: no se expone a sí mismo como tool (evita recursión) y su chat es un flujo de eventos (SSE), no una respuesta JSON.',
    [
      'GET /assistant/status',
      'POST /assistant/chat',
      'GET /assistant/conversations',
      'GET /assistant/conversations/{id}',
      'DELETE /assistant/conversations/{id}',
      'POST /assistant/attachments',
      'PATCH /assistant/attachments/{id}',
      'DELETE /assistant/attachments/{id}',
      'POST /assistant/proposals/{id}/confirm',
      'POST /assistant/proposals/{id}/discard',
    ],
  ),
  ...permanente(
    'Revisión de bitácoras y reportes semanales: revisar o devolver es una decisión del jefe de área o del líder (como una aprobación) y retirar un envío es del propio autor; no se delegan a un agente.',
    [
      'POST /worklog/daily/{id}/recall',
      'POST /worklog/daily/{id}/review',
      'POST /worklog/daily/{id}/return',
      'POST /weekly-reports/{id}/review',
      'POST /weekly-reports/{id}/return',
    ],
  ),
  ...permanente(
    'Mantenimiento de la plataforma (solo ADMIN): disparar a mano la generación de ocurrencias recurrentes es tarea del cron diario; no se delega a un agente.',
    [
      'POST /recurring-activities/run-generation',
    ],
  ),
  ...permanente(
    'La sugerencia de IA se orquesta desde el asistente del portal y consume el LLM configurado; el MCP no encadena agentes entre sí.',
    [
      'POST /requests/{id}/ai/triage-suggestion',
    ],
  ),
  ...permanente(
    'Asistencia de interfaz del formulario del acta: estructura el texto que la persona pega y propone compromisos que ella revisa. Consume el modelo del agente ACTAS y no persiste nada; el asistente del portal ya redacta actas y compromisos con las tools de reuniones y compromisos, y sus escrituras pasan por propuesta con confirmación.',
    [
      'POST /meetings/ai/structure',
      'GET /meetings/ai/availability',
    ],
  ),
  ...permanente(
    'Horarios de trabajo, plantilla por defecto y festivos: se gestiona desde la web en esta fase. Se revisa cuando exista el flujo de propuestas confirmadas del asistente.',
    [
      'PUT /capacity/schedules/{userId}',
      'POST /capacity/exceptions',
      'PATCH /capacity/exceptions/{id}',
      'DELETE /capacity/exceptions/{id}',
    ],
  ),

  // ------------------------------------------ pendientes: escritura (posterior)
  ...pendiente(
    'escritura · areas',
    [
      'POST /areas',
      'PATCH /areas/{id}',
    ],
  ),
  ...pendiente(
    'escritura · requesters',
    [
      'POST /requesters',
      'PATCH /requesters/{id}',
    ],
  ),
  ...pendiente(
    'escritura · notifications',
    [
      'POST /notifications/read-all',
      'POST /notifications/{id}/read',
    ],
  ),
  ...pendiente(
    'escritura · closure',
    [
      'POST /requests/{id}/closure',
      'POST /requests/{id}/closure/decision',
      'POST /requests/{id}/reopen',
    ],
  ),
  ...pendiente(
    'escritura · requests',
    [
      'DELETE /requests/{id}',
    ],
  ),
  ...pendiente(
    'escritura · triage',
    [
      'POST /requests/{id}/asset',
    ],
  ),
  ...pendiente(
    'escritura · assets',
    [
      'POST /assets/{id}/status',
    ],
  ),
  ...pendiente(
    'escritura · documents',
    [
      'POST /documents/{id}/submit-approval',
      'POST /documents/{id}/review',
      'POST /documents/{id}/status',
    ],
  ),
  ...pendiente(
    'escritura · users',
    [
      'POST /users/{id}/invite',
    ],
  ),
  ...pendiente(
    'escritura · tasks',
    [
      'DELETE /tasks/{id}',
      'DELETE /tasks/{taskId}/evidence/{evidenceId}',
    ],
  ),
  ...pendiente(
    'escritura · plan',
    [
      'POST /requests/{requestId}/plan/import-excel',
    ],
  ),
  ...pendiente(
    'escritura · plan-phases',
    [
      'DELETE /plans/{planId}/phases/{phaseId}',
    ],
  ),
  ...pendiente(
    'escritura · task-dependencies',
    [
      'DELETE /tasks/{id}/dependencies/{predecessorTaskId}',
    ],
  ),
  ...pendiente(
    'escritura · capacity',
    [
      'POST /capacity/availability',
      'PATCH /capacity/availability/{id}',
      'POST /capacity/assignments',
      'PATCH /capacity/assignments/{id}',
      'DELETE /capacity/assignments/{id}',
    ],
  ),
  ...pendiente(
    'escritura · worklog',
    [
      'POST /worklog/daily',
      'PATCH /worklog/daily/{id}',
      'DELETE /worklog/daily/{id}',
      'POST /worklog/daily/{id}/submit',
      'POST /worklog/daily/{id}/activities',
      'PATCH /worklog/activities/{id}',
      'DELETE /worklog/activities/{id}',
      'POST /weekly-reports',
      'PATCH /weekly-reports/{id}',
      'POST /weekly-reports/{id}/submit',
    ],
  ),
  ...pendiente(
    'escritura · meetings',
    [
      'DELETE /meetings/{id}',
    ],
  ),
  ...pendiente(
    'escritura · commitments',
    [
      'DELETE /commitments/{id}',
    ],
  ),
  ...pendiente(
    'escritura · governance-gates',
    [
      'POST /requests/{id}/gates/{gateCode}/pending-items',
      'PATCH /requests/{id}/gates/{gateCode}/pending-items/{itemId}',
      'POST /requests/{id}/gates/{gateCode}/waive',
      'POST /requests/{id}/block',
      'POST /requests/{id}/unblock',
      'PUT /requests/{id}/governance-route',
    ],
  ),
  ...pendiente(
    'escritura · governance-validations',
    [
      'POST /requests/{id}/validations',
      'PATCH /requests/{id}/validations/{validationId}/resolve-blocking',
    ],
  ),
];
