import type { CurrentActor } from '../auth/current-actor';
import { canMentionChannel, canPublish } from './chat-rules';
import type { ChatMemberRole } from './chat.constants';
import type { ChatConversationDto, ChatConversationPermissionsDto } from './dto/chat.dto';

export type ChatPostBlock = 'ARCHIVED' | 'ANNOUNCE_ONLY' | 'NOT_MEMBER' | 'PEER_INACTIVE' | null;

type ConversationBase = Pick<
  ChatConversationDto,
  'type' | 'processId' | 'archivedAt' | 'announceOnly' | 'isMember' | 'myRole' | 'memberCount' | 'canPost' | 'otherUser'
>;

/**
 * Qué puede hacer la persona en una conversación (BL-091, design §13). Reúne
 * en la API las reglas que la web solo muestra: la web no las replica.
 */
export function conversationAccess(
  c: ConversationBase,
  actor: Pick<CurrentActor, 'isJefeArea' | 'isLiderProceso'>,
  mencionCanalMax: number,
): { permissions: ChatConversationPermissionsDto; postBlock: ChatPostBlock } {
  const role = c.myRole as ChatMemberRole | null;
  const owner = role === 'DUENO';
  const manual = c.type !== 'DIRECTO' && c.processId === null;
  const open = c.archivedAt === null;
  const member = c.isMember;
  const permissions: ChatConversationPermissionsDto = {
    canPost: c.canPost,
    canRename: manual && member && owner && open,
    canInvite: manual && member && open && (c.type === 'GRUPO' || owner),
    canRemoveMembers: manual && member && owner && open,
    canArchive: c.type === 'CANAL' && c.processId === null && (owner || actor.isJefeArea),
    canLeave: manual && member && open,
    canMentionChannel:
      member &&
      role !== null &&
      c.type !== 'DIRECTO' &&
      canMentionChannel({ role, actor, memberCount: c.memberCount, max: mencionCanalMax }),
  };
  return { permissions, postBlock: postBlockOf(c, actor, role) };
}

function postBlockOf(
  c: ConversationBase,
  actor: Pick<CurrentActor, 'isJefeArea' | 'isLiderProceso'>,
  role: ChatMemberRole | null,
): ChatPostBlock {
  if (!c.isMember || role === null) return 'NOT_MEMBER';
  if (c.archivedAt !== null) return 'ARCHIVED';
  if (c.type === 'DIRECTO' && (!c.otherUser || !c.otherUser.active)) return 'PEER_INACTIVE';
  if (!canPublish({ type: c.type, announceOnly: c.announceOnly }, role, actor)) return 'ANNOUNCE_ONLY';
  return c.canPost ? null : 'ARCHIVED';
}
