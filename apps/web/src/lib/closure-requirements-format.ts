/**
 * Presentación de los documentos de cierre. Solo da formato: no calcula estados,
 * progreso ni permisos (los entrega la API).
 */

/** Tamaño legible: «640 KB», «2,4 MB». */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Dominio de un enlace sin «www.»; si no es una URL válida, el texto recibido. */
export function linkDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Resumen «3 de 5 aprobados». */
export function approvedSummary(approved: number, total: number): string {
  return `${approved} de ${total} ${approved === 1 && total === 1 ? 'aprobado' : 'aprobados'}`;
}

/** Texto de un conteo con su sustantivo en singular o plural. */
export function countLabel(count: number, one: string, other: string): string {
  return `${count} ${count === 1 ? one : other}`;
}

/** Correo con forma válida (la API vuelve a validar y normaliza). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
export function isEmailShape(value: string): boolean {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}

/** Enlace http o https de hasta 2000 caracteres. */
export function isWebLink(value: string): boolean {
  if (value.length > 2000) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
