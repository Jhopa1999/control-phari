'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useCapacityRole } from './use-capacity-role';

export type CapacidadVista = 'semanal' | 'mi-semana' | 'horarios' | 'mensual';

interface VistaItem {
  key: CapacidadVista;
  label: string;
  /** Solo jefe y líder. */
  managerOnly: boolean;
}

const VISTAS: readonly VistaItem[] = [
  { key: 'semanal', label: 'Semanal', managerOnly: true },
  { key: 'mi-semana', label: 'Mi semana', managerOnly: false },
  { key: 'horarios', label: 'Horarios', managerOnly: true },
  { key: 'mensual', label: 'Mensual', managerOnly: false },
];

export interface CapacidadVistasNavProps {
  actual: CapacidadVista;
}

/**
 * Navegación entre las vistas de capacidad (UI §2.2). Son enlaces, no
 * pestañas: cada vista tiene su URL (`?vista=`) y el botón «Atrás» funciona.
 */
export function CapacidadVistasNav({ actual }: CapacidadVistasNavProps): React.ReactElement {
  const { isManager } = useCapacityRole();
  const currentRef = React.useRef<HTMLAnchorElement>(null);

  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [actual]);

  const items = VISTAS.filter((item) => isManager || !item.managerOnly);
  return (
    <nav aria-label="Vistas de capacidad" className="border-b">
      <ul className="-mb-px flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => {
          const current = item.key === actual;
          return (
            <li key={item.key} className="shrink-0">
              <Link
                ref={current ? currentRef : undefined}
                href={`/activos/capacidad?vista=${item.key}`}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                  current
                    ? 'border-primary text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
