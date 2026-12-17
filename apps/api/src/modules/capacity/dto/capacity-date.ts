/** Fecha de calendario `YYYY-MM-DD` en las entradas de la capacidad semanal. */
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** `userId` de la capacidad semanal: un UUID o `me` (quien consulta). */
export const USER_ID_OR_ME_PATTERN =
  /^(me|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
