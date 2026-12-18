import * as React from 'react';
import type { Viewport } from 'next';

/** El compositor sube con el teclado virtual donde el navegador lo soporte. */
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

export default function ChatLayout({ children }: { children: React.ReactNode }): React.ReactElement {
  return <>{children}</>;
}
