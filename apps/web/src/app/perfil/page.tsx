import { PerfilView } from './perfil-view';

export const metadata = { title: 'Mi perfil' };

/** Perfil de la persona autenticada (solo exige sesión): cuenta y tokens de acceso. */
export default function PerfilPage(): React.ReactElement {
  return <PerfilView />;
}
