import { DocStatus } from '../knowledge/document/doc-status';

/**
 * Reglas puras de los documentos requeridos para el cierre (BL-099, entrega A).
 * Sin acceso a datos: las usan el servicio de lectura, el de cierre y las
 * pruebas.
 */

export const REQUIREMENT_SCOPES = ['BASE', 'PROCESO'] as const;
export type RequirementScope = (typeof REQUIREMENT_SCOPES)[number];

/** Regla de documentación con la que se solicitó un cierre. */
export const DOCUMENTATION_RULES = ['REQUISITOS', 'ANTERIOR'] as const;
export type DocumentationRule = (typeof DOCUMENTATION_RULES)[number];

/** Estado de un requisito dentro de un proyecto (derivado del documento ligado). */
export const REQUIREMENT_STATUSES = [
  'PENDIENTE',
  'CARGADO',
  'EN_APROBACION',
  'RECHAZADO',
  'APROBADO',
] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

/** Datos mínimos de un requisito para resolverlo en un proyecto. */
export interface RequirementLike {
  id: string;
  scope: string;
  processId: string | null;
  active: boolean;
  /** Procesos donde un requisito BASE está excluido. */
  excludedProcessIds: readonly string[];
}

/** Clave de unicidad del nombre: sin tildes, sin mayúsculas y con espacios colapsados. */
export function requirementNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Requisitos que aplican a un proyecto cuyos procesos involucrados (principal y
 * participantes) son `involvedProcessIds`:
 *  - BASE: se exige salvo que esté excluido en TODOS los procesos involucrados.
 *    Sin procesos involucrados (solicitud aún sin proceso principal) se exige.
 *  - PROCESO: se exige si su proceso es uno de los involucrados (D8: unión).
 * Los requisitos inactivos nunca se exigen.
 */
export function applicableRequirements<T extends RequirementLike>(
  requirements: readonly T[],
  involvedProcessIds: readonly string[],
): T[] {
  const involved = new Set(involvedProcessIds);
  return requirements.filter((req) => {
    if (!req.active) return false;
    if (req.scope === 'PROCESO') {
      return req.processId !== null && involved.has(req.processId);
    }
    if (involved.size === 0) return true;
    const excluded = new Set(req.excludedProcessIds);
    return ![...involved].every((processId) => excluded.has(processId));
  });
}

/** Estado del requisito según el estado del documento ligado (null = sin documento). */
export function requirementStatusFor(docStatus: string | null): RequirementStatus {
  switch (docStatus) {
    case DocStatus.VIGENTE:
      return 'APROBADO';
    case DocStatus.PENDIENTE_APROBACION:
      return 'EN_APROBACION';
    case DocStatus.RECHAZADO:
      return 'RECHAZADO';
    case DocStatus.BORRADOR:
      return 'CARGADO';
    default:
      // Sin documento, o archivado (ya no cubre el requisito).
      return 'PENDIENTE';
  }
}

const BLOCKER_SUFFIX: Record<Exclude<RequirementStatus, 'APROBADO'>, string> = {
  PENDIENTE: 'sin cargar',
  CARGADO: 'sin enviar a aprobación',
  EN_APROBACION: 'en aprobación',
  RECHAZADO: 'rechazado',
};

/** Bloqueo que nombra el requisito que falta: «Falta aprobar: Manual técnico (sin cargar)». */
export function requirementBlocker(name: string, status: RequirementStatus): string | null {
  if (status === 'APROBADO') return null;
  return `Falta aprobar: ${name} (${BLOCKER_SUFFIX[status]}).`;
}

/** De varios documentos ligados a un requisito, el que lo representa: el activo; si no, el más reciente. */
export function pickRequirementDocument<
  D extends { status: string; createdAt: Date },
>(documents: readonly D[]): D | null {
  if (documents.length === 0) return null;
  const active = documents.filter(
    (d) => d.status !== DocStatus.RECHAZADO && d.status !== DocStatus.ARCHIVADA,
  );
  const pool = active.length > 0 ? active : documents;
  return [...pool].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
}

/** Progreso del checklist: aprobados sobre el total (100 % si no se exige nada). */
export function requirementsProgress(statuses: readonly RequirementStatus[]): {
  total: number;
  approved: number;
  percent: number;
} {
  const total = statuses.length;
  const approved = statuses.filter((s) => s === 'APROBADO').length;
  return { total, approved, percent: total === 0 ? 100 : Math.round((approved / total) * 100) };
}
