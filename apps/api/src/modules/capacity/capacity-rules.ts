/**
 * Reglas compartidas por los cálculos mensual y semanal de capacidad.
 */

/** Estados en que una solicitud ya no está viva: su plan no suma a «planificado» (D7). */
export const DEAD_REQUEST_STATES = ['RECHAZADA', 'RETIRADA', 'CERRADA'] as const;
