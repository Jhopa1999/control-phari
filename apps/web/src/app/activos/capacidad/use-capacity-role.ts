'use client';

import { useActor } from '@/lib/actor-context';

export interface CapacityRole {
  /** Los permisos del actor ya están cargados. */
  ready: boolean;
  /** Id de la persona que consulta. */
  userId: string | null;
  /** Nombre de la persona que consulta. */
  name: string | null;
  /** Jefe de área o líder de proceso: ven la matriz del equipo y los horarios. */
  isManager: boolean;
  /** Jefe de área: único que edita la plantilla y las excepciones. */
  isJefe: boolean;
  /** Puede definir horarios (capacidad `capacity.schedule.manage`). */
  canEditSchedule: boolean;
}

/** Rol del actor en la pantalla de capacidad, derivado de /me/permissions. */
export function useCapacityRole(): CapacityRole {
  const { permissions, state } = useActor();
  const roles = permissions?.roleCodes ?? [];
  const isJefe = roles.includes('JEFE_AREA');
  const isManager = isJefe || roles.includes('LIDER_PROCESO');
  const canEditSchedule =
    permissions?.capabilities.some((c) => c.key === 'capacity.schedule.manage' && c.allowed) ?? false;
  return {
    ready: state === 'success' && permissions !== null,
    userId: permissions?.userId ?? null,
    name: permissions?.name ?? null,
    isManager,
    isJefe,
    canEditSchedule,
  };
}
