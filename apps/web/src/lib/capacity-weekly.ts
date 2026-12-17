import {
  api,
  type CapacityDataGap,
  type CapacityException,
  type CapacityWeekDetail,
  type CapacityWeekly,
  type CreateCapacityException,
  type UpdateCapacityException,
  type UpsertWorkSchedule,
  type WorkScheduleVersion,
  type WorkSchedules,
} from './api-client';
import { ApiError, apiFormErrorFrom, toApiError } from './api-error';

/*
 * Capacidad semanal (BL-087): funciones sobre el cliente tipado generado.
 * Solo transporte: la utilización, los estados y el reparto por día los
 * calcula la API; aquí no se recalcula nada.
 */

interface Settled<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/** Ejecuta una llamada del cliente tipado y la normaliza a datos o ApiError. */
async function run<T>(call: () => Promise<Settled<T>>): Promise<T> {
  let result: Settled<T>;
  try {
    result = await call();
  } catch {
    throw toApiError(undefined);
  }
  const { data, error, response } = result;
  if (!response.ok || data === undefined) {
    if (response.ok) return undefined as T; // 204 sin cuerpo
    throw apiFormErrorFrom(response.status, error);
  }
  return data;
}

export interface WeeklyQuery {
  /** Primera semana (YYYY-MM-DD); la API la lleva al lunes. */
  weekStart?: string;
  /** Número de semanas; por defecto, el parámetro SEMANAS_VISTA de la API. */
  weeks?: number;
  /** UUID de una persona o «me». */
  userId?: string;
}

/** Matriz persona por semanas (GET /capacity/weekly). */
export function getWeekly(query: WeeklyQuery = {}): Promise<CapacityWeekly> {
  return run(() => api.GET('/capacity/weekly', { params: { query } }));
}

/** Detalle de una celda (GET /capacity/weekly/detail). */
export function getWeeklyDetail(
  userId: string,
  weekStart: string,
): Promise<CapacityWeekDetail> {
  return run(() =>
    api.GET('/capacity/weekly/detail', { params: { query: { userId, weekStart } } }),
  );
}

/** Tareas con datos faltantes (GET /capacity/data-gaps; jefe y líder). */
export function listDataGaps(): Promise<CapacityDataGap[]> {
  return run(() => api.GET('/capacity/data-gaps'));
}

/** Horarios vigentes de las personas en alcance y plantilla (GET /capacity/schedules). */
export function listSchedules(): Promise<WorkSchedules> {
  return run(() => api.GET('/capacity/schedules'));
}

/**
 * Crea una versión de horario (PUT /capacity/schedules/{userId}); `userId` es el
 * UUID de la persona o «default» para la plantilla por defecto.
 */
export function upsertSchedule(
  userId: string,
  body: UpsertWorkSchedule,
): Promise<WorkScheduleVersion> {
  return run(() =>
    api.PUT('/capacity/schedules/{userId}', { params: { path: { userId } }, body }),
  );
}

/** Festivos y medios días de un rango (GET /capacity/exceptions). */
export function listExceptions(from: string, to: string): Promise<CapacityException[]> {
  return run(() => api.GET('/capacity/exceptions', { params: { query: { from, to } } }));
}

export function createException(body: CreateCapacityException): Promise<CapacityException> {
  return run(() => api.POST('/capacity/exceptions', { body }));
}

export function updateException(
  id: string,
  body: UpdateCapacityException,
): Promise<CapacityException> {
  return run(() =>
    api.PATCH('/capacity/exceptions/{id}', { params: { path: { id } }, body }),
  );
}

export async function deleteException(id: string): Promise<void> {
  await run<unknown>(() =>
    api.DELETE('/capacity/exceptions/{id}', { params: { path: { id } } }),
  );
}

/** Mensaje para el aviso del diálogo de horario (UI §8.2). */
export function scheduleSaveMessage(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400:
        return err.message;
      case 403:
        return 'No tienes permiso para cambiar este horario.';
      case 404:
        return 'No encontramos a esta persona. Actualiza la página e inténtalo de nuevo.';
      case 409:
        return 'Ya existe un horario de esta persona que rige desde esa fecha. Elige otra fecha.';
      default:
        break;
    }
  }
  return 'No se pudo guardar el horario. Revisa tu conexión e inténtalo de nuevo.';
}

/** Mensaje para el aviso del diálogo de excepción. */
export function exceptionSaveMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 400) return err.message;
    if (err.status === 403) return 'Solo el jefe de área puede cambiar los festivos.';
    if (err.status === 404) {
      return 'No encontramos la excepción. Actualiza la página e inténtalo de nuevo.';
    }
  }
  return 'No se pudo guardar la excepción. Revisa tu conexión e inténtalo de nuevo.';
}
