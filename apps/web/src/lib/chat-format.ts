/**
 * Presentación del chat (BL-091). Módulo puro, sin DOM ni React: lo carga
 * Node en e2e/chat-lib.spec.ts. No contiene reglas de negocio; solo formato de
 * horas, contadores, iniciales y el parser del formato mínimo del texto.
 */

/** Largo por defecto del mensaje (parámetro MENSAJE_MAX_CARACTERES de la API; ella valida). */
export const CHAT_DEFAULT_MAX_LENGTH = 4000;

/** `99+` por encima de 99. */
export function formatBadge(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** Miles con espacio fino: 3250 → «3 250». */
export function formatThousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}

/** Dos letras mayúsculas con las iniciales del nombre. */
export function initialsOf(name: string): string {
  const words = name
    .replace(/^#/, '')
    .trim()
    .split(/\s+/)
    .filter((w) => w !== '');
  if (words.length === 0) return '?';
  const first = words[0].charAt(0);
  const second = words.length > 1 ? words[words.length - 1].charAt(0) : (words[0].charAt(1) ?? '');
  return `${first}${second}`.toUpperCase();
}

/** Minúsculas sin tildes, para búsquedas locales. */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const WEEKDAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000);
}

/** HH:mm en hora local. */
export function formatClock(iso: string | Date): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Hora de la fila de la lista: HH:mm hoy, «Ayer», día abreviado (6 días), «12 jul» o «12 jul 2025». */
export function rowTime(iso: string | Date, now: Date = new Date()): string {
  const d = new Date(iso);
  const diff = daysBetween(d, now);
  if (diff <= 0) return formatClock(d);
  if (diff === 1) return 'Ayer';
  if (diff <= 6) return WEEKDAYS_SHORT[d.getDay()];
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** Clave de día local (AAAA-MM-DD) para agrupar mensajes. */
export function dayKey(iso: string | Date): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Separador de día: «Hoy», «Ayer» o «lunes 14 de diciembre» (con año si no es el actual). */
export function dayLabel(iso: string | Date, now: Date = new Date()): string {
  const d = new Date(iso);
  const diff = daysBetween(d, now);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  const base = `${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} de ${d.getFullYear()}`;
}

/** Texto plano en una línea (vista previa): quita saltos y marcas del formato mínimo. */
export function flattenForPreview(body: string): string {
  return body
    .replace(/```/g, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

// ---------------------------------------------------------------- cuerpo

export type InlineNode =
  | { t: 'text'; text: string }
  | { t: 'code'; text: string }
  | { t: 'strong'; children: InlineNode[] }
  | { t: 'em'; children: InlineNode[] }
  | { t: 'link'; href: string; text: string }
  | { t: 'ref'; code: string }
  | { t: 'mention'; label: string };

export type BlockNode =
  | { t: 'paragraph'; children: InlineNode[] }
  | { t: 'pre'; text: string }
  | { t: 'list'; items: InlineNode[][] };

const CODE_PATTERN = String.raw`\bPRY-\d{4,}(?:-(?:F|T)\d+)?\b`;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Enlace http/https válido (sin javascript:, data: ni otros esquemas). */
export function safeHttpUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function pushText(out: InlineNode[], text: string): void {
  if (text === '') return;
  const last = out[out.length - 1];
  if (last && last.t === 'text') last.text += text;
  else out.push({ t: 'text', text });
}

/**
 * Formato mínimo en línea: `código`, **negrita**, _cursiva_, enlaces http(s),
 * códigos PRY-xxxx y menciones. Nunca produce HTML: devuelve nodos.
 */
export function parseInline(text: string, mentionLabels: readonly string[] = [], depth = 0): InlineNode[] {
  const labels = [...new Set(['@canal', '@aqui', ...mentionLabels])]
    .filter((l) => l.startsWith('@'))
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  const mentionPattern = `(?:${labels.join('|')})(?![\\p{L}\\p{N}_])`;
  const regex = new RegExp(
    [
      '(`[^`\\n]+`)',
      '(\\*\\*[^*\\n]+\\*\\*)',
      '((?<![\\p{L}\\p{N}_])_[^_\\n]+_(?![\\p{L}\\p{N}_]))',
      '(https?:\\/\\/[^\\s<>"]+)',
      `(${CODE_PATTERN})`,
      `(${mentionPattern})`,
    ].join('|'),
    'gu',
  );
  const out: InlineNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(regex)) {
    const index = match.index ?? 0;
    pushText(out, text.slice(cursor, index));
    const [full, code, strong, em, url, ref, mention] = match;
    cursor = index + full.length;
    if (code) {
      out.push({ t: 'code', text: code.slice(1, -1) });
    } else if (strong) {
      const inner = strong.slice(2, -2);
      out.push({
        t: 'strong',
        children: depth < 1 ? parseInline(inner, mentionLabels, depth + 1) : [{ t: 'text', text: inner }],
      });
    } else if (em) {
      const inner = em.slice(1, -1);
      out.push({
        t: 'em',
        children: depth < 1 ? parseInline(inner, mentionLabels, depth + 1) : [{ t: 'text', text: inner }],
      });
    } else if (url) {
      const trimmed = url.replace(/[.,;:!?)\]]+$/, '');
      const href = safeHttpUrl(trimmed);
      if (href) {
        out.push({ t: 'link', href, text: trimmed });
        pushText(out, url.slice(trimmed.length));
      } else {
        pushText(out, url);
      }
    } else if (ref) {
      out.push({ t: 'ref', code: ref });
    } else if (mention) {
      out.push({ t: 'mention', label: mention });
    }
  }
  pushText(out, text.slice(cursor));
  return out;
}

