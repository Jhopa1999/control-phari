import {
  api,
  type ClosureRequirement,
  type ClosureRequirementItem,
  type CreateClosureRequirement,
  type Document,
  type PendingClosureDocuments,
  type UpdateClosureRequirement,
} from './api-client';
import { ApiError, apiErrorFrom, toApiError } from './api-error';

export { ApiError };

/**
 * Documentos requeridos para el cierre (BL-099, entrega A). Solo usa el cliente
 * tipado del contrato OpenAPI; las reglas (qué exige cada proceso, estados,
 * permisos) las resuelve apps/api. Los archivos se envían como multipart con el
 * mismo cliente, que añade `credentials: 'include'` y `X-Portal-Csrf: 1`.
 */

/** Categoría que la API fuerza para los documentos que cubren un requisito. */
const CLOSURE_CATEGORY = 'CIERRE';

async function wrap<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw toApiError(undefined);
  }
}

/** Serializa un único campo `file` como multipart. */
function fileForm(file: File): FormData {
  const form = new FormData();
  form.append('file', file);
  return form;
}

// --- Administración: definición de los requisitos ---

export interface ClosureRequirementFilters {
  scope?: 'BASE' | 'PROCESO';
  processId?: string;
  active?: boolean;
}

/** Lista los requisitos con sus exclusiones (GET /closure/requirements). */
export function listClosureRequirements(
  filters: ClosureRequirementFilters = {},
): Promise<ClosureRequirement[]> {
  return wrap(async () => {
    const { data, error, response } = await api.GET('/closure/requirements', {
      params: {
        query: {
          ...(filters.scope ? { scope: filters.scope } : {}),
          ...(filters.processId ? { processId: filters.processId } : {}),
          ...(filters.active !== undefined ? { active: filters.active } : {}),
        },
      },
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Crea un requisito (POST /closure/requirements, solo jefe de área). */
export function createClosureRequirement(
  input: CreateClosureRequirement,
): Promise<ClosureRequirement> {
  return wrap(async () => {
    const { data, error, response } = await api.POST('/closure/requirements', { body: input });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Edita, ordena, activa o desactiva un requisito (PATCH, solo jefe de área). */
export function updateClosureRequirement(
  id: string,
  input: UpdateClosureRequirement,
): Promise<ClosureRequirement> {
  return wrap(async () => {
    const { data, error, response } = await api.PATCH('/closure/requirements/{id}', {
      params: { path: { id } },
      body: input,
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Reemplaza los procesos donde un requisito base no se exige (PUT, solo jefe). */
export function setClosureRequirementExclusions(
  id: string,
  processIds: string[],
): Promise<ClosureRequirement> {
  return wrap(async () => {
    const { data, error, response } = await api.PUT('/closure/requirements/{id}/exclusions', {
      params: { path: { id } },
      body: { processIds },
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Adjunta o reemplaza el archivo guía de un requisito (multipart, solo jefe). */
export function uploadClosureGuide(id: string, file: File): Promise<ClosureRequirement> {
  return wrap(async () => {
    const { data, error, response } = await api.POST('/closure/requirements/{id}/guide', {
      params: { path: { id } },
      // El contrato tipa el binario como string; el serializador lo envía como File.
      body: { file: file as unknown as string },
      bodySerializer: (body) => fileForm(body.file as unknown as File),
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Quita el archivo guía de un requisito (DELETE, solo jefe). */
export function removeClosureGuide(id: string): Promise<ClosureRequirement> {
  return wrap(async () => {
    const { data, error, response } = await api.DELETE('/closure/requirements/{id}/guide', {
      params: { path: { id } },
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Pide la URL temporal del archivo guía y la abre en una pestaña nueva. */
export function openClosureGuide(id: string): Promise<void> {
  return wrap(async () => {
    const { data, error, response } = await api.GET('/closure/requirements/{id}/guide', {
      params: { path: { id } },
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    window.open(data.url, '_blank', 'noopener,noreferrer');
  });
}

// --- Proyecto: carga de documentos que cubren un requisito ---

/** Entrada de la carga de un documento de cierre: un archivo o un enlace. */
export type ClosureUploadInput = { mode: 'ARCHIVO'; file: File } | { mode: 'ENLACE'; url: string };

interface UploadTarget {
  requestId: string;
  assetId: string;
  requirement: Pick<ClosureRequirementItem, 'requirementId' | 'name'>;
}

/**
 * Carga el documento de un requisito. Con un documento previo (Rechazado o
 * Cargado) crea una versión nueva; sin él, crea el documento. La API valida el
 * tipo, el tamaño y que el requisito aplique al proyecto.
 */
export function uploadClosureDocument(
  target: UploadTarget,
  input: ClosureUploadInput,
  existingDocumentId: string | null,
): Promise<Document> {
  return wrap(async () => {
    if (existingDocumentId) {
      if (input.mode === 'ARCHIVO') {
        const { data, error, response } = await api.POST('/documents/{id}/versions/upload', {
          params: { path: { id: existingDocumentId } },
          body: { file: input.file as unknown as string },
          bodySerializer: (body) => fileForm(body.file as unknown as File),
        });
        if (error || !data) throw apiErrorFrom(response.status, error);
        return data;
      }
      const { data, error, response } = await api.POST('/documents/{id}/versions', {
        params: { path: { id: existingDocumentId } },
        body: { kind: 'ENLACE', linkUrl: input.url },
      });
      if (error || !data) throw apiErrorFrom(response.status, error);
      return data;
    }
    if (input.mode === 'ARCHIVO') {
      const { data, error, response } = await api.POST('/documents/upload', {
        body: {
          assetId: target.assetId,
          requestId: target.requestId,
          requirementId: target.requirement.requirementId,
          title: target.requirement.name,
          categoryCode: CLOSURE_CATEGORY,
          file: input.file as unknown as string,
        },
        bodySerializer: (body) => {
          const form = new FormData();
          form.append('assetId', body.assetId);
          form.append('requestId', body.requestId);
          if (body.requirementId) form.append('requirementId', body.requirementId);
          form.append('title', body.title);
          if (body.categoryCode) form.append('categoryCode', body.categoryCode);
          form.append('file', body.file as unknown as File);
          return form;
        },
      });
      if (error || !data) throw apiErrorFrom(response.status, error);
      return data;
    }
    const { data, error, response } = await api.POST('/documents', {
      body: {
        assetId: target.assetId,
        requestId: target.requestId,
        requirementId: target.requirement.requirementId,
        title: target.requirement.name,
        categoryCode: CLOSURE_CATEGORY,
        kind: 'ENLACE',
        linkUrl: input.url,
      },
    });
    if (error || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}

/** Pide la URL temporal del archivo de una versión y la abre en una pestaña nueva. */
export function openClosureDocumentFile(documentId: string, versionId: string): Promise<void> {
  return wrap(async () => {
    const { data, error, response } = await api.GET(
      '/documents/{id}/versions/{versionId}/download',
      { params: { path: { id: documentId, versionId } } },
    );
    if (error || !data) throw apiErrorFrom(response.status, error);
    window.open(data.url, '_blank', 'noopener,noreferrer');
  });
}

// --- Mi trabajo ---

/** Documentos de cierre pendientes de la persona (GET /closure/pending-documents). */
export function loadPendingClosureDocuments(): Promise<PendingClosureDocuments> {
  return wrap(async () => {
    const { data, error, response } = await api.GET('/closure/pending-documents');
    if (!response.ok || !data) throw apiErrorFrom(response.status, error);
    return data;
  });
}
