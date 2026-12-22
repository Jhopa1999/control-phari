'use client';

import * as React from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { AreaFormDialog, type AreaFormValues } from '@/app/administracion/areas/area-form-dialog';
import { useActor } from '@/lib/actor-context';
import { ApiError, createArea } from '@/lib/areas';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { useDialogReturnFocus } from '@/components/confirm-dialog';
import { Field, FormError, RequiredHint } from '@/components/field';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Area, Requester } from '@/lib/api-client';
import { isEmailShape } from '@/lib/closure-requirements-format';

export interface RequesterFormValues {
  name: string;
  email: string;
  areaId: string;
}

/** El mensaje del servidor habla del correo: se muestra junto a ese campo. */
function isEmailMessage(message: string | null | undefined): boolean {
  return Boolean(message && /correo/i.test(message));
}

interface RequesterFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Requester | null;
  /** Foco inicial en «Correo» (acción «Agregar correo»). */
  focusEmail?: boolean;
  /** Áreas activas del maestro de áreas. */
  areas: Area[];
  submitting: boolean;
  errorMessage: string | null;
  onSubmit: (values: RequesterFormValues) => void;
}

const FORM_ID = 'requester-form';

/** Prefijo del 409 de la API cuando el nombre ya existe en esa area (D23). */
const DUPLICATE_PREFIX = 'Ya existe un solicitante con ese nombre';

/** true si el mensaje del servidor es el de solicitante duplicado por nombre y area. */
export function isDuplicateRequesterMessage(message: string | null | undefined): boolean {
  return Boolean(message && message.startsWith(DUPLICATE_PREFIX));
}

