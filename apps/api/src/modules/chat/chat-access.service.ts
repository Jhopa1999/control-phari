import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { ChatConversationModel } from '../../generated/prisma/models/ChatConversation';
import type { ChatMemberModel } from '../../generated/prisma/models/ChatMember';

/** Conversación a la que la persona tiene acceso y su membresía vigente (si la hay). */
export interface ChatAccess {
  conversation: ChatConversationModel;
  /** Membresía vigente (sin salida); nulo si solo explora un canal público. */
  member: ChatMemberModel | null;
}

export const CONVERSATION_NOT_FOUND = 'No se encontró la conversación.';

/**
 * Única puerta de acceso a una conversación (design §7): se ve si se es miembro
 * vigente o si es un canal público explorable. Cualquier otro caso responde 404
 * para no revelar que existe. Ni el jefe ni el ADMIN tienen acceso especial.
 */
@Injectable()
export class ChatAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async load(userId: string, conversationId: string): Promise<ChatAccess> {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException(CONVERSATION_NOT_FOUND);
    const row = await this.prisma.chatMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    const member = row && row.leftAt === null ? row : null;
    const explorable = conversation.type === 'CANAL' && conversation.visibility === 'PUBLICO';
    if (!member && !explorable) throw new NotFoundException(CONVERSATION_NOT_FOUND);
    return { conversation, member };
  }

  /** Ids de las personas con membresía vigente en la conversación. */
  async activeMemberIds(conversationId: string): Promise<string[]> {
    const rows = await this.prisma.chatMember.findMany({
      where: { conversationId, leftAt: null },
      select: { userId: true },
    });
    return rows.map((r) => r.userId);
  }
}
