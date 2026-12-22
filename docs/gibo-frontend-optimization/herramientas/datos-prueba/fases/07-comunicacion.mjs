// Fase 7: conversaciones de chat (directos, grupos y canales), mensajes y lecturas;
// además verifica las notificaciones que generaron las fases anteriores.
import { ACTORES as A } from '../lib.mjs';

export async function cargarComunicacion(ctx) {
  const { api } = ctx;
  const id = (i) => ctx.personas[i]?.id;

  // Mensajes directos.
  const directos = [
    [A.lider, 'integrante@demo.local', ['Hola, ¿pudiste revisar el modelo de datos?', 'Sí, lo dejé en revisión esta mañana.', 'Perfecto, lo reviso hoy y te aviso.']],
    [A.integrante, 'laura.vega@demo.local', ['¿Tienes el acceso al ambiente de pruebas?', 'Aún no, lo pedí ayer.']],
    [A.jefe, 'carlos.ruiz@demo.local', ['Necesito el estado de la integración con el ERP para el comité.']],
  ];
  for (const [de, con, mensajes] of directos) {
    const c = await api.paso(`directo ${de}-${con}`, () => api.post(de, '/chat/direct', { userId: id(con) }));
    if (!c) continue;
    let turno = de;
    for (const m of mensajes) {
      await api.paso('mensaje directo', () => api.post(turno, `/chat/conversations/${c.id}/messages`, { body: m }));
      turno = turno === de ? con : de;
    }
  }

  // Grupo del proyecto con menciones.
  const grupo = await api.paso('grupo portal comercial', () => api.post(A.lider, '/chat/conversations', {
    type: 'GRUPO', name: 'Equipo portal comercial', memberIds: [id('integrante@demo.local'), id('laura.vega@demo.local'), id(A.jefe)],
  }));
  if (grupo) {
    const m1 = await api.paso('mensaje grupo 1', () => api.post(A.lider, `/chat/conversations/${grupo.id}/messages`, { body: 'Recordatorio: la validación con Comercial es el jueves.' }));
    await api.paso('mensaje grupo 2', () => api.post('laura.vega@demo.local', `/chat/conversations/${grupo.id}/messages`, { body: '@Líder entendido, preparo la demostración.', mentionUserIds: [id(A.lider)] }));
    const m3 = await api.paso('mensaje grupo 3', () => api.post(A.integrante, `/chat/conversations/${grupo.id}/messages`, { body: 'Mensaje con un error que se corregirá.' }));
    if (m3) {
      await api.paso('editar mensaje', () => api.patch(A.integrante, `/chat/messages/${m3.id}`, { body: 'Mensaje corregido: los datos de ventas ya están cargados.' }));
    }
    const m4 = await api.paso('mensaje a eliminar', () => api.post(A.integrante, `/chat/conversations/${grupo.id}/messages`, { body: 'Mensaje enviado por equivocación.' }));
    if (m4) await api.paso('eliminar mensaje', () => api.del(A.integrante, `/chat/messages/${m4.id}`));
    if (m1) await api.paso('marcar leído', () => api.post(A.jefe, `/chat/conversations/${grupo.id}/read`, { messageId: m1.id }));
  }

  // Canal público de anuncios y canal privado.
  const publico = await api.paso('canal público', () => api.post(A.jefe, '/chat/conversations', {
    type: 'CANAL', name: 'anuncios-area', description: 'Anuncios generales del área de Analítica.', visibility: 'PUBLICO', announceOnly: true,
    memberIds: [id(A.lider), id('integrante@demo.local')],
  }));
  if (publico) {
    await api.paso('anuncio 1', () => api.post(A.jefe, `/chat/conversations/${publico.id}/messages`, { body: 'Bienvenidos al canal de anuncios del área.' }));
    await api.paso('anuncio 2', () => api.post(A.jefe, `/chat/conversations/${publico.id}/messages`, { body: 'El jueves hay corte de servicio programado de 6 a 8 p. m.' }));
    await api.paso('unirse canal', () => api.post('sofia.mejia@demo.local', `/chat/conversations/${publico.id}/join`));
  }
  const privado = await api.paso('canal privado', () => api.post(A.lider, '/chat/conversations', {
    type: 'CANAL', name: 'lideres-proceso', description: 'Coordinación entre líderes.', visibility: 'PRIVADO',
    memberIds: [id('carlos.ruiz@demo.local'), id('pablo.nieto@demo.local')],
  }));
  if (privado) await api.paso('mensaje canal privado', () => api.post('carlos.ruiz@demo.local', `/chat/conversations/${privado.id}/messages`, { body: 'Propongo unificar los criterios de priorización entre procesos.' }));

  // Asistente del portal: requiere un modelo; solo se intenta si el entorno lo habilita.
  const estado = await api.paso('estado del asistente', () => api.get(A.jefe, '/assistant/status'));
  if (estado && estado.available === false) {
    ctx.limitaciones.push(`El asistente del portal no está disponible en este entorno (${estado.reason ?? 'sin modelo configurado'}); no se crean conversaciones del asistente. Usa el chat entre personas.`);
  }

  // Notificaciones: las generan las acciones anteriores; se marca algo como leído para variar.
  const n = await api.paso('notificaciones lider', () => api.get(A.lider, '/notifications'));
  const items = n?.items ?? n?.notifications ?? [];
  if (items.length > 1) await api.paso('leer una notificación', () => api.post(A.lider, `/notifications/${items[items.length - 1].id}/read`));
}
