import { VISIBLE_CODE_PATTERN, VISIBLE_CODE_MAX_LENGTH, normalizeVisibleCode } from '../plan/visible-code';
import { PROJECT_NOTE_REFS_MAX } from './project-note.constants';

/**
 * Funciones puras de texto de la bitácora (BL-095). La nota se guarda como texto
 * plano (sin HTML) con el mismo formato mínimo que el chat: la normalización y
 * la vista previa son las del chat (`chat-text.ts`).
 */
export { normalizeBody, previewText } from '../chat/chat-text';

const CODE_IN_TEXT = /(?<![\p{L}\p{N}_-])PRY-\d{4,}(?:-[FT]\d+)?(?![\p{L}\p{N}_-])/giu;

/**
 * IDs visibles de solicitud, fase o tarea escritos en el texto (`PRY-0042`,
 * `PRY-0042-F2`, `PRY-0042-T07`), sin distinguir mayúsculas, en forma canónica y
 * sin repetidos. Los de fase se devuelven para que quien llama decida; las
 * citas que se guardan son las de solicitud y tarea. Máximo `PROJECT_NOTE_REFS_MAX`.
 */
export function extractVisibleCodes(body: string): string[] {
  const found = new Set<string>();
  for (const match of body.matchAll(CODE_IN_TEXT)) {
    const code = normalizeVisibleCode(match[0]);
    if (code.length > VISIBLE_CODE_MAX_LENGTH || !VISIBLE_CODE_PATTERN.test(code)) continue;
    found.add(code);
    if (found.size >= PROJECT_NOTE_REFS_MAX) break;
  }
  return [...found];
}

/** Separa los códigos citados en solicitudes y tareas (las fases no se guardan). */
export function splitCodes(codes: readonly string[]): { requestCodes: string[]; taskCodes: string[] } {
  const requestCodes: string[] = [];
  const taskCodes: string[] = [];
  for (const code of codes) {
    if (/^PRY-\d+$/.test(code)) requestCodes.push(code);
    else if (/-T\d+$/.test(code)) taskCodes.push(code);
  }
  return { requestCodes, taskCodes };
}