import type { components } from '@plantilla-portales/api-client';
import { api } from './api-client';
import { ApiError, toApiError, apiErrorFrom } from './api-error';

export { ApiError };

/**
 * Capa de consumo de los tokens de acceso personales. Solo usa el cliente
 * tipado del contrato OpenAPI. El valor del token llega una sola vez, en la
 * respuesta de creación, y esta capa no lo guarda en ningún sitio.
 */
export type AccessToken = components['schemas']['AccessTokenResponseDto'];
export type CreatedAccessToken = components['schemas']['CreatedAccessTokenResponseDto'];
export type AdminAccessToken = components['schemas']['AdminAccessTokenResponseDto'];
export type AccessTokenPage = components['schemas']['PaginatedAccessTokensResponseDto'];
export type AccessTokenStatus = AccessToken['status'];
export type AccessTokenDuration = components['schemas']['CreateAccessTokenDto']['durationDays'];

export const ACCESS_TOKEN_DURATIONS: readonly AccessTokenDuration[] = [30, 90, 180, 365];
export const ACCESS_TOKEN_MAX_ACTIVE = 10;
export const ACCESS_TOKEN_NAME_MAX = 80;
export const ACCESS_TOKEN_MAX_DAYS_RANGE = { min: 30, max: 365 } as const;

/** Fecha corta local (dd/mm/aaaa); «Nunca» cuando no hay valor. */
export function formatTokenDate(iso: string | null): string {
  if (!iso) return 'Nunca';
  return new Date(iso).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/** Estados que aún se pueden revocar. */
export function isRevocable(status: AccessTokenStatus): boolean {
  return status === 'ACTIVE' || status === 'EXPIRING';
}

async function run<T>(call: () => Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  try {
    const { data, error, response } = await call();
    if (error || data === undefined) {
      throw apiErrorFrom(response.status, error);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw toApiError(undefined);
  }
}

/** Tokens propios (GET /me/access-tokens). */
export function listMyAccessTokens(): Promise<AccessToken[]> {
  return run(() => api.GET('/me/access-tokens'));
}

/** Crea un token (POST /me/access-tokens). La respuesta trae el valor en claro. */
export function createAccessToken(input: {
  name: string;
  durationDays: AccessTokenDuration;
}): Promise<CreatedAccessToken> {
  return run(() => api.POST('/me/access-tokens', { body: input }));
}

/** Revoca un token propio (POST /me/access-tokens/{id}/revoke). */
export function revokeMyAccessToken(id: string): Promise<AccessToken> {
  return run(() => api.POST('/me/access-tokens/{id}/revoke', { params: { path: { id } } }));
}

/** Todos los tokens (GET /admin/access-tokens). Solo ADMIN. */
export function listAdminAccessTokens(query: {
  q?: string;
  status?: 'ACTIVE' | 'EXPIRED' | 'REVOKED';
  page?: number;
  pageSize?: number;
}): Promise<AccessTokenPage> {
  return run(() => api.GET('/admin/access-tokens', { params: { query } }));
}

/** Revoca cualquier token (POST /admin/access-tokens/{id}/revoke). Solo ADMIN. */
export function revokeAdminAccessToken(id: string): Promise<AccessToken> {
  return run(() => api.POST('/admin/access-tokens/{id}/revoke', { params: { path: { id } } }));
}

/** Tope de días vigente (GET /admin/access-tokens/settings). */
export function getAccessTokenSettings(): Promise<{ maxDays: number }> {
  return run(() => api.GET('/admin/access-tokens/settings'));
}

/** Cambia el tope de días (PUT /admin/access-tokens/settings). */
export function updateAccessTokenSettings(maxDays: number): Promise<{ maxDays: number }> {
  return run(() => api.PUT('/admin/access-tokens/settings', { body: { maxDays } }));
}
