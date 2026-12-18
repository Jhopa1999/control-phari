import { diffTaskSnapshots } from '../plan/task/task-history';

/**
 * Eventos del sistema de la línea de tiempo (BL-095, 4.2). Se derivan de la
 * auditoría existente (`audit_events`), sin tabla nueva. Funciones puras: describen
 * un evento en una frase corta en español o devuelven `null` si no aporta a la
 * bitácora (ediciones de datos, evidencias, etc.). Para la traza de una tarea se
 * reutiliza `diffTaskSnapshots` de `task-history.ts`.
 */
export type TimelineEventCategory =
  | 'SOLICITUD'
  | 'TRIAGE'
  | 'PRIORIZACION'
  | 'APROBACION'
  | 'PLAN'
  | 'BLOQUEO'
  | 'TAREA'
  | 'CIERRE'
  | 'RESTRICCION';

export interface AuditEventLike {
  id: string;
  action: string;
  objectType: string;
  objectId: string;
  before: unknown;
  after: unknown;
}

export interface DescribeContext {
  userName(id: string): string | null;
  phaseName(id: string): string | null;
}

export const REQUEST_STATE_LABELS: Record<string, string> = {
  REGISTRADA: 'Registrada',
  EN_TRIAGE: 'En triage',
  DEVUELTA: 'Devuelta',
  RECHAZADA: 'Rechazada',
  BACKLOG_PRIORIZADO: 'Backlog priorizado',
  COMPROMETIDA: 'Comprometida',
  EN_PLANIFICACION: 'En planificación',
  EN_EJECUCION: 'En ejecución',
  BLOQUEADA: 'Bloqueada',
  EN_VALIDACION: 'En validación',
  LISTA_PARA_LIBERAR: 'Lista para liberar',
  EN_ESTABILIZACION: 'En estabilización',
  OPERATIVA: 'Operativa',
  CERRADA: 'Cerrada',
  RETIRADA: 'Retirada',
};

export const TASK_STATUS_LABELS: Record<string, string> = {
  POR_HACER: 'Por hacer',
  EN_CURSO: 'En curso',
  BLOQUEADA: 'Bloqueada',
  EN_REVISION: 'En revisión',
  TERMINADA: 'Terminada',
};

type Json = Record<string, unknown>;

function asRecord(value: unknown): Json | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function stateLabel(code: string | null): string {
  return code ? (REQUEST_STATE_LABELS[code] ?? code) : 'sin estado';
}

function statusLabel(code: string | null): string {
  return code ? (TASK_STATUS_LABELS[code] ?? code) : 'sin estado';
}

function day(value: string | null): string {
  return value ? value.slice(0, 10) : 'sin fecha';
}

function withReason(text: string, reason: string | null): string {
  return reason ? `${text}: ${reason}` : `${text}.`;
}

export interface DescribedEvent {
  category: TimelineEventCategory;
  text: string;
}

/** Describe un evento de auditoría para la línea de tiempo; `null` si no se muestra. */
export function describeAuditEvent(event: AuditEventLike, ctx: DescribeContext): DescribedEvent | null {
  switch (event.objectType) {
    case 'REQUEST':
      return describeRequest(event);
    case 'TRIAGE':
      return describeTriage(event);
    case 'PRIORITY_EVALUATION':
      return describePriority(event);
    case 'APPROVAL':
      return describeApproval(event);
    case 'PLAN':
      return describePlan(event);
    case 'TASK':
      return describeTask(event, ctx);
    default:
      return null;
  }
}

function describeRequest(event: AuditEventLike): DescribedEvent | null {
  if (event.action === 'CREATE') return { category: 'SOLICITUD', text: 'Solicitud registrada.' };
  if (event.action !== 'UPDATE') return null;
  const before = asRecord(event.before);
  const after = asRecord(event.after);
  if (!before || !after) return null;

  if ('blocked' in before && 'blocked' in after && before.blocked !== after.blocked) {
    return after.blocked === true
      ? { category: 'BLOQUEO', text: withReason('Solicitud bloqueada', str(after.blockedReason)) }
      : { category: 'BLOQUEO', text: 'Solicitud desbloqueada.' };
  }
  if ('operationalState' in before && 'operationalState' in after) {
    const from = str(before.operationalState);
    const to = str(after.operationalState);
    if (from !== to) {
      if (to === 'CERRADA') return { category: 'CIERRE', text: 'Proyecto cerrado.' };
      if (from === 'CERRADA') {
        return { category: 'CIERRE', text: `Proyecto reabierto: ${stateLabel(from)} → ${stateLabel(to)}.` };
      }
      return {
        category: 'SOLICITUD',
        text: `Estado de la solicitud: ${stateLabel(from)} → ${stateLabel(to)}.`,
      };
    }
  }
  if ('governanceRoute' in before && 'governanceRoute' in after && before.governanceRoute !== after.governanceRoute) {
    return {
      category: 'SOLICITUD',
      text: `Ruta de gobierno: ${str(before.governanceRoute) ?? 'sin ruta'} → ${str(after.governanceRoute) ?? 'sin ruta'}.`,
    };
  }
  return null;
}

