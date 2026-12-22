// Fase 2: solicitudes en todos los estados previos al plan (hasta COMPROMETIDA),
// con triage, activos y priorización. La ejecución continúa en la fase 3.
import { ACTORES as A, desplazar, iso } from '../lib.mjs';

const RESPONSABLE = { FIBI: 'lider@demo.local', FIID: 'lider@demo.local', FIAA: 'pablo.nieto@demo.local' };
const LIDER_DE = { FIBI: A.lider, FIID: A.lider, FIAA: 'pablo.nieto@demo.local' };

// Especificación de cada solicitud. `hasta` es el estado objetivo de esta fase.
export const SOLICITUDES = [
  { clave: 'R01', hasta: 'REGISTRADA', proc: 'FIBI', titulo: 'Tablero de ventas regional', solicitante: 'Marta Quintero', resultado: 'Ver ventas por región y vendedor con corte diario.', dias: 45 },
  { clave: 'R02', hasta: 'REGISTRADA', proc: null, titulo: 'Conciliación automática de facturas', libre: ['Ricardo Pineda', 'Operaciones'], resultado: 'Reducir la conciliación manual de facturas en un 70 %.', dias: 60 },
  { clave: 'R03', hasta: 'REGISTRADA', proc: 'FIID', titulo: 'Integración con pasarela de pagos', actor: A.integrante, solicitante: 'Julio Cárdenas', resultado: 'Recibir confirmaciones de pago en línea.', dias: 50, url: 'https://ejemplo.demo/requerimiento-pagos' },
  { clave: 'R04', hasta: 'EN_TRIAGE', proc: 'FIBI', titulo: 'Indicadores de cartera vencida', solicitante: 'Diana Ospina', resultado: 'Seguimiento semanal de cartera por antigüedad.', dias: 40, demanda: 'DESARROLLO', crit: 'ALTA', talla: 'M', horas: 80 },
  { clave: 'R05', hasta: 'DEVUELTA', proc: 'FIID', titulo: 'Exportación de nómina a banco', libre: ['Gustavo Mora', 'Finanzas'], resultado: 'Archivo plano para pagos de nómina.', dias: 35, motivoDevolucion: 'Falta definir el formato del banco y el responsable funcional del archivo.' },
  { clave: 'R06', hasta: 'RECHAZADA', proc: 'FIAA', titulo: 'Chatbot para soporte interno', solicitante: 'Esteban Lozano', resultado: 'Responder preguntas frecuentes de Talento Humano.', dias: 70, motivoRechazo: 'Se cubre con la herramienta corporativa de mesa de ayuda ya contratada.' },
  { clave: 'R07', hasta: 'BACKLOG_PRIORIZADO', proc: 'FIID', titulo: 'Sincronización de inventarios con proveedor', solicitante: 'Marta Quintero', resultado: 'Inventario actualizado cada hora.', dias: 55, demanda: 'EVOLUCION', crit: 'MEDIA', talla: 'L', horas: 160, puntajes: [3, 3, 2, 3, 3, 4, 3, 3] },
  { clave: 'R08', hasta: 'BACKLOG_PRIORIZADO', proc: 'FIBI', titulo: 'Tablero de rotación de personal', solicitante: 'Esteban Lozano', resultado: 'Rotación mensual por área y causa.', dias: 65, demanda: 'DESARROLLO', crit: 'ALTA', talla: 'S', horas: 40, puntajes: [5, 5, 4, 5, 4, 5, 4, 4] },
  { clave: 'R09', hasta: 'COMPROMETIDA', proc: 'FIAA', titulo: 'Modelo de predicción de demanda', solicitante: 'Julio Cárdenas', resultado: 'Pronóstico mensual de demanda por línea de producto.', dias: 120, demanda: 'EXPLORACION', crit: 'MEDIA', talla: 'XL', horas: 320, puntajes: [4, 4, 3, 3, 4, 3, 3, 4] },
  // Las siguientes llegan hasta COMPROMETIDA y la fase 3 las lleva al estado final indicado en `final`.
  { clave: 'R10', hasta: 'COMPROMETIDA', final: 'EN_PLANIFICACION', proc: 'FIBI', titulo: 'Cuadro de mando financiero', solicitante: 'Diana Ospina', resultado: 'Consolidado financiero mensual.', dias: 100, demanda: 'DESARROLLO', crit: 'ALTA', talla: 'L', horas: 140, puntajes: [4, 4, 4, 4, 3, 4, 4, 3] },
  { clave: 'R11', hasta: 'COMPROMETIDA', final: 'PLAN_ENVIADO', proc: 'FIID', titulo: 'Integración con ERP de compras', solicitante: 'Marta Quintero', resultado: 'Órdenes de compra sincronizadas con el ERP.', dias: 110, demanda: 'DESARROLLO', crit: 'ALTA', talla: 'L', horas: 150, puntajes: [4, 5, 4, 4, 4, 3, 4, 3], participantes: ['FIBI'] },
  { clave: 'R12', hasta: 'COMPROMETIDA', final: 'EN_EJECUCION', proc: 'FIBI', titulo: 'Portal de indicadores comerciales', solicitante: 'Julio Cárdenas', resultado: 'Indicadores comerciales en un solo portal.', dias: 90, demanda: 'DESARROLLO', crit: 'ALTA', talla: 'L', horas: 200, puntajes: [5, 4, 4, 5, 4, 4, 4, 4] },
  { clave: 'R13', hasta: 'COMPROMETIDA', final: 'EN_EJECUCION', proc: 'FIID', titulo: 'API de consulta de clientes', solicitante: 'Patricia Herrera', resultado: 'Servicio REST para consulta de clientes.', dias: 80, demanda: 'EVOLUCION', crit: 'MEDIA', talla: 'M', horas: 90, puntajes: [3, 4, 3, 3, 3, 4, 4, 3], participantes: ['FIBI'] },
  { clave: 'R14', hasta: 'COMPROMETIDA', final: 'EN_EJECUCION', proc: 'FIAA', titulo: 'Clasificación automática de correos', solicitante: 'Marta Quintero', resultado: 'Clasificar el correo entrante por tema.', dias: 75, demanda: 'EXPLORACION', crit: 'MEDIA', talla: 'M', horas: 100, puntajes: [3, 3, 3, 4, 3, 3, 3, 3] },
  { clave: 'R15', hasta: 'COMPROMETIDA', final: 'EN_VALIDACION', proc: 'FIBI', titulo: 'Reporte de ausentismo', solicitante: 'Esteban Lozano', resultado: 'Ausentismo por área y mes.', dias: 30, demanda: 'DESARROLLO', crit: 'BAJA', talla: 'S', horas: 40, puntajes: [3, 3, 3, 3, 3, 3, 4, 3] },
  { clave: 'R16', hasta: 'COMPROMETIDA', final: 'LISTA_PARA_LIBERAR', proc: 'FIID', titulo: 'Carga de catálogo de productos', solicitante: 'Julio Cárdenas', resultado: 'Catálogo cargado desde el sistema de origen.', dias: 28, demanda: 'DEUDA_TECNICA', crit: 'MEDIA', talla: 'S', horas: 36, puntajes: [3, 3, 3, 3, 3, 3, 3, 4] },
  { clave: 'R17', hasta: 'COMPROMETIDA', final: 'OPERATIVA', proc: 'FIBI', titulo: 'Panel de seguimiento presupuestal', solicitante: 'Diana Ospina', resultado: 'Presupuesto vs. ejecución por centro de costo.', dias: 20, demanda: 'DESARROLLO', crit: 'MEDIA', talla: 'S', horas: 32, puntajes: [4, 3, 3, 3, 3, 4, 4, 3] },
  { clave: 'R18', hasta: 'COMPROMETIDA', final: 'CERRADA', proc: 'FIBI', titulo: 'Informe mensual de gestión', solicitante: 'Patricia Herrera', resultado: 'Informe mensual automatizado.', dias: 15, demanda: 'DESARROLLO', crit: 'BAJA', talla: 'S', horas: 24, puntajes: [3, 3, 3, 3, 3, 3, 3, 3] },
  { clave: 'R19', hasta: 'COMPROMETIDA', final: 'CIERRE_SOLICITADO', proc: 'FIID', titulo: 'Migración de interfaces heredadas', solicitante: 'Marta Quintero', resultado: 'Interfaces antiguas migradas a la nueva plataforma.', dias: 10, demanda: 'DEUDA_TECNICA', crit: 'ALTA', talla: 'M', horas: 60, puntajes: [4, 3, 4, 3, 3, 4, 3, 3] },
  { clave: 'R20', hasta: 'COMPROMETIDA', final: 'EN_ESTABILIZACION', proc: 'FIID', titulo: 'Notificaciones de despacho a clientes', solicitante: 'Julio Cárdenas', resultado: 'Avisos automáticos de despacho.', dias: 12, demanda: 'EVOLUCION', crit: 'MEDIA', talla: 'S', horas: 30, puntajes: [3, 3, 3, 3, 3, 3, 3, 3] },
];

