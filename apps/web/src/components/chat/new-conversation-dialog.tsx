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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SegmentedRadio } from '@/components/ui/segmented-radio';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useActor } from '@/lib/actor-context';
import {
  createChatConversation,
  openChatDirect,
  type ChatConversationDetail,
} from '@/lib/chat';

type Kind = 'directo' | 'grupo' | 'canal';
type Visibility = 'PUBLICO' | 'PRIVADO';

const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: 'directo', label: 'Mensaje directo' },
  { value: 'grupo', label: 'Grupo' },
  { value: 'canal', label: 'Canal' },
];

/** Tope de personas de un grupo, contigo incluida (la API vuelve a validar). */
const GROUP_MAX_OTHERS = 19;
const NAME_MIN = 2;
const NAME_MAX = 60;
const DESCRIPTION_MAX = 250;

function Form({
  onCreated,
  onCancel,
}: {
  onCreated: (conversation: ChatConversationDetail) => void;
  onCancel: () => void;
}): React.ReactElement {
  const { permissions } = useActor();
  const canPublic =
    permissions?.capabilities.find((c) => c.key === 'chat.channel.public.create')?.allowed ?? false;
  const [kind, setKind] = React.useState<Kind>('directo');
  const [people, setPeople] = React.useState<string[]>([]);
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [visibility, setVisibility] = React.useState<Visibility>('PRIVADO');
  const [announceOnly, setAnnounceOnly] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<string | null>(null);

  function changeKind(next: Kind): void {
    setKind(next);
    setPeople([]);
    setFieldError(null);
    setServerError(null);
  }

  function validate(): string | null {
    if (kind === 'directo' && people.length !== 1) return 'Elige a una persona.';
    if (kind === 'grupo' && people.length < 2) return 'Elige al menos 2 personas para crear un grupo.';
    if (kind === 'canal' && (name.trim().length < NAME_MIN || name.trim().length > NAME_MAX)) {
      return 'El nombre debe tener entre 2 y 60 caracteres.';
    }
    return null;
  }

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (busy) return;
    const problem = validate();
    setFieldError(problem);
    if (problem) return;
    setBusy(true);
    setServerError(null);
    try {
      let created: ChatConversationDetail;
      if (kind === 'directo') created = await openChatDirect(people[0]);
      else if (kind === 'grupo') {
        created = await createChatConversation({
          type: 'GRUPO',
          ...(name.trim() ? { name: name.trim() } : {}),
          memberIds: people,
        });
      } else {
        created = await createChatConversation({
          type: 'CANAL',
          name: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          visibility,
          ...(visibility === 'PUBLICO' && announceOnly ? { announceOnly: true } : {}),
          ...(people.length > 0 ? { memberIds: people } : {}),
        });
      }
      onCreated(created);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'No fue posible crear la conversación.');
      setBusy(false);
    }
  }

  const submitLabel =
    kind === 'directo' ? 'Abrir conversación' : kind === 'grupo' ? 'Crear grupo' : 'Crear canal';

  return (
    <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col" noValidate>
      <DialogBody className="flex flex-col gap-4 py-2">
        {serverError ? (
          <InlineNotice tone="danger" role="alert">
            {serverError}
          </InlineNotice>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <span id="nueva-tipo-etiqueta" className="text-sm font-medium">
            Tipo
          </span>
          <SegmentedRadio
            id="nueva-tipo"
            name="nueva-tipo"
            labelledBy="nueva-tipo-etiqueta"
            options={KIND_OPTIONS}
            value={kind}
            onValueChange={(value) => changeKind(value as Kind)}
            optionClassName="pointer-coarse:min-h-11 flex-1 px-3"
            className="w-full"
          />
        </div>

        {kind !== 'directo' ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nueva-nombre">
              {kind === 'grupo' ? 'Nombre del grupo (opcional)' : 'Nombre del canal'}
            </Label>
            <Input
              id="nueva-nombre"
              value={name}
              maxLength={NAME_MAX}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={kind === 'canal' && fieldError?.startsWith('El nombre') ? true : undefined}
              aria-describedby={kind === 'grupo' ? 'nueva-nombre-ayuda' : undefined}
            />
            {kind === 'grupo' ? (
              <p id="nueva-nombre-ayuda" className="text-meta text-muted-foreground">
                Si lo dejas vacío, se usan los nombres de los miembros.
              </p>
            ) : null}
          </div>
        ) : null}

        {kind === 'canal' ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nueva-descripcion">Descripción (opcional)</Label>
              <Textarea
                id="nueva-descripcion"
                rows={2}
                maxLength={DESCRIPTION_MAX}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-16"
              />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Visibilidad</legend>
              {(
                [
                  {
                    value: 'PUBLICO',
                    label: 'Público',
                    text: 'Cualquier persona del portal puede encontrarlo y unirse.',
                  },
                  { value: 'PRIVADO', label: 'Privado', text: 'Solo entran las personas que invites.' },
                ] as const
              ).map((option) => {
                const blocked = option.value === 'PUBLICO' && !canPublic;
                return (
                  <label
                    key={option.value}
                    className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border-strong bg-background p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-subtle has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
                  >
                    <input
                      type="radio"
                      name="nueva-visibilidad"
                      value={option.value}
                      checked={visibility === option.value}
                      disabled={blocked}
                      onChange={() => {
                        setVisibility(option.value);
                        if (option.value === 'PRIVADO') setAnnounceOnly(false);
                      }}
                      aria-describedby={`nueva-vis-${option.value}`}
                      className="mt-0.5 size-4 accent-primary"
                    />
                    <span className="flex flex-col">
                      <span className="font-medium">{option.label}</span>
                      <span id={`nueva-vis-${option.value}`} className="text-meta text-muted-foreground">
                        {blocked
                          ? 'Solo los jefes de área y los líderes de proceso crean canales públicos.'
                          : option.text}
                      </span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            {visibility === 'PUBLICO' ? (
              <div className="flex items-start gap-3">
                <Switch
                  id="nueva-anuncios"
                  checked={announceOnly}
                  onCheckedChange={setAnnounceOnly}
                  aria-describedby="nueva-anuncios-ayuda"
                />
                <div className="flex flex-col">
                  <Label htmlFor="nueva-anuncios">Solo anuncios</Label>
                  <p id="nueva-anuncios-ayuda" className="text-meta text-muted-foreground">
                    Solo el dueño, las jefaturas de área y los líderes de proceso publican; el resto lee.
                  </p>
                </div>
              </div>
            ) : null}
          </>
        ) : null}

        <PeoplePicker
          idPrefix="nueva-personas"
          label={kind === 'directo' ? 'Persona' : kind === 'grupo' ? 'Personas del grupo' : 'Invitar personas (opcional)'}
          mode={kind === 'directo' ? 'single' : 'multiple'}
          value={people}
          onChange={setPeople}
          max={kind === 'grupo' ? GROUP_MAX_OTHERS : undefined}
          invalid={fieldError !== null && !fieldError.startsWith('El nombre')}
          describedBy={fieldError && !fieldError.startsWith('El nombre') ? 'nueva-error' : undefined}
        />
        {kind === 'grupo' ? (
          <p className="text-meta text-muted-foreground">
            {people.length >= GROUP_MAX_OTHERS
              ? 'Un grupo admite hasta 20 personas contigo.'
              : `${people.length} de ${GROUP_MAX_OTHERS} personas`}
          </p>
        ) : null}
        {fieldError ? (
          <p id="nueva-error" role="alert" className="text-sm text-danger">
            {fieldError}
          </p>
        ) : null}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Diálogo «Nueva conversación»: directo, grupo o canal. */
export function NewConversationDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (conversation: ChatConversationDetail) => void;
}): React.ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Nueva conversación</DialogTitle>
          <DialogDescription className="sr-only">Elige qué quieres crear.</DialogDescription>
        </DialogHeader>
        <Form
          onCreated={(conversation) => {
            onOpenChange(false);
            onCreated(conversation);
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
