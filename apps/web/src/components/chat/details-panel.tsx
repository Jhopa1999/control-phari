'use client';

import * as React from 'react';
import { Archive, LogOut, Megaphone, UserPlus, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { AddMembersDialog } from '@/components/chat/add-members-dialog';
import { ChatAvatar } from '@/components/chat/chat-avatar';
import { avatarOf, conversationName } from '@/components/chat/conversation-list';
import { RenameDialog } from '@/components/chat/rename-dialog';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { InlineNotice } from '@/components/inline-notice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  removeChatMember,
  updateChatConversation,
  type ChatConversationDetail,
} from '@/lib/chat';
import { normalizeSearch } from '@/lib/chat-format';
import { affordancesOf, isProcessChannel, personLabel } from '@/lib/chat-view';

const SEARCH_AFTER = 10;

/** Panel de detalles: descripción, miembros y acciones que la interfaz ofrece (la API valida cada una). */
export function DetailsPanel({
  conversation,
  myUserId,
  isJefe,
  onChanged,
  onLeft,
}: {
  conversation: ChatConversationDetail;
  myUserId: string | null;
  isJefe: boolean;
  onChanged: (updated: ChatConversationDetail) => void;
  onLeft: () => void;
}): React.ReactElement {
  const can = affordancesOf(conversation, isJefe);
  const process = isProcessChannel(conversation);
  const [renameOpen, setRenameOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);
  const [removeTarget, setRemoveTarget] = React.useState<{ id: string; name: string } | null>(null);
  const [archiveOpen, setArchiveOpen] = React.useState(false);
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const [memberQuery, setMemberQuery] = React.useState('');
  const isDirect = conversation.type === 'DIRECTO';
  const members = conversation.members.filter(
    (m) => memberQuery.trim() === '' || normalizeSearch(m.name).includes(normalizeSearch(memberQuery)),
  );
  const archived = conversation.archivedAt !== null;
  const ownerLabel = 'Dueño';

  async function archive(): Promise<void> {
    try {
      onChanged(await updateChatConversation(conversation.id, { archived: !archived }));
      setArchiveOpen(false);
    } catch (err) {
      setArchiveOpen(false);
      toast.error(err instanceof Error ? err.message : 'No fue posible cambiar el estado del canal.');
    }
  }

  async function remove(): Promise<void> {
    if (!removeTarget) return;
    try {
      await removeChatMember(conversation.id, removeTarget.id);
      setRemoveTarget(null);
      onChanged({
        ...conversation,
        members: conversation.members.filter((m) => m.id !== removeTarget.id),
        memberCount: Math.max(0, conversation.memberCount - 1),
      });
    } catch (err) {
      setRemoveTarget(null);
      toast.error(err instanceof Error ? err.message : 'No fue posible quitar a la persona.');
    }
  }

  async function leave(): Promise<void> {
    if (!myUserId) return;
    try {
      await removeChatMember(conversation.id, myUserId);
      setLeaveOpen(false);
      onLeft();
    } catch (err) {
      setLeaveOpen(false);
      toast.error(err instanceof Error ? err.message : 'No fue posible salir de la conversación.');
    }
  }

  const leaveDescription =
    conversation.type === 'CANAL' && conversation.visibility === 'PUBLICO'
      ? 'Dejarás de recibir sus mensajes. Podrás volver a unirte desde Explorar canales.'
      : 'Dejarás de recibir sus mensajes. En un grupo o canal privado necesitarás que te vuelvan a añadir.';

  return (
    <div className="flex flex-col gap-4 p-4">
      {isDirect ? (
        <div className="flex flex-col items-center gap-2 text-center">
          <ChatAvatar kind="person" name={conversation.name} size="lg" />
          <p className="font-semibold">{conversationName(conversation)}</p>
          <p className="text-meta text-muted-foreground">Mensaje directo</p>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3">
            {avatarOf(conversation)}
            <div className="flex min-w-0 flex-col gap-1">
              <p className="truncate font-semibold">{conversation.name}</p>
              <div className="flex flex-wrap gap-1">
                {conversation.type === 'GRUPO' ? <Badge variant="neutral">Grupo</Badge> : null}
                {conversation.type === 'CANAL' ? (
                  <Badge variant="neutral">{conversation.visibility === 'PRIVADO' ? 'Privado' : 'Público'}</Badge>
                ) : null}
                {conversation.announceOnly ? (
                  <Badge variant="info">
                    <Megaphone aria-hidden="true" />
                    Solo anuncios
                  </Badge>
                ) : null}
                {process ? (
                  <Badge variant="neutral">
                    <Workflow aria-hidden="true" />
                    Canal de proceso
                  </Badge>
                ) : null}
                {archived ? (
                  <Badge variant="neutral">
                    <Archive aria-hidden="true" />
                    Archivado
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>
          {can.canRename ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setRenameOpen(true)} className="self-start pointer-coarse:min-h-11">
              Renombrar
            </Button>
          ) : null}
          {process ? (
            <InlineNotice tone="info">
              {archived
                ? 'Este canal quedó archivado porque los canales de proceso están desactivados. Solo puedes leerlo.'
                : 'Los miembros de este canal se sincronizan con los permisos del proceso. No se puede salir, añadir personas, renombrar ni archivar.'}
            </InlineNotice>
          ) : null}
          {conversation.type === 'CANAL' ? (
            <section aria-labelledby="detalles-descripcion" className="flex flex-col gap-1">
              <h3 id="detalles-descripcion" className="text-sm font-semibold">
                Descripción
              </h3>
              <p className="text-sm text-muted-foreground">
                {conversation.description ? conversation.description : 'Sin descripción.'}
              </p>
              {can.canRename ? (
                <Button type="button" variant="link" size="sm" onClick={() => setRenameOpen(true)} className="self-start pointer-coarse:min-h-11">
                  Editar descripción
                </Button>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="detalles-miembros" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 id="detalles-miembros" className="text-sm font-semibold">
                {`Miembros (${conversation.memberCount})`}
              </h3>
              {can.canInvite ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(true)} className="pointer-coarse:min-h-11">
                  <UserPlus aria-hidden="true" />
                  Añadir
                </Button>
              ) : null}
            </div>
            {conversation.members.length > SEARCH_AFTER ? (
              <Input
                type="search"
                aria-label="Buscar miembro"
                placeholder="Buscar miembro"
                value={memberQuery}
                onChange={(event) => setMemberQuery(event.target.value)}
              />
            ) : null}
            <ul aria-label="Miembros" className="max-h-72 overflow-y-auto">
              {members.map((member) => {
                const self = member.id === myUserId;
                const label = personLabel(member.name, member.active);
                return (
                  <li key={member.id} className="flex min-h-12 items-center gap-2">
                    <ChatAvatar kind="person" name={member.name} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {label}
                      {self ? ' (tú)' : ''}
                    </span>
                    {member.role === 'DUENO' ? <Badge variant="neutral">{ownerLabel}</Badge> : null}
                    {can.canRemoveMembers && !self ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Quitar a ${member.name}`}
                        onClick={() => setRemoveTarget({ id: member.id, name: member.name })}
                        className="pointer-coarse:min-h-11"
                      >
                        Quitar
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="flex flex-col items-start gap-2">
            {can.canArchive ? (
              <Button type="button" variant="outline" onClick={() => setArchiveOpen(true)} className="pointer-coarse:min-h-11">
                <Archive aria-hidden="true" />
                {archived ? 'Desarchivar canal' : 'Archivar canal'}
              </Button>
            ) : null}
            {can.canLeave ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setLeaveOpen(true)}
                className="text-danger pointer-coarse:min-h-11"
              >
                <LogOut aria-hidden="true" />
                Salir de la conversación
              </Button>
            ) : null}
          </div>

          <RenameDialog conversation={conversation} open={renameOpen} onOpenChange={setRenameOpen} onDone={onChanged} />
          <AddMembersDialog conversation={conversation} open={addOpen} onOpenChange={setAddOpen} onDone={onChanged} />
          <ConfirmDialog
            open={removeTarget !== null}
            onOpenChange={(open) => {
              if (!open) setRemoveTarget(null);
            }}
            title={`¿Quitar a ${removeTarget?.name ?? ''}?`}
            description="Saldrá de la conversación y dejará de ver los mensajes nuevos."
            confirmLabel="Quitar"
            onConfirm={remove}
          />
          <ConfirmDialog
            open={archiveOpen}
            onOpenChange={setArchiveOpen}
            title={archived ? '¿Desarchivar este canal?' : '¿Archivar este canal?'}
            description={
              archived
                ? 'Volverá a la lista principal y se podrá escribir de nuevo.'
                : 'Quedará en solo lectura y saldrá de la lista principal. Podrás desarchivarlo después.'
            }
            confirmLabel={archived ? 'Desarchivar' : 'Archivar'}
            tone="default"
            onConfirm={archive}
          />
          <ConfirmDialog
            open={leaveOpen}
            onOpenChange={setLeaveOpen}
            title="¿Salir de la conversación?"
            description={leaveDescription}
            confirmLabel="Salir"
            onConfirm={leave}
          />
        </>
      )}
    </div>
  );
}
