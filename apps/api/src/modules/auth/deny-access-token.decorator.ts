import { SetMetadata } from '@nestjs/common';

export const DENY_ACCESS_TOKEN_KEY = 'denyAccessToken';

/**
 * Prohíbe la ruta (o todas las de la clase) a quien se autentica con un token
 * de acceso personal: un token no puede gestionar tokens ni cambiar la
 * contraseña. Lista cerrada fijada por `deny-access-token.spec.ts`.
 */
export const DenyAccessToken = () => SetMetadata(DENY_ACCESS_TOKEN_KEY, true);
