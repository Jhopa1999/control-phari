import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { BadRequestException } from '@nestjs/common';
import { PROJECT_NOTE_PARAM_DEFAULTS, parseProjectNoteParams } from './project-note-params';
import { canDeleteNote, canEditNote, durationDays, writeBlockedReason } from './project-note-rules';
import { extractVisibleCodes, splitCodes } from './project-note-text';
import { decodeCursor, encodeCursor, parseIncludes } from './project-note-timeline.service';
import { describeAuditEvent } from './timeline-events';

describe('parámetros de la bitácora', () => {
  it('usa los valores por defecto si faltan o están fuera de rango', () => {
    expect(parseProjectNoteParams([])).toEqual(PROJECT_NOTE_PARAM_DEFAULTS);
    expect(
      parseProjectNoteParams([
        { code: 'EDICION_MINUTOS', label: '5000' },
        { code: 'NOTA_MAX_CARACTERES', label: 'abc' },
        { code: 'ENVIO_MAX_POR_MINUTO', label: '0' },
        { code: 'CIERRE_RESTRICCION_OBLIGATORIO', label: '2' },
      ]),
    ).toEqual(PROJECT_NOTE_PARAM_DEFAULTS);
  });

  it('lee los valores válidos de la maestra', () => {
    expect(
      parseProjectNoteParams([
        { code: 'EDICION_MINUTOS', label: '30' },
        { code: 'NOTA_MAX_CARACTERES', label: '1000' },
        { code: 'ENVIO_MAX_POR_MINUTO', label: '5' },
        { code: 'CIERRE_RESTRICCION_OBLIGATORIO', label: '1' },
      ]),
    ).toEqual({ edicionMinutos: 30, notaMaxCaracteres: 1000, envioMaxPorMinuto: 5, cierreRestriccionObligatorio: true });
  });
});

describe('códigos citados en el texto', () => {
  it('detecta solicitud, fase y tarea sin distinguir mayúsculas y sin repetir', () => {
    const codes = extractVisibleCodes('Ver pry-0042, PRY-0042-t07 (y PRY-0042-T07 otra vez) y PRY-0042-F2. XPRY-0001 no. PRY-12 no.');
    expect(codes).toEqual(['PRY-0042', 'PRY-0042-T07', 'PRY-0042-F2']);
    expect(splitCodes(codes)).toEqual({ requestCodes: ['PRY-0042'], taskCodes: ['PRY-0042-T07'] });
  });

  it('limita la cantidad de citas por nota', () => {
    const body = Array.from({ length: 40 }, (_, i) => `PRY-${String(1000 + i)}`).join(' ');
    expect(extractVisibleCodes(body)).toHaveLength(20);
  });
});

describe('reglas de permisos de una nota', () => {
  const now = new Date('2026-12-18T12:00:00Z');
  const viewer = { userId: 'u1', isJefeArea: false, now, editMinutes: 15 };
  const note = { authorUserId: 'u1', createdAt: new Date('2026-12-18T11:50:00Z'), deletedAt: null };

  it('el autor edita dentro de la ventana y no después', () => {
    expect(canEditNote(note, viewer, null)).toBe(true);
    expect(canEditNote({ ...note, createdAt: new Date('2026-12-18T11:40:00Z') }, viewer, null)).toBe(false);
    expect(canEditNote(note, { ...viewer, userId: 'u2', isJefeArea: true }, null)).toBe(false);
  });

  it('eliminar: autor o jefe de área, sin límite de tiempo', () => {
    const old = { ...note, createdAt: new Date('2026-01-01T00:00:00Z') };
    expect(canDeleteNote(old, viewer, null)).toBe(true);
    expect(canDeleteNote(old, { ...viewer, userId: 'u2' }, null)).toBe(false);
    expect(canDeleteNote(old, { ...viewer, userId: 'u2', isJefeArea: true }, null)).toBe(true);
  });

  it('proyecto de solo lectura o nota eliminada: ni edita ni elimina', () => {
    expect(canEditNote(note, viewer, 'cerrado')).toBe(false);
    expect(canDeleteNote(note, viewer, 'cerrado')).toBe(false);
    expect(canDeleteNote({ ...note, deletedAt: now }, viewer, null)).toBe(false);
  });

  it('escritura bloqueada en CERRADA, RETIRADA y eliminada', () => {
    expect(writeBlockedReason({ operationalState: 'EN_EJECUCION' })).toBeNull();
    expect(writeBlockedReason({ operationalState: 'CERRADA' })).toContain('cerrado');
    expect(writeBlockedReason({ operationalState: 'RETIRADA' })).toContain('retirado');
    expect(writeBlockedReason({ operationalState: 'EN_EJECUCION', deletedAt: now })).toContain('eliminada');
  });

  it('duración en días calendario con un decimal', () => {
    const start = new Date('2026-12-01T00:00:00Z');
    expect(durationDays(start, new Date('2026-12-21T00:00:00Z'), now)).toBe(20);
    expect(durationDays(start, new Date('2026-12-01T12:00:00Z'), now)).toBe(0.5);
    expect(durationDays(start, null, new Date('2026-12-04T07:12:00Z'))).toBe(3.3);
  });
});

