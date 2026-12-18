import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { NotificationType } from '../notification/notification.service';
import { PROJECT_NOTE_PARAM_DEFAULTS } from './project-note-params';
import { ProjectNoteService } from './project-note.service';

const REQ = {
  id: 'r1',
  code: 'PRY-0042',
  title: 'Proyecto',
  operationalState: 'EN_EJECUCION',
  mainProcessId: 'p1',
  deletedAt: null,
};
const TASK = {
  id: 't1',
  code: 'PRY-0042-T07',
  title: 'Tarea siete',
  status: 'EN_CURSO',
  responsibleUserId: 'resp',
  request: REQ,
};

function actorOf(userId: string, extra: Record<string, unknown> = {}) {
  return {
    userId,
    name: `Persona ${userId}`,
    identifier: `${userId}@x`,
    grants: [],
    roleCodes: new Set(),
    scopedProcessIds: new Set(['p1']),
    isJefeArea: false,
    isLiderProceso: false,
    isAdmin: false,
    ...extra,
  } as never;
}

function noteRow(over: Record<string, unknown> = {}) {
  return {
    id: 'n1',
    requestId: 'r1',
    taskId: null,
    taskCode: null,
    type: 'COMENTARIO',
    body: 'Texto original',
    authorUserId: 'u1',
    parentId: null,
    restrictionPeriodId: null,
    editedAt: null,
    deletedAt: null,
    deletedByUserId: null,
    createdAt: new Date(),
    mentions: [],
    refs: [],
    ...over,
  };
}

function build(options: { params?: Partial<typeof PROJECT_NOTE_PARAM_DEFAULTS> } = {}) {
  const prisma: Record<string, any> = {
    projectNote: {
      findUnique: jest.fn(),
      create: jest.fn().mockImplementation(async ({ data }: any) => noteRow({ id: 'new', ...data, mentions: [], refs: [] })),
      update: jest.fn().mockResolvedValue({}),
      count: jest.fn().mockResolvedValue(0),
    },
    projectNoteRevision: { create: jest.fn().mockResolvedValue({}), findMany: jest.fn().mockResolvedValue([]) },
    projectNoteMention: { deleteMany: jest.fn() },
    projectNoteRef: { deleteMany: jest.fn() },
    restrictionPeriod: { findFirst: jest.fn().mockResolvedValue(null) },
    request: { findMany: jest.fn().mockResolvedValue([]) },
    task: { findMany: jest.fn().mockResolvedValue([]) },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma));
  const audit = { record: jest.fn() };
  const access = {
    requireRequest: jest.fn().mockResolvedValue(REQ),
    requireTask: jest.fn().mockResolvedValue(TASK),
    usersWhoCanSee: jest.fn(async (_r: string, ids: string[]) => new Set(ids)),
  };
  const params = { get: jest.fn().mockResolvedValue({ ...PROJECT_NOTE_PARAM_DEFAULTS, ...options.params }) };
  const mapper = {
    viewerOf: jest.fn().mockReturnValue({}),
    toDtos: jest.fn(async (_a: unknown, rows: Array<{ id: string }>) => rows.map((r) => ({ id: r.id }))),
  };
  const notifications = { notifyGrouped: jest.fn().mockResolvedValue(undefined) };
  const realtime = { publish: jest.fn().mockResolvedValue(undefined) };
  const service = new ProjectNoteService(
    prisma as never,
    audit as never,
    access as never,
    params as never,
    mapper as never,
    notifications as never,
    realtime as never,
  );
  return { service, prisma, audit, access, params, mapper, notifications, realtime };
}

