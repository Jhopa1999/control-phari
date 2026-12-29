import * as React from 'react';

/** Título de un bloque dentro de un diálogo de formulario. */
export function GroupHeading({ children }: { children: React.ReactNode }): React.ReactElement {
  return <h3 className="text-sm font-semibold">{children}</h3>;
}
