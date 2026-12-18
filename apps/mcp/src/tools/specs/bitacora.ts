import type { ToolSpec } from '../spec.js';

/**
 * Bitácora del proyecto (BL-095): solo lectura. Las notas las escriben personas
 * desde la web en esta fase; las operaciones de escritura están excluidas con
 * motivo en `../exclusions.ts`.
 */
export const BITACORA_SPECS: ReadonlyArray<ToolSpec> = [
  {
    name: 'project.timeline',
    operation: 'GET /requests/{id}/timeline',
    access: 'read',
    description:
      'Línea de tiempo de la bitácora de un proyecto (GET /requests/{id}/timeline): ' +
      'notas con sus respuestas, notas de otros objetos que lo citan, eventos del sistema ' +
      '(cambios de estado, plan, triage, aprobación, bloqueos, tareas) y la apertura y cierre ' +
      'de restricciones, de la más reciente a la más antigua. Filtros: include (notes,system,restrictions), ' +
      'type (COMENTARIO, DECISION, AVANCE o RESTRICCION), scope (project o project+tasks, por defecto ' +
      'project+tasks), taskId, limit y cursor (usa nextCursor para pedir más). Devuelve ' +
      'writeBlockedReason cuando el proyecto es de solo lectura. 404 si la solicitud no existe o ' +
      'está fuera del alcance del usuario.',
  },
  {
    name: 'task.timeline',
    operation: 'GET /tasks/{id}/timeline',
    access: 'read',
    description:
      'Línea de tiempo de la bitácora de una tarea (GET /tasks/{id}/timeline): sus notas, las ' +
      'notas de otros objetos que la citan por su ID visible, sus cambios de estado, responsable y ' +
      'fechas, y sus periodos de restricción. Mismos filtros de paginación que project.timeline ' +
      '(include, type, limit, cursor). 404 si la tarea no existe o está fuera del alcance.',
  },
  {
    name: 'project.restrictions',
    operation: 'GET /requests/{id}/restrictions',
    access: 'read',
    description:
      'Periodos de restricción (bloqueos) de un proyecto (GET /requests/{id}/restrictions): los ' +
      'abiertos primero, con inicio, quién bloqueó, motivo, fin, nota de cierre, duración en días y ' +
      'número de notas de seguimiento. scope=project+tasks (por defecto) incluye los de sus tareas; ' +
      'status filtra por all, open o closed. openCount cuenta los abiertos.',
  },
  {
    name: 'task.restrictions',
    operation: 'GET /tasks/{id}/restrictions',
    access: 'read',
    description:
      'Periodos de restricción (bloqueos) de una tarea (GET /tasks/{id}/restrictions): los ' +
      'abiertos primero, con duración en días, motivo, nota de cierre y notas de seguimiento. ' +
      'status filtra por all, open o closed.',
  },
  {
    name: 'project-note.revisions',
    operation: 'GET /project-notes/{id}/revisions',
    access: 'read',
    description:
      'Versiones anteriores de una nota de la bitácora que fue editada (GET /project-notes/{id}/revisions), ' +
      'la más reciente primero, con quién la editó y cuándo. Vacío si la nota fue eliminada. ' +
      '404 si la nota no existe o su proyecto está fuera del alcance.',
  },
];