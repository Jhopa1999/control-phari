'use client';

import * as React from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { updateChatConversation, type ChatConversationDetail } from '@/lib/chat';

const NAME_MIN = 2;
const NAME_MAX = 60;
const DESCRIPTION_MAX = 250;

function Form({
  conversation,
  onDone,
  onCancel,
}: {
  conversation: ChatConversationDetail;
  onDone: (updated: ChatConversationDetail) => void;
  onCancel: () => void;
}): React.ReactElement {
  const isChannel = conversation.type === 'CANAL';
  const [name, setName] = React.useState(conversation.name);
  const [description, setDescription] = React.useState(conversation.description ?? '');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (isChannel && (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX)) {
      setFieldError('El nombre debe tener entre 2 y 60 caracteres.');
      return;
    }
    setFieldError(null);
    setBusy(true);
    setError(null);
    try {
      onDone(
        await updateChatConversation(conversation.id, {
          ...(trimmed !== '' ? { name: trimmed } : {}),
          ...(isChannel ? { description: description.trim() } : {}),
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible guardar los cambios.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col" noValidate>
      <DialogBody className="flex flex-col gap-4 py-2">
        {error ? (
          <InlineNotice tone="danger" role="alert">
            {error}
          </InlineNotice>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="renombrar-nombre">Nombre</Label>
          <Input
            id="renombrar-nombre"
            value={name}
            maxLength={NAME_MAX}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? 'renombrar-error' : undefined}
          />
          {fieldError ? (
            <p id="renombrar-error" role="alert" className="text-sm text-danger">
              {fieldError}
            </p>
          ) : null}
        </div>
        {isChannel ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="renombrar-descripcion">Descripción</Label>
            <Textarea
              id="renombrar-descripcion"
              rows={2}
              maxLength={DESCRIPTION_MAX}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="min-h-16"
            />
          </div>
        ) : null}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          Guardar
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Diálogo para renombrar un grupo o canal y editar la descripción de un canal. */
export function RenameDialog({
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
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Renombrar</DialogTitle>
          <DialogDescription className="sr-only">Cambia el nombre y la descripción.</DialogDescription>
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
