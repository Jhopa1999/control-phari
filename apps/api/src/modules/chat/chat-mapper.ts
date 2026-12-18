import { isWithinEditWindow } from './chat-rules';
import type { ChatMentionDto, ChatMessageDto } from './dto/chat.dto';

/**
 * Quién mira el mensaje. `canEdit` y `canDelete` dependen de la persona, de la
 * ventana de edición y de que la conversación admita escribir; sin `viewer`
 * (eventos para otras personas, vista previa) ambas salen en `false`.
 */
export interface ChatMessageViewer {
  userId: string;
  /** Es miembro vigente y la conversación no está archivada. */
  canWrite: boolean;
  /** Minutos de la ventana de edición (parámetro EDICION_MINUTOS). */
  editMinutes: number;
  now: Date;
}

/** Fila de mensaje con su autor y menciones, tal como la devuelve `MESSAGE_INCLUDE`. */
export interface ChatMessageRow {
  id: string;
  conversationId: string;
  kind: string;
  authorUserId: string | null;
  body: string;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  author: { name: string; active: boolean } | null;
  mentions: Array<{ userId: string; kind: string; user: { name: string } }>;
}

/** `include` de Prisma para que el mensaje venga listo para `toMessageDto`. */
export const MESSAGE_INCLUDE = {
  author: { select: { name: true, active: true } },
  mentions: { include: { user: { select: { name: true } } } },
} as const;

/**
 * Mensaje de la base -> DTO. Un mensaje eliminado sale sin texto ni menciones
 * (el texto se conserva en la base solo para la moderación de la fase 3).
 */
export function toMessageDto(row: ChatMessageRow, viewer?: ChatMessageViewer): ChatMessageDto {
  const deleted = row.deletedAt !== null;
  const ownLive = viewer !== undefined && viewer.canWrite && !deleted && row.kind === 'USUARIO' && row.authorUserId === viewer.userId;
  const mentions: ChatMentionDto[] = deleted
    ? []
    : row.mentions.map((m) => ({
        userId: m.userId,
        name: m.user.name,
        kind: m.kind as ChatMentionDto['kind'],
      }));
  return {
    id: row.id,
    conversationId: row.conversationId,
    kind: row.kind as ChatMessageDto['kind'],
    authorUserId: row.authorUserId,
    authorName: row.author?.name ?? null,
    authorActive: row.author?.active ?? true,
    body: deleted ? '' : row.body,
    deleted,
    editedAt: row.editedAt,
    createdAt: row.createdAt,
    mentions,
    canEdit: ownLive && viewer !== undefined && isWithinEditWindow(row.createdAt, viewer.now, viewer.editMinutes),
    canDelete: ownLive,
  };
}
