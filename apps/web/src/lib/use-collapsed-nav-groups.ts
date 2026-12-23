'use client';

import * as React from 'react';
import { createLocalPrefStore } from './local-pref-store';

/**
 * Grupos plegables del menú lateral (BL-027, BL-102 ola 2b). Regla por
 * defecto: todo grupo plegable nace plegado, salvo el de la ruta activa, que se
 * abre al llegar (apertura efímera, en memoria, que no se escribe en
 * localStorage). Solo se guarda lo que el usuario despliega a mano, como
 * excepción sobre ese defecto, en la clave `navOpenGroups` (lista de ids
 * separada por comas: un primitivo, para que el snapshot de
 * useSyncExternalStore sea estable). La clave anterior `navCollapsedGroups`
 * mezclaba preferencia y aperturas automáticas: se ignora.
 */
const STORAGE_KEY = 'navOpenGroups';

const store = createLocalPrefStore<string>(readRaw, writeRaw, '');

function readRaw(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    // localStorage no disponible: todo plegado salvo el grupo activo.
    return '';
  }
}

function writeRaw(value: string): void {
  try {
    if (value === '') window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Sin persistencia: la elección dura hasta recargar.
  }
}

function parse(raw: string): Set<string> {
  return new Set(raw.split(',').filter((id) => id !== ''));
}

export interface CollapsedNavGroups {
  /** El grupo está abierto: llegada a su ruta o despliegue manual guardado. */
  isOpen: (id: string) => boolean;
  /** Pliega o despliega un grupo y lo recuerda. */
  toggle: (id: string) => void;
  /**
   * Abre `id` por haber llegado a una de sus pantallas, sin escribir en
   * localStorage. Sustituye la apertura de la ruta anterior.
   */
  openOnArrival: (id: string) => void;
}

export function useCollapsedNavGroups(): CollapsedNavGroups {
  const raw = React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const stored = React.useMemo(() => parse(raw), [raw]);
  const [arrival, setArrival] = React.useState<string | null>(null);

  const isOpen = React.useCallback(
    (id: string) => arrival === id || stored.has(id),
    [arrival, stored],
  );

  const toggle = React.useCallback(
    (id: string) => {
      const open = arrival === id || stored.has(id);
      const next = new Set(stored);
      if (open) next.delete(id);
      else next.add(id);
      // La elección manual manda sobre la apertura por llegada.
      if (arrival === id) setArrival(null);
      store.set(Array.from(next).join(','));
    },
    [arrival, stored],
  );

  const openOnArrival = React.useCallback((id: string) => setArrival(id), []);

  return { isOpen, toggle, openOnArrival };
}
