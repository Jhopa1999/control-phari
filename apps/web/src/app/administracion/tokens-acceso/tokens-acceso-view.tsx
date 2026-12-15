'use client';

import * as React from 'react';
import { KeySquare } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Field } from '@/components/field';
import { ListPager } from '@/components/list-pager';
import { NoAccessNotice } from '@/components/no-access-notice';
import { PageHeader } from '@/components/page-header';
import { PageLayout } from '@/components/page-layout';
import { Section } from '@/components/section';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useActor } from '@/lib/actor-context';
import {
  ACCESS_TOKEN_MAX_DAYS_RANGE,
  ApiError,
  formatTokenDate,
  getAccessTokenSettings,
  isRevocable,
  listAdminAccessTokens,
  revokeAdminAccessToken,
  updateAccessTokenSettings,
  type AccessTokenPage,
  type AdminAccessToken,
} from '@/lib/access-tokens';

type LoadState = 'loading' | 'success' | 'error';
type StatusFilter = '' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

const PAGE_SIZE = 25;
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'ACTIVE', label: 'Activos' },
  { value: 'EXPIRED', label: 'Vencidos' },
  { value: 'REVOKED', label: 'Revocados' },
];

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.';
}

/** Administración de tokens de acceso: tope de días y listado de todas las personas. */
export function TokensAccesoView(): React.ReactElement {
  const { permissions, allowedModules } = useActor();
  const permissionsLoaded = permissions !== null;
  const allowed = allowedModules.has('systemSettings');

  const [page, setPage] = React.useState<AccessTokenPage | null>(null);
  const [state, setState] = React.useState<LoadState>('loading');
  const [loadError, setLoadError] = React.useState<unknown>(null);
  const [pageNumber, setPageNumber] = React.useState(1);
  const [q, setQ] = React.useState('');
  const [debouncedQ, setDebouncedQ] = React.useState('');
  const [status, setStatus] = React.useState<StatusFilter>('');

  const [maxDays, setMaxDays] = React.useState('');
  const [savedMaxDays, setSavedMaxDays] = React.useState<number | null>(null);
  const [maxDaysError, setMaxDaysError] = React.useState<string | null>(null);
  const [savingMax, setSavingMax] = React.useState(false);

  const [toRevoke, setToRevoke] = React.useState<AdminAccessToken | null>(null);
  const [revoking, setRevoking] = React.useState(false);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQ(q.trim());
      setPageNumber(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [q]);

  const load = React.useCallback(
    () => {
      return listAdminAccessTokens({
        q: debouncedQ || undefined,
        status: status || undefined,
        page: pageNumber,
        pageSize: PAGE_SIZE,
      })
        .then((result) => {
          setPage(result);
          setState('success');
        })
        .catch((err: unknown) => {
          setLoadError(err);
          setState('error');
        });
    },
    [debouncedQ, status, pageNumber],
  );

  React.useEffect(() => {
    if (!permissionsLoaded || !allowed) return;
    void load();
  }, [permissionsLoaded, allowed, load]);

  React.useEffect(() => {
    if (!permissionsLoaded || !allowed) return;
    void getAccessTokenSettings()
      .then((s) => {
        setSavedMaxDays(s.maxDays);
        setMaxDays(String(s.maxDays));
      })
      .catch((err: unknown) => setMaxDaysError(messageOf(err)));
  }, [permissionsLoaded, allowed]);

  async function handleSaveMax(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const value = Number(maxDays);
    const { min, max } = ACCESS_TOKEN_MAX_DAYS_RANGE;
    if (maxDays.trim() === '' || !Number.isInteger(value) || value < min || value > max) {
      setMaxDaysError(`Escribe un número entero de días entre ${min} y ${max}.`);
      return;
    }
    setMaxDaysError(null);
    setSavingMax(true);
    try {
      const saved = await updateAccessTokenSettings(value);
      setSavedMaxDays(saved.maxDays);
      setMaxDays(String(saved.maxDays));
      toast.success('Duración máxima guardada.');
    } catch (err) {
      setMaxDaysError(messageOf(err));
    } finally {
      setSavingMax(false);
    }
  }

  async function handleRevoke(): Promise<void> {
    if (!toRevoke) return;
    setRevoking(true);
    try {
      await revokeAdminAccessToken(toRevoke.id);
      toast.success(`Token «${toRevoke.name}» revocado.`);
      setToRevoke(null);
      await load();
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setRevoking(false);
    }
  }

  const header = (
    <PageHeader
      title="Tokens de acceso"
      description="Credenciales personales para el MCP y scripts. Aquí se ven todas y se pueden revocar."
    />
  );

  if (permissionsLoaded && !allowed) {
    return (
      <PageLayout>
        {header}
        <NoAccessNotice title="No tienes acceso a los tokens de acceso.">
          La administración de tokens de acceso es exclusiva de los administradores del sistema.
        </NoAccessNotice>
      </PageLayout>
    );
  }

  const rows = page?.data ?? [];
  const total = page?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (pageNumber - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, pageNumber * PAGE_SIZE);

  return (
    <PageLayout>
      {header}

      <Section title="Duración máxima">
        <form
          className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-card sm:flex-row sm:items-start"
          onSubmit={(e) => void handleSaveMax(e)}
          noValidate
        >
          <Field
            id="token-max-days"
            label="Días máximos de un token"
            help="Aplica a los tokens nuevos. No cambia los que ya existen."
            error={maxDaysError}
            errorRole="alert"
            className="sm:w-80"
          >
            <Input
              type="number"
              inputMode="numeric"
              min={ACCESS_TOKEN_MAX_DAYS_RANGE.min}
              max={ACCESS_TOKEN_MAX_DAYS_RANGE.max}
              value={maxDays}
              onChange={(e) => setMaxDays(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            className="sm:mt-6"
            disabled={savingMax || savedMaxDays === null || maxDays === String(savedMaxDays)}
          >
            {savingMax ? 'Guardando…' : 'Guardar'}
          </Button>
        </form>
      </Section>

      <Section title="Tokens">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Field id="tokens-q" label="Buscar" labelHidden className="sm:w-72">
            <Input
              type="search"
              placeholder="Buscar por token o persona"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </Field>
          <Field id="tokens-status" label="Estado" labelHidden>
            <select
              className="h-9 rounded-md border border-border-strong bg-background px-2 text-sm pointer-coarse:min-h-10"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as StatusFilter);
                setPageNumber(1);
              }}
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="rounded-xl bg-card shadow-card">
          {state === 'loading' ? (
            <div aria-busy="true" className="flex flex-col gap-2 p-4">
              <Skeleton className="h-8 rounded-md" />
              <Skeleton className="h-8 rounded-md" />
              <Skeleton className="h-8 rounded-md" />
            </div>
          ) : state === 'error' ? (
            <ErrorState
              error={loadError}
              onRetry={() => {
                setState('loading');
                void load();
              }}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={KeySquare}
              title="No hay tokens que coincidan"
              description="Cuando alguien cree un token, aparecerá aquí."
            />
          ) : (
            <>
              <Table aria-label="Tokens de acceso de todas las personas">
                <TableHeader>
                  <TableRow>
                    <TableHead>Persona</TableHead>
                    <TableHead>Token</TableHead>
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
                  {rows.map((token) => (
                    <TableRow key={token.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{token.ownerName}</span>
                          <span className="text-meta text-muted-foreground">{token.ownerIdentifier}</span>
                        </div>
                      </TableCell>
                      <TableCell>{token.name}</TableCell>
                      <TableCell>
                        <StatusBadge kind="accessToken" value={token.status} />
                      </TableCell>
                      <TableCell>{formatTokenDate(token.createdAt)}</TableCell>
                      <TableCell>{formatTokenDate(token.expiresAt)}</TableCell>
                      <TableCell>{formatTokenDate(token.lastUsedAt)}</TableCell>
                      <TableCell className="text-right">
                        {isRevocable(token.status) ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Revocar token ${token.name} de ${token.ownerName}`}
                            onClick={() => setToRevoke(token)}
                          >
                            Revocar
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <ListPager
                label="Paginación de tokens"
                page={pageNumber}
                pageCount={pageCount}
                from={from}
                to={to}
                total={total}
                busy={false}
                onPageChange={setPageNumber}
              />
            </>
          )}
        </div>
      </Section>

      <ConfirmDialog
        open={toRevoke !== null}
        onOpenChange={(open) => {
          if (!open && !revoking) setToRevoke(null);
        }}
        title={`¿Revocar el token «${toRevoke?.name ?? ''}»?`}
        description={`Dejará de funcionar de inmediato para ${toRevoke?.ownerName ?? 'la persona'} y no se puede deshacer.`}
        confirmLabel="Revocar token"
        tone="danger"
        busy={revoking}
        onConfirm={handleRevoke}
      />
    </PageLayout>
  );
}
