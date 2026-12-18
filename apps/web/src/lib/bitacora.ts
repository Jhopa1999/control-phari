import type { components } from '@plantilla-portales/api-client';
import { api } from './api-client';
import { ApiError, apiErrorFrom, toApiError } from './api-error';

/**
 * Capa de consumo de la bitácora del proyecto (BL-095). Solo cliente tipado del
 * contrato OpenAPI: los tipos salen del esquema generado, sin copias. Las reglas
 * (quién edita, quién borra, solo lectura) las entrega la API en cada respuesta.
 */
export type ProjectNote = components['schemas']['ProjectNoteDto'];
export type ProjectNoteType = ProjectNote['type'];
export type ProjectNotePerson = components['schemas']['ProjectNotePersonDto'];
export type ProjectNoteRevision = components['schemas']['ProjectNoteRevisionDto'];
export type TimelineItem = components['schemas']['TimelineItemDto'];
export type TimelineEvent = components['schemas']['TimelineEventDto'];
export type TimelinePage = components['schemas']['TimelinePageDto'];
export type RestrictionPeriod = components['schemas']['RestrictionPeriodDto'];
export type RestrictionList = components['schemas']['RestrictionListDto'];
export type CreateProjectNote = components['schemas']['CreateProjectNoteDto'];
export type CreateTaskNote = components['schemas']['CreateTaskNoteDto'];

export { ApiError };

/** Qué mostrar en la línea de tiempo (parámetro `include`). */
export type TimelineInclude = 'notes' | 'system' | 'restrictions';
export type TimelineScope = 'project' | 'project+tasks';

export interface TimelineQuery {
  include?: TimelineInclude[];
  type?: ProjectNoteType;
  scope?: TimelineScope;
  taskId?: string;
  cursor?: string;
  limit?: number;
}

/** Objeto cuya bitácora se muestra. */
export type BitacoraTarget = { kind: 'request'; id: string } | { kind: 'task'; id: string };

/** Ejecuta una llamada del cliente tipado y normaliza el error a `ApiError`. */
async function call<T>(
  run: () => Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  try {
    const { data, error, response } = await run();
    if (error !== undefined || data === undefined) {
      throw apiErrorFrom(response.status, error);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw toApiError(undefined);
  }
}

function timelineParams(query: TimelineQuery): {
  include?: string;
  type?: ProjectNoteType;
  scope?: TimelineScope;
  taskId?: string;
  cursor?: string;
  limit?: number;
} {
  const { include, ...rest } = query;
  return {
    ...rest,
    ...(include && include.length > 0 ? { include: include.join(',') } : {}),
  };
}

export function getTimeline(target: BitacoraTarget, query: TimelineQuery = {}): Promise<TimelinePage> {
  if (target.kind === 'request') {
    const params = timelineParams(query);
    return call(() =>
      api.GET('/requests/{id}/timeline', { params: { path: { id: target.id }, query: params } }),
    );
  }
  // La tarea no tiene alcance ni filtro por tarea.
  const taskQuery = timelineParams({
    include: query.include,
    type: query.type,
    cursor: query.cursor,
    limit: query.limit,
  });
  return call(() =>
    api.GET('/tasks/{id}/timeline', { params: { path: { id: target.id }, query: taskQuery } }),
  );
}

export function getRestrictions(
  target: BitacoraTarget,
  query: { scope?: TimelineScope; status?: 'all' | 'open' | 'closed' } = {},
): Promise<RestrictionList> {
  if (target.kind === 'request') {
    return call(() =>
      api.GET('/requests/{id}/restrictions', { params: { path: { id: target.id }, query } }),
    );
  }
  return call(() =>
    api.GET('/tasks/{id}/restrictions', {
      params: { path: { id: target.id }, query: query.status ? { status: query.status } : {} },
    }),
  );
}

export interface NoteInput {
  body: string;
  type?: ProjectNoteType;
  parentId?: string;
  mentionUserIds?: string[];
  /** Solo en tareas: periodo de restricción abierto al que se asocia la nota. */
  restrictionPeriodId?: string;
}

export function createNote(target: BitacoraTarget, input: NoteInput): Promise<ProjectNote> {
  const { restrictionPeriodId, mentionUserIds, ...rest } = input;
  const body = {
    ...rest,
    ...(mentionUserIds && mentionUserIds.length > 0 ? { mentionUserIds } : {}),
  };
  if (target.kind === 'request') {
    return call(() => api.POST('/requests/{id}/notes', { params: { path: { id: target.id } }, body }));
  }
  return call(() =>
    api.POST('/tasks/{id}/notes', {
      params: { path: { id: target.id } },
      body: { ...body, ...(restrictionPeriodId ? { restrictionPeriodId } : {}) },
    }),
  );
}

export function editNote(id: string, body: string, mentionUserIds: string[]): Promise<ProjectNote> {
  return call(() =>
    api.PATCH('/project-notes/{id}', {
      params: { path: { id } },
      body: { body, ...(mentionUserIds.length > 0 ? { mentionUserIds } : {}) },
    }),
  );
}

export function deleteNote(id: string): Promise<ProjectNote> {
  return call(() => api.DELETE('/project-notes/{id}', { params: { path: { id } } }));
}

export async function listRevisions(id: string): Promise<ProjectNoteRevision[]> {
  const data = await call(() =>
    api.GET('/project-notes/{id}/revisions', { params: { path: { id } } }),
  );
  return data.items;
}
