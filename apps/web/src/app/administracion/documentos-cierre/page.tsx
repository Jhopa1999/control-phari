import { DocumentosCierreView } from './documentos-cierre-view';

export const metadata = { title: 'Documentos de cierre' };

/**
 * Documentos que exige el cierre de cada proceso (módulo `closureRequirements`).
 * Los tres roles de área consultan; solo el jefe de área define. El control real
 * lo aplica el backend.
 */
export default function DocumentosCierrePage(): React.ReactElement {
  return <DocumentosCierreView />;
}
