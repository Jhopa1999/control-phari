'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useActor } from '@/lib/actor-context';
import { getAppHomeHref, getVisibleNavApps, resolveWorkspaceLocation } from '@/lib/navigation';

const LINK_CLASS =
  'rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

/**
 * Migas del workspace en la barra superior de escritorio (spec §6.1):
 * «Workspace › {App | Gobierno | Administración}». Dicen dónde está la página;
 * el selector del menú dice qué menú de app se usa. No sustituyen a las migas de
 * `PageHeader`. Mientras no hay permisos cargados no pintan nada.
 */
export function WorkspaceCrumbs(): React.ReactElement | null {
  const pathname = usePathname();
  const { state, allowedModules } = useActor();

  const crumbs = React.useMemo(() => {
    if (state !== 'success') return null;
    // La ubicación depende solo de la ruta (H-007): ni de los permisos ni de la
    // última app usada. El permiso solo decide si el tramo es un enlace.
    const location = resolveWorkspaceLocation(pathname);
    if (location.kind === 'launcher') return { launcher: true as const, second: null };
    if (location.kind === 'none') return { launcher: false as const, second: null };
    const app = location.appId
      ? getVisibleNavApps(allowedModules).find((candidate) => candidate.id === location.appId)
      : undefined;
    return {
      launcher: false as const,
      second: { label: location.label, href: app ? getAppHomeHref(app, allowedModules) : null },
    };
  }, [state, allowedModules, pathname]);
  if (!crumbs) return <span aria-hidden="true" />;

  return (
    <nav aria-label="Ubicación en el workspace" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-meta text-muted-foreground">
        <li className="flex items-center">
          {crumbs.launcher ? (
            <span aria-current="page">Workspace</span>
          ) : (
            <Link href="/aplicaciones" className={LINK_CLASS}>
              Workspace
            </Link>
          )}
        </li>
        {crumbs.second ? (
          <li className="flex min-w-0 items-center gap-1.5">
            <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
            {crumbs.second.href ? (
              <Link href={crumbs.second.href} className={`${LINK_CLASS} truncate font-medium text-foreground`}>
                {crumbs.second.label}
              </Link>
            ) : (
              <span className="truncate font-medium text-foreground">{crumbs.second.label}</span>
            )}
          </li>
        ) : null}
      </ol>
    </nav>
  );
}
