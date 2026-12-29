import * as React from 'react';
import { cn } from '@/lib/utils';

/*
 * Barras de avance de 8 px (doc 05, fila «ProgressBar»). Ninguna anima el
 * relleno, así que no necesitan variante `motion-reduce`. No sustituyen a
 * `TaskProgressBar` ni a `UtilizationBar` (otro contrato).
 */

/**
 * Barra de bloque a todo el ancho, con relleno de éxito. El texto
 * «n de m aprobados» va fuera de la barra; aquí solo se publica el valor
 * accesible.
 */
export function ProgressBar({
  approved,
  total,
  label,
  className,
}: {
  approved: number;
  total: number;
  label: string;
  className?: string;
}): React.ReactElement {
  const percent = total === 0 ? 0 : Math.round((approved / total) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={approved}
      aria-valuetext={`${approved} de ${total} documentos aprobados`}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div className="h-full rounded-full bg-success" style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * Barra en línea de 80 px con el valor numérico a la derecha; «Sin tareas» si
 * aún no hay valor. `valueText` conserva el formato de cada vista (hoy
 * `n %` en Ejecución y `n%` en Portafolio).
 */
export function ProgressCell({
  value,
  label,
  valueText,
  className,
}: {
  value: number | null | undefined;
  label: string;
  valueText?: string;
  className?: string;
}): React.ReactElement {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">Sin tareas</span>;
  }
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className={cn('h-2 w-20 overflow-hidden rounded-full bg-muted', className)}
      >
        <div className="h-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <span className="shrink-0 whitespace-nowrap text-meta tabular-nums">{valueText ?? `${value} %`}</span>
    </div>
  );
}
