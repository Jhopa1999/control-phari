/**
 * Parámetros del chat (BL-091). Viven en la maestra `CHAT_PARAM` (el valor va
 * en `label`, como `AUTH_PARAM` y `CAPACITY_PARAM`) y se editan en Maestras; el
 * código lleva estos valores por defecto si faltan o son inválidos.
 */
export const CHAT_PARAM_CATALOG = 'CHAT_PARAM';

export const CHAT_PARAM_CODES = {
  canalesProceso: 'CANALES_PROCESO',
  edicionMinutos: 'EDICION_MINUTOS',
  mensajeMaxCaracteres: 'MENSAJE_MAX_CARACTERES',
  grupoMaxMiembros: 'GRUPO_MAX_MIEMBROS',
  envioMaxPorMinuto: 'ENVIO_MAX_POR_MINUTO',
  mencionCanalMax: 'MENCION_CANAL_MAX',
  retencionDias: 'RETENCION_DIAS',
} as const;

export interface ChatParams {
  /** Mantiene un canal automático por proceso sincronizado con los grants. */
  canalesProceso: boolean;
  /** Minutos que el autor puede editar su mensaje (0 = no se edita). */
  edicionMinutos: number;
  /** Largo máximo de un mensaje. */
  mensajeMaxCaracteres: number;
  /** Miembros máximos de un grupo. */
  grupoMaxMiembros: number;
  /** Mensajes por persona y por minuto. */
  envioMaxPorMinuto: number;
  /** Tamaño hasta el que cualquier miembro puede usar @canal. */
  mencionCanalMax: number;
  /** Días de retención (0 = indefinida). La purga aún no se implementa. */
  retencionDias: number;
}

export const CHAT_PARAM_DEFAULTS: Readonly<ChatParams> = {
  canalesProceso: true,
  edicionMinutos: 15,
  mensajeMaxCaracteres: 4000,
  grupoMaxMiembros: 20,
  envioMaxPorMinuto: 30,
  mencionCanalMax: 50,
  retencionDias: 0,
};

function parseInteger(raw: string | undefined, min: number, max: number): number | null {
  const text = (raw ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

/**
 * Filas `{ code, label }` de la maestra -> parámetros. Un valor ausente o
 * fuera de rango vuelve a su defecto.
 */
export function parseChatParams(rows: ReadonlyArray<{ code: string; label: string }>): ChatParams {
  const byCode = new Map(rows.map((row) => [row.code, row.label]));
  const d = CHAT_PARAM_DEFAULTS;
  const flag = parseInteger(byCode.get(CHAT_PARAM_CODES.canalesProceso), 0, 1);
  return {
    canalesProceso: flag === null ? d.canalesProceso : flag === 1,
    edicionMinutos:
      parseInteger(byCode.get(CHAT_PARAM_CODES.edicionMinutos), 0, 1440) ?? d.edicionMinutos,
    mensajeMaxCaracteres:
      parseInteger(byCode.get(CHAT_PARAM_CODES.mensajeMaxCaracteres), 1, 20000) ??
      d.mensajeMaxCaracteres,
    grupoMaxMiembros:
      parseInteger(byCode.get(CHAT_PARAM_CODES.grupoMaxMiembros), 3, 200) ?? d.grupoMaxMiembros,
    envioMaxPorMinuto:
      parseInteger(byCode.get(CHAT_PARAM_CODES.envioMaxPorMinuto), 1, 600) ?? d.envioMaxPorMinuto,
    mencionCanalMax:
      parseInteger(byCode.get(CHAT_PARAM_CODES.mencionCanalMax), 1, 1000) ?? d.mencionCanalMax,
    retencionDias:
      parseInteger(byCode.get(CHAT_PARAM_CODES.retencionDias), 0, 3650) ?? d.retencionDias,
  };
}
