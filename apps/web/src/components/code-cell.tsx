import * as React from 'react';
import { IdChip } from '@/components/id-chip';

/** Celda o ranura de código: el chip, o «—» con «Sin código» para lectores si falta. */
export function CodeCell({ code }: { code: string | null | undefined }): React.ReactElement {
  if (!code) {
    return (
      <>
        <span className="text-muted-foreground" aria-hidden="true">
          —
        </span>
        <span className="sr-only">Sin código</span>
      </>
    );
  }
  return <IdChip code={code} />;
}
