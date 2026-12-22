/**
 * Tools de ESCRITURA que el asistente puede proponer: coordinación (hallazgos,
 * reuniones y compromisos), planes, fases, dependencias, activos y documentos.
 * Crean, editan o cambian de estado lo no decisorio. Quedan fuera el borrado,
 * el cambio de estado de activos y documentos, y la aprobación. El backend valida los datos y los permisos; aquí
 * solo se declara el nombre, la operación y la descripción.
 */
import type { ToolSpec } from '../spec.js';

function escritura(
  name: string,
  operation: string,
  description: string,
): ToolSpec {
  return { name, operation, access: 'write', description };
}

export const ESCRITURA_SPECS: ReadonlyArray<ToolSpec> = [
  // Hallazgos


  // Bitácora: sugerencias del día (solo el autor y solo en borrador)
  escritura(
    'worklog.daily.suggestions.accept',
    'POST /worklog/daily/{id}/suggestions/accept',
    'Acepta sugerencias del día de un diario propio en borrador (POST /worklog/daily/{id}/suggestions/accept): crea cada actividad con su categoría (Reunión, Actividad recurrente o Trabajo planificado) ' +
      'y su vínculo de origen. items[].key viene de worklog.daily.suggestions; hours (pasos de 0,25) es obligatorio cuando la sugerencia no trae horas. Devuelve aceptadas y fallidas por ítem.',
  ),
  escritura(
    'worklog.daily.suggestions.dismiss',
    'POST /worklog/daily/{id}/suggestions/dismiss',
    'Descarta sugerencias del día de un diario propio en borrador para que no reaparezcan en ningún diario de la persona (POST /worklog/daily/{id}/suggestions/dismiss). Reversible e idempotente.',
  ),
  escritura(
    'worklog.daily.suggestions.restore',
    'POST /worklog/daily/{id}/suggestions/restore',
    'Restaura sugerencias descartadas de un diario propio en borrador (POST /worklog/daily/{id}/suggestions/restore). Idempotente.',
  ),

  // Reuniones
  escritura(
    'meeting.create',
    'POST /meetings',
    'Registra una reunión (POST /meetings), con duración opcional en minutos (durationMinutes, múltiplo de 15). El cuerpo debe cumplir el DTO de creación; el backend valida los datos. El processId debe ser uno de tus procesos (403 si no perteneces a él; 400 si el jefe de área indica un proceso inexistente). Si no indicas responsibleUserId, el responsable es quien crea el acta (cuando pertenece al proceso; si no, queda sin responsable). Los participantes (participantUserIds) pueden ser personas activas de GIBO de cualquier proceso (búscalas con coordination.directory; 400 si alguna no existe o está inactiva); cada uno recibe un aviso con el enlace al acta y solo ve esa reunión y los compromisos que se le asignen. Quien no tiene usuario en GIBO va en externalParticipants (solo nombres, máximo 30 de 120 caracteres; sin aviso ni acceso).',
  ),
  escritura(
    'meeting.update',
    'PATCH /meetings/{id}',
    'Actualiza los datos de una reunión (PATCH /meetings/{id}), incluida la duración en minutos (durationMinutes, múltiplo de 15; obligatoria para cerrar el acta). Sobre un acta cerrada solo se admite completar la duración. Solo el responsable, el líder del proceso o el jefe de área editan el acta (403 para otros participantes); los participantes nuevos pueden ser personas activas de cualquier proceso y reciben un aviso. externalParticipants reemplaza la lista de participantes externos (solo nombres). El backend valida los datos.',
  ),

  escritura(
    'meeting.close',
    'POST /meetings/{id}/close',
    'Cierra el acta de una reunión (POST /meetings/{id}/close): pasa a COMPLETADO y queda de solo lectura. Solo el responsable, el líder del proceso o el jefe de área (403 a los demás). Responde 400 si falta la duración (durationMinutes) y 409 si el acta ya está cerrada o si no tiene decisiones ni compromisos. No lleva cuerpo. Es reversible con meeting.reopen.',
  ),
  escritura(
    'meeting.reopen',
    'POST /meetings/{id}/reopen',
    'Reabre un acta cerrada (POST /meetings/{id}/reopen): vuelve a BORRADOR y se puede editar. Solo el líder del proceso o el jefe de área (403 a los demás); 409 si el acta no está cerrada. No lleva cuerpo.',
  ),
  escritura(
    'meeting.send-minutes',
    'POST /meetings/{id}/send-minutes',
    'Envía por correo el acta CERRADA de una reunión (POST /meetings/{id}/send-minutes): un correo por destinatario con el acta en el cuerpo. Solo el responsable, el líder del proceso o el jefe de área (403 a los demás); 409 si el acta está abierta o si el correo (SMTP) no está configurado. Sin cuerpo va a los destinatarios por defecto (participantes activos con correo, responsable y quien envía); recipientUserIds elige entre ellos y externalEmails agrega correos solo para este envío (no se guardan). 400 si un correo no es válido, si no hay destinatarios o si se supera el máximo por envío. Antes de enviar, confirma con el usuario los destinatarios que devuelve meeting.minutes-mail y avisa si ya se envió (lastSentAt). Devuelve enviados, fallidos y omitidos.',
  ),
  // Compromisos
  escritura(
    'commitment.create',
    'POST /commitments',
    'Registra un compromiso (POST /commitments). El cuerpo debe cumplir el DTO de creación; el backend valida los datos. El processId debe ser uno de tus procesos (403 si no perteneces a él; 400 si el jefe de área indica un proceso inexistente). Con sourceMeetingId solo el responsable del acta, el líder del proceso o el jefe pueden agregar compromisos (403 a los demás participantes).',
  ),
  escritura(
    'commitment.update',
    'PATCH /commitments/{id}',
    'Actualiza los datos de un compromiso (PATCH /commitments/{id}). El backend valida los datos. Si el compromiso nace de un acta, solo el responsable del acta, el líder del proceso o el jefe cambian sus datos (403 a los demás); el asignado puede registrar result y blockers. En un compromiso ya BLOQUEADO, blockers no puede quedar vacío (400); para bloquear usa commitment.transition con blockedReason.',
  ),
  escritura(
    'commitment.transition',
    'POST /commitments/{id}/transition',
    'Cambia el estado de un compromiso (POST /commitments/{id}/transition). El backend valida la transición. Al pasar a BLOQUEADO blockedReason es OBLIGATORIO (texto no vacío, hasta 500 caracteres): sin él se responde 400; se guarda en los bloqueos del compromiso y lo ve el equipo. Con otro estado destino, enviar blockedReason también responde 400.',
  ),

  // Planes, fases y dependencias
  escritura(
    'plan.update',
    'PATCH /requests/{requestId}/plan',
    'Edita los datos del plan de una solicitud (PATCH /requests/{requestId}/plan). No cambia el estado del plan; el backend valida los datos (400 si el fin del periodo es anterior al inicio; commitmentDate es obligatoria para enviar). Responde 409 si el plan está en autorización o autorizado (solo se edita en borrador o devuelto).',
  ),
  escritura(
    'phase.create',
    'POST /plans/{planId}/phases',
    'Crea una fase en un plan (POST /plans/{planId}/phases). Sin order, se agrega al final; el backend valida los datos. Responde 409 si el plan está en autorización o autorizado.',
  ),
  escritura(
    'phase.update',
    'PATCH /plans/{planId}/phases/{phaseId}',
    'Edita nombre, fechas o entregable de una fase (PATCH /plans/{planId}/phases/{phaseId}). El backend valida los datos. Con el plan en autorización responde 409; con el plan autorizado solo admite cambiar las fechas de la fase.',
  ),
  escritura(
    'phase.reorder',
    'PATCH /plans/{planId}/phases/reorder',
    'Reordena las fases de un plan (PATCH /plans/{planId}/phases/reorder). El backend protege la fase inicial con tareas y responde 409 si el plan está en autorización o autorizado.',
  ),
  escritura(
    'task.dependency.add',
    'POST /tasks/{id}/dependencies',
    'Añade una tarea predecesora a una tarea (POST /tasks/{id}/dependencies). El backend valida que no sea la misma tarea, que sea del mismo plan y que no cree ciclos ni duplicados. Responde 409 si el plan está en autorización o autorizado.',
  ),

  // Activos y documentos (en borrador)
  escritura(
    'asset.create',
    'POST /assets',
    'Crea un activo; nace en BORRADOR (POST /assets). Solo el jefe de área; el backend valida los datos.',
  ),
  escritura(
    'asset.update',
    'PATCH /assets/{id}',
    'Edita los atributos de un activo, no su estado (PATCH /assets/{id}). Solo el jefe de área.',
  ),
  escritura(
    'document.create',
    'POST /documents',
    'Crea un documento con su versión 1 en Markdown, o con un enlace externo (kind ENLACE y linkUrl) (POST /documents). Con requirementId cubre un documento requerido para el cierre del proyecto: exige requestId, que el requisito aplique al proyecto, un enlace (no Markdown) y que no haya otro documento activo para ese requisito (409). Los archivos no se suben por MCP. El backend valida los datos y el alcance: lo cargan el jefe y el líder de cualquier proceso autorizado del activo (dueño o visibilidad); el integrante autorizado solo si el activo está en Borrador. La categoría, si se envía, debe existir y estar activa en la maestra DOC_CATEGORY (400 si no).',
  ),
  escritura(
    'document.update',
    'PATCH /documents/{id}',
    'Edita los metadatos de un documento: título y categoría, no el estado ni el contenido (PATCH /documents/{id}). Una categoría nueva debe existir y estar activa en la maestra DOC_CATEGORY (400 si no).',
  ),
  escritura(
    'document.version.create',
    'POST /documents/{id}/versions',
    'Crea una nueva versión del documento con contenido Markdown o con un enlace externo (kind ENLACE y linkUrl) (POST /documents/{id}/versions). En un documento requerido para el cierre solo admite enlaces. Editar el contenido siempre genera una versión nueva. Si el documento está Vigente, vuelve a Borrador y necesita aprobación para volver a ser vigente (en cualquier categoría). Versiona el jefe o el líder de cualquier proceso autorizado del activo.',
  ),

  // Actividades recurrentes
  escritura(
    'recurring.occurrence.start',
    'POST /recurring-activities/occurrences/{id}/start',
    'Toma una ocurrencia de actividad recurrente: pasa a EN_CURSO y registra quién y cuándo (POST /recurring-activities/occurrences/{id}/start). El backend rechaza (409) si su ventana aún no abre o si ya está vencida.',
  ),
  escritura(
    'recurring.occurrence.complete',
    'POST /recurring-activities/occurrences/{id}/complete',
    'Completa una ocurrencia indicando qué se realizó (comment) y las horas reales (actualHours) (POST /recurring-activities/occurrences/{id}/complete). El backend valida la ventana y, si la actividad lo exige, que haya adjuntos.',
  ),
  escritura(
    'recurring.create',
    'POST /recurring-activities',
    'Crea una definición de actividad recurrente con su cadencia, responsable y esfuerzo estimado en horas (POST /recurring-activities). Solo jefe de área o admin; el backend valida los datos y genera las ocurrencias.',
  ),
  escritura(
    'recurring.update',
    'PATCH /recurring-activities/{id}',
    'Edita una definición de actividad recurrente (PATCH /recurring-activities/{id}). Si cambian las fechas o la cadencia, el backend cancela las ocurrencias futuras no tomadas que ya no corresponden y genera las nuevas.',
  ),
  {
    name: 'recurring.pause',
    operation: 'DELETE /recurring-activities/{id}',
    access: 'destructive',
    description:
      'Pausa una definición de actividad recurrente (DELETE /recurring-activities/{id}): no borra la definición ni su historial, pero cancela sus ocurrencias futuras pendientes.',
  },
  escritura(
    'recurring.resume',
    'POST /recurring-activities/{id}/resume',
    'Reanuda una definición pausada y regenera sus ocurrencias futuras (POST /recurring-activities/{id}/resume). Idempotente si ya estaba activa.',
  ),
];
