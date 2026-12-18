import type { PrismaService } from '../../database/prisma.service';
import { ChatUnreadService } from './chat-unread.service';

function build(rows: unknown[]) {
  const prisma = { $queryRaw: jest.fn().mockResolvedValue(rows) };
  return { prisma, service: new ChatUnreadService(prisma as unknown as PrismaService) };
}

const row = (user: string, conversation: string, unread: number, mentions: number, archived = false) => ({
  user_id: user,
  conversation_id: conversation,
  unread,
  mentions,
  archived,
});

describe('ChatUnreadService', () => {
  it('sin personas no consulta la base', async () => {
    const t = build([]);
    await expect(t.service.byConversation([])).resolves.toEqual(new Map());
    expect(t.prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('agrupa por persona los no leídos de cada conversación en una sola consulta', async () => {
    const t = build([row('u1', 'c1', 3, 1), row('u1', 'c2', 2, 0), row('u2', 'c1', 5, 0)]);
    const result = await t.service.byConversation(['u1', 'u2']);
    expect(t.prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(result.get('u1')).toEqual([
      { conversationId: 'c1', unread: 3, mentions: 1, archived: false },
      { conversationId: 'c2', unread: 2, mentions: 0, archived: false },
    ]);
    expect(result.get('u2')).toHaveLength(1);
  });

  it('el total de la cabecera es la suma de la lista y no cuenta las archivadas', async () => {
    const t = build([row('u1', 'c1', 3, 1), row('u1', 'c2', 2, 0), row('u1', 'c3', 9, 4, true)]);
    const list = (await t.service.byConversation(['u1'])).get('u1') ?? [];
    const sumOfVisible = list.filter((r) => !r.archived).reduce((n, r) => n + r.unread, 0);
    await expect(t.service.totalFor('u1')).resolves.toEqual({ total: sumOfVisible, mentions: 1 });
    expect(sumOfVisible).toBe(5);
  });

  it('una persona sin conversaciones con mensajes tiene cero', async () => {
    const t = build([row('u1', 'c1', 0, 0)]);
    const totals = await t.service.totalsFor(['u1', 'u2']);
    expect(totals.get('u1')).toEqual({ total: 0, mentions: 0 });
    expect(totals.get('u2')).toEqual({ total: 0, mentions: 0 });
  });

  it('al leer la conversación el total baja', async () => {
    const t = build([row('u1', 'c1', 4, 0), row('u1', 'c2', 1, 0)]);
    await expect(t.service.totalFor('u1')).resolves.toEqual({ total: 5, mentions: 0 });
    t.prisma.$queryRaw.mockResolvedValue([row('u1', 'c1', 0, 0), row('u1', 'c2', 1, 0)]);
    await expect(t.service.totalFor('u1')).resolves.toEqual({ total: 1, mentions: 0 });
  });
});