import { extensionOf } from '../storage/evidence-file';

/** Maestra de parámetros del cierre (el valor va en la etiqueta). */
export const CIERRE_PARAM_CATALOG = 'CIERRE_PARAM';
export const CIERRE_PARAM_CODES = {
  archivoMaxMb: 'ARCHIVO_MAX_MB',
  tiposArchivo: 'TIPOS_ARCHIVO',
} as const;

/** Valores por defecto seguros si el parámetro falta o es inválido. */
export const CIERRE_DEFAULTS = {
  archivoMaxMb: 25,
  tiposArchivo: [
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'png', 'jpg', 'zip', 'txt', 'md',
  ],
} as const;

/** Tope duro del tamaño configurable (MB). */
export const CIERRE_ARCHIVO_MAX_MB_LIMIT = 100;

export interface ClosureFileParams {
  maxMb: number;
  allowedExtensions: string[];
}

/** Entero positivo dentro del tope, o el valor por defecto. */
export function parseArchivoMaxMb(raw: string | null | undefined): number {
  const parsed = raw?.trim() ? Number(raw.trim()) : NaN;
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= CIERRE_ARCHIVO_MAX_MB_LIMIT
    ? parsed
    : CIERRE_DEFAULTS.archivoMaxMb;
}

/** Lista de extensiones (sin punto, minúsculas); si queda vacía, la de por defecto. */
export function parseTiposArchivo(raw: string | null | undefined): string[] {
  const list = (raw ?? '')
    .split(/[\s,;]+/)
    .map((item) => item.trim().replace(/^\./, '').toLowerCase())
    .filter((item) => /^[a-z0-9]{1,10}$/.test(item));
  return list.length > 0 ? [...new Set(list)] : [...CIERRE_DEFAULTS.tiposArchivo];
}

/** `jpg` admite también `jpeg`. */
export function extensionAllowed(fileName: string, allowed: readonly string[]): boolean {
  const ext = extensionOf(fileName);
  if (!ext) return false;
  if (allowed.includes(ext)) return true;
  return (ext === 'jpeg' && allowed.includes('jpg')) || (ext === 'jpg' && allowed.includes('jpeg'));
}
