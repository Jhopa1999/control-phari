/**
 * Parámetros de la capacidad semanal (BL-087). Viven en la maestra
 * `CAPACITY_PARAM` (el número va en `label`, como `AUTH_PARAM`) y se editan en
 * Maestras; el código lleva estos valores por defecto si faltan o son inválidos.
 */
export const CAPACITY_PARAM_CATALOG = 'CAPACITY_PARAM';

export const CAPACITY_PARAM_CODES = {
  factorDedicacion: 'FACTOR_DEDICACION',
  umbralHolgura: 'UMBRAL_HOLGURA',
  umbralLimite: 'UMBRAL_LIMITE',
  semanasVista: 'SEMANAS_VISTA',
} as const;

export interface CapacityParams {
  /** Porcentaje planificable de la jornada (1 a 100). */
  factorDedicacion: number;
  /** Utilización menor o igual: HOLGURA (0 a 100). */
  umbralHolgura: number;
  /** Utilización desde aquí hasta 100: EN_LIMITE (0 a 100, mayor que la holgura). */
  umbralLimite: number;
  /** Semanas que muestra la matriz (1 a 26). */
  semanasVista: number;
}

export const CAPACITY_PARAM_DEFAULTS: Readonly<CapacityParams> = {
  factorDedicacion: 100,
  umbralHolgura: 70,
  umbralLimite: 90,
  semanasVista: 6,
};

/** Máximo de semanas que se pueden pedir a `GET /capacity/weekly`. */
export const MAX_WEEKS = 26;

function parseInteger(
  raw: string | undefined,
  min: number,
  max: number,
): number | null {
  const text = (raw ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/**
 * Filas `{ code, label }` de la maestra -> parámetros. Cada valor ausente o
 * fuera de rango vuelve a su defecto; si los umbrales quedan incoherentes
 * (holgura >= límite), ambos vuelven al defecto.
 */
export function parseCapacityParams(
  rows: ReadonlyArray<{ code: string; label: string }>,
): CapacityParams {
  const byCode = new Map(rows.map((row) => [row.code, row.label]));
  const d = CAPACITY_PARAM_DEFAULTS;
  const factorDedicacion =
    parseInteger(byCode.get(CAPACITY_PARAM_CODES.factorDedicacion), 1, 100) ??
    d.factorDedicacion;
  let umbralHolgura =
    parseInteger(byCode.get(CAPACITY_PARAM_CODES.umbralHolgura), 0, 100) ??
    d.umbralHolgura;
  let umbralLimite =
    parseInteger(byCode.get(CAPACITY_PARAM_CODES.umbralLimite), 0, 100) ??
    d.umbralLimite;
  if (umbralHolgura >= umbralLimite) {
    umbralHolgura = d.umbralHolgura;
    umbralLimite = d.umbralLimite;
  }
  const semanasVista =
    parseInteger(byCode.get(CAPACITY_PARAM_CODES.semanasVista), 1, MAX_WEEKS) ??
    d.semanasVista;
  return { factorDedicacion, umbralHolgura, umbralLimite, semanasVista };
}
