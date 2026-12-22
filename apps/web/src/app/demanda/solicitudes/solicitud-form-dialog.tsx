'use client';

import * as React from 'react';
import { useResetOnChange } from '@/lib/use-reset-on-change';
import { Lock, UserPlus } from 'lucide-react';
import { Field, FormError, RequiredHint } from '@/components/field';
import { InlineNotice } from '@/components/inline-notice';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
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
import { Textarea } from '@/components/ui/textarea';
import type {
  Approval,
  Area,
  Request,
  Requester,
} from '@/lib/api-client';
import { toast } from 'sonner';
import { RequesterFormDialog, type RequesterFormValues } from '@/app/administracion/solicitantes/requester-form-dialog';
import { useActor } from '@/lib/actor-context';
import { listApprovals } from '@/lib/approval';
import { listAreas } from '@/lib/areas';
import { MissingEmailNotice } from '@/components/requester-email-notice';
import { createRequester, updateRequester } from '@/lib/requesters';
import { formatDate, formatDateTime } from '@/lib/format';
import { EDIT_JUSTIFICATION_MIN_LENGTH, JUSTIFIED_EDIT_STATES } from '@/lib/request-state';
import { cn } from '@/lib/utils';

/** Misma normalizacion que la API (requesterNameKey): sin tildes, minusculas y espacios colapsados. */
function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export interface SolicitudFormValues {
  title: string;
  /** Solicitante del maestro (el área se asocia automáticamente). */
  requesterId: string;
  functionalOwner: string;
  expectedResult: string;
  targetDate: string;
  changeJustification: string;
}

interface SolicitudFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Si se pasa, el diálogo está en modo edición. */
  editing?: Request | null;
  /** Maestro de solicitantes (SOL-03). */
  requesters: Requester[];
  submitting: boolean;
  /** Error del backend en línea; se conserva ante fallo (AC-031). */
  errorMessage: string | null;
  onSubmit: (values: SolicitudFormValues) => void;
  /** Se invoca al crear un solicitante desde el formulario (para refrescar la lista). */
  onRequesterCreated?: (requester: Requester) => void;
  /** Un solicitante existente se actualizó (p. ej. se le agregó el correo). */
  onRequesterUpdated?: (requester: Requester) => void;
}

/** Id del formulario: el FormError lleva `sol-form-error`. */
const FORM_ID = 'sol-form';

type FieldKey = 'title' | 'changeJustification';
type FieldErrors = Partial<Record<FieldKey, string>>;

/** Fases del flujo, para explicar las precondiciones (UI-04). */
const PHASES = [
  { key: 'solicitud', label: 'Solicitud' },
  { key: 'triage', label: 'Triage' },
  { key: 'priorizacion', label: 'Priorización' },
  { key: 'aprobacion', label: 'Aprobación' },
] as const;

function emptyValues(): SolicitudFormValues {
  return {
    title: '',
    requesterId: '',
    functionalOwner: '',
    expectedResult: '',
    targetDate: '',
    changeJustification: '',
  };
}

function toDateInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/** Reglas del cliente (las de siempre), evaluadas todas a la vez (design §9). */
function validate(values: SolicitudFormValues, needsJustification: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.title.trim()) errors.title = 'El título es obligatorio.';
  // Desde «Comprometida» la API exige justificación (D4); se anticipa el mensaje.
  if (needsJustification) {
    const justification = values.changeJustification.trim();
    if (justification.length === 0) {
      errors.changeJustification = 'Escribe la justificación del cambio.';
    } else if (justification.length < EDIT_JUSTIFICATION_MIN_LENGTH) {
      errors.changeJustification = `La justificación debe tener al menos ${EDIT_JUSTIFICATION_MIN_LENGTH} caracteres.`;
    }
  }
  return errors;
}

function GroupHeading({ children }: { children: React.ReactNode }): React.ReactElement {
  return <h3 className="text-sm font-semibold">{children}</h3>;
}

