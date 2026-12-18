import { conversationAccess } from './chat-access-flags';
import { toMessageDto, type ChatMessageRow, type ChatMessageViewer } from './chat-mapper';

const MEMBER = { isJefeArea: false, isLiderProceso: false };
const JEFE = { isJefeArea: true, isLiderProceso: false };

function conversation(over: Partial<Parameters<typeof conversationAccess>[0]> = {}) {
  return {
    type: 'CANAL' as const,
    processId: null,
    archivedAt: null,
    announceOnly: false,
    isMember: true,
    myRole: 'MIEMBRO' as const,
    memberCount: 10,
    canPost: true,
    otherUser: null,
    ...over,
  };
}

describe('conversationAccess', () => {
  it('un miembro de un canal normal solo publica y sale', () => {
    const { permissions, postBlock } = conversationAccess(conversation(), MEMBER, 50);
    expect(postBlock).toBeNull();
    expect(permissions).toEqual({
      canPost: true,
      canRename: false,
      canInvite: false,
      canRemoveMembers: false,
      canArchive: false,
      canLeave: true,
      canMentionChannel: true,
    });
  });

  it('@canal solo con tope superado si es dueño, jefe o líder', () => {
    const big = conversation({ memberCount: 80 });
    expect(conversationAccess(big, MEMBER, 50).permissions.canMentionChannel).toBe(false);
    expect(conversationAccess(big, JEFE, 50).permissions.canMentionChannel).toBe(true);
    expect(conversationAccess({ ...big, myRole: 'DUENO' }, MEMBER, 50).permissions.canMentionChannel).toBe(true);
  });

  it('el dueño administra; el jefe archiva sin ser dueño', () => {
    const owner = conversationAccess(conversation({ myRole: 'DUENO' }), MEMBER, 50).permissions;
    expect(owner).toMatchObject({ canRename: true, canInvite: true, canRemoveMembers: true, canArchive: true });
    expect(conversationAccess(conversation(), JEFE, 50).permissions.canArchive).toBe(true);
  });

  it('un canal de proceso y un directo no se administran', () => {
    const proc = conversationAccess(conversation({ myRole: 'DUENO', processId: 'p1' }), JEFE, 50).permissions;
    expect(proc).toMatchObject({ canRename: false, canInvite: false, canArchive: false, canLeave: false });
    const direct = conversationAccess(
      conversation({ type: 'DIRECTO', otherUser: { id: 'u', name: 'A', active: true } }),
      MEMBER,
      50,
    );
    expect(direct.permissions).toMatchObject({ canLeave: false, canInvite: false, canMentionChannel: false });
  });

  it('postBlock: no miembro, archivada, anuncios y persona inactiva', () => {
    expect(conversationAccess(conversation({ isMember: false, myRole: null, canPost: false }), MEMBER, 50).postBlock).toBe(
      'NOT_MEMBER',
    );
    expect(conversationAccess(conversation({ archivedAt: new Date(), canPost: false }), MEMBER, 50).postBlock).toBe(
      'ARCHIVED',
    );
    expect(
      conversationAccess(conversation({ announceOnly: true, canPost: false }), MEMBER, 50).postBlock,
    ).toBe('ANNOUNCE_ONLY');
    expect(
      conversationAccess(
        conversation({ type: 'DIRECTO', canPost: false, otherUser: { id: 'u', name: 'A', active: false } }),
        MEMBER,
        50,
      ).postBlock,
    ).toBe('PEER_INACTIVE');
  });
});

describe('toMessageDto: canEdit y canDelete', () => {
  const now = new Date('2026-01-01T10:20:00Z');
  const row = (over: Partial<ChatMessageRow> = {}): ChatMessageRow => ({
    id: 'm1',
    conversationId: 'c1',
    kind: 'USUARIO',
    authorUserId: 'u1',
    body: 'hola',
    editedAt: null,
    deletedAt: null,
    createdAt: new Date('2026-01-01T10:10:00Z'),
    author: { name: 'Ana', active: true },
    mentions: [],
    ...over,
  });
  const viewer = (over: Partial<ChatMessageViewer> = {}): ChatMessageViewer => ({
    userId: 'u1',
    canWrite: true,
    editMinutes: 15,
    now,
    ...over,
  });

  it('sin viewer ambas son falsas', () => {
    expect(toMessageDto(row())).toMatchObject({ canEdit: false, canDelete: false });
  });

  it('el autor edita dentro de la ventana y elimina siempre que se pueda escribir', () => {
    expect(toMessageDto(row(), viewer())).toMatchObject({ canEdit: true, canDelete: true });
  });

  it('fuera de la ventana solo puede eliminar', () => {
    expect(toMessageDto(row(), viewer({ editMinutes: 5 }))).toMatchObject({ canEdit: false, canDelete: true });
    expect(toMessageDto(row(), viewer({ editMinutes: 0 }))).toMatchObject({ canEdit: false, canDelete: true });
  });

  it('no es del autor, está eliminado, es del sistema o la conversación no admite escribir', () => {
    const none = { canEdit: false, canDelete: false };
    expect(toMessageDto(row(), viewer({ userId: 'u2' }))).toMatchObject(none);
    expect(toMessageDto(row({ deletedAt: now }), viewer())).toMatchObject(none);
    expect(toMessageDto(row({ kind: 'SISTEMA', authorUserId: null }), viewer())).toMatchObject(none);
    expect(toMessageDto(row(), viewer({ canWrite: false }))).toMatchObject(none);
  });
});