describe('ProjectNoteService: escribir', () => {
  it('escribe una nota en la solicitud con tipo COMENTARIO por defecto', async () => {
    const m = build();
    await m.service.createOnRequest(actorOf('u1'), 'r1', { body: '  Hola  ' });
    const data = m.prisma.projectNote.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ requestId: 'r1', taskId: null, type: 'COMENTARIO', body: 'Hola', authorUserId: 'u1' });
    expect(m.realtime.publish).toHaveBeenCalledWith('project_note.created', expect.objectContaining({ requestId: 'r1' }));
  });

  it('fuera de alcance: el 404 de la solicitud se propaga y no escribe', async () => {
    const m = build();
    m.access.requireRequest.mockRejectedValue(new NotFoundException('No se encontró la solicitud.'));
    await expect(m.service.createOnRequest(actorOf('u9'), 'r1', { body: 'x' })).rejects.toBeInstanceOf(NotFoundException);
    expect(m.prisma.projectNote.create).not.toHaveBeenCalled();
  });

  it('escribe en la tarea guardando su ID visible', async () => {
    const m = build();
    await m.service.createOnTask(actorOf('u1'), 't1', { body: 'Avance' });
    expect(m.prisma.projectNote.create.mock.calls[0][0].data).toMatchObject({
      requestId: 'r1',
      taskId: 't1',
      taskCode: 'PRY-0042-T07',
    });
  });

  it.each(['CERRADA', 'RETIRADA'])('proyecto %s: escribir responde 409', async (state) => {
    const m = build();
    m.access.requireRequest.mockResolvedValue({ ...REQ, operationalState: state });
    await expect(m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'x' })).rejects.toBeInstanceOf(ConflictException);
    expect(m.prisma.projectNote.create).not.toHaveBeenCalled();
  });

  it('texto vacío o demasiado largo: 400', async () => {
    const m = build({ params: { notaMaxCaracteres: 10 } });
    await expect(m.service.createOnRequest(actorOf('u1'), 'r1', { body: '   ' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'x'.repeat(11) })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('guarda <script> como texto literal (sin HTML interpretado)', async () => {
    const m = build();
    await m.service.createOnRequest(actorOf('u1'), 'r1', { body: '<script>alert(1)</script>' });
    expect(m.prisma.projectNote.create.mock.calls[0][0].data.body).toBe('<script>alert(1)</script>');
  });

  it('límite de envío por minuto: 429 en español', async () => {
    const m = build({ params: { envioMaxPorMinuto: 2 } });
    m.prisma.projectNote.count.mockResolvedValue(2);
    const error = await m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'x' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
    expect((error as HttpException).message).toContain('demasiadas notas');
  });

  it('RESTRICCION sin periodo abierto: 400', async () => {
    const m = build();
    await expect(
      m.service.createOnTask(actorOf('u1'), 't1', { body: 'x', type: 'RESTRICCION' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('con periodo abierto la nota queda asociada y toma el tipo RESTRICCION; otro tipo explícito se respeta', async () => {
    const m = build();
    m.prisma.restrictionPeriod.findFirst.mockResolvedValue({ id: 'per1' });
    await m.service.createOnTask(actorOf('u1'), 't1', { body: 'Sigo esperando' });
    expect(m.prisma.projectNote.create.mock.calls[0][0].data).toMatchObject({
      type: 'RESTRICCION',
      restrictionPeriodId: 'per1',
    });
    await m.service.createOnTask(actorOf('u1'), 't1', { body: 'Decidimos esperar', type: 'DECISION' });
    expect(m.prisma.projectNote.create.mock.calls[1][0].data).toMatchObject({
      type: 'DECISION',
      restrictionPeriodId: 'per1',
    });
  });

  it('periodo indicado que ya no está abierto: 409', async () => {
    const m = build();
    await expect(
      m.service.createOnTask(actorOf('u1'), 't1', { body: 'x', restrictionPeriodId: '11111111-1111-4111-8111-111111111111' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('respuesta: debe ir a una nota raíz viva del mismo objeto y hereda COMENTARIO', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue({
      id: 'root', requestId: 'r1', taskId: null, parentId: null, deletedAt: null,
    });
    await m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'Gracias', parentId: 'root', type: 'DECISION' });
    expect(m.prisma.projectNote.create.mock.calls[0][0].data).toMatchObject({ parentId: 'root', type: 'COMENTARIO' });

    m.prisma.projectNote.findUnique.mockResolvedValue({
      id: 'otra', requestId: 'r2', taskId: null, parentId: null, deletedAt: null,
    });
    await expect(m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'x', parentId: 'otra' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    m.prisma.projectNote.findUnique.mockResolvedValue({
      id: 'reply', requestId: 'r1', taskId: null, parentId: 'root', deletedAt: null,
    });
    await expect(m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'x', parentId: 'reply' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('ProjectNoteService: citas y menciones', () => {
  it('una nota que cita una tarea guarda la cita (aparece en la bitácora de esa tarea)', async () => {
    const m = build();
    m.prisma.task.findMany.mockResolvedValue([{ id: 't7', code: 'PRY-0042-T07' }]);
    m.prisma.request.findMany.mockResolvedValue([{ id: 'r9' }]);
    await m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'Ver pry-0042-t07 y PRY-0050 y PRY-0042-F2' });
    const refs = m.prisma.projectNote.create.mock.calls[0][0].data.refs.create;
    expect(refs).toEqual(
      expect.arrayContaining([{ refRequestId: 'r9' }, { refTaskId: 't7', refTaskCode: 'PRY-0042-T07' }]),
    );
    expect(refs).toHaveLength(2);
    // Las citas se resuelven con el alcance de quien escribe.
    const taskWhere = m.prisma.task.findMany.mock.calls[0][0].where;
    expect(taskWhere.code.in).toEqual(['PRY-0042-T07']);
    expect(taskWhere.phase.plan.request).toBeDefined();
  });

  it('no guarda la cita a la propia tarea ni a la propia solicitud', async () => {
    const m = build();
    m.prisma.task.findMany.mockResolvedValue([{ id: 't1', code: 'PRY-0042-T07' }]);
    m.prisma.request.findMany.mockResolvedValue([{ id: 'r1' }]);
    await m.service.createOnTask(actorOf('u1'), 't1', { body: 'PRY-0042-T07 PRY-0042' });
    const refs = m.prisma.projectNote.create.mock.calls[0][0].data.refs.create;
    expect(refs).toEqual([{ refRequestId: 'r1' }]);
  });

  it('menciones: solo personas que ven la solicitud y nunca el autor', async () => {
    const m = build();
    m.access.usersWhoCanSee.mockResolvedValue(new Set(['u2']));
    await m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'Hola', mentionUserIds: ['u1', 'u2', 'u3'] });
    expect(m.access.usersWhoCanSee).toHaveBeenCalledWith('r1', ['u2', 'u3']);
    expect(m.prisma.projectNote.create.mock.calls[0][0].data.mentions.create).toEqual([{ userId: 'u2' }]);
  });

  it('la mención genera una notificación agrupada PROJECT_NOTE_MENTION con enlace a la nota', async () => {
    const m = build();
    m.access.usersWhoCanSee.mockResolvedValue(new Set(['u2']));
    await m.service.createOnRequest(actorOf('u1'), 'r1', { body: 'Hola', mentionUserIds: ['u2'] });
    const call = m.notifications.notifyGrouped.mock.calls[0][0];
    expect(call).toMatchObject({ type: NotificationType.PROJECT_NOTE_MENTION, excludeUserId: 'u1', userIds: ['u2'] });
    expect(call.link).toBe('/demanda/solicitudes/r1?tab=bitacora&nota=new');
    expect(call.linkPrefix).toBe('/demanda/solicitudes/r1?tab=bitacora');
    expect(call.build(1).title).toBe('Persona u1 te mencionó en la bitácora');
    expect(call.build(3).title).toBe('3 menciones nuevas en la bitácora');
  });

  it('nota en una tarea notifica al responsable (PROJECT_NOTE_ON_MY_TASK) salvo que sea el autor', async () => {
    const m = build();
    await m.service.createOnTask(actorOf('u1'), 't1', { body: 'Novedad' });
    const call = m.notifications.notifyGrouped.mock.calls[0][0];
    expect(call).toMatchObject({ type: NotificationType.PROJECT_NOTE_ON_MY_TASK, userIds: ['resp'] });
    expect(call.link).toBe('/seguimiento/tareas?taskId=t1&tab=bitacora&nota=new');
    expect(call.build(1).title).toBe('Nota nueva en tu tarea PRY-0042-T07');
    expect(call.build(2).title).toBe('2 notas nuevas en tu tarea PRY-0042-T07');

    m.notifications.notifyGrouped.mockClear();
    await m.service.createOnTask(actorOf('resp'), 't1', { body: 'Yo mismo' });
    expect(m.notifications.notifyGrouped).not.toHaveBeenCalled();
  });

  it('el responsable mencionado recibe solo la mención, no además la de su tarea', async () => {
    const m = build();
    await m.service.createOnTask(actorOf('u1'), 't1', { body: 'Hola', mentionUserIds: ['resp'] });
    const types = m.notifications.notifyGrouped.mock.calls.map((c: any[]) => c[0].type);
    expect(types).toEqual([NotificationType.PROJECT_NOTE_MENTION]);
  });

  it('un fallo al notificar no revierte la nota', async () => {
    const m = build();
    m.notifications.notifyGrouped.mockRejectedValue(new Error('boom'));
    await expect(m.service.createOnTask(actorOf('u1'), 't1', { body: 'x' })).resolves.toBeDefined();
  });
});

describe('ProjectNoteService: editar', () => {
  it('el autor edita dentro de la ventana: guarda la versión anterior y audita', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow());
    await m.service.edit(actorOf('u1'), 'n1', { body: 'Texto nuevo' });
    expect(m.prisma.projectNoteRevision.create.mock.calls[0][0].data).toMatchObject({
      noteId: 'n1',
      body: 'Texto original',
      editedByUserId: 'u1',
    });
    expect(m.prisma.projectNote.update.mock.calls[0][0].data.body).toBe('Texto nuevo');
    expect(m.audit.record.mock.calls[0][1]).toMatchObject({
      action: 'UPDATE',
      objectType: 'PROJECT_NOTE',
      objectId: 'n1',
    });
    expect(m.realtime.publish).toHaveBeenCalledWith('project_note.updated', expect.anything());
  });

  it('pasada la ventana de edición: 409', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow({ createdAt: new Date(Date.now() - 16 * 60_000) }));
    await expect(m.service.edit(actorOf('u1'), 'n1', { body: 'x' })).rejects.toBeInstanceOf(ConflictException);
    expect(m.prisma.projectNoteRevision.create).not.toHaveBeenCalled();
  });

  it('EDICION_MINUTOS en 0 desactiva la edición', async () => {
    const m = build({ params: { edicionMinutos: 0 } });
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow());
    await expect(m.service.edit(actorOf('u1'), 'n1', { body: 'x' })).rejects.toThrow('desactivada');
  });

  it('otra persona no edita (403), ni siquiera el jefe de área', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow());
    await expect(m.service.edit(actorOf('u2', { isJefeArea: true }), 'n1', { body: 'x' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('nota eliminada: 409; proyecto cerrado: 409; fuera de alcance: 404', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow({ deletedAt: new Date() }));
    await expect(m.service.edit(actorOf('u1'), 'n1', { body: 'x' })).rejects.toBeInstanceOf(ConflictException);

    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow());
    m.access.requireRequest.mockResolvedValue({ ...REQ, operationalState: 'CERRADA' });
    await expect(m.service.edit(actorOf('u1'), 'n1', { body: 'x' })).rejects.toBeInstanceOf(ConflictException);

    m.access.requireRequest.mockRejectedValue(new NotFoundException('No se encontró la solicitud.'));
    await expect(m.service.edit(actorOf('u1'), 'n1', { body: 'x' })).rejects.toThrow('No se encontró la nota.');
  });

  it('recalcula citas y solo notifica a las personas mencionadas de nuevo', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(
      noteRow({ mentions: [{ user: { id: 'u2', name: 'Dos' } }] }),
    );
    m.access.usersWhoCanSee.mockResolvedValue(new Set(['u2', 'u3']));
    await m.service.edit(actorOf('u1'), 'n1', { body: 'Nuevo', mentionUserIds: ['u2', 'u3'] });
    expect(m.notifications.notifyGrouped).toHaveBeenCalledTimes(1);
    expect(m.notifications.notifyGrouped.mock.calls[0][0].userIds).toEqual(['u3']);
    expect(m.prisma.projectNoteRef.deleteMany).toHaveBeenCalled();
  });
});

describe('ProjectNoteService: eliminar y versiones', () => {
  it('el autor elimina sin límite de tiempo; queda deletedAt, auditoría y aviso', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow({ createdAt: new Date(Date.now() - 5 * 86_400_000) }));
    await m.service.remove(actorOf('u1'), 'n1');
    expect(m.prisma.projectNote.update.mock.calls[0][0].data).toMatchObject({ deletedByUserId: 'u1' });
    expect(m.prisma.projectNote.update.mock.calls[0][0].data.deletedAt).toBeInstanceOf(Date);
    expect(m.audit.record.mock.calls[0][1]).toMatchObject({ action: 'DELETE', objectType: 'PROJECT_NOTE' });
    expect(m.realtime.publish).toHaveBeenCalledWith('project_note.deleted', expect.anything());
  });

  it('el jefe de área elimina notas ajenas; otro integrante no (403)', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow());
    await expect(m.service.remove(actorOf('u2'), 'n1')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(m.service.remove(actorOf('u3', { isJefeArea: true }), 'n1')).resolves.toBeDefined();
  });

  it('eliminar una nota ya eliminada es idempotente; en proyecto cerrado da 409', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow({ deletedAt: new Date() }));
    await m.service.remove(actorOf('u1'), 'n1');
    expect(m.prisma.projectNote.update).not.toHaveBeenCalled();

    m.prisma.projectNote.findUnique.mockResolvedValue(noteRow());
    m.access.requireRequest.mockResolvedValue({ ...REQ, operationalState: 'CERRADA' });
    await expect(m.service.remove(actorOf('u1'), 'n1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('versiones: las devuelve a quien lee la nota y las oculta si fue eliminada', async () => {
    const m = build();
    m.prisma.projectNote.findUnique.mockResolvedValue({ id: 'n1', requestId: 'r1', deletedAt: null });
    m.prisma.projectNoteRevision.findMany.mockResolvedValue([
      { id: 'v1', body: 'Antes', editedAt: new Date(), editedBy: { id: 'u1', name: 'Uno' } },
    ]);
    const list = await m.service.revisions(actorOf('u5'), 'n1');
    expect(list.items).toEqual([expect.objectContaining({ id: 'v1', body: 'Antes', editedBy: { id: 'u1', name: 'Uno' } })]);

    m.prisma.projectNote.findUnique.mockResolvedValue({ id: 'n1', requestId: 'r1', deletedAt: new Date() });
    expect((await m.service.revisions(actorOf('u5'), 'n1')).items).toEqual([]);

    m.access.requireRequest.mockRejectedValue(new NotFoundException('x'));
    await expect(m.service.revisions(actorOf('u5'), 'n1')).rejects.toThrow('No se encontró la nota.');
  });
});
