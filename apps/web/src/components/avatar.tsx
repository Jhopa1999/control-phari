import * as React from 'react';
import { initialsOf } from '@/lib/user-initials';
import { cn } from '@/lib/utils';

/** Medidas de la escala 24/32/40 px (doc 05 §2, fila «Avatar»). */
const SIZE_CLASSES = {
  /** 24 px: persona en una celda de tabla. */
  sm: 'size-6 text-xs',
  /** 32 px: menú de usuario. */
  md: 'size-8 text-xs',
  /** 40 px: cabecera de perfil. */
  lg: 'size-10 text-sm',
} as const;

export interface AvatarProps {
  name: string | null | undefined;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
  /**
   * Por defecto el avatar es decorativo (`aria-hidden`) porque el nombre va al
   * lado. Con `labelled` se anuncia como imagen con el nombre como etiqueta.
   */
  labelled?: boolean;
}

/** Círculo con las iniciales de una persona. No anima, no necesita `motion-reduce`. */
export function Avatar({ name, size = 'md', className, labelled = false }: AvatarProps): React.ReactElement {
  const a11y = labelled
    ? ({ role: 'img', 'aria-label': name ?? 'Usuario' } as const)
    : ({ 'aria-hidden': true } as const);
  return (
    <span
      {...a11y}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary-subtle font-semibold text-link',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