describe('paginación y filtros de la línea de tiempo', () => {
  it('el cursor se codifica y decodifica; uno corrupto da 400', () => {
    const cursor = { at: new Date('2026-12-18T12:00:00.123Z'), key: 'abc:open' };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(() => decodeCursor('no-es-un-cursor')).toThrow(BadRequestException);
  });

  it('include: todo por defecto; valida cada valor', () => {
    expect([...parseIncludes(undefined)].sort()).toEqual(['notes', 'restrictions', 'system']);
    expect([...parseIncludes('notes, restrictions')].sort()).toEqual(['notes', 'restrictions']);
    expect(() => parseIncludes('notes,otro')).toThrow(BadRequestException);
  });
});

describe('eventos del sistema derivados de la auditoría', () => {
  const ctx = {
    userName: (id: string) => ({ u2: 'Ana Pérez' })[id] ?? null,
    phaseName: () => null,
  };
  const ev = (objectType: string, action: string, before: unknown, after: unknown) => ({
    id: 'e', objectType, action, objectId: 'x', before, after,
  });

  it('cambio de estado de la solicitud, cierre y reapertura', () => {
    expect(describeAuditEvent(ev('REQUEST', 'UPDATE', { operationalState: 'EN_PLANIFICACION' }, { operationalState: 'EN_EJECUCION' }), ctx)).toEqual({
      category: 'SOLICITUD',
      text: 'Estado de la solicitud: En planificación → En ejecución.',
    });
    expect(describeAuditEvent(ev('REQUEST', 'UPDATE', { operationalState: 'OPERATIVA' }, { operationalState: 'CERRADA' }), ctx)?.category).toBe('CIERRE');
    expect(describeAuditEvent(ev('REQUEST', 'UPDATE', { operationalState: 'CERRADA' }, { operationalState: 'OPERATIVA' }), ctx)?.text).toContain('reabierto');
  });

  it('bloqueo y desbloqueo de la solicitud', () => {
    expect(describeAuditEvent(ev('REQUEST', 'UPDATE', { blocked: false }, { blocked: true, blockedReason: 'Sin presupuesto' }), ctx)).toEqual({
      category: 'BLOQUEO',
      text: 'Solicitud bloqueada: Sin presupuesto',
    });
    expect(describeAuditEvent(ev('REQUEST', 'UPDATE', { blocked: true }, { blocked: false }), ctx)?.text).toBe('Solicitud desbloqueada.');
  });

  it('triage, priorización, aprobación y plan', () => {
    expect(describeAuditEvent(ev('TRIAGE', 'CREATE', null, { decision: 'CONTINUAR' }), ctx)?.text).toContain('Continuar');
    expect(describeAuditEvent(ev('PRIORITY_EVALUATION', 'CREATE', null, { score: 82 }), ctx)?.text).toContain('82');
    expect(describeAuditEvent(ev('APPROVAL', 'CREATE', null, { decision: 'APROBAR' }), ctx)?.text).toBe('Compromiso aprobado.');
    expect(describeAuditEvent(ev('PLAN', 'UPDATE', { status: 'EN_AUTORIZACION' }, { status: 'AUTORIZADO' }), ctx)?.text).toBe('Plan autorizado.');
    expect(describeAuditEvent(ev('PLAN', 'UPDATE', { status: 'EN_AUTORIZACION' }, { status: 'DEVUELTO', returnReason: 'Faltan fechas' }), ctx)?.text).toBe('Plan devuelto: Faltan fechas');
    // Una edición de datos del plan que no cambia el estado no aparece.
    expect(describeAuditEvent(ev('PLAN', 'UPDATE', { status: 'BORRADOR', risks: 'a' }, { status: 'BORRADOR', risks: 'b' }), ctx)).toBeNull();
  });

  it('tareas: estado, revisión, aprobación, bloqueo con motivo, responsable y fechas (reutiliza task-history)', () => {
    const base = { status: 'EN_CURSO', blockedReason: null, responsibleUserId: null, startDate: null, endDate: null };
    const task = (before: object, after: object) => describeAuditEvent(ev('TASK', 'UPDATE', { ...base, ...before }, { ...base, ...after }), ctx);
    expect(task({}, { status: 'EN_REVISION' })?.text).toBe('Tarea enviada a revisión.');
    expect(task({ status: 'EN_REVISION' }, { status: 'TERMINADA' })?.text).toBe('Tarea aprobada y terminada.');
    expect(task({ status: 'EN_REVISION' }, { status: 'EN_CURSO' })?.text).toBe('Tarea devuelta a «En curso» desde revisión.');
    expect(task({ status: 'TERMINADA' }, { status: 'EN_CURSO' })?.text).toBe('Tarea reabierta.');
    expect(task({}, { status: 'BLOQUEADA', blockedReason: 'Falta VPN' })).toEqual({ category: 'BLOQUEO', text: 'Tarea bloqueada: Falta VPN' });
    expect(task({ status: 'BLOQUEADA' }, { status: 'EN_CURSO' })?.text).toBe('Tarea desbloqueada (pasó a «En curso»).');
    expect(task({}, { responsibleUserId: 'u2' })?.text).toBe('Responsable: sin responsable → Ana Pérez.');
    expect(task({}, { endDate: '2026-12-30T00:00:00.000Z' })?.text).toBe('Fecha de fin: sin fecha → 2026-12-30.');
    expect(task({}, {})).toBeNull();
  });

  it('eventos que no aportan a la bitácora se descartan', () => {
    expect(describeAuditEvent(ev('TASK', 'UPDATE', null, { evidenceAdded: {} }), ctx)).toBeNull();
    expect(describeAuditEvent(ev('CHAT_MESSAGE', 'DELETE', null, null), ctx)).toBeNull();
    expect(describeAuditEvent(ev('REQUEST', 'UPDATE', { title: 'a' }, { title: 'b' }), ctx)).toBeNull();
  });
});