const TRIAGE_LABELS: Record<string, string> = {
  CONTINUAR: 'Continuar',
  DEVOLVER: 'Devolver',
  RECHAZAR: 'Rechazar',
};

function describeTriage(event: AuditEventLike): DescribedEvent | null {
  if (event.action !== 'CREATE') return null;
  const decision = str(asRecord(event.after)?.decision);
  if (!decision) return null;
  return { category: 'TRIAGE', text: `Triage: decisión «${TRIAGE_LABELS[decision] ?? decision}».` };
}

function describePriority(event: AuditEventLike): DescribedEvent | null {
  if (event.action !== 'CREATE') return null;
  const score = asRecord(event.after)?.score;
  return {
    category: 'PRIORIZACION',
    text: typeof score === 'number' ? `Priorización evaluada: puntaje ${score}.` : 'Priorización evaluada.',
  };
}

function describeApproval(event: AuditEventLike): DescribedEvent | null {
  if (event.action !== 'CREATE') return null;
  const decision = str(asRecord(event.after)?.decision);
  if (decision === 'APROBAR') return { category: 'APROBACION', text: 'Compromiso aprobado.' };
  if (decision === 'DEVOLVER') return { category: 'APROBACION', text: 'Aprobación devuelta.' };
  return null;
}

function describePlan(event: AuditEventLike): DescribedEvent | null {
  if (event.action === 'CREATE') return { category: 'PLAN', text: 'Plan creado.' };
  if (event.action !== 'UPDATE') return null;
  const before = asRecord(event.before);
  const after = asRecord(event.after);
  if (!before || !after || !('status' in before) || !('status' in after)) return null;
  const from = str(before.status);
  const to = str(after.status);
  if (from === to) return null;
  if (to === 'EN_AUTORIZACION') return { category: 'PLAN', text: 'Plan enviado a autorización.' };
  if (to === 'AUTORIZADO') return { category: 'PLAN', text: 'Plan autorizado.' };
  if (to === 'DEVUELTO') return { category: 'PLAN', text: withReason('Plan devuelto', str(after.returnReason)) };
  return null;
}

function describeTask(event: AuditEventLike, ctx: DescribeContext): DescribedEvent | null {
  if (event.action === 'CREATE') {
    const title = str(asRecord(event.after)?.title);
    return { category: 'TAREA', text: title ? `Tarea creada: ${title}.` : 'Tarea creada.' };
  }
  if (event.action === 'DELETE') {
    const title = str(asRecord(event.before)?.title);
    return { category: 'TAREA', text: title ? `Tarea eliminada: ${title}.` : 'Tarea eliminada.' };
  }
  if (event.action !== 'UPDATE') return null;
  const resolve = (field: string, value: string | null): string | null => {
    if (value === null) return null;
    if (field === 'responsibleUserId') return ctx.userName(value) ?? 'Usuario desconocido';
    if (field === 'phaseId') return ctx.phaseName(value) ?? 'Fase eliminada';
    return value;
  };
  const changes = diffTaskSnapshots(event.before, event.after, resolve);
  if (changes.length === 0) return null;
  const by = new Map(changes.map((c) => [c.field, c]));
  const parts: string[] = [];
  let category: TimelineEventCategory = 'TAREA';

  const status = by.get('status');
  if (status) {
    const from = status.from;
    const to = status.to;
    if (to === 'BLOQUEADA') {
      category = 'BLOQUEO';
      parts.push(withReason('Tarea bloqueada', by.get('blockedReason')?.to ?? null));
    } else if (from === 'BLOQUEADA') {
      category = 'BLOQUEO';
      parts.push(`Tarea desbloqueada (pasó a «${statusLabel(to)}»).`);
    } else if (to === 'EN_REVISION') {
      parts.push('Tarea enviada a revisión.');
    } else if (from === 'EN_REVISION' && to === 'TERMINADA') {
      parts.push('Tarea aprobada y terminada.');
    } else if (from === 'EN_REVISION' && to === 'EN_CURSO') {
      parts.push('Tarea devuelta a «En curso» desde revisión.');
    } else if (from === 'TERMINADA' && to === 'EN_CURSO') {
      parts.push('Tarea reabierta.');
    } else {
      parts.push(`Estado de la tarea: ${statusLabel(from)} → ${statusLabel(to)}.`);
    }
  }
  const responsible = by.get('responsible');
  if (responsible) {
    parts.push(
      `Responsable: ${responsible.from ?? 'sin responsable'} → ${responsible.to ?? 'sin responsable'}.`,
    );
  }
  const start = by.get('startDate');
  if (start) parts.push(`Fecha de inicio: ${day(start.from)} → ${day(start.to)}.`);
  const end = by.get('endDate');
  if (end) parts.push(`Fecha de fin: ${day(end.from)} → ${day(end.to)}.`);
  const accepted = by.get('accepted');
  if (accepted) parts.push(accepted.to === 'true' ? 'Tarea aceptada.' : 'Aceptación de la tarea retirada.');
  if (parts.length === 0) return null;
  return { category, text: parts.join(' ') };
}