/** Alta y edición de un solicitante: el área es obligatoria. */
export function RequesterFormDialog({
  open,
  onOpenChange,
  editing,
  focusEmail = false,
  areas,
  submitting,
  errorMessage,
  onSubmit,
}: RequesterFormDialogProps): React.ReactElement {
  const isEdit = Boolean(editing);
  const { allowedModules } = useActor();
  const canCreateArea = allowedModules.has('areas');
  // Áreas creadas desde este diálogo (el padre aún no las conoce).
  const [createdAreas, setCreatedAreas] = React.useState<Area[]>([]);
  const [areaDialogOpen, setAreaDialogOpen] = React.useState(false);
  const [areaSubmitting, setAreaSubmitting] = React.useState(false);
  const [areaCreateError, setAreaCreateError] = React.useState<string | null>(null);
  const [name, setName] = React.useState('');
  const [areaId, setAreaId] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [areaError, setAreaError] = React.useState<string | null>(null);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const [duplicateDismissed, setDuplicateDismissed] = React.useState(false);
  const duplicate = isDuplicateRequesterMessage(errorMessage);
  const emailServerError = isEmailMessage(errorMessage) ? errorMessage : null;
  const emailFocus = focusEmail || Boolean(editing && !editing.email);
  const showDuplicate = duplicate && !duplicateDismissed;
  const { captureTrigger, handleCloseAutoFocus } = useDialogReturnFocus();

  useResetOnChange([open, editing], () => {
    if (!open) return;
    setNameError(null);
    setAreaError(null);
    setName(editing?.name ?? '');
    setAreaId(editing?.areaId ?? '');
    setEmail(editing?.email ?? '');
    setEmailError(null);
  });

  // Un error nuevo del servidor vuelve a mostrarse aunque el anterior se hubiera descartado.
  useResetOnChange([errorMessage], () => setDuplicateDismissed(false));
  React.useEffect(() => {
    if (showDuplicate) {
      nameRef.current?.focus();
      nameRef.current?.select();
    }
  }, [showDuplicate]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nErr = name.trim() === '' ? 'El nombre es obligatorio.' : null;
    const aErr = areaId === '' ? 'Selecciona el área del solicitante.' : null;
    const trimmedEmail = email.trim().toLowerCase();
    const eErr =
      trimmedEmail === ''
        ? 'Escribe el correo del solicitante.'
        : isEmailShape(trimmedEmail)
          ? null
          : 'Escribe un correo válido, por ejemplo nombre@empresa.com.';
    setNameError(nErr);
    setAreaError(aErr);
    setEmailError(eErr);
    if (nErr) {
      nameRef.current?.focus();
      return;
    }
    if (aErr || eErr) return;
    onSubmit({ name: name.trim(), email: trimmedEmail, areaId });
  }

  // Si el área actual del solicitante quedó inactiva, se mantiene visible.
  const options = React.useMemo(() => {
    const known = [...areas, ...createdAreas.filter((c) => !areas.some((a) => a.id === c.id))];
    if (editing && !known.some((a) => a.id === editing.areaId)) {
      return [
        ...known,
        { id: editing.areaId, name: `${editing.areaName} (inactiva)` } as Area,
      ];
    }
    return known;
  }, [areas, createdAreas, editing]);

  async function handleCreateArea(v: AreaFormValues): Promise<void> {
    setAreaSubmitting(true);
    setAreaCreateError(null);
    try {
      const created = await createArea({ code: v.code, name: v.name, sortOrder: v.sortOrder });
      setCreatedAreas((prev) => [...prev, created]);
      setAreaId(created.id);
      setAreaCreateError(null);
      setAreaDialogOpen(false);
      toast.success(`Área «${created.name}» creada y seleccionada.`);
    } catch (err) {
      setAreaCreateError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setAreaSubmitting(false);
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="sm"
        onOpenAutoFocus={captureTrigger}
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar solicitante' : 'Nuevo solicitante'}</DialogTitle>
          <DialogDescription>
            El área del solicitante se asigna automáticamente a sus solicitudes.
          </DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="grid gap-4">
            <RequiredHint />
            <Field
              id="requester-name"
              label="Nombre"
              required
              help="El nombre puede repetirse en otra área."
              error={
                nameError ??
                (showDuplicate
                  ? `${errorMessage} Cambia el nombre, elige otra área o reactiva el existente desde la lista.`
                  : null)
              }
              errorRole="alert"
            >
              <Input
                ref={nameRef}
                autoFocus={!emailFocus}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(null);
                  setDuplicateDismissed(true);
                }}
              />
            </Field>

            {editing && !editing.email ? (
              <InlineNotice tone="warning" role="status">
                Este solicitante todavía no tiene correo.
              </InlineNotice>
            ) : null}
            <Field
              id="requester-email"
              label="Correo"
              required
              help="Aquí llegará el correo de cierre de los proyectos de este solicitante."
              error={emailError ?? emailServerError}
              errorRole="alert"
            >
              <Input
                type="email"
                inputMode="email"
                autoComplete="off"
                autoFocus={emailFocus}
                placeholder="nombre@empresa.com"
                maxLength={254}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError(null);
                }}
                onBlur={() => setEmail((value) => value.trim().toLowerCase())}
              />
            </Field>

            <Field
              id="requester-area"
              label="Área"
              required
              error={areaError}
              help={
                canCreateArea ? (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-meta"
                    onClick={() => {
                      setAreaCreateError(null);
                      setAreaDialogOpen(true);
                    }}
                  >
                    <Plus aria-hidden="true" />
                    ¿No está el área? Crear área
                  </Button>
                ) : (
                  '¿No está el área? Pídele al administrador que la cree en Administración → Áreas.'
                )
              }
            >
              {(control) => (
                <Select
                  value={areaId}
                  onValueChange={(v) => {
                    setAreaId(v);
                    setAreaError(null);
                    setDuplicateDismissed(true);
                  }}
                >
                  <SelectTrigger {...control}>
                    <SelectValue placeholder="Selecciona un área" />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>

            <FormError id={FORM_ID} message={duplicate || emailServerError ? null : errorMessage} />
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting}>
              {submitting ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {canCreateArea ? (
      <AreaFormDialog
        open={areaDialogOpen}
        onOpenChange={setAreaDialogOpen}
        submitting={areaSubmitting}
        errorMessage={areaCreateError}
        onSubmit={(v) => void handleCreateArea(v)}
      />
    ) : null}
    </>
  );
}
