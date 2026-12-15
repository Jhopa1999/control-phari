import {
  ACCESS_TOKEN_PREFIX,
  computeAccessTokenStatus,
  computeExpiresAt,
  generateAccessToken,
  isAccessTokenValue,
  parseMaxDays,
} from './access-token.util';

describe('access-token.util', () => {
  const now = new Date('2026-07-12T12:00:00Z');
  const day = 24 * 60 * 60 * 1000;

  it('genera valores con prefijo cphpat_ y distintos entre sí', () => {
    const a = generateAccessToken();
    const b = generateAccessToken();
    expect(a.startsWith(ACCESS_TOKEN_PREFIX)).toBe(true);
    expect(a.length).toBeGreaterThan(40);
    expect(a).not.toBe(b);
    expect(isAccessTokenValue(a)).toBe(true);
    expect(isAccessTokenValue('eyJhbGciOi.x.y')).toBe(false);
  });

  it('el vencimiento es ahora + días', () => {
    expect(computeExpiresAt(now, 90).getTime()).toBe(now.getTime() + 90 * day);
  });

  it('calcula el estado', () => {
    const at = (ms: number) => new Date(now.getTime() + ms);
    expect(computeAccessTokenStatus({ expiresAt: at(30 * day), revokedAt: null }, now)).toBe('ACTIVE');
    expect(computeAccessTokenStatus({ expiresAt: at(7 * day), revokedAt: null }, now)).toBe('EXPIRING');
    expect(computeAccessTokenStatus({ expiresAt: at(8 * day), revokedAt: null }, now)).toBe('ACTIVE');
    expect(computeAccessTokenStatus({ expiresAt: at(-1), revokedAt: null }, now)).toBe('EXPIRED');
    expect(computeAccessTokenStatus({ expiresAt: at(-1), revokedAt: now }, now)).toBe('REVOKED');
    expect(computeAccessTokenStatus({ expiresAt: at(30 * day), revokedAt: now }, now)).toBe('REVOKED');
  });

  it('el tope se acota a 30..365 y vale 365 si es inválido', () => {
    expect(parseMaxDays(undefined)).toBe(365);
    expect(parseMaxDays('abc')).toBe(365);
    expect(parseMaxDays('90')).toBe(90);
    expect(parseMaxDays('5')).toBe(30);
    expect(parseMaxDays('9999')).toBe(365);
  });
});
