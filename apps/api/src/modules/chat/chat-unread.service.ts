import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';

export interface ConversationUnread {
  conversationId: string;
  unread: number;
  mentions: number;
  archived: boolean;
}

export interface UnreadTotals {
  total: number;
  mentions: number;
}

/**
 * No leídos del chat (design §4.3). Son los mensajes de personas (no del
 * sistema), de otros, no eliminados, posteriores a `lastReadMessageId` (o, si
 * nunca leyó, a la fecha de ingreso). Una sola consulta para todas las personas
 * pedidas, sin N+1.
 */
@Injectable()
export class ChatUnreadService {
  constructor(private readonly prisma: PrismaService) {}

  /** Por persona, los no leídos de cada una de sus conversaciones vigentes. */
  async byConversation(userIds: string[]): Promise<Map<string, ConversationUnread[]>> {
    const result = new Map<string, ConversationUnread[]>();
    if (userIds.length === 0) return result;
    const rows = await this.prisma.$queryRaw<
      Array<{
        user_id: string;
        conversation_id: string;
        unread: number;
        mentions: number;
        archived: boolean;
      }>
    >(Prisma.sql`
      SELECT cm.user_id,
             cm.conversation_id,
             COUNT(m.id)::int AS unread,
             COUNT(mn.message_id)::int AS mentions,
             (c.archived_at IS NOT NULL) AS archived
        FROM chat_members cm
        JOIN chat_conversations c ON c.id = cm.conversation_id
        LEFT JOIN chat_messages lr ON lr.id = cm.last_read_message_id
        LEFT JOIN chat_messages m
               ON m.conversation_id = cm.conversation_id
              AND m.kind = 'USUARIO'
              AND m.deleted_at IS NULL
              AND m.author_user_id <> cm.user_id
              AND m.created_at >= cm.joined_at
              AND (lr.id IS NULL OR (m.created_at, m.id) > (lr.created_at, lr.id))
        LEFT JOIN chat_mentions mn ON mn.message_id = m.id AND mn.user_id = cm.user_id
       WHERE cm.user_id = ANY(${userIds}::uuid[])
         AND cm.left_at IS NULL
       GROUP BY cm.user_id, cm.conversation_id, c.archived_at
    `);
    for (const row of rows) {
      const list = result.get(row.user_id) ?? [];
      list.push({
        conversationId: row.conversation_id,
        unread: row.unread,
        mentions: row.mentions,
        archived: row.archived,
      });
      result.set(row.user_id, list);
    }
    return result;
  }

  /** Totales de la cabecera: solo conversaciones no archivadas. */
  async totalsFor(userIds: string[]): Promise<Map<string, UnreadTotals>> {
    const byUser = await this.byConversation(userIds);
    const totals = new Map<string, UnreadTotals>();
    for (const userId of userIds) {
      let total = 0;
      let mentions = 0;
      for (const row of byUser.get(userId) ?? []) {
        if (row.archived) continue;
        total += row.unread;
        mentions += row.mentions;
      }
      totals.set(userId, { total, mentions });
    }
    return totals;
  }

  async totalFor(userId: string): Promise<UnreadTotals> {
    return (await this.totalsFor([userId])).get(userId) ?? { total: 0, mentions: 0 };
  }
}
