// Fase 1: áreas, procesos, usuarios de los 4 roles, grants y solicitantes.
import { ACTORES as A } from '../lib.mjs';

export async function cargarEstructura(ctx) {
  const { api } = ctx;
  const jefe = A.jefe;

  // Procesos del seed (FIBI, FIID, FIAA) y área Analítica.
  for (const p of await api.get(jefe, '/processes')) ctx.procesos[p.code] = p;
  const areas = await api.get(jefe, '/areas');
  ctx.areas = { ANALITICA: areas.find((a) => a.code === 'ANALITICA') };

  // Áreas adicionales (las que piden los solicitantes).
  for (const [code, name, sortOrder] of [['OPERACIONES', 'Operaciones', 1], ['COMERCIAL', 'Comercial', 2], ['FINANZAS', 'Finanzas', 3], ['TALENTO', 'Talento Humano', 4]]) {
    const a = await api.paso(`área ${code}`, () => api.post(jefe, '/areas', { code, name, sortOrder }));
    if (a) ctx.areas[code] = a;
  }
  for (const a of await api.get(jefe, '/areas')) ctx.areas[a.code] = a;
  // Un proceso de coordinación extra para variedad de datos.
  const coord = await api.paso('proceso COORD', () => api.post(jefe, '/processes', { code: 'FICO', name: 'Coordinación', areaId: ctx.areas.ANALITICA.id, kind: 'COORDINATION', sortOrder: 4, framework: 'INS-007' }));
  if (coord) ctx.procesos.FICO = coord;

  // Usuarios: los 4 de desarrollo ya existen (seed); se añaden personas para repartir carga.
  const usuarios = await api.get(jefe, '/users');
  for (const u of usuarios) ctx.personas[u.identifier] = u;
  const nuevos = [
    ['ana.torres@demo.local', 'Ana Torres'],
    ['carlos.ruiz@demo.local', 'Carlos Ruiz'],
    ['sofia.mejia@demo.local', 'Sofía Mejía'],
    ['pablo.nieto@demo.local', 'Pablo Nieto'],
    ['laura.vega@demo.local', 'Laura Vega'],
    ['inactivo@demo.local', 'Usuario Inactivo'],
  ];
  for (const [identifier, name] of nuevos) {
    const u = await api.paso(`usuario ${identifier}`, () => api.post(jefe, '/users', { identifier, name }));
    if (u) ctx.personas[identifier] = u;
  }
  const grants = [
    ['ana.torres@demo.local', 'INTEGRANTE', 'FIID'],
    ['carlos.ruiz@demo.local', 'LIDER_PROCESO', 'FIID'],
    ['sofia.mejia@demo.local', 'INTEGRANTE', 'FIAA'],
    ['pablo.nieto@demo.local', 'LIDER_PROCESO', 'FIAA'],
    ['laura.vega@demo.local', 'INTEGRANTE', 'FIBI'],
    ['laura.vega@demo.local', 'INTEGRANTE', 'FIID'],
    ['inactivo@demo.local', 'INTEGRANTE', 'FIBI'],
    ['integrante@demo.local', 'INTEGRANTE', 'FIID'],
    ['lider@demo.local', 'LIDER_PROCESO', 'FIID'],
  ];
  for (const [ident, roleCode, proc] of grants) {
    const u = ctx.personas[ident];
    if (!u) continue;
    await api.paso(`grant ${ident} ${roleCode} ${proc}`, () => api.post(jefe, '/grants', { userId: u.id, roleCode, processId: ctx.procesos[proc].id }));
  }
  if (ctx.personas['inactivo@demo.local']) {
    await api.paso('desactivar usuario', () => api.patch(jefe, `/users/${ctx.personas['inactivo@demo.local'].id}`, { active: false }));
  }

  // Solicitantes: con correo y (si la API lo permite) sin correo.
  const sol = [
    ['Marta Quintero', 'marta.quintero@empresa.demo', 'OPERACIONES'],
    ['Julio Cárdenas', 'julio.cardenas@empresa.demo', 'COMERCIAL'],
    ['Diana Ospina', 'diana.ospina@empresa.demo', 'FINANZAS'],
    ['Esteban Lozano', 'esteban.lozano@empresa.demo', 'TALENTO'],
    ['Patricia Herrera', 'patricia.herrera@empresa.demo', 'ANALITICA'],
  ];
  ctx.solicitantes = {};
  for (const [name, email, area] of sol) {
    const r = await api.paso(`solicitante ${name}`, () => api.post(jefe, '/requesters', { name, email, areaId: ctx.areas[area].id }));
    if (r) ctx.solicitantes[name] = r;
  }
  // POST /requesters exige correo válido: la API no permite crear solicitantes sin correo.
  // Los 'sin correo' se representan con solicitudes de solicitante libre (requesterName
  // y requesterArea, sin requesterId); se documenta en el manifiesto.
  ctx.limitaciones.push('POST /requesters exige un correo válido (400): no se pueden crear solicitantes registrados sin correo. Los solicitantes sin correo se representan con solicitudes de solicitante libre (requesterName/requesterArea sin requesterId).');
  const inactivo = await api.paso('solicitante inactivo', () => api.post(jefe, '/requesters', { name: 'Hernán Baquero', email: 'hernan.baquero@empresa.demo', areaId: ctx.areas.COMERCIAL.id }));
  if (inactivo) await api.paso('desactivar solicitante', () => api.patch(jefe, `/requesters/${inactivo.id}`, { active: false }));
  // Releer por si la fase se repite sobre datos existentes.
  for (const s of await api.get(jefe, '/requesters')) ctx.solicitantes[s.name] = s;
  for (const a of await api.get(jefe, '/areas')) ctx.areas[a.code] = a;
  for (const p of await api.get(jefe, '/processes')) ctx.procesos[p.code] = p;
}
