import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';

/**
 * Reuniones · enviar el acta por correo. Las reglas (permiso, acta cerrada,
 * correo deshabilitado) se prueban contra la API real; el flujo del diálogo se
 * prueba con la vista previa y el envío simulados con `page.route`, así que
 * nunca sale un correo real. Los datos se crean por la API con el prefijo E2E y
 * se retiran al terminar (se reabre el acta para poder borrarla).
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const WEB_URL = process.env.E2E_WEB_URL ?? 'http://localhost:3000';
const JEFE = 'jefe@demo.local';
const LIDER = 'lider@demo.local';
const INTEGRANTE = 'integrante@demo.local';
const ts = Date.now();

const meetings: string[] = [];

async function api<T>(
  request: APIRequestContext,
  actor: string,
  method: 'get' | 'post' | 'patch' | 'delete',
  path: string,
  data?: Record<string, unknown>,
  expectedStatus?: number,
): Promise<T> {
  const res = await request[method](`${API_URL}${path}`, { headers: { 'X-Actor-Id': actor }, data });
  if (expectedStatus !== undefined) {
    expect(res.status(), `${method} ${path} → ${res.status()} ${await res.text()}`).toBe(expectedStatus);
  } else {
    expect(res.ok(), `${method} ${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

interface Person {
  id: string;
  name: string;
  identifier: string;
}

let fibiId: string;
let lider: Person;
let integrante: Person;

test.beforeAll(async ({ request }) => {
  const processes = await api<{ id: string; code: string }[]>(request, JEFE, 'get', '/processes');
  fibiId = processes.find((p) => p.code === 'FIBI')!.id;
  const people = await api<Person[]>(request, JEFE, 'get', `/coordination/people?processId=${fibiId}`);
  lider = people.find((p) => p.identifier === LIDER)!;
  integrante = people.find((p) => p.identifier === INTEGRANTE)!;
  expect(lider && integrante, 'líder e integrante del seed en BI').toBeTruthy();
});

test.afterAll(async ({ request }) => {
  for (const id of meetings) {
    const headers = { 'X-Actor-Id': JEFE };
    await request.post(`${API_URL}/meetings/${id}/reopen`, { headers }).catch(() => undefined);
    await request.delete(`${API_URL}/meetings/${id}`, { headers }).catch(() => undefined);
  }
});

async function pageAs(browser: Browser, identifier: string): Promise<Page> {
  const context = await browser.newContext({
    baseURL: WEB_URL,
    storageState: {
      cookies: [],
      origins: [{ origin: WEB_URL, localStorage: [{ name: 'actorId', value: identifier }] }],
    },
  });
  return context.newPage();
}

/** Acta cerrada del líder con el integrante como participante. */
async function closedMeeting(request: APIRequestContext, title: string): Promise<string> {
  const meeting = await api<{ id: string }>(request, JEFE, 'post', '/meetings', {
    processId: fibiId,
    title,
    meetingDate: '2026-01-20',
    durationMinutes: 60,
    responsibleUserId: lider.id,
    participantUserIds: [integrante.id],
    decisions: 'Se aprueba el plan.',
  });
  meetings.push(meeting.id);
  await api(request, LIDER, 'post', `/meetings/${meeting.id}/close`);
  return meeting.id;
}

function previewBody(overrides: Record<string, unknown> = {}) {
  return {
    enabled: true,
    subject: 'Acta: E2E (20/01/2026)',
    recipients: [
      { userId: lider.id, name: lider.name, email: LIDER, roles: ['RESPONSABLE'] },
      { userId: integrante.id, name: integrante.name, email: INTEGRANTE, roles: ['PARTICIPANTE'] },
    ],
    skipped: [{ name: 'Persona inactiva', reason: 'Usuario inactivo.' }],
    maxRecipients: 50,
    lastSentAt: null,
    lastSentCount: null,
    ...overrides,
  };
}