describe('migración 20261219090000_bitacora_proyecto', () => {
  const dir = path.resolve(__dirname, '../../../prisma/migrations');
  const folder = readdirSync(dir).find((n) => n.endsWith('_bitacora_proyecto')) as string;
  const sql = readFileSync(path.join(dir, folder, 'migration.sql'), 'utf8');

  it('crea las 5 tablas, los parámetros con ON CONFLICT DO NOTHING y el índice único parcial por objeto', () => {
    for (const table of ['project_notes', 'project_note_revisions', 'project_note_refs', 'project_note_mentions', 'restriction_periods']) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
    expect(sql).toMatch(/'PROJECT_NOTE_PARAM', 'EDICION_MINUTOS', '15'/);
    expect(sql).toMatch(/'PROJECT_NOTE_PARAM', 'CIERRE_RESTRICCION_OBLIGATORIO', '0'/);
    expect(sql).toMatch(/ON CONFLICT \("catalog", "code"\) DO NOTHING/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX "restriction_periods_open_task_key"[^;]*WHERE "ended_at" IS NULL/);
    expect(sql).toMatch(/CREATE UNIQUE INDEX "restriction_periods_open_request_key"[^;]*WHERE "ended_at" IS NULL AND "task_id" IS NULL/);
  });

  it('crea periodos MIGRACION para tareas BLOQUEADA y solicitudes bloqueadas sin resolver, e incluye la verificación', () => {
    expect(sql).toMatch(/WHERE t\."status" = 'BLOQUEADA'/);
    expect(sql).toMatch(/r\."blocked_at" IS NOT NULL\s+AND r\."blocked_resolved_at" IS NULL/);
    expect(sql.match(/'MIGRACION'/g)?.length).toBeGreaterThanOrEqual(2);
    expect(sql).toContain('Consulta de verificación');
  });

  it('es aditiva: no borra ni altera tablas existentes', () => {
    expect(sql).not.toMatch(/DROP\s+(TABLE|COLUMN)/i);
    expect(sql).not.toMatch(/ALTER TABLE "(?!project_|restriction_)/);
  });

  it('las tareas se borran de verdad: task_id no lleva clave foránea', () => {
    expect(sql).not.toMatch(/FOREIGN KEY \("(ref_)?task_id"\)/);
  });
});
