import { CurrentActor } from '../modules/auth/current-actor';
import { RoleCode } from '../modules/auth/role-code';

/** Actores de prueba de la capacidad semanal (solo para los `.spec.ts`). */
function grant(processId: string, roleCode: RoleCode): CurrentActor['grants'][number] {
  return {
    processId,
    processCode: processId.toUpperCase(),
    processName: processId,
    roleCode,
    roleName: roleCode,
  };
}

export function jefeActor(): CurrentActor {
  return {
    userId: 'uj',
    name: 'Jefa',
    identifier: 'jefe@demo.local',
    grants: [grant('p0', RoleCode.JEFE_AREA)],
    roleCodes: new Set([RoleCode.JEFE_AREA]),
    scopedProcessIds: new Set(['p0']),
    isJefeArea: true,
    isLiderProceso: false,
    isAdmin: false,
  };
}

export function liderActor(): CurrentActor {
  return {
    userId: 'ul',
    name: 'Líder',
    identifier: 'lider@demo.local',
    grants: [grant('p1', RoleCode.LIDER_PROCESO)],
    roleCodes: new Set([RoleCode.LIDER_PROCESO]),
    scopedProcessIds: new Set(['p1']),
    isJefeArea: false,
    isLiderProceso: true,
    isAdmin: false,
  };
}

export function integranteActor(): CurrentActor {
  return {
    userId: 'ui',
    name: 'Integrante',
    identifier: 'integrante@demo.local',
    grants: [grant('p1', RoleCode.INTEGRANTE)],
    roleCodes: new Set([RoleCode.INTEGRANTE]),
    scopedProcessIds: new Set(['p1']),
    isJefeArea: false,
    isLiderProceso: false,
    isAdmin: false,
  };
}

/** Personas activas con grant de los ejemplos: jefa, líder, integrante y otra del proceso p2. */
export const PEOPLE = [
  { id: 'uj', name: 'Ana Jefa' },
  { id: 'ui', name: 'Beto Integrante' },
  { id: 'ul', name: 'Carla Líder' },
  { id: 'uo', name: 'Dora Otra' },
];

/** `user.findMany` simulado que respeta `where.id.in`. */
export function usersFindMany(args: { where?: { id?: { in?: string[] } } }) {
  const ids = args.where?.id?.in;
  return Promise.resolve(PEOPLE.filter((p) => !ids || ids.includes(p.id)));
}

/** `grant.findMany` simulado: el proceso p1 tiene a la líder y al integrante. */
export function grantsFindMany() {
  return Promise.resolve([{ userId: 'ul' }, { userId: 'ui' }]);
}
