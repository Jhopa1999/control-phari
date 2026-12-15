import { DONE_COMMITMENT_STATES } from './minutes';

/**
 * Tonos de vencimiento de un compromiso en el correo y el PDF del acta, con la
 * paleta de marca GIBO (claro y oscuro). El tono lo da el vencimiento; la
 * etiqueta de estado y el matiz relativo («hace 3 d») acompañan siempre al color
 * para que el color no sea el único portador de información.
 */
export type DueTone = 'VENCIDO' | 'POR_VENCER' | 'EN_PLAZO' | 'SIN_FECHA' | 'CERRADO';

export const DUE_TONES: readonly DueTone[] = [
  'VENCIDO',
  'POR_VENCER',
  'EN_PLAZO',
  'SIN_FECHA',
  'CERRADO',
];

export interface ToneColors {
  /** Fondo tenue de la fila. */
  rowBg: string;
  /** Filete izquierdo de la fila. */
  rule: string;
  /** Fondo de la insignia de estado. */
  badgeBg: string;
  /** Texto de la insignia y del matiz relativo. */
  badgeFg: string;
}

export const TONES_LIGHT: Readonly<Record<DueTone, ToneColors>> = {
  VENCIDO: { rowBg: '#FFF5F5', rule: '#D14343', badgeBg: '#FDE8E8', badgeFg: '#9B1C1C' },
  POR_VENCER: { rowBg: '#FFFBEB', rule: '#B86E00', badgeBg: '#FEF3C7', badgeFg: '#7A4B00' },
  EN_PLAZO: { rowBg: '#FFFFFF', rule: '#2E9E5B', badgeBg: '#E3F6EA', badgeFg: '#14663A' },
  SIN_FECHA: { rowBg: '#FFFFFF', rule: '#7A869C', badgeBg: '#EEF1F5', badgeFg: '#4B5B78' },
  CERRADO: { rowBg: '#FFFFFF', rule: '#145CCB', badgeBg: '#E6EEFB', badgeFg: '#0F2557' },
};

export const TONES_DARK: Readonly<Record<DueTone, ToneColors>> = {
  VENCIDO: { rowBg: '#3A1A2B', rule: '#FF8A8A', badgeBg: '#5C1A24', badgeFg: '#FFB4B4' },
  POR_VENCER: { rowBg: '#33290F', rule: '#F5B642', badgeBg: '#4A3500', badgeFg: '#FFD98A' },
  EN_PLAZO: { rowBg: '#0F2557', rule: '#58D68D', badgeBg: '#0F4A2B', badgeFg: '#9BE7B8' },
  SIN_FECHA: { rowBg: '#0F2557', rule: '#8A97B3', badgeBg: '#2A3F66', badgeFg: '#D5DDEC' },
  CERRADO: { rowBg: '#0F2557', rule: '#20BFD1', badgeBg: '#1B3470', badgeFg: '#E6EEFB' },
};

/** Días de anticipación hasta los que un compromiso se marca «por vencer». */
export const MINUTES_DUE_SOON_DAYS = 3;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Diferencia en días enteros entre dos fechas YYYY-MM-DD (b - a). */
function dayDiff(a: string, b: string): number | null {
  const ma = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a);
  const mb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b);
  if (!ma || !mb) return null;
  const ta = Date.UTC(Number(ma[1]), Number(ma[2]) - 1, Number(ma[3]));
  const tb = Date.UTC(Number(mb[1]), Number(mb[2]) - 1, Number(mb[3]));
  return Math.round((tb - ta) / MS_PER_DAY);
}

export interface DueInfo {
  tone: DueTone;
  /** «hace 3 d», «hoy», «en 2 d»; null si no aplica. */
  nuance: string | null;
}

/**
 * Tono y matiz de un compromiso. `today` es el día local del portal (YYYY-MM-DD).
 * Un compromiso terminado (completado o archivado) es «Cerrado»; uno abierto sin
 * fecha, «Sin fecha».
 */
export function dueInfoOf(dueDate: string | null, state: string, today: string): DueInfo {
  if (DONE_COMMITMENT_STATES.has(state)) return { tone: 'CERRADO', nuance: null };
  const days = dueDate ? dayDiff(today, dueDate) : null;
  if (days === null) return { tone: 'SIN_FECHA', nuance: null };
  if (days < 0) return { tone: 'VENCIDO', nuance: `hace ${-days} d` };
  if (days <= MINUTES_DUE_SOON_DAYS) {
    return { tone: 'POR_VENCER', nuance: days === 0 ? 'hoy' : `en ${days} d` };
  }
  return { tone: 'EN_PLAZO', nuance: null };
}

/** Etiquetas en lenguaje llano de RECORD_STATE (las mismas que usa la web). */
const COMMITMENT_STATE_LABEL: Readonly<Record<string, string>> = {
  BORRADOR: 'Borrador',
  EN_CURSO: 'En curso',
  BLOQUEADO: 'Bloqueado',
  COMPLETADO: 'Completado',
  ARCHIVADO: 'Archivado',
};

export function commitmentStateLabel(state: string): string {
  return COMMITMENT_STATE_LABEL[state] ?? state;
}

/** Relación de contraste WCAG 2.x entre dos colores #RRGGBB. */
export function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const l1 = luminance(foreground);
  const l2 = luminance(background);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