/** Presentación legible de la decisión de aprobación (no inventa estados nuevos). */
function approvalDecision(decision: string): { label: string; variant: 'success' | 'warning' | 'neutral' } {
  if (decision === 'APROBAR') return { label: 'Aprobada', variant: 'success' };
  if (decision === 'DEVOLVER') return { label: 'Devuelta', variant: 'warning' };
  return { label: decision, variant: 'neutral' };
}

/**
 * Historial de aprobación de la solicitud (solo lectura), de la más reciente a
 * la más antigua. Deja ver lo registrado en la etapa de aprobación: la
 * decisión, el motivo cuando fue devuelta y la fecha. Una solicitud puede tener
 * varias filas (devuelta y luego aprobada tras re-priorizar).
 */
function ApprovalHistory({ approvals }: { approvals: Approval[] }): React.ReactElement {
  const ordered = [...approvals].sort(
    (a, b) => new Date(b.decidedAt).getTime() - new Date(a.decidedAt).getTime(),
  );
  return (
    <div className="grid gap-4">
      <GroupHeading>Aprobación</GroupHeading>
      <ul className="flex flex-col gap-3">
        {ordered.map((approval) => {
          const decision = approvalDecision(approval.decision);
          return (
            <li key={approval.id} className="flex flex-col gap-1.5 rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Badge variant={decision.variant}>{decision.label}</Badge>
                <span className="text-meta text-muted-foreground">
                  {formatDateTime(approval.decidedAt)}
                </span>
                {approval.decidedByName ? (
                  <span className="text-meta text-muted-foreground">
                    Decidido por {approval.decidedByName}
                  </span>
                ) : null}
              </div>
              <p className="flex flex-wrap items-center gap-1.5 text-meta text-muted-foreground">
                <StatusBadge kind="request" value={approval.previousState} />
                <span aria-hidden="true">→</span>
                <StatusBadge kind="request" value={approval.resultingState} />
              </p>
              {approval.reason ? (
                <p className="text-sm whitespace-pre-wrap wrap-break-word">
                  <span className="text-muted-foreground">Motivo: </span>
                  {approval.reason}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Ficha de una solicitud (design §11.5), en un diálogo lg con los campos por
 * grupos. El proceso principal NO se elige aquí: se determina en el triage.
 * Editar envía changeJustification. Ante un fallo el diálogo queda abierto con
 * los valores.
 */
export function SolicitudFormDialog({
  open,
  onOpenChange,
  editing,
  requesters,
  submitting,
  errorMessage,
  onSubmit,
  onRequesterCreated,
  onRequesterUpdated,
}: SolicitudFormDialogProps): React.ReactElement {
  const isEdit = Boolean(editing);
  // Desde «Comprometida» hasta antes del cierre editar exige justificación (D4).
  const needsJustification = editing ? JUSTIFIED_EDIT_STATES.includes(editing.operationalState) : false;
  const { allowedModules } = useActor();
  const canCreateRequester = allowedModules.has('requesters');
  const [newReqOpen, setNewReqOpen] = React.useState(false);
  const [newReqAreas, setNewReqAreas] = React.useState<Area[]>([]);
  const [newReqSubmitting, setNewReqSubmitting] = React.useState(false);
  const [newReqError, setNewReqError] = React.useState<string | null>(null);
  const [emailOpen, setEmailOpen] = React.useState(false);
  const [emailSubmitting, setEmailSubmitting] = React.useState(false);
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [values, setValues] = React.useState<SolicitudFormValues>(emptyValues());
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  // Historial de decisiones de aprobación de la solicitud en edición (0 o más).
  // Solo lectura: deja ver lo registrado en la etapa de aprobación.
  const [approvals, setApprovals] = React.useState<Approval[]>([]);
  const titleRef = React.useRef<HTMLInputElement>(null);
  const justificationRef = React.useRef<HTMLTextAreaElement>(null);

  // Inicializa el formulario al abrir (crear o editar). El reset solo ocurre
  // aquí; ante fallo del POST/PATCH el padre mantiene el diálogo abierto con los
  // valores intactos (AC-031).
  React.useEffect(() => {
    if (!open || !editing) return;
    // Carga el historial de aprobación (tolerante a fallo); race-safe por id.
    const editingId = editing.id;
    void listApprovals(editingId)
      .then((list) => setApprovals((prev) => (editingId === editing.id ? list : prev)))
      .catch(() => {
        /* Sin historial visible si falla; la ficha sigue usable. */
      });
  }, [open, editing]);
  useResetOnChange([open, editing], () => {
    if (!open) return;
    setFieldErrors({});
    setApprovals([]);
    if (editing) {
      setValues({
        title: editing.title,
        requesterId: editing.requesterId ?? '',
        functionalOwner: editing.functionalOwner ?? '',
        expectedResult: editing.expectedResult ?? '',
        targetDate: toDateInput(editing.targetDate),
        changeJustification: '',
      });
    } else {
      setValues(emptyValues());
    }
  });

  function update<K extends keyof SolicitudFormValues>(key: K, value: SolicitudFormValues[K]): void {
    setValues((v) => ({ ...v, [key]: value }));
    setFieldErrors((prev) => (key in prev ? { ...prev, [key]: undefined } : prev));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const errors = validate(values, needsJustification);
    setFieldErrors(errors);
    if (errors.title) {
      titleRef.current?.focus();
      return;
    }
    if (errors.changeJustification) {
      justificationRef.current?.focus();
      return;
    }
    onSubmit({
      ...values,
      title: values.title.trim(),
    });
  }

  // SOL-03: solo activos (más el solicitante ya asignado, aunque se haya inactivado).
  const requesterOptions = React.useMemo(
    () => requesters.filter((r) => r.active || r.id === editing?.requesterId),
    [requesters, editing],
  );
  // Si dos solicitantes visibles comparten nombre (en areas distintas, D23), el selector muestra el area.
  const duplicatedNames = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of requesterOptions) {
      const key = normalizeName(r.name);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return new Set([...counts].filter(([, n]) => n > 1).map(([key]) => key));
  }, [requesterOptions]);
  const selectedRequester = requesters.find((r) => r.id === values.requesterId);
  let requesterHelp = 'El área se asigna automáticamente según el solicitante.';
  if (selectedRequester) {
    requesterHelp = `Área: ${selectedRequester.areaName}`;
  } else if (editing && !editing.requesterId && editing.requesterName) {
    const area = editing.requesterArea ? ` (${editing.requesterArea})` : '';
    requesterHelp = `Solicitante histórico: ${editing.requesterName}${area}. Selecciona uno del maestro para actualizarlo.`;
  }

  function openNewRequester(): void {
    setNewReqError(null);
    setNewReqOpen(true);
    // Las áreas se cargan al abrir; si falla, el diálogo muestra el error al guardar.
    void listAreas({ active: true })
      .then(setNewReqAreas)
      .catch(() => setNewReqError('No fue posible cargar las áreas. Intenta de nuevo.'));
  }

  function openAddEmail(): void {
    setEmailError(null);
    setEmailOpen(true);
    void listAreas({ active: true })
      .then(setNewReqAreas)
      .catch(() => setEmailError('No fue posible cargar las áreas. Intenta de nuevo.'));
  }

  async function handleAddEmail(v: RequesterFormValues): Promise<void> {
    if (!selectedRequester) return;
    setEmailSubmitting(true);
    setEmailError(null);
    try {
      const updated = await updateRequester(selectedRequester.id, {
        name: v.name,
        email: v.email,
        areaId: v.areaId,
      });
      onRequesterUpdated?.(updated);
      setEmailOpen(false);
      toast.success('Solicitante actualizado.');
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setEmailSubmitting(false);
    }
  }

  async function handleCreateRequester(v: RequesterFormValues): Promise<void> {
    setNewReqSubmitting(true);
    setNewReqError(null);
    try {
      const created = await createRequester({ name: v.name, email: v.email, areaId: v.areaId });
      onRequesterCreated?.(created);
      update('requesterId', created.id);
      setNewReqOpen(false);
      toast.success(`Solicitante «${created.name}» creado y seleccionado.`);
    } catch (err) {
      setNewReqError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
    } finally {
      setNewReqSubmitting(false);
    }
  }

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar solicitud' : 'Nueva solicitud'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Actualiza la ficha. Las fechas iniciales no se modifican.'
              : 'Registra la solicitud. Quedará en estado Registrada y lista para triage.'}
          </DialogDescription>
        </DialogHeader>

        <form id={FORM_ID} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody className="grid gap-5">
            <div className="grid gap-3 rounded-lg bg-surface-subtle p-3">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-meta text-muted-foreground">
                <span>
                  Registro: {formatDate(isEdit ? editing?.registeredAt : new Date().toISOString())}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  Estado:
                  <StatusBadge
                    kind="request"
                    value={isEdit ? (editing?.operationalState ?? null) : 'REGISTRADA'}
                  />
                </span>
              </p>

              {/* Fases del flujo: solo informativas. Las fases siguientes se
                  resuelven en sus propios módulos (Triage, Priorización y
                  Aprobaciones) y se muestran con candado (UI-04). */}
              <nav aria-label="Fases del flujo" className="flex flex-col gap-1.5">
                {/* Título visible: sin él, las fases se leían como pestañas. */}
                <p aria-hidden="true" className="text-meta font-medium text-muted-foreground">
                  Fases del flujo
                </p>
                <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PHASES.map((phase, index) => {
                    const current = phase.key === 'solicitud';
                    return (
                      <li
                        key={phase.key}
                        aria-current={current ? 'step' : undefined}
                        className={cn(
                          'inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-meta',
                          current
                            ? 'border-primary bg-primary-subtle font-medium text-foreground'
                            : 'bg-card text-muted-foreground',
                        )}
                      >
                        {!current ? <Lock aria-hidden="true" className="size-3" /> : null}
                        {`${index + 1}. ${phase.label}`}
                        {!current ? <span className="sr-only">, se resuelve en su módulo</span> : null}
                      </li>
                    );
                  })}
                </ol>
              </nav>
              {isEdit ? (
                <p className="text-meta text-muted-foreground">
                  Las fases con candado se resuelven en su propio módulo: la priorización, solo si el triage es Continuar; la aprobación, tras priorizar.
                </p>
              ) : null}
            </div>

            <RequiredHint />

            <div className="grid gap-4">
              <GroupHeading>Datos principales</GroupHeading>
              <Field id="sol-title" label="Título" required error={fieldErrors.title}>
                <Input
                  ref={titleRef}
                  value={values.title}
                  autoFocus
                  placeholder="Automatizar reporte mensual de BI"
                  onChange={(e) => update('title', e.target.value)}
                />
              </Field>

              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Field
                  id="sol-target"
                  label="Fecha objetivo"
                  help="El proceso principal se determina en el triage."
                >
                  <Input
                    type="date"
                    value={values.targetDate}
                    onChange={(e) => update('targetDate', e.target.value)}
                  />
                </Field>
              </div>
            </div>

            <div className="grid gap-4 border-t pt-5">
              <GroupHeading>Solicitante</GroupHeading>
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Field
                  id="sol-requester"
                  label="Solicitante"
                  help={
                    <>
                      {requesterHelp}{' '}
                      {canCreateRequester ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-meta"
                          onClick={openNewRequester}
                        >
                          <UserPlus aria-hidden="true" />
                          ¿No está? Crear solicitante
                        </Button>
                      ) : (
                        <>
                          ¿No está? Pídele al administrador o a la jefatura de tu área que lo cree en
                          Administración → Solicitantes.
                        </>
                      )}
                    </>
                  }
                >
                  {(control) => (
                    <Select value={values.requesterId} onValueChange={(v) => update('requesterId', v)}>
                      <SelectTrigger {...control}>
                        <SelectValue placeholder="Selecciona un solicitante" />
                      </SelectTrigger>
                      <SelectContent>
                        {requesterOptions.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name}
                            {duplicatedNames.has(normalizeName(r.name)) ? (
                              <span className="text-muted-foreground"> · {r.areaName}</span>
                            ) : null}
                            {!r.email ? <span className="text-muted-foreground"> · Sin correo</span> : null}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
                <Field id="sol-owner" label="Dueño funcional">
                  <Input
                    value={values.functionalOwner}
                    onChange={(e) => update('functionalOwner', e.target.value)}
                  />
                </Field>
              </div>
              {selectedRequester && !selectedRequester.email ? (
                <MissingEmailNotice
                  requesterName={selectedRequester.name}
                  body="Sin correo no se podrá enviar el cierre del proyecto. Pídele a un jefe de área que lo agregue en Administración → Solicitantes."
                  onAddEmail={openAddEmail}
                />
              ) : null}
            </div>

            <div className="grid gap-4 border-t pt-5">
              <GroupHeading>Alcance</GroupHeading>
              <Field id="sol-result" label="Resultado esperado">
                <Textarea
                  value={values.expectedResult}
                  onChange={(e) => update('expectedResult', e.target.value)}
                />
              </Field>
            </div>

            {isEdit ? (
              <div className="grid gap-4">
                <GroupHeading>Cambio</GroupHeading>
                <Field
                  id="sol-initial-commitment"
                  label="Compromiso inicial"
                  help="Solo lectura: se conserva al editar."
                >
                  <Input
                    readOnly
                    disabled
                    className="sm:w-48"
                    value={formatDate(editing?.initialCommitmentDate)}
                  />
                </Field>
                {needsJustification ? (
                  <InlineNotice tone="info" className="py-2 text-meta">
                    Esta solicitud ya está comprometida. Los cambios quedan registrados con tu justificación
                    y los verá el equipo en el historial.
                  </InlineNotice>
                ) : null}
                <Field
                  id="sol-justification"
                  label="Justificación del cambio"
                  required={needsJustification}
                  error={fieldErrors.changeJustification}
                  help={
                    needsJustification
                      ? `Mínimo ${EDIT_JUSTIFICATION_MIN_LENGTH} caracteres. Explica qué cambia y por qué.`
                      : undefined
                  }
                >
                  <Textarea
                    ref={justificationRef}
                    value={values.changeJustification}
                    placeholder="Describe el motivo del cambio."
                    onChange={(e) => update('changeJustification', e.target.value)}
                  />
                </Field>
              </div>
            ) : null}

            {/* Detalle de lo registrado en la etapa de aprobación (solo lectura),
                visible cuando la solicitud ya tiene al menos una decisión. */}
            {isEdit && approvals.length > 0 ? <ApprovalHistory approvals={approvals} /> : null}

            <FormError id={FORM_ID} message={errorMessage} />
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
              {submitting ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Registrar solicitud'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {canCreateRequester && selectedRequester ? (
      <RequesterFormDialog
        open={emailOpen}
        onOpenChange={setEmailOpen}
        editing={selectedRequester}
        areas={newReqAreas}
        submitting={emailSubmitting}
        errorMessage={emailError}
        focusEmail
        onSubmit={(v) => void handleAddEmail(v)}
      />
    ) : null}
    {canCreateRequester ? (
      <RequesterFormDialog
        open={newReqOpen}
        onOpenChange={setNewReqOpen}
        areas={newReqAreas}
        submitting={newReqSubmitting}
        errorMessage={newReqError}
        onSubmit={(v) => void handleCreateRequester(v)}
      />
    ) : null}
    </>
  );
}