const PUNTOS = ['impact', 'alignment', 'riskControl', 'urgency', 'scope', 'dataAvailability', 'feasibility', 'reuse'];

export async function cargarSolicitudes(ctx) {
  const { api } = ctx;
  const jefe = A.jefe;
  const uid = (ident) => ctx.personas[ident]?.id;
  ctx.activosBase = {};

  for (const s of SOLICITUDES) {
    const actorCrea = s.actor ?? (s.proc ? LIDER_DE[s.proc] : A.lider);
    const cuerpo = {
      title: s.titulo,
      expectedResult: s.resultado,
      targetDate: iso(desplazar(s.dias)),
      initialCommitmentDate: iso(desplazar(s.dias)),
      functionalOwner: s.libre ? s.libre[0] : s.solicitante,
    };
    if (s.proc) cuerpo.mainProcessId = ctx.procesos[s.proc].id;
    if (s.solicitante) cuerpo.requesterId = ctx.solicitantes[s.solicitante]?.id;
    if (s.libre) { cuerpo.requesterName = s.libre[0]; cuerpo.requesterArea = s.libre[1]; }
    if (s.url) cuerpo.referenceUrl = s.url;
    const req = await api.paso(`crear ${s.clave}`, () => api.post(actorCrea, '/requests', cuerpo));
    if (!req) continue;
    ctx.solicitudes[s.clave] = { ...req, spec: s };
    if (s.hasta === 'REGISTRADA') continue;

    const lider = LIDER_DE[s.proc];
    const triage = {
      decision: s.hasta === 'DEVUELTA' ? 'DEVOLVER' : s.hasta === 'RECHAZADA' ? 'RECHAZAR' : 'CONTINUAR',
    };
    if (triage.decision === 'DEVOLVER') triage.reason = s.motivoDevolucion;
    else if (triage.decision === 'RECHAZAR') triage.reason = s.motivoRechazo;
    else {
      Object.assign(triage, {
        mainProcessId: ctx.procesos[s.proc].id,
        routeCode: { FIBI: 'BI', FIID: 'INTEGRACIONES', FIAA: 'IA' }[s.proc],
        demandTypeCode: s.demanda ?? 'DESARROLLO',
        criticalityCode: s.crit ?? 'MEDIA',
        sizeCode: s.talla ?? 'M',
        dataAvailabilityCode: 'SI',
        totalEffortHours: s.horas ?? 60,
        mainResponsibleUserId: uid(RESPONSABLE[s.proc]),
        participantProcessIds: (s.participantes ?? []).map((c) => ctx.procesos[c].id),
        dependencies: 'Acceso a las fuentes de datos del área solicitante.',
        notes: 'Triage de datos de prueba.',
      });
    }
    const t = await api.paso(`triage ${s.clave}`, () => api.post(lider, `/requests/${req.id}/triage`, triage));
    if (!t || s.hasta === 'EN_TRIAGE' || s.hasta === 'DEVUELTA' || s.hasta === 'RECHAZADA') continue;

    // Activo base (requisito de la priorización).
    const activo = await api.paso(`activo ${s.clave}`, () => api.post(jefe, '/assets', {
      processId: ctx.procesos[s.proc].id,
      name: `Activo ${s.clave}: ${s.titulo}`.slice(0, 120),
      generalDescription: `Activo base de la solicitud ${s.titulo}.`,
      ownerUserId: uid(RESPONSABLE[s.proc]),
      documentationRef: 'https://ejemplo.demo/documentacion',
    }));
    if (!activo) continue;
    ctx.activosBase[s.clave] = activo;
    await api.paso(`activar activo ${s.clave}`, () => api.post(jefe, `/assets/${activo.id}/status`, { targetStatus: 'ACTIVO' }));
    await api.paso(`asociar activo ${s.clave}`, () => api.post(lider, `/requests/${req.id}/asset`, { assetId: activo.id }));
    const cuerpoPri = { justification: 'Evaluación de datos de prueba.' };
    PUNTOS.forEach((k, i) => { cuerpoPri[k] = s.puntajes[i]; });
    const pr = await api.paso(`priorizar ${s.clave}`, () => api.post(lider, `/requests/${req.id}/priority`, cuerpoPri));
    if (!pr || s.hasta === 'BACKLOG_PRIORIZADO') continue;
    await api.paso(`aprobar compromiso ${s.clave}`, () => api.post(jefe, `/requests/${req.id}/approval`, { decision: 'APROBAR' }));
  }

  // Estado real según la API.
  for (const [k, v] of Object.entries(ctx.solicitudes)) {
    const r = await api.paso(`leer ${k}`, () => api.get(jefe, `/requests/${v.id}`));
    if (r) ctx.solicitudes[k] = { ...r, spec: v.spec };
  }
}
