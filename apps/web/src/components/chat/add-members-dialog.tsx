'use client';

import * as React from 'react';
import { PeoplePicker } from '@/components/chat/people-picker';
import { InlineNotice } from '@/components/inline-notice';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { addChatMembers, type ChatConversationDetail } from '@/lib/chat';

function Form({
  conversation,
  onDone,
  onCancel,
}: {
  conversation: ChatConversationDetail;
  onDone: (updated: ChatConversationDetail) => void;
  onCancel: () => void;
}): React.ReactElement {
  const [ids, setIds] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // En un grupo el tope es de 20 personas; la API vuelve a validarlo.
  const max = conversation.type === 'GRUPO' ? Math.max(0, 20 - conversation.memberCount) : undefined;

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (busy || ids.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await addChatMembers(conversation.id, ids));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible añadir a las personas.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="flex flex-col gap-3 py-2">
        {error ? (
          <InlineNotice tone="danger" role="alert">
            {error}
          </InlineNotice>
        ) : null}
        <PeoplePicker
          idPrefix="anadir-personas"
          label="Personas"
          mode="multiple"
          value={ids}
          onChange={setIds}
          excludeIds={conversation.members.map((m) => m.id)}
          max={max}
        />
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy} aria-disabled={ids.length === 0}>
          {ids.length > 0 ? `Añadir ${ids.length}` : 'Añadir'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Diálogo «Añadir personas» a un grupo o canal. */
export function AddMembersDialog({
  conversation,
  open,
  onOpenChange,
  onDone,
}: {
  conversation: ChatConversationDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (updated: ChatConversationDetail) => void;
}): React.ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Añadir personas</DialogTitle>
          <DialogDescription>{`Elige a quién sumar a ${conversation.name}.`}</DialogDescription>
        </DialogHeader>
        <Form
          conversation={conversation}
          onCancel={() => onOpenChange(false)}
          onDone={(updated) => {
            onOpenChange(false);
            onDone(updated);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
