// Fase 6: activos, documentos (texto y enlace), documentos requeridos para el cierre,
// documentos de cierre y cierres solicitados/aprobados.
import { ACTORES as A } from '../lib.mjs';
import { refrescar } from './03-ejecucion.mjs';

export async function cargarConocimiento(ctx) {
  const { api } = ctx;
  const jefe = A.jefe;
  const id = (i) => ctx.personas[i]?.id;

  // Activos adicionales con distintos estados.
  const extra = [
    ['FIBI', 'Modelo semántico de ventas', 'lider@demo.local', 'ACTIVO'],
    ['FIBI', 'Tablero ejecutivo de cartera', 'integrante@demo.local', 'BORRADOR'],
    ['FIID', 'API de consulta de clientes', 'carlos.ruiz@demo.local', 'ACTIVO'],
    ['FIID', 'Interfaz heredada de facturación', 'ana.torres@demo.local', 'RETIRADO'],
    ['FIAA', 'Modelo de clasificación de correos', 'pablo.nieto@demo.local', 'BORRADOR'],
    ['FIAA', 'Pipeline de entrenamiento mensual', 'sofia.mejia@demo.local', 'ACTIVO'],
  ];
  ctx.activos = {};
  for (const [proc, name, owner, destino] of extra) {
    const a = await api.paso(`activo ${name}`, () => api.post(jefe, '/assets', {
      processId: ctx.procesos[proc].id, name, ownerUserId: id(owner), generalDescription: `${name}: activo de datos de prueba.`,
      dependencies: 'Fuentes corporativas de datos.', documentationRef: 'https://ejemplo.demo/documentacion',
      visibleProcessIds: proc === 'FIBI' ? [ctx.procesos.FIID.id] : [],
    }));
    if (!a) continue;
    ctx.activos[name] = a;
    if (destino !== 'BORRADOR') await api.paso(`activar ${name}`, () => api.post(jefe, `/assets/${a.id}/status`, { targetStatus: 'ACTIVO' }));
    if (destino === 'RETIRADO') await api.paso(`retirar ${name}`, () => api.post(jefe, `/assets/${a.id}/status`, { targetStatus: 'RETIRADO', reason: 'Reemplazada por la nueva plataforma de integración.' }));
  }

  // Documentos en distintos estados.
  const docs = [
    ['Modelo semántico de ventas', 'Guía de uso del modelo semántico', 'TECNICA', 'TEXTO', '# Guía de uso\n\nEste documento describe las medidas y dimensiones del modelo semántico de ventas.\n\n- Ventas netas\n- Margen\n- Unidades', 'VIGENTE'],
    ['Modelo semántico de ventas', 'Manual de operación', 'OPERATIVA', 'ENLACE', 'https://ejemplo.demo/manuales/operacion-ventas', 'PENDIENTE'],
    ['API de consulta de clientes', 'Especificación funcional', 'FUNCIONAL', 'TEXTO', '# Especificación\n\nLa API expone consulta de clientes por identificador y por nombre.', 'RECHAZADO'],
    ['API de consulta de clientes', 'Contrato OpenAPI', 'TECNICA', 'ENLACE', 'https://ejemplo.demo/contratos/clientes.json', 'VIGENTE'],
    ['Tablero ejecutivo de cartera', 'Borrador de requerimientos', 'FUNCIONAL', 'TEXTO', '# Requerimientos\n\nPendiente de completar con Finanzas.', 'BORRADOR'],
    ['Pipeline de entrenamiento mensual', 'Procedimiento de reentrenamiento', 'OPERATIVA', 'TEXTO', '# Procedimiento\n\n1. Extraer datos\n2. Entrenar\n3. Evaluar', 'ARCHIVADA'],
  ];
  ctx.documentos = [];
  for (const [activo, titulo, cat, kind, contenido, destino] of docs) {
    const a = ctx.activos[activo];
    if (!a) continue;
    const proc = Object.values(ctx.procesos).find((p) => p.id === a.processId)?.code;
    const autor = proc === 'FIAA' ? 'pablo.nieto@demo.local' : proc === 'FIID' ? 'carlos.ruiz@demo.local' : A.lider;
    const cuerpo = { assetId: a.id, title: titulo, categoryCode: cat, kind };
    if (kind === 'TEXTO') cuerpo.content = contenido; else cuerpo.linkUrl = contenido;
    const d = await api.paso(`documento ${titulo}`, () => api.post(autor, '/documents', cuerpo));
    if (!d) continue;
    ctx.documentos.push(d);
    if (destino === 'BORRADOR') continue;
    await api.paso(`enviar a aprobación ${titulo}`, () => api.post(autor, `/documents/${d.id}/submit-approval`));
    if (destino === 'VIGENTE' || destino === 'ARCHIVADA') await api.paso(`aprobar ${titulo}`, () => api.post(jefe, `/documents/${d.id}/review`, { decision: 'APROBAR' }));
    if (destino === 'RECHAZADO') await api.paso(`rechazar ${titulo}`, () => api.post(jefe, `/documents/${d.id}/review`, { decision: 'RECHAZAR', reason: 'Falta describir los errores y los códigos de respuesta.' }));
    if (destino === 'ARCHIVADA') await api.paso(`archivar ${titulo}`, () => api.post(jefe, `/documents/${d.id}/status`, { targetStatus: 'ARCHIVADA', reason: 'Procedimiento reemplazado.' }));
  }
  // Una nueva versión de un documento vigente (vuelve a borrador).
  const vigente = ctx.documentos[0];
  if (vigente) await api.paso('nueva versión', () => api.post(A.lider, `/documents/${vigente.id}/versions`, { kind: 'TEXTO', content: '# Guía de uso (v2)\n\nSe agregan las medidas de devoluciones.' }));

  await cierres(ctx);
}

