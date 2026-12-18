import type { Prisma } from '../../generated/prisma/client';

/** Cliente de Prisma o transacción: solo se usan los delegados de miembros. */
type MemberClient = Pick<Prisma.TransactionClient, 'chatMember'>;

/**
 * Si una conversación se quedó sin dueño, la propiedad pasa al miembro más
 * antiguo (design §4.1). Devuelve `false` si ya no quedan miembros.
 */
export async function ensureOwner(client: MemberClient, conversationId: string): Promise<boolean> {
  const owner = await client.chatMember.findFirst({
    where: { conversationId, leftAt: null, role: 'DUENO' },
    select: { userId: true },
  });
  if (owner) return true;
  const oldest = await client.chatMember.findFirst({
    where: { conversationId, leftAt: null },
    orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
    select: { userId: true },
  });
  if (!oldest) return false;
  await client.chatMember.update({
    where: { conversationId_userId: { conversationId, userId: oldest.userId } },
    data: { role: 'DUENO' },
  });
  return true;
}
