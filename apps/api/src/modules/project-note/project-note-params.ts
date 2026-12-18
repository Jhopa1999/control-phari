/**
 * Parámetros de la bitácora (BL-095). Viven en la maestra `PROJECT_NOTE_PARAM`
 * (el valor va en `label`, como `CHAT_PARAM`) y se editan en Maestras; el código
 * lleva estos valores por defecto si faltan o son inválidos.
 */
export const PROJECT_NOTE_PARAM_CATALOG = 'PROJECT_NOTE_PARAM';

export const PROJECT_NOTE_PARAM_CODES = {
  edicionMinutos: 'EDICION_MINUTOS',
  notaMaxCaracteres: 'NOTA_MAX_CARACTERES',
  envioMaxPorMinuto: 'ENVIO_MAX_POR_MINUTO',
  cierreRestriccionObligatorio: 'CIERRE_RESTRICCION_OBLIGATORIO',
} as const;

export interface ProjectNoteParams {
  /** Minutos que el autor puede editar su nota (0 = no se edita). */
  edicionMinutos: number;
  /** Largo máximo de una nota. */
  notaMaxCaracteres: number;
  /** Notas por persona y por minuto. */
  envioMaxPorMinuto: number;
  /** Exige nota de cierre al desbloquear. */
  cierreRestriccionObligatorio: boolean;
}

export const PROJECT_NOTE_PARAM_DEFAULTS: Readonly<ProjectNoteParams> = {
  edicionMinutos: 15,
  notaMaxCaracteres: 4000,
  envioMaxPorMinuto: 20,
  cierreRestriccionObligatorio: false,
};

function parseInteger(raw: string | undefined, min: number, max: number): number | null {
  const text = (raw ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/** Filas `{ code, label }` de la maestra -> parámetros. Un valor ausente o fuera de rango vuelve a su defecto. */
export function parseProjectNoteParams(
  rows: ReadonlyArray<{ code: string; label: string }>,
): ProjectNoteParams {
  const byCode = new Map(rows.map((row) => [row.code, row.label]));
  const d = PROJECT_NOTE_PARAM_DEFAULTS;
  const flag = parseInteger(byCode.get(PROJECT_NOTE_PARAM_CODES.cierreRestriccionObligatorio), 0, 1);
  return {
    edicionMinutos:
      parseInteger(byCode.get(PROJECT_NOTE_PARAM_CODES.edicionMinutos), 0, 1440) ?? d.edicionMinutos,
    notaMaxCaracteres:
      parseInteger(byCode.get(PROJECT_NOTE_PARAM_CODES.notaMaxCaracteres), 1, 20000) ??
      d.notaMaxCaracteres,
    envioMaxPorMinuto:
      parseInteger(byCode.get(PROJECT_NOTE_PARAM_CODES.envioMaxPorMinuto), 1, 600) ??
      d.envioMaxPorMinuto,
    cierreRestriccionObligatorio:
      flag === null ? d.cierreRestriccionObligatorio : flag === 1,
  };
}