'use client';

import * as React from 'react';
import { Check, Copy, KeySquare, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CellTitle, clientTablePagination, DataTable } from '@/components/data-table';
import { Field } from '@/components/field';
import { InlineNotice } from '@/components/inline-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { Section } from '@/components/section';
import { StatusBadge } from '@/components/status-badge';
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
import { SegmentedRadio } from '@/components/ui/segmented-radio';
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useActor } from '@/lib/actor-context';
import { useClientTable } from '@/lib/use-client-table';
import {
  ACCESS_TOKEN_DURATIONS,
  ACCESS_TOKEN_MAX_ACTIVE,
  ACCESS_TOKEN_NAME_MAX,
  ApiError,
  createAccessToken,
  formatTokenDate,
  isRevocable,
  listMyAccessTokens,
  revokeMyAccessToken,
  type AccessToken,
  type AccessTokenDuration,
} from '@/lib/access-tokens';

type LoadState = 'loading' | 'success' | 'error';

const NO_COMPARATORS = {};

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.';
}

/**
 * Perfil: datos de la cuenta y gestión de los tokens de acceso personales. El
 * valor de un token nuevo vive solo en el estado de este componente mientras el
 * diálogo «Token creado» está abierto: no se guarda en el navegador ni en la URL.
 */
export function PerfilView(): React.ReactElement {
  const { authUser, actorId } = useActor();
  const [tokens, setTokens] = React.useState<AccessToken[]>([]);
  const [state, setState] = React.useState<LoadState>('loading');
  const [loadError, setLoadError] = React.useState<unknown>(null);

  // Crear
  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [duration, setDuration] = React.useState<AccessTokenDuration>(90);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);

  // Revelación única
  const [revealed, setRevealed] = React.useState<{ name: string; value: string } | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);
  const [closeAsk, setCloseAsk] = React.useState(false);

  // Revocar
  const [toRevoke, setToRevoke] = React.useState<AccessToken | null>(null);
  const [revoking, setRevoking] = React.useState(false);

  const load = React.useCallback(() => {
    return listMyAccessTokens()
      .then((rows) => {
        setTokens(rows);
        setState('success');
      })
      .catch((err: unknown) => {
        setLoadError(err);
        setState('error');
      });
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const activeCount = tokens.filter((t) => isRevocable(t.status)).length;
  const atLimit = activeCount >= ACCESS_TOKEN_MAX_ACTIVE;
  const tokensTable = useClientTable({
    rows: tokens,
    comparators: NO_COMPARATORS,
    defaultSort: null,
    pageSize: tokens.length > 25 ? 25 : null,
  });

  function openCreate(): void {
    if (atLimit) return;
    setName('');
    setDuration(90);
    setNameError(null);
    setFormError(null);
    setCreateOpen(true);
  }

  async function handleCreate(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === '') {
      setNameError('Escribe un nombre para el token.');
      return;
    }
    setNameError(null);
    setFormError(null);
    setCreating(true);
    try {
      const created = await createAccessToken({ name: trimmed, durationDays: duration });
      setCreateOpen(false);
      setCopied(false);
      setCopyFailed(false);
      setRevealed({ name: created.name, value: created.token });
      await load();
    } catch (err) {
      setFormError(messageOf(err));
    } finally {
      setCreating(false);
    }
  }

  async function handleCopy(): Promise<void> {
    if (!revealed) return;
    try {
      await navigator.clipboard.writeText(revealed.value);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }

  function requestClose(): void {
    if (copied) {
      setRevealed(null);
    } else {
      setCloseAsk(true);
    }
  }

  async function handleRevoke(): Promise<void> {
    if (!toRevoke) return;
    setRevoking(true);
    try {
      await revokeMyAccessToken(toRevoke.id);
      toast.success(`Token «${toRevoke.name}» revocado.`);
      setToRevoke(null);
      await load();
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setRevoking(false);
    }
  }

  return (
    <PageLayout width="reading">
      <PageHeader title="Mi perfil" description="Tu cuenta y los tokens con los que conectas el MCP y tus scripts." />

      <Section title="Cuenta">
        <dl className="grid gap-3 rounded-xl bg-card p-4 shadow-card sm:grid-cols-2">
          <div>
            <dt className="text-meta text-muted-foreground">Nombre</dt>
            <dd className="text-sm font-medium">{authUser?.name ?? 'Identidad de desarrollo'}</dd>
          </div>
          <div>
            <dt className="text-meta text-muted-foreground">Identificador</dt>
            <dd className="text-sm font-medium">{authUser?.identifier ?? actorId ?? '—'}</dd>
          </div>
        </dl>
      </Section>

      <Section
        title="Tokens de acceso"
        description="Sirven para conectar el MCP y scripts con tu cuenta. Se usan como Bearer y no abren sesión en la web."
        actions={
          <div className="flex items-center gap-3">
            <span className="text-meta tabular-nums text-muted-foreground">
              {activeCount} de {ACCESS_TOKEN_MAX_ACTIVE} activos
            </span>
            <Button
              type="button"
              aria-disabled={atLimit || undefined}
              onClick={openCreate}
              aria-describedby={atLimit ? 'tokens-limit' : undefined}
            >
              <Plus aria-hidden="true" />
              Crear token
            </Button>
          </div>
        }
      >
        {atLimit ? (
          <InlineNotice id="tokens-limit" tone="info">
            Llegaste al máximo de {ACCESS_TOKEN_MAX_ACTIVE} tokens activos. Revoca uno para crear otro.
          </InlineNotice>
        ) : null}

        <DataTable
          state={
            state === 'loading'
              ? 'loading'
              : state === 'error'
                ? 'error'
                : tokens.length === 0
                  ? 'empty'
                  : 'ready'
          }
          density="default"
          scrollLabel="Mis tokens de acceso"
          bordered={false}
          surface="card"
          regionClassName={tokensTable.pageSize === null ? 'rounded-xl' : 'rounded-t-xl'}
          loading={{ rows: 3, columns: 5 }}
          error={{
            error: loadError,
            onRetry: () => {
              setState('loading');
              void load();
            },
          }}
          empty={{
            icon: KeySquare,
            title: 'Aún no tienes tokens de acceso',
            description: 'Crea uno para conectar el MCP o un script con tu cuenta.',
            action: (
              <Button type="button" onClick={openCreate}>
                <Plus aria-hidden="true" />
                Crear token
              </Button>
            ),
          }}
          pagination={clientTablePagination(tokensTable, 'perfil-tokens-paginacion', {
            one: 'token',
            other: 'tokens',
          })}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Creado</TableHead>
              <TableHead>Vence</TableHead>
              <TableHead>Último uso</TableHead>
              <TableHead>
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tokensTable.pageRows.map((token) => (
              <TableRow key={token.id}>
                <TableCell className="min-w-40 max-w-xs">
                  <CellTitle>{token.name}</CellTitle>
                </TableCell>
                <TableCell>
                  <StatusBadge kind="accessToken" value={token.status} />
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {formatTokenDate(token.createdAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {formatTokenDate(token.expiresAt)}
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {formatTokenDate(token.lastUsedAt)}
                </TableCell>
                <TableCell className="text-right">
                  {isRevocable(token.status) ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Revocar token ${token.name}`}
                      onClick={() => setToRevoke(token)}
                    >
                      Revocar
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      </Section>

      <Dialog open={createOpen} onOpenChange={(open) => (!creating ? setCreateOpen(open) : undefined)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Crear token de acceso</DialogTitle>
            <DialogDescription>El valor se mostrará una sola vez.</DialogDescription>
          </DialogHeader>
          <form className="flex min-h-0 flex-1 flex-col" onSubmit={(e) => void handleCreate(e)} noValidate>
            <DialogBody className="flex flex-col gap-4 py-2">
              <Field
                id="token-name"
                label="Nombre"
                required
                help="Por ejemplo: MCP de mi equipo."
                error={nameError}
                errorRole="alert"
              >
                <Input
                  value={name}
                  maxLength={ACCESS_TOKEN_NAME_MAX}
                  autoComplete="off"
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span id="token-duration-label" className="text-sm font-medium">
                  Duración
                </span>
                <SegmentedRadio
                  id="token-duration"
                  name="token-duration"
                  labelledBy="token-duration-label"
                  options={ACCESS_TOKEN_DURATIONS.map((d) => ({ value: String(d), label: `${d} días` }))}
                  value={String(duration)}
                  onValueChange={(v) => setDuration(Number(v) as AccessTokenDuration)}
                  className="self-start max-sm:flex-wrap"
                />
              </div>
              {formError ? (
                <InlineNotice tone="danger" role="alert">
                  {formError}
                </InlineNotice>
              ) : null}
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={creating} onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creando…' : 'Crear token'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={revealed !== null}
        onOpenChange={(open) => {
          if (!open) requestClose();
        }}
      >
        <DialogContent
          size="md"
          onEscapeKeyDown={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Token creado</DialogTitle>
            <DialogDescription>
              Token «{revealed?.name}». Úsalo como <span className="font-mono">Authorization: Bearer</span>.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-3 py-2">
            <InlineNotice tone="warning">
              Cópialo ahora. Por seguridad no volverás a ver este valor.
            </InlineNotice>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code
                data-testid="token-value"
                className="min-w-0 flex-1 select-all break-all rounded-md bg-muted px-3 py-2 font-mono text-sm"
              >
                {revealed?.value}
              </code>
              <Button type="button" variant="outline" onClick={() => void handleCopy()}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
            </div>
            <p role="status" aria-live="polite" className="text-meta text-muted-foreground">
              {copied ? 'Token copiado al portapapeles.' : ''}
              {copyFailed ? 'No se pudo copiar. Selecciónalo y cópialo a mano.' : ''}
            </p>
          </DialogBody>
          <DialogFooter>
            <Button type="button" onClick={requestClose}>
              Listo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={closeAsk}
        onOpenChange={setCloseAsk}
        title="¿Cerrar sin copiar el token?"
        description="No has copiado el token. Si cierras, no podrás verlo de nuevo."
        confirmLabel="Cerrar de todos modos"
        cancelLabel="Volver"
        tone="danger"
        onConfirm={() => {
          setCloseAsk(false);
          setRevealed(null);
        }}
      />

      <ConfirmDialog
        open={toRevoke !== null}
        onOpenChange={(open) => {
          if (!open && !revoking) setToRevoke(null);
        }}
        title={`¿Revocar el token «${toRevoke?.name ?? ''}»?`}
        description="Dejará de funcionar de inmediato y no se puede deshacer."
        confirmLabel="Revocar token"
        tone="danger"
        busy={revoking}
        onConfirm={handleRevoke}
      />
    </PageLayout>
  );
}
