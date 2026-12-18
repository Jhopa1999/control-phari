import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../database/prisma.service';
import { ChatAccessService, CONVERSATION_NOT_FOUND } from './chat-access.service';

function build(conversation: Record<string, unknown> | null, member: Record<string, unknown> | null) {
  const prisma = {
    chatConversation: { findUnique: jest.fn().mockResolvedValue(conversation) },
    chatMember: { findUnique: jest.fn().mockResolvedValue(member), findMany: jest.fn() },
  };
  return { prisma, service: new ChatAccessService(prisma as unknown as PrismaService) };
}

const base = { id: 'c1', type: 'CANAL', visibility: 'PRIVADO' };

describe('ChatAccessService', () => {
  it('una conversación inexistente responde 404', async () => {
    const t = build(null, null);
    await expect(t.service.load('u1', 'c1')).rejects.toThrow(NotFoundException);
  });

  it('un canal privado ajeno responde 404 con el mismo mensaje que si no existiera', async () => {
    const t = build(base, null);
    await expect(t.service.load('u1', 'c1')).rejects.toThrow(CONVERSATION_NOT_FOUND);
  });

  it('un grupo o un directo ajeno responde 404', async () => {
    for (const type of ['GRUPO', 'DIRECTO']) {
      const t = build({ ...base, type, visibility: null }, null);
      await expect(t.service.load('u1', 'c1')).rejects.toThrow(NotFoundException);
    }
  });

  it('quien salió de un canal privado deja de verlo (404)', async () => {
    const t = build(base, { userId: 'u1', leftAt: new Date() });
    await expect(t.service.load('u1', 'c1')).rejects.toThrow(NotFoundException);
  });

  it('un canal público se explora sin ser miembro: devuelve la conversación y ningún miembro', async () => {
    const t = build({ ...base, visibility: 'PUBLICO' }, null);
    const access = await t.service.load('u1', 'c1');
    expect(access.member).toBeNull();
    expect(access.conversation.id).toBe('c1');
  });

  it('un miembro vigente accede y recibe su membresía', async () => {
    const member = { userId: 'u1', leftAt: null, role: 'MIEMBRO' };
    const t = build(base, member);
    const access = await t.service.load('u1', 'c1');
    expect(access.member).toBe(member);
  });

  it('activeMemberIds solo consulta membresías sin salida', async () => {
    const t = build(base, null);
    t.prisma.chatMember.findMany.mockResolvedValue([{ userId: 'u1' }, { userId: 'u2' }]);
    await expect(t.service.activeMemberIds('c1')).resolves.toEqual(['u1', 'u2']);
    expect(t.prisma.chatMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { conversationId: 'c1', leftAt: null } }),
    );
  });
});