async function cierres(ctx) {
  const { api } = ctx;
  const jefe = A.jefe;
  // Documentos requeridos para el cierre.
  const existentes = (await api.paso('requisitos existentes', () => api.get(jefe, '/closure/requirements'))) ?? [];
  const nombres = new Set(existentes.map((r) => r.name));
  const nuevos = [
    { scope: 'BASE', name: 'Acta de entrega y aceptación', instructions: 'Acta firmada por el solicitante y el líder del proceso.', sortOrder: 1 },
    { scope: 'BASE', name: 'Manual de usuario', instructions: 'Guía breve de uso para el solicitante.', sortOrder: 2 },
    { scope: 'PROCESO', processId: ctx.procesos.FIBI.id, name: 'Diccionario de datos', instructions: 'Campos, tipos y reglas de cada tabla del tablero.', sortOrder: 3 },
  ];
  for (const n of nuevos) if (!nombres.has(n.name)) await api.paso(`requisito ${n.name}`, () => api.post(jefe, '/closure/requirements', n));

  const reqs = async (sol) => (await api.paso(`checklist ${sol.code}`, () => api.get(jefe, `/requests/${sol.id}/closure/requirements`))) ?? [];
  const cargarDocs = async (clave, destino) => {
    const sol = ctx.solicitudes[clave];
    const activo = ctx.activosBase[clave];
    if (!sol || !activo) return;
    const lista = await reqs(sol);
    const items = Array.isArray(lista) ? lista : lista.items ?? lista.requirements ?? [];
    for (const it of items) {
      const requirementId = it.requirementId ?? it.id;
      const nombre = it.name ?? it.requirementName ?? 'Documento de cierre';
      const d = await api.paso(`doc cierre ${clave} ${nombre}`, () => api.post(A.lider, '/documents', {
        assetId: activo.id, requestId: sol.id, requirementId, title: `${nombre} - ${sol.code}`, categoryCode: 'CIERRE', kind: 'ENLACE',
        linkUrl: `https://ejemplo.demo/cierre/${sol.code}/${encodeURIComponent(nombre)}`,
      }));
      if (!d) continue;
      await api.paso(`enviar doc cierre ${clave}`, () => api.post(A.lider, `/documents/${d.id}/submit-approval`));
      if (destino === 'APROBAR') await api.paso(`aprobar doc cierre ${clave}`, () => api.post(jefe, `/documents/${d.id}/review`, { decision: 'APROBAR' }));
      if (destino === 'MIXTO') {
        const rechazar = items.indexOf(it) === 1;
        if (items.indexOf(it) === 0) await api.paso('aprobar doc cierre', () => api.post(jefe, `/documents/${d.id}/review`, { decision: 'APROBAR' }));
        if (rechazar) await api.paso('rechazar doc cierre', () => api.post(jefe, `/documents/${d.id}/review`, { decision: 'RECHAZAR', reason: 'El enlace no abre; sube la versión firmada.' }));
      }
    }
  };
  await cargarDocs('R18', 'APROBAR');
  await cargarDocs('R19', 'APROBAR');
  await cargarDocs('R16', 'MIXTO'); // proyecto con documentos pendientes y rechazados (Mi trabajo)

  // Intento de carga de un archivo: requiere S3, que este entorno no conecta.
  const r16 = ctx.solicitudes.R16;
  if (r16 && ctx.activosBase.R16) {
    const form = new FormData();
    form.set('assetId', ctx.activosBase.R16.id);
    form.set('requestId', r16.id);
    form.set('title', 'Acta firmada (archivo)');
    form.set('categoryCode', 'CIERRE');
    form.set('file', new Blob(['Acta de prueba'], { type: 'application/pdf' }), 'acta.pdf');
    try {
      await api.llamar(A.lider, 'POST', '/documents/upload', undefined, { form });
      ctx.limitaciones.push('La carga de archivos (POST /documents/upload) respondió correctamente: revisar si el almacenamiento quedó conectado.');
    } catch (e) {
      ctx.limitaciones.push(`Carga de archivos no disponible sin almacenamiento S3 (no se conecta en este entorno): POST /documents/upload -> ${e.status}. Los documentos de cierre de este conjunto son enlaces.`);
    }
  }

  // Cierres: R18 solicitado y aprobado (CERRADA); R19 solicitado y pendiente de decisión.
  const r18 = ctx.solicitudes.R18;
  const r19 = ctx.solicitudes.R19;
  if (r18) {
    await api.paso('solicitar cierre R18', () => api.post(A.lider, `/requests/${r18.id}/closure`));
    await api.paso('aprobar cierre R18', () => api.post(jefe, `/requests/${r18.id}/closure/decision`, { decision: 'APROBAR' }));
  }
  if (r19) await api.paso('solicitar cierre R19', () => api.post(A.lider, `/requests/${r19.id}/closure`));
  await refrescar(ctx);
}