/** Bloques: párrafos, listas con «- » y bloques ``` ``` de código. */
export function parseBody(body: string, mentionLabels: readonly string[] = []): BlockNode[] {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  let paragraph: string[] = [];
  let list: InlineNode[][] = [];
  let fence: string[] | null = null;

  const flushParagraph = (): void => {
    if (paragraph.length > 0) {
      blocks.push({ t: 'paragraph', children: parseInline(paragraph.join('\n'), mentionLabels) });
      paragraph = [];
    }
  };
  const flushList = (): void => {
    if (list.length > 0) {
      blocks.push({ t: 'list', items: list });
      list = [];
    }
  };

  for (const line of lines) {
    if (line.trimStart().startsWith('```')) {
      if (fence === null) {
        flushParagraph();
        flushList();
        fence = [];
      } else {
        blocks.push({ t: 'pre', text: fence.join('\n') });
        fence = null;
      }
      continue;
    }
    if (fence !== null) {
      fence.push(line);
      continue;
    }
    if (line.startsWith('- ')) {
      flushParagraph();
      list.push(parseInline(line.slice(2), mentionLabels));
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  if (fence !== null) blocks.push({ t: 'pre', text: fence.join('\n') });
  flushParagraph();
  flushList();
  return blocks;
}

/** Códigos PRY-xxxx distintos del texto, hasta `max` (las fichas de un mensaje). */
export function extractCodes(body: string, max = 3): string[] {
  const found = body.match(new RegExp(CODE_PATTERN, 'g')) ?? [];
  return [...new Set(found)].slice(0, max);
}

// -------------------------------------------------------------- menciones

/** Consulta de mención en el cursor: `@` al inicio o tras espacio/salto, sin espacio después. */
export function mentionQueryAt(
  text: string,
  caret: number,
): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at === -1) return null;
  if (at > 0 && !/\s/.test(before.charAt(at - 1))) return null;
  const query = before.slice(at + 1);
  if (/\n/.test(query) || query.length > 40) return null;
  return { start: at, query };
}

/** Ids de las personas elegidas cuyo `@Nombre` sigue presente en el texto. */
export function pickedMentionIds(
  body: string,
  picked: ReadonlyArray<{ id: string; label: string }>,
): string[] {
  const ids = picked.filter((p) => body.includes(`@${p.label}`)).map((p) => p.id);
  return [...new Set(ids)];
}
