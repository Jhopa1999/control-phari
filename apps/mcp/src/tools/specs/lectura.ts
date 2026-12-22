/**
 * Tools de SOLO LECTURA del resto de dominios del portal (áreas, solicitantes,
 * notificaciones, cierre, activos, documentos, capacidad, bitácora, hallazgos,
 * reuniones, compromisos, control de área y actividades recurrentes).
 *
 * Los filtros de consulta y los parámetros de ruta salen del contrato OpenAPI;
 * aquí solo se declara el nombre, la operación y la descripción.
 */
import type { ToolSpec } from '../spec.js';

function lectura(
  name: string,
  operation: string,
  description: string,
): ToolSpec {
  return { name, operation, access: 'read', description };
}

export const LECTURA_SPECS: ReadonlyArray<ToolSpec> = [
  // Ayuda del portal
  lectura(
    'help.search',
    'GET /help/search',
    'Busca en la documentación de uso del portal (pantallas, roles y permisos, flujo de trabajo) las secciones que responden una pregunta sobre cómo usarlo (GET /help/search). Úsala para dudas de uso; no devuelve datos de negocio.',
  ),

  // Áreas y solicitantes
  lectura('area.list', 'GET /areas', 'Lista las áreas de la organización (GET /areas). Cada área trae processCount ' +
      '(procesos activos) y requesterCount (solicitantes activos).'),
  lectura('area.get', 'GET /areas/{id}', 'Obtiene un área por id (GET /areas/{id}).'),
  lectura(
    'requester.list',
    'GET /requesters',
    'Lista el maestro de solicitantes (GET /requesters), con filtros opcionales.',
  ),
  lectura(
    'requester.get',
    'GET /requesters/{id}',
    'Obtiene un solicitante por id (GET /requesters/{id}).',
  ),

  // Mi trabajo y notificaciones
  lectura(
    'notification.list',
    'GET /notifications',
    'Lista las notificaciones del usuario autenticado (GET /notifications).',
  ),
  lectura(
    'my-work.get',
    'GET /my-work',
    'Obtiene el trabajo asignado al usuario autenticado: tareas con su contexto (GET /my-work). ' +
      'Cada tarea trae las predecesoras pendientes (pendingPredecessors), el motivo de bloqueo ' +
      '(blockedReason), si exige evidencia y la tiene (evidenceRequired, hasEvidence), el estado ' +
      'operativo de la solicitud y su fecha de compromiso vigente, mas los IDs ' +
      'visibles code, phaseCode y requestCode (p. ej. PRY-0012-T07).',
  ),

  lectura(
    'task.pending-review',
    'GET /tasks/pending-review',
    'Cola «Por aprobar» (GET /tasks/pending-review): tareas En revisión dentro del alcance del usuario, ' +
      'sin las propias ni las de proyectos cerrados, las que más esperan primero (máximo 100; total trae ' +
      'el conteo real). Cada una indica responsable, solicitud, fase, avance, si exige evidencia y si la ' +
      'tiene (evidenceRequired, hasEvidence), sus IDs visibles (code, phaseCode, requestCode) ' +
      'y desde cuándo espera (waitingSince; waitingSinceApproximate ' +
      'indica que es aproximado). Solo para jefe de área y líder de proceso; para aprobar o devolver usa ' +
      'task.status.update.',
  ),
  // Cierre, aprobación y prioridad
  lectura(
    'closure.pending',
    'GET /closures/pending',
    'Lista las solicitudes con cierre formal pendiente (GET /closures/pending).',
  ),
  lectura(
    'closure.get',
    'GET /requests/{id}/closure',
    'Obtiene el cierre formal de una solicitud (GET /requests/{id}/closure): fase, tareas, bloqueos que ' +
      'nombran el documento requerido que falta («Falta aprobar: Manual técnico»), la regla de ' +
      'documentación aplicada (documentationRule), el checklist de documentos requeridos con su estado ' +
      '(requirements: Pendiente, Cargado, En aprobación, Rechazado o Aprobado) y el progreso ' +
      '(requirementsProgress), más el historial de solicitudes de cierre.',
  ),
  lectura(
    'closure.requirements',
    'GET /closure/requirements',
    'Lista los documentos que exige el cierre (GET /closure/requirements): los base (Arquitectura, Acta de ' +
      'cierre, Manual técnico) y los propios de cada proceso, con sus instrucciones, si tienen archivo guía, ' +
      'su orden, si están activos y los procesos donde un base está excluido. Filtros opcionales: scope ' +
      '(BASE o PROCESO), processId y active. Solo el jefe de área los define; los demás roles los leen.',
  ),
  lectura(
    'closure.checklist',
    'GET /requests/{id}/closure/requirements',
    'Checklist de documentos de cierre de una solicitud (GET /requests/{id}/closure/requirements): los ' +
      'requisitos que le aplican (base, del proceso principal y de los participantes, menos los base ' +
      'excluidos en todos sus procesos), el documento ligado a cada uno (código, estado, tipo archivo o ' +
      'enlace, nombre y tamaño) y el progreso de aprobados. Para saber qué falta antes de solicitar el cierre.',
  ),
  lectura(
    'closure.pendingDocuments',
    'GET /closure/pending-documents',
    'Documentos de cierre pendientes en los procesos de quien consulta (GET /closure/pending-documents), la ' +
      'cola de «Mi trabajo»: proyectos en ejecución con las tareas terminadas o en curso, y por cada uno los ' +
      'requisitos que le toca cargar o corregir (Pendiente, Cargado o Rechazado, con el motivo del rechazo) ' +
      'y el progreso del proyecto. Respeta el alcance de solicitudes; el jefe de área ve todos los procesos.',
  ),
  lectura(
    'request.approval.pending',
    'GET /requests/pending-approval',
    'Lista las solicitudes pendientes de aprobación (GET /requests/pending-approval).',
  ),
  lectura(
    'request.priority.get',
    'GET /requests/{id}/priority',
    'Obtiene la evaluación de prioridad de una solicitud (GET /requests/{id}/priority).',
  ),

  // Activos
  lectura(
    'asset.list',
    'GET /assets',
    'Lista los activos (GET /assets), con filtros opcionales por proceso, solicitud y estado; ' +
      'q busca por nombre; sort (createdAt, name, status) y dir ordenan. ' +
      'Paginación opcional: page y pageSize (máximo 100); sin ellos devuelve el ' +
      'listado completo con un tope de 1000 filas. Para recorrer todo, pide ' +
      'páginas sucesivas hasta recibir menos filas que pageSize. ' +
      'Cada fila trae su código visible (code, p. ej. ACT-0007), processName, processCode, ' +
      'ownerName, requestCode, requestTitle y los recuentos requestsCount y documentsCount.',
  ),
  lectura(
    'asset.get',
    'GET /assets/{id}',
    'Obtiene un activo por id (GET /assets/{id}), con su código visible (code, ACT-0007).',
  ),
  lectura(
    'asset.requests',
    'GET /assets/{id}/requests',
    'Lista las solicitudes vinculadas a un activo (GET /assets/{id}/requests).',
  ),

  // Documentos (el contenido binario no se expone por MCP)
  lectura(
    'document.list',
    'GET /documents',
    'Lista los documentos (GET /documents), sin contenido, con filtros opcionales; q busca ' +
      'en el título o por código (DOC-0012); sort (createdAt, title, status) y dir ordenan. ' +
      'Paginación opcional: page y pageSize (máximo 100); sin ellos devuelve el ' +
      'listado completo con un tope de 1000 filas. Para recorrer todo, pide ' +
      'páginas sucesivas hasta recibir menos filas que pageSize. ' +
      'Cada fila trae su código visible (code, DOC-0012), el del activo (assetCode, ACT-0007), ' +
      'assetName, requestCode y requestTitle.',
  ),
  lectura(
    'document.pending-approval',
    'GET /documents/pending-approval',
    'Lista los documentos pendientes de aprobación (GET /documents/pending-approval).',
  ),
  lectura(
    'document.get',
    'GET /documents/{id}',
    'Obtiene los metadatos de un documento (GET /documents/{id}).',
  ),
  lectura(
    'document.versions.list',
    'GET /documents/{id}/versions',
    'Lista las versiones de un documento (GET /documents/{id}/versions).',
  ),

  // Tareas, evidencias, plan y dependencias
  lectura(
    'evidence.list',
    'GET /tasks/{taskId}/evidence',
    'Lista las evidencias de una tarea (GET /tasks/{taskId}/evidence).',
  ),
  lectura(
    'plan.guide',
    'GET /requests/{requestId}/plan/guide',
    'Obtiene la guía del plan de una solicitud (GET /requests/{requestId}/plan/guide): pendientes para enviarlo (incluido NO_COMMITMENT, falta la fecha de compromiso) y suggestedCommitmentDate, la fecha fin de la última tarea, como valor sugerido y editable.',
  ),
  lectura(
    'plan.phases.list',
    'GET /plans/{planId}/phases',
    'Lista las fases de un plan (GET /plans/{planId}/phases), cada una con su ID visible (code, p. ej. PRY-0012-F2).',
  ),
  lectura(
    'task.dependencies.list',
    'GET /tasks/{id}/dependencies',
    'Lista las dependencias de una tarea (GET /tasks/{id}/dependencies).',
  ),

  // Capacidad
  lectura(
    'capacity.summary',
    'GET /capacity/summary',
    'Obtiene el resumen de capacidad del equipo (GET /capacity/summary). Lista a todas las personas del alcance con asignación activa, también sin registros ese mes (estado SIN_DISPONIBILIDAD). planificado = horas de tareas de planes autorizados en solicitudes vivas (no eliminadas, rechazadas, retiradas ni cerradas).',
  ),
  lectura(
    'capacity.people',
    'GET /capacity/people',
    'Lista la capacidad por persona (GET /capacity/people).',
  ),
  lectura(
    'capacity.availability.list',
    'GET /capacity/availability',
    'Lista las disponibilidades registradas (GET /capacity/availability).',
  ),
  lectura(
    'capacity.assignments.list',
    'GET /capacity/assignments',
    'Lista las asignaciones de capacidad (GET /capacity/assignments).',
  ),
  lectura(
    'capacity.schedules.list',
    'GET /capacity/schedules',
    'Lista el horario de trabajo vigente hoy de cada persona del alcance y la plantilla por defecto (GET /capacity/schedules): días, entrada y salida (HH:mm), almuerzo, horas netas y total semanal. usaPlantillaPorDefecto indica que la persona no tiene horario propio. El integrante solo ve su propia fila.',
  ),
  lectura(
    'capacity.exceptions.list',
    'GET /capacity/exceptions',
    'Lista los festivos y medios días globales que solapan un rango (GET /capacity/exceptions?from=YYYY-MM-DD&to=YYYY-MM-DD). workPercent es el porcentaje de la jornada que se trabaja: 0 = festivo, 50 = medio día.',
  ),
  lectura(
    'capacity.weekly',
    'GET /capacity/weekly',
    'Matriz de capacidad semanal (GET /capacity/weekly): por persona y semana, capacidad (horario × festivos × factor de dedicación), planificado (horas restantes de tareas no terminadas de planes autorizados, repartidas por día según la jornada), utilización, estado (HOLGURA hasta el umbral de holgura, NORMAL, EN_LIMITE desde el umbral de límite hasta 100 %, SOBRECARGA sobre 100 %, SIN_CAPACIDAD si hay horas sin jornada; null si no hay ni jornada ni horas) y días sobre capacidad, más el atrasado por persona (tareas con fin anterior al lunes actual, que no suman a ninguna semana). parametros trae los umbrales vigentes. weekStart se lleva al lunes; weeks de 1 a 26; userId=me para la propia fila. El integrante solo ve su fila.',
  ),
  lectura(
    'capacity.weekly.detail',
    'GET /capacity/weekly/detail',
    'Detalle de una celda de la matriz semanal (GET /capacity/weekly/detail?userId=&weekStart=): los siete días con capacidad, planificado, si es laborable y el festivo que aplica, y las tareas con su código (PRY-0008-T07), solicitud y horasEnSemana, que suman el planificado de la celda. fueraDeHorario marca tareas con fechas en días sin jornada. userId admite me; fuera del alcance responde 404.',
  ),
  lectura(
    'capacity.data-gaps',
    'GET /capacity/data-gaps',
    'Lista las tareas de planes autorizados vivos, no terminadas, que no pesan en la capacidad (GET /capacity/data-gaps), con su código, la solicitud y los motivos: SIN_RESPONSABLE, SIN_FECHAS o SIN_HORAS (los hitos no requieren horas). Solo jefe de área y líder de proceso.',
  ),

  // Bitácora y reportes semanales
  lectura(
    'coordination.requests',
    'GET /coordination/requests',
    'Lista las solicitudes y proyectos que el usuario puede relacionar con un acta o un compromiso (GET /coordination/requests), con id, código (PRY-0012), título y si está cerrada. Filtra con q por código o título; devuelve hasta 200. Usa el id como relatedProjectRequestId al crear o editar actas y compromisos.',
  ),
  lectura(
    'worklog.people',
    'GET /coordination/people',
    'Lista las personas visibles para coordinación de bitácora (GET /coordination/people). Con processId devuelve los candidatos a responsable de una reunión de ese proceso.',
  ),
  lectura(
    'coordination.directory',
    'GET /coordination/directory',
    'Lista las personas activas de GIBO de cualquier proceso (GET /coordination/directory), con id, nombre e identificador. Úsala para elegir participantes de una reunión (participantUserIds en meeting.create o meeting.update); quien no aparezca va como participante externo (externalParticipants).',
  ),
  lectura(
    'worklog.daily.list',
    'GET /worklog/daily',
    'Lista las bitácoras diarias (GET /worklog/daily), con filtros opcionales.',
  ),
  lectura(
    'worklog.daily.summary',
    'GET /worklog/daily/summary',
    'Resume las bitácoras diarias en alcance que cumplen el filtro: totales por estado, horas, clasificación y persona (GET /worklog/daily/summary).',
  ),
  lectura(
    'worklog.daily.get',
    'GET /worklog/daily/{id}',
    'Obtiene una bitácora diaria por id (GET /worklog/daily/{id}).',
  ),
  lectura(
    'worklog.daily.suggestions',
    'GET /worklog/daily/{id}/suggestions',
    'Sugerencias de tiempo del día de un diario propio (GET /worklog/daily/{id}/suggestions): reuniones del día donde la persona participa o es responsable (horas = duración), ' +
      'actividades recurrentes que completó ese día (horas reales) y tareas con avance o cambio de estado ese día (sin horas). Incluye el total del día, la jornada configurada ' +
      'y el aviso si se supera; includeDismissed=true agrega las descartadas. Solo el autor del diario (403 si es de otra persona).',
  ),
  lectura(
    'worklog.options',
    'GET /worklog/options',
    'Lista los proyectos y tareas que el usuario puede imputar en el diario de un proceso y una fecha (GET /worklog/options): ' +
      'processId es obligatorio; date (AAAA-MM-DD) fija la ventana de gracia de los proyectos cerrados; q busca por código y título; ' +
      'includeTerminated incluye tareas terminadas; scope=all solo lo aplica el jefe de área. Es la misma regla con la que la API valida ' +
      'las actividades planificadas: integrante solo sus tareas, líder y jefe además las ajenas de su alcance, y solo proyectos ' +
      'activos de ese proceso (o cerrados dentro de la ventana de gracia). Devuelve hasta 200 proyectos y 200 tareas con banderas de truncado.',
  ),
  lectura(
    'weekly-report.list',
    'GET /weekly-reports',
    'Lista los reportes semanales (GET /weekly-reports), con filtros opcionales.',
  ),
  lectura(
    'weekly-report.get',
    'GET /weekly-reports/{id}',
    'Obtiene un reporte semanal por id (GET /weekly-reports/{id}).',
  ),
  lectura(
    'weekly-report.draft',
    'GET /weekly-reports/draft',
    'Propone un borrador del reporte semanal (GET /weekly-reports/draft) sin guardar nada: processId y weekStart (AAAA-MM-DD, cualquier día de la semana) son obligatorios. ' +
      'Arma resultados (actividades de los diarios de la persona agrupadas por solicitud, con horas), bloqueos (actividades bloqueadas y novedades abiertas del proceso) y ' +
      'compromisos abiertos de la persona que vencen la semana siguiente; propuestas y decisiones quedan vacías. Incluye sources con los diarios y actividades usados. ' +
      'La persona debe pertenecer al proceso y la semana no puede ser futura.',
  ),

  // Reuniones y compromisos
  lectura(
    'meeting.list',
    'GET /meetings',
    'Lista las reuniones (GET /meetings), con filtros opcionales: processId, state, open (true solo actas abiertas), requestId (las de un proyecto) y q (busca en el título, el responsable y el código o título de la solicitud relacionada). Paginación opcional: page y pageSize (máximo 100); sin ellos devuelve hasta 1000 filas, la más reciente primero (dir ordena por fecha). Incluye los participantes con nombre, viewerCanEdit (si quien consulta puede editar el acta) y relatedRequestCode y relatedRequestTitle (la solicitud relacionada, si puedes leerla).',
  ),
  lectura(
    'meeting.get',
    'GET /meetings/{id}',
    'Obtiene una reunión por id (GET /meetings/{id}), con participantes (id y nombre), viewerCanEdit y el último envío del acta por correo (minutesSentAt, minutesSentCount).',
  ),
  lectura(
    'meeting.minutes-mail',
    'GET /meetings/{id}/minutes-mail',
    'Vista previa del envío del acta por correo (GET /meetings/{id}/minutes-mail): enabled (si el correo está configurado), asunto, destinatarios por defecto con su correo, omitidos con su motivo (inactivo o sin correo válido), maxRecipients y último envío (lastSentAt, lastSentCount). Solo quien puede editar el acta (403) y con el acta cerrada (409). No envía nada.',
  ),
  lectura(
    'commitment.list',
    'GET /commitments',
    'Lista los compromisos (GET /commitments), con filtros opcionales: state, view (ABIERTOS, VENCIDOS o TERMINADOS), processId, assignedUserId, personId (asignado o responsable), meetingId o withoutMeeting (sin acta), requestId (los de un proyecto) y q (busca en el título, el resultado esperado, el título del acta y el código o título de la solicitud relacionada). Paginación opcional: page y pageSize (máximo 100); sin ellos devuelve hasta 1000 filas, el vencimiento más próximo primero (dir ordena por vencimiento). Cada compromiso trae blockers (motivo del bloqueo), relatedRequestCode y relatedRequestTitle.',
  ),
  lectura(
    'commitment.my-work',
    'GET /commitments/my-work',
    'Todos los compromisos abiertos del usuario (asignado, o responsable si no hay asignado), ordenados por vencimiento y con semáforo (vencido, vence hoy, próximo hasta 7 días, a tiempo), hasta 200 filas; `total` y los contadores de vencidos, de hoy y posteriores son exactos y `truncated` indica si hay más filas. Si solo necesitas un resumen, usa `total` y los contadores sin recorrer las filas (GET /commitments/my-work).',
  ),
  lectura(
    'meeting.commitments-open',
    'GET /meetings/commitments-open',
    'Compromisos abiertos de las reuniones donde el usuario es responsable, con semáforo de vencimiento (VENCIDO, VENCE_HOY, PROXIMO, A_TIEMPO) y contadores (GET /meetings/commitments-open). Filtros: assignedUserId, dueStatus, meetingId, processId.',
  ),
  lectura(
    'commitment.get',
    'GET /commitments/{id}',
    'Obtiene un compromiso por id (GET /commitments/{id}).',
  ),

  // Gobierno: validaciones
  lectura(
    'validation.list',
    'GET /requests/{id}/validations',
    'Lista las validaciones de gobierno de una solicitud (GET /requests/{id}/validations).',
  ),

  // Control de área
  lectura(
    'area-control.indicators',
    'GET /area-control/indicators',
    'Obtiene los indicadores de control del área (GET /area-control/indicators).',
  ),
  lectura(
    'area-control.demand-summary',
    'GET /area-control/demand-summary',
    'Obtiene el resumen de demanda del área, un corte a hoy del alcance completo (GET /area-control/demand-summary). El periodo from/to no filtra; para series por periodo usa area-control.indicators.',
  ),
  lectura(
    'area-control.attention',
    'GET /area-control/attention',
    'Lista lo que requiere atención en el área (GET /area-control/attention).',
  ),

  // Actividades recurrentes
  lectura(
    'recurring.occurrences.board',
    'GET /recurring-activities/occurrences/board',
    'Tablero de "Qué me toca" del usuario: semana en curso y sus ocurrencias agrupadas en vencidas, esta semana, próximas y completadas (GET /recurring-activities/occurrences/board).',
  ),
  lectura(
    'recurring.occurrences.calendar',
    'GET /recurring-activities/occurrences/calendar',
    'Ocurrencias de actividades recurrentes en un rango de fechas de hasta 62 días, para vista de calendario (GET /recurring-activities/occurrences/calendar).',
  ),
  lectura(
    'recurring.occurrences.my-work',
    'GET /recurring-activities/occurrences/my-work',
    'Ocurrencias recurrentes del usuario que ya se pueden trabajar: ventana abierta, vencen hoy, en curso o vencidas (GET /recurring-activities/occurrences/my-work).',
  ),
  lectura(
    'recurring.occurrences.evidence.list',
    'GET /recurring-activities/occurrences/{id}/evidence',
    'Lista los adjuntos (metadatos) de una ocurrencia de actividad recurrente (GET /recurring-activities/occurrences/{id}/evidence).',
  ),
  lectura(
    'recurring.preview',
    'GET /recurring-activities/preview',
    'Vista previa de las 3 próximas fechas de una recurrencia y el día en que se habilita cada una (GET /recurring-activities/preview). Solo jefe de área o admin.',
  ),
  lectura(
    'recurring.occurrences.list',
    'GET /recurring-activities/occurrences',
    'Lista las ocurrencias de actividades recurrentes (GET /recurring-activities/occurrences).',
  ),
  lectura(
    'recurring.occurrences.get',
    'GET /recurring-activities/occurrences/{id}',
    'Obtiene una ocurrencia de actividad recurrente (GET /recurring-activities/occurrences/{id}).',
  ),
  lectura(
    'recurring.list',
    'GET /recurring-activities',
    'Lista las actividades recurrentes (GET /recurring-activities).',
  ),
  lectura(
    'recurring.compliance',
    'GET /recurring-activities/compliance',
    'Obtiene el cumplimiento de actividades recurrentes (GET /recurring-activities/compliance).',
  ),
  lectura(
    'recurring.get',
    'GET /recurring-activities/{id}',
    'Obtiene una actividad recurrente por id (GET /recurring-activities/{id}).',
  ),
];
