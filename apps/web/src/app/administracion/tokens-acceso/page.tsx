import { TokensAccesoView } from './tokens-acceso-view';

export const metadata = { title: 'Tokens de acceso' };

/**
 * Tokens de acceso de todas las personas y duración máxima (módulo
 * systemSettings, solo ADMIN). El control real lo aplica el backend
 * (@Roles(ADMIN)); el gating de la vista es cosmético.
 */
export default function TokensAccesoPage(): React.ReactElement {
  return <TokensAccesoView />;
}
