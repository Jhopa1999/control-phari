import { RoleCode } from './role-code';

/**
 * Claves EXACTAS de la matriz de modulos de specs/10 (design 3.3). El frontend
 * usa estas mismas claves para filtrar el menu (una sola fuente de verdad,
 * compartida con el server-side; no se duplican reglas).
 */
export type ModuleKey =
  | 'demandOverview'
  | 'dashboard'
  | 'requests'
  | 'triage'
  | 'priority'
  | 'plan'
  | 'portfolio'
  | 'project'
  | 'assigned'
  | 'task'
  | 'log'
  | 'meeting'
  | 'asset'
  | 'docs'
  | 'capacity'
  | 'admin'
  | 'frameworks'
  | 'review'
  | 'audit'
  | 'team'
  | 'permissions'
  | 'systemSettings'
  | 'areas'
  | 'processesAdmin'
  | 'requesters'
  | 'aiSettings'
  | 'recurring'
  | 'chat'
  | 'closureRequirements';

/**
 * Matriz de modulos -> roles permitidos. Reproduce LITERALMENTE la "Matriz de
 * modulos configurada" de specs/10-roles-permissions.md (una fila por modulo,
 * una columna por rol). No se "deriva" ni se reinterpreta: es la matriz del SDD
 * tal cual, porque es la fuente de verdad de paridad funcional.
 *
 * Columnas en specs/10 (Integrante / Lider / Jefe):
 * - demandOverview: — / ✓ / ✓   (NO integrante)
 * - dashboard:      ✓ / ✓ / ✓
 * - requests:       ✓ / ✓ / ✓
 * - triage:         — / ✓ / ✓
 * - priority:       — / ✓ / ✓
 * - plan:           — / ✓ / ✓   (integrante ejecuta tareas via assigned/task, no gestiona el plan)
 * - portfolio:      ✓ / ✓ / ✓
 * - project:        ✓ / ✓ / ✓
 * - assigned:       ✓ / ✓ / ✓
 * - task:           ✓ / ✓ / ✓
 * - log:            ✓ / ✓ / ✓
 * - meeting:        ✓ / ✓ / ✓
 * - asset:          ✓ / ✓ / ✓
 * - docs:           ✓ / ✓ / ✓
 * - capacity:       ✓ / ✓ / ✓
 * - admin:          — / — / ✓
 * - frameworks:     ✓ / ✓ / ✓
 * - review:         — / ✓ / ✓
 * - audit:          ✓(alcance propio) / ✓ / ✓
 * - team:           — / — / ✓
 * - permissions:    ✓ / ✓ / ✓
 */
export const MODULE_MATRIX: Record<ModuleKey, readonly RoleCode[]> = {
  demandOverview: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO],
  dashboard: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  requests: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  triage: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO],
  priority: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO],
  plan: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO],
  portfolio: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  project: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  assigned: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  task: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  log: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  meeting: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  asset: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  docs: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  capacity: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  admin: [RoleCode.JEFE_AREA],
  frameworks: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  review: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO],
  audit: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  team: [RoleCode.JEFE_AREA],
  permissions: [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE],
  // Rol de SISTEMA: SOLO ADMIN (design f). No se reutiliza 'admin' (Maestras,
  // de JEFE_AREA): este modulo es la configuracion tecnica del sistema (SMTP,
  // administradores) y queda fuera del alcance del jefe de area.
  systemSettings: [RoleCode.ADMIN],
  // Gestion de areas organizativas: ADMIN y JEFE_AREA (crean/editan areas como
  // Analitica).
  areas: [RoleCode.ADMIN, RoleCode.JEFE_AREA],
  // Administracion de procesos: ADMIN (gestion global) y JEFE_AREA (gestiona
  // los procesos de su area).
  processesAdmin: [RoleCode.ADMIN, RoleCode.JEFE_AREA],
  // Maestro de solicitantes (cada uno asociado a un area): ADMIN y JEFE_AREA.
  requesters: [RoleCode.ADMIN, RoleCode.JEFE_AREA],
  // Configuracion de agentes de IA: SOLO ADMIN. Es configuracion tecnica del
  // sistema (credenciales Bedrock, modelos, agentes), fuera del alcance de area.
  aiSettings: [RoleCode.ADMIN],
  // Actividades recurrentes: la OPERACION (ver "que me toca" y completar
  // ocurrencias) es de los 3 roles de area; la GESTION de definiciones la
  // acota el service a JEFE_AREA (su area) / ADMIN. La seccion web es visible
  // para los 3 roles de area y, desde la oleada 3 (D14), para ADMIN: el
  // administrador entra directo a Gestion; `Que me toca` no le aplica porque no
  // tiene grants ni es responsable de ocurrencias (su lista sale vacia).
  recurring: [
    RoleCode.ADMIN,
    RoleCode.JEFE_AREA,
    RoleCode.LIDER_PROCESO,
    RoleCode.INTEGRANTE,
  ],
  // Chat de GIBO (BL-091): mensajería entre personas. Lo usan los tres roles
  // de área y también ADMIN, porque también conversa. Quién ve cada
  // conversación lo decide la API por membresía, no esta matriz.
  chat: [
    RoleCode.ADMIN,
    RoleCode.JEFE_AREA,
    RoleCode.LIDER_PROCESO,
    RoleCode.INTEGRANTE,
  ],
  // Documentos requeridos para el cierre (BL-099): los tres roles de área ven
  // qué se pide a cada proceso; definirlo es solo del jefe de área (lo aplica
  // ClosureRequirementsController, no esta matriz).
  closureRequirements: [
    RoleCode.JEFE_AREA,
    RoleCode.LIDER_PROCESO,
    RoleCode.INTEGRANTE,
  ],
};

/** Todas las claves de modulo, en orden de declaracion. */
export const MODULE_KEYS = Object.keys(MODULE_MATRIX) as ModuleKey[];

/**
 * Deriva los modulos permitidos para un conjunto de roles (union): un modulo
 * es visible si alguno de los roles del actor lo permite.
 */
export function allowedModulesFor(
  roleCodes: Iterable<RoleCode>,
): ModuleKey[] {
  const roles = new Set<RoleCode>(roleCodes);
  return MODULE_KEYS.filter((key) =>
    MODULE_MATRIX[key].some((allowed) => roles.has(allowed)),
  );
}
