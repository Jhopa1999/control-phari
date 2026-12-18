import { NotFoundException } from '@nestjs/common';
import { ChatEventsService } from '../chat/chat-events.service';
import { RequestScopeService } from '../request/request-scope.service';
import { ProjectNoteAccessService } from './project-note-access.service';
import { ProjectNoteRealtimeService } from './project-note-realtime.service';

const leader = { userId: 'lider', isJefeArea: false, isLiderProceso: true, scopedProcessIds: new Set<string>() } as never;
const member = { userId: 'int', isJefeArea: false, isLiderProceso: false, scopedProcessIds: new Set(['p1']) } as never;

function buildAccess() {
  const prisma: Record<string, any> = {
    request: { findFirst: jest.fn(), count: jest.fn() },
    task: { findFirst: jest.fn() },
    user: { findMany: jest.fn(), findFirst: jest.fn() },
    grant: { findMany: jest.fn() },
  };
  const access = new ProjectNoteAccessService(prisma as never, new RequestScopeService());
  return { access, prisma };
}

describe('ProjectNoteAccessService (alcance compartido)', () => {
  it('usa el alcance de RequestScopeService: el integrante queda limitado a sus procesos o a lo que creó', async () => {
    const { access, prisma } = buildAccess();
    prisma.request.findFirst.mockResolvedValue({ id: 'r1' });
    await access.requireRequest(member, 'r1');
    const where = prisma.request.findFirst.mock.calls[0][0].where;
    expect(where).toEqual({
      AND: [
        { id: 'r1' },
        { deletedAt: null, OR: [{ mainProcessId: { in: ['p1'] } }, { createdByUserId: 'int' }] },
      ],
    });
    await access.requireRequest(leader, 'r1');
    expect(prisma.request.findFirst.mock.calls[1][0].where.AND[1]).toEqual({ deletedAt: null });
  });

  it('fuera de alcance responde 404 en la solicitud y en la tarea', async () => {
    const { access, prisma } = buildAccess();
    prisma.request.findFirst.mockResolvedValue(null);
    prisma.task.findFirst.mockResolvedValue(null);
    await expect(access.requireRequest(member, 'r9')).rejects.toBeInstanceOf(NotFoundException);
    await expect(access.requireTask(member, 't9')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.task.findFirst.mock.calls[0][0].where.phase.plan.request).toMatchObject({ deletedAt: null });
  });

  it('la tarea devuelve su solicitud (código y estado) para decidir si se puede escribir', async () => {
    const { access, prisma } = buildAccess();
    prisma.task.findFirst.mockResolvedValue({
      id: 't1', code: 'PRY-0001-T01', title: 'T', status: 'EN_CURSO', responsibleUserId: 'x',
      phase: { plan: { request: { id: 'r1', code: 'PRY-0001', title: 'P', operationalState: 'CERRADA', mainProcessId: 'p1', deletedAt: null } } },
    });
    const task = await access.requireTask(member, 't1');
    expect(task.request).toMatchObject({ code: 'PRY-0001', operationalState: 'CERRADA' });
    expect((task as unknown as Record<string, unknown>).phase).toBeUndefined();
  });
});

describe('ProjectNoteAccessService.usersWhoCanSee (menciones y tiempo real)', () => {
  it('devuelve solo a las personas activas a las que el alcance de lectura deja ver la solicitud', async () => {
    const { access, prisma } = buildAccess();
    prisma.user.findMany.mockResolvedValue([
      { id: 'u-dentro', identifier: 'dentro@x' },
      { id: 'u-fuera', identifier: 'fuera@x' },
    ]);
    const grant = (processId: string) => ({
      active: true, processId, role: { code: 'INTEGRANTE', name: 'Integrante' }, process: { code: processId, name: processId },
    });
    prisma.user.findFirst.mockImplementation(async ({ where }: any) => ({
      id: where.identifier === 'dentro@x' ? 'u-dentro' : 'u-fuera',
      identifier: where.identifier, name: where.identifier, active: true, isAdmin: false, mustChangePassword: false,
      grants: [grant(where.identifier === 'dentro@x' ? 'p1' : 'p-otro')],
    }));
    prisma.request.count.mockImplementation(async ({ where }: any) => {
      const or = where.AND[1].OR as Array<{ mainProcessId?: { in: string[] } }>;
      return or.some((c) => c.mainProcessId?.in.includes('p1')) ? 1 : 0;
    });
    const allowed = await access.usersWhoCanSee('r1', ['u-dentro', 'u-fuera', 'u-dentro']);
    expect([...allowed]).toEqual(['u-dentro']);
    expect(prisma.user.findMany.mock.calls[0][0].where).toMatchObject({ active: true });
  });

  it('sin personas no consulta nada', async () => {
    const { access, prisma } = buildAccess();
    expect((await access.usersWhoCanSee('r1', [])).size).toBe(0);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });
});

describe('ProjectNoteRealtimeService (tiempo real sin filtrar datos)', () => {
  function buildRealtime(online: string[], canSee: string[]) {
    const bus = new ChatEventsService();
    const received: Array<{ user: string; event: string; data: unknown }> = [];
    for (const user of online) bus.subscribe(user, (e) => received.push({ user, event: e.event, data: e.data }));
    const access = { audience: jest.fn(async (_r: string, ids: string[]) => ids.filter((id) => canSee.includes(id))) };
    return { realtime: new ProjectNoteRealtimeService(access as never, bus), received, access, bus };
  }

  it('entrega el aviso solo a quien tiene el flujo abierto y puede ver la solicitud, con solo ids', async () => {
    const m = buildRealtime(['a', 'b', 'c'], ['a', 'c']);
    await m.realtime.publish('project_note.created', { requestId: 'r1', taskId: null, noteId: 'n1', actorUserId: 'a' });
    expect(m.received.map((r) => r.user).sort()).toEqual(['a', 'c']);
    expect(m.received[0]).toMatchObject({
      event: 'project_note.created',
      data: { requestId: 'r1', taskId: null, noteId: 'n1', actorUserId: 'a' },
    });
    expect(JSON.stringify(m.received[0].data)).not.toMatch(/body|texto/);
  });

  it('sin nadie conectado no consulta el alcance', async () => {
    const m = buildRealtime([], []);
    await m.realtime.publish('restriction.opened', { requestId: 'r1', taskId: 't1', periodId: 'p', actorUserId: 'a' });
    expect(m.access.audience).not.toHaveBeenCalled();
  });

  it('un fallo al repartir no se propaga', async () => {
    const m = buildRealtime(['a'], ['a']);
    m.access.audience.mockRejectedValue(new Error('boom'));
    await expect(
      m.realtime.publish('project_note.deleted', { requestId: 'r1', taskId: null, noteId: 'n', actorUserId: 'a' }),
    ).resolves.toBeUndefined();
  });

  it('el bus lista las personas conectadas', () => {
    const bus = new ChatEventsService();
    const off = bus.subscribe('x', () => undefined);
    expect(bus.subscriberIds()).toEqual(['x']);
    off();
    expect(bus.subscriberIds()).toEqual([]);
  });
});
