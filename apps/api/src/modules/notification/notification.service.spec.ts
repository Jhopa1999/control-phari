import { NotFoundException } from '@nestjs/common';
import { NotificationService, NotificationType } from './notification.service';

function build() {
  const prisma = {
    user: { findMany: jest.fn() },
    notification: {
      createMany: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(2),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
  };
  return { service: new NotificationService(prisma as never), prisma };
}

describe('NotificationService', () => {
  it('crea una notificación por destinatario activo, sin duplicados ni al autor', async () => {
    const { service, prisma } = build();
    prisma.user.findMany.mockResolvedValue([{ id: 'u2' }]);
    await service.notify({
      userIds: ['u1', 'u2', 'u2', null],
      excludeUserId: 'u1',
      type: NotificationType.TASK_ASSIGNED,
      title: 'Nueva tarea asignada',
      message: 'm',
      link: '/mi-trabajo',
    });
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['u2'] }, active: true },
      select: { id: true },
    });
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ userId: 'u2', type: 'TASK_ASSIGNED', link: '/mi-trabajo' })],
    });
  });

  it('un fallo al notificar no interrumpe la acción de negocio', async () => {
    const { service, prisma } = build();
    prisma.user.findMany.mockRejectedValue(new Error('db'));
    await expect(
      service.notify({ userIds: ['u2'], type: NotificationType.TASK_ASSIGNED, title: 't', message: 'm' }),
    ).resolves.toBeUndefined();
  });

  it('solo lista y marca las notificaciones del propio usuario', async () => {
    const { service, prisma } = build();
    const res = await service.listMine('u1', {});
    expect(res.unreadCount).toBe(2);
    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' } }),
    );
    prisma.notification.findFirst.mockResolvedValue(null);
    await expect(service.markRead('u1', 'n-de-otro')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.markAllRead('u1')).resolves.toEqual({ updated: 2 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});

describe('NotificationService (agrupación del chat)', () => {
  const grouped = (build: (n: number) => { title: string; message: string }) => ({
    userIds: ['u1', 'u2'],
    excludeUserId: 'u1',
    type: NotificationType.CHAT_DIRECT_MESSAGE,
    linkPrefix: '/chat?c=c1',
    link: '/chat?c=c1',
    build,
  });

  it('sin una no leída previa crea una notificación por destinatario activo (sin el autor)', async () => {
    const { service, prisma } = build();
    prisma.user.findMany.mockResolvedValue([{ id: 'u2' }]);
    await service.notifyGrouped(
      grouped((n) => ({ title: n === 1 ? 'Mensaje de Rafael' : `${n} mensajes nuevos de Rafael`, message: 'hola' })),
    );
    expect(prisma.notification.findMany.mock.calls[0][0].where).toMatchObject({
      userId: { in: ['u2'] },
      type: 'CHAT_DIRECT_MESSAGE',
      readAt: null,
      link: { startsWith: '/chat?c=c1' },
    });
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ userId: 'u2', title: 'Mensaje de Rafael', link: '/chat?c=c1' })],
    });
    expect(prisma.notification.update).not.toHaveBeenCalled();
  });

  it('con una no leída del mismo tipo y conversación la actualiza en lugar de crear otra', async () => {
    const { service, prisma } = build();
    prisma.user.findMany.mockResolvedValue([{ id: 'u2' }]);
    prisma.notification.findMany.mockResolvedValue([
      { id: 'n1', userId: 'u2', title: '2 mensajes nuevos de Rafael' },
    ]);
    await service.notifyGrouped(
      grouped((n) => ({ title: `${n} mensajes nuevos de Rafael`, message: 'último' })),
    );
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
    expect(prisma.notification.update).toHaveBeenCalledWith({
      where: { id: 'n1' },
      data: expect.objectContaining({
        title: '3 mensajes nuevos de Rafael',
        message: 'último',
        createdAt: expect.any(Date),
      }),
    });
  });

  it('un fallo al agrupar no interrumpe el envío del mensaje', async () => {
    const { service, prisma } = build();
    prisma.user.findMany.mockRejectedValue(new Error('caída'));
    await expect(
      service.notifyGrouped(grouped(() => ({ title: 't', message: 'm' }))),
    ).resolves.toBeUndefined();
  });

  it('marca como leídas las notificaciones de una conversación por su enlace', async () => {
    const { service, prisma } = build();
    await service.markReadByLink(
      'u1',
      [NotificationType.CHAT_MENTION, NotificationType.CHAT_DIRECT_MESSAGE],
      '/chat?c=c1',
    );
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'u1',
        type: { in: ['CHAT_MENTION', 'CHAT_DIRECT_MESSAGE'] },
        readAt: null,
        link: { startsWith: '/chat?c=c1' },
      },
      data: { readAt: expect.any(Date) },
    });
  });
});