test.describe('Reuniones · enviar acta por correo', () => {
  test('la API exige acta cerrada y permiso de edición, y no envía sin SMTP', async ({ request }) => {
    const open = await api<{ id: string }>(request, JEFE, 'post', '/meetings', {
      processId: fibiId,
      title: `E2E acta abierta sin envío ${ts}`,
      meetingDate: '2026-01-19',
      responsibleUserId: lider.id,
      participantUserIds: [integrante.id],
    });
    meetings.push(open.id);
    await api(request, LIDER, 'post', `/meetings/${open.id}/send-minutes`, {}, 409);

    const id = await closedMeeting(request, `E2E acta cerrada envío API ${ts}`);
    await api(request, INTEGRANTE, 'get', `/meetings/${id}/minutes-mail`, undefined, 403);
    await api(request, INTEGRANTE, 'post', `/meetings/${id}/send-minutes`, {}, 403);
    const preview = await api<{ enabled: boolean; subject: string }>(
      request,
      LIDER,
      'get',
      `/meetings/${id}/minutes-mail`,
    );
    expect(preview.subject).toContain(`E2E acta cerrada envío API ${ts}`);
    // Sin SMTP configurado el envío se rechaza. Si el entorno tuviera SMTP, no se envía nada real.
    if (!preview.enabled) {
      await api(request, LIDER, 'post', `/meetings/${id}/send-minutes`, {}, 409);
    }
  });

  test('sin SMTP el botón queda desactivado con el aviso', async ({ browser, request }) => {
    const title = `E2E acta correo deshabilitado ${ts}`;
    const id = await closedMeeting(request, title);
    const page = await pageAs(browser, LIDER);
    await page.route('**/meetings/*/minutes-mail', (route) =>
      route.fulfill({ json: previewBody({ enabled: false }) }),
    );
    await page.goto(`/seguimiento/reuniones?meetingId=${id}`);
    await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar acta por correo' })).toBeDisabled();
    await expect(
      page.getByText('El envío de correos no está configurado; pídelo al administrador.'),
    ).toBeVisible();
    await page.context().close();
  });

  test('el participante sin permiso no ve el botón', async ({ browser, request }) => {
    const title = `E2E acta correo participante ${ts}`;
    const id = await closedMeeting(request, title);
    const page = await pageAs(browser, INTEGRANTE);
    await page.goto(`/seguimiento/reuniones?meetingId=${id}`);
    await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar acta por correo' })).toHaveCount(0);
    await page.context().close();
  });

  test('envía con destinatarios, externos y aviso de reenvío (envío simulado)', async ({ browser, request }) => {
    const title = `E2E acta correo envío ${ts}`;
    const id = await closedMeeting(request, title);
    const page = await pageAs(browser, LIDER);
    let sentBody: { recipientUserIds?: string[]; externalEmails?: string[] } | null = null;
    await page.route('**/meetings/*/minutes-mail', (route) =>
      route.fulfill({
        json: previewBody({ lastSentAt: '2026-01-21T15:00:00.000Z', lastSentCount: 3 }),
      }),
    );
    await page.route('**/meetings/*/send-minutes', (route) => {
      sentBody = route.request().postDataJSON() as typeof sentBody;
      return route.fulfill({
        json: { sent: 2, failed: [], skipped: [], sentAt: '2026-01-22T15:00:00.000Z' },
      });
    });

    await page.goto(`/seguimiento/reuniones?meetingId=${id}`);
    await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible();
    const button = page.getByRole('button', { name: 'Enviar acta por correo' });
    await expect(button).toBeEnabled();
    await button.click();

    const dialog = page.getByRole('dialog', { name: 'Enviar acta por correo' });
    await expect(dialog.getByTestId('enviar-acta-asunto')).toHaveText('Acta: E2E (20/01/2026)');
    await expect(dialog.getByText('Persona inactiva: Usuario inactivo.')).toBeVisible();
    // Desmarca al integrante y agrega un correo externo.
    await dialog.getByRole('checkbox', { name: new RegExp(integrante.name) }).uncheck();
    await dialog.getByLabel('Correos externos (opcional)').fill('no-es-correo');
    await dialog.getByRole('button', { name: 'Enviar acta' }).click();
    await expect(dialog.getByText('Estos correos no son válidos: no-es-correo.')).toBeVisible();
    await dialog.getByLabel('Correos externos (opcional)').fill('externo@empresa.com');

    // Ya se envió antes: primero avisa y pide confirmar.
    await dialog.getByRole('button', { name: 'Enviar acta' }).click();
    await expect(dialog.getByText(/^Ya se envió el .* a 3 personas\. ¿Enviar de nuevo\?$/)).toBeVisible();
    expect(sentBody).toBeNull();
    await dialog.getByRole('button', { name: 'Enviar de nuevo' }).click();

    await expect(page.getByText('Acta enviada a 2 personas.')).toBeVisible();
    await expect(dialog).toBeHidden();
    expect(sentBody).toEqual({ recipientUserIds: [lider.id], externalEmails: ['externo@empresa.com'] });
    await page.context().close();
  });
});
