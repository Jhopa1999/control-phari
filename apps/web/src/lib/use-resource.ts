'use client';

import * as React from 'react';

export type ResourceStatus = 'loading' | 'ready' | 'error';

export interface Resource<T> {
  status: ResourceStatus;
  /** Último dato recibido; se conserva mientras se vuelve a pedir. */
  data: T | null;
  /** El fallo tal cual lo lanzó el cliente (para ErrorState). */
  error: unknown;
  /** Vuelve a pedir el recurso mostrando la carga. */
  reload: () => void;
}

interface Settled<T> {
  load: () => Promise<T>;
  token: number;
  data: T | null;
  error: unknown;
}

/**
 * Carga un recurso asíncrono. `load` debe ser estable (useCallback con sus
 * dependencias): cuando cambia, se vuelve a pedir y el estado pasa a «loading»
 * sin asignar estado dentro del efecto. Descarta respuestas de peticiones
 * superadas por otra más reciente.
 */
export function useResource<T>(load: () => Promise<T>): Resource<T> {
  const [token, setToken] = React.useState(0);
  const [settled, setSettled] = React.useState<Settled<T> | null>(null);

  React.useEffect(() => {
    let active = true;
    load().then(
      (data) => {
        if (active) setSettled({ load, token, data, error: null });
      },
      (error: unknown) => {
        if (active) setSettled((prev) => ({ load, token, data: prev?.data ?? null, error }));
      },
    );
    return () => {
      active = false;
    };
  }, [load, token]);

  const reload = React.useCallback(() => setToken((value) => value + 1), []);
  const current = settled !== null && settled.load === load && settled.token === token;
  let status: ResourceStatus = 'loading';
  if (current) status = settled.error !== null ? 'error' : 'ready';
  return {
    status,
    data: settled?.data ?? null,
    error: current ? settled.error : null,
    reload,
  };
}
