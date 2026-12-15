import { generateToken } from './auth-token.util';

/** Prefijo del valor de un token de acceso personal (un JWT de login empieza por `eyJ`). */
export const ACCESS_TOKEN_PREFIX = 'cphpat_';

/** Duraciones que una persona puede elegir al crear un token, en días. */
export const ACCESS_TOKEN_DURATIONS = [30, 90, 180, 365] as const;

/** Máximo de tokens activos (no revocados y no vencidos) por persona. */
export const ACCESS_TOKEN_MAX_ACTIVE = 10;

/** Largo máximo del nombre de un token. */
export const ACCESS_TOKEN_NAME_MAX = 80;

/** Un token activo que vence en este número de días o menos se marca como por vencer. */
export const EXPIRING_DAYS = 7;

/** Código del parámetro (catálogo AUTH_PARAM) con el tope de duración, en días. */
export const ACCESS_TOKEN_MAX_DAYS_PARAM = 'ACCESS_TOKEN_MAX_DAYS';

/** Tope por defecto y límites del parámetro. */
export const ACCESS_TOKEN_MAX_DAYS_DEFAULT = 365;
export const ACCESS_TOKEN_MAX_DAYS_MIN = 30;
export const ACCESS_TOKEN_MAX_DAYS_MAX = 365;

/** Cada cuánto se reescribe `lastUsedAt` como máximo. */
export const LAST_USED_REFRESH_MS = 5 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

export type AccessTokenStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'REVOKED';

/** ¿El valor tiene la forma de un token de acceso personal? */
export function isAccessTokenValue(value: string): boolean {
  return value.startsWith(ACCESS_TOKEN_PREFIX);
}

/** Genera el valor en claro de un token nuevo. */
export function generateAccessToken(): string {
  return `${ACCESS_TOKEN_PREFIX}${generateToken()}`;
}

/** Fecha de vencimiento: ahora + días. */
export function computeExpiresAt(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/** Estado de un token en el instante `now`. */
export function computeAccessTokenStatus(
  token: { expiresAt: Date; revokedAt: Date | null },
  now: Date,
): AccessTokenStatus {
  if (token.revokedAt !== null) return 'REVOKED';
  if (token.expiresAt.getTime() <= now.getTime()) return 'EXPIRED';
  if (token.expiresAt.getTime() - now.getTime() <= EXPIRING_DAYS * DAY_MS) return 'EXPIRING';
  return 'ACTIVE';
}

/** Interpreta el valor del parámetro: entero acotado a 30..365; si no es válido, 365. */
export function parseMaxDays(label: string | undefined): number {
  if (label === undefined || !/^\d+$/.test(label.trim())) return ACCESS_TOKEN_MAX_DAYS_DEFAULT;
  const value = Number(label.trim());
  return Math.min(ACCESS_TOKEN_MAX_DAYS_MAX, Math.max(ACCESS_TOKEN_MAX_DAYS_MIN, value));
}
