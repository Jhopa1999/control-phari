/**
 * Funciones puras de texto del chat (BL-091): normalización del cuerpo del
 * mensaje, detección de @canal y @aqui y vista previa. La API guarda el texto
 * plano tal cual (sin HTML); la web lo renderiza de forma segura.
 */

/** Recorta, unifica saltos de línea y quita caracteres de control (salvo salto y tabulación). */
export function normalizeBody(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

/** Menciones colectivas escritas en el texto: `@canal` y `@aqui` (con o sin tilde). */
export interface BroadcastMentions {
  canal: boolean;
  aqui: boolean;
}

const TOKEN_END = '(?![\\p{L}\\p{N}_])';
const CANAL_RE = new RegExp(`(?<![\\p{L}\\p{N}_@])@canal${TOKEN_END}`, 'iu');
const AQUI_RE = new RegExp(`(?<![\\p{L}\\p{N}_@])@aqu[ií]${TOKEN_END}`, 'iu');

export function detectBroadcastMentions(body: string): BroadcastMentions {
  return { canal: CANAL_RE.test(body), aqui: AQUI_RE.test(body) };
}

/** Vista previa de una línea para notificaciones y listas. */
export function previewText(body: string, max = 80): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, Math.max(max - 1, 0)).trimEnd()}…`;
}

/** Nombre de canal o grupo: recorta y colapsa espacios. */
export function normalizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}
