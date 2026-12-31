import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, type Page, expect, test } from '@playwright/test';

/**
 * BL-102, ola 5 (formularios), PR-A.
 *
 * - Paridad de datos: el cuerpo que envía Priorización es el de antes de la ola.
 * - Priorización: aviso «Una nueva evaluación reemplaza la del {fecha}» (D-03), sin precargar.
 * - Controles: lista con búsqueda y paginación como único mecanismo; elegir no envía nada.
 *
 * Las solicitudes las crea la propia prueba con el prefijo «E2E ola5».
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const HEADERS = { 'X-Actor-Id': 'jefe@demo.local' } as const;
const ts = Date.now();
const CRITERIA = [
  'impact',
  'alignment',
  'riskControl',
  'urgency',
  'scope',
  'dataAvailability',
  'feasibility',
  'reuse',
] as const;
const FULL = {
  impact: 4,
  alignment: 4,
  riskControl: 4,
  urgency: 4,
  scope: 4,
  dataAvailability: 4,
  feasibility: 4,
  reuse: 4,
};

async function send(
  api: APIRequestContext,
  method: 'post' | 'get',
  path: string,
  body?: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const res = await api[method](`${API_URL}${path}`, { headers: HEADERS, data: body });
  expect(res.ok(), `${method} ${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as Record<string, unknown>;
}

async function mainProcessId(api: APIRequestContext): Promise<string> {
  const res = await api.get(`${API_URL}/processes`, { headers: HEADERS });
  return ((await res.json()) as Array<{ id: string }>)[0].id;
}

async function createRequest(api: APIRequestContext, title: string): Promise<{ id: string; code: string }> {
  const req = await send(api, 'post', '/requests', { title, mainProcessId: await mainProcessId(api) });
  return { id: req.id as string, code: req.code as string };
}

/** Deja la solicitud en EN_TRIAGE con activo, lista para priorizar. */
async function readyToPrioritize(api: APIRequestContext, title: string): Promise<{ id: string; code: string }> {
  const req = await createRequest(api, title);
  await send(api, 'post', `/requests/${req.id}/triage`, { decision: 'CONTINUAR' });
  const asset = await send(api, 'post', '/assets', {
    processId: await mainProcessId(api),
    name: `E2E ola5 activo ${title}`,
  });
  await send(api, 'post', `/assets/${asset.id}/status`, { targetStatus: 'ACTIVO' });
  await send(api, 'post', `/requests/${req.id}/asset`, { assetId: asset.id as string });
  return req;
}

async function rate(page: Page): Promise<void> {
  for (const key of CRITERIA) {
    await page.locator(`label:has(#priority-${key}-4)`).click();
  }
}

test.describe('PR-A · Priorización', () => {
  test('paridad: el POST lleva los ocho criterios y la justificación sin espacios en los extremos', async ({
    page,
    request,
  }) => {
    const req = await readyToPrioritize(request, `E2E ola5 prio cuerpo ${ts}`);
    await page.goto(`/demanda/priorizacion?requestId=${encodeURIComponent(req.id)}`);
    await expect(page.getByTestId('priority-progress')).toHaveText('0 de 8 criterios evaluados');
    // Sin evaluación vigente no hay aviso.
    await expect(page.getByText(/Una nueva evaluación reemplaza/)).toHaveCount(0);
    await rate(page);
    await page.getByLabel('Justificación').fill('  Alineada con el plan anual.  ');
    const posted = page.waitForRequest(
      (r) => r.method() === 'POST' && r.url().endsWith(`/requests/${req.id}/priority`),
    );
    await page.getByRole('button', { name: 'Guardar evaluación' }).click();
    expect((await posted).postDataJSON()).toEqual({ ...FULL, justification: 'Alineada con el plan anual.' });
    // Tras guardar, la evaluación guardada pasa a ser la vigente: aparece el aviso.
    await expect(page.getByText(/Una nueva evaluación reemplaza la del/)).toBeVisible();
  });

  test('paridad: sin justificación no existe la clave y el aviso muestra la fecha vigente', async ({
    page,
    request,
  }) => {
    const req = await readyToPrioritize(request, `E2E ola5 prio aviso ${ts}`);
    const saved = (await send(request, 'post', `/requests/${req.id}/priority`, FULL)) as {
      evaluatedAt: string;
    };
    await page.goto(`/demanda/priorizacion?requestId=${encodeURIComponent(req.id)}`);
    const note = page.getByRole('note').filter({ hasText: 'Una nueva evaluación reemplaza la del' });
    await expect(note).toBeVisible();
    await expect(note.locator('time')).toHaveAttribute('datetime', saved.evaluatedAt);
    // No se precarga nada: los ocho criterios siguen sin evaluar.
    await expect(page.getByTestId('priority-progress')).toHaveText('0 de 8 criterios evaluados');
    await expect(page.getByText('Sin evaluar')).toHaveCount(8);
    await expect(page.getByLabel('Justificación')).toHaveValue('');
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await rate(page);
    const posted = page.waitForRequest(
      (r) => r.method() === 'POST' && r.url().endsWith(`/requests/${req.id}/priority`),
    );
    await page.getByRole('button', { name: 'Guardar evaluación' }).click();
    const body = (await posted).postDataJSON() as Record<string, unknown>;
    expect(body).toEqual(FULL);
    expect('justification' in body).toBe(false);
  });
});

test.describe('PR-A · Controles', () => {
  test('lista paginada con búsqueda; «Abrir» y «Cambiar solicitud» sin enviar datos', async ({ page, request }) => {
    test.setTimeout(120_000);
    const tag = `E2E ola5 lista ${ts}`;
    const created: Array<{ id: string; code: string }> = [];
    for (let i = 0; i < 26; i += 1) {
      created.push(await createRequest(request, `${tag} ${String(i).padStart(2, '0')}`));
    }
    const writes: string[] = [];
    page.on('request', (r) => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) writes.push(`${r.method()} ${r.url()}`);
    });

    await page.goto('/administracion/frameworks');
    await expect(page.locator('#governance-request')).toHaveCount(0);
    const search = page.locator('#governance-search');
    await expect(search).toBeVisible();
    await expect(page.getByRole('button', { name: /^Abrir PRY-/ })).toHaveCount(25);
    // Paginación: hay más de una página.
    await expect(page.getByRole('button', { name: 'Página siguiente' })).toBeEnabled();

    // Buscar por código filtra y vuelve a la página 1.
    await page.getByRole('button', { name: 'Página siguiente' }).click();
    await search.fill(created[3].code);
    await expect(page.getByRole('button', { name: /^Abrir PRY-/ })).toHaveCount(1);
    await expect(page.getByRole('status').filter({ hasText: 'de' }).first()).toContainText('solicitud');

    // Sin coincidencias.
    await search.fill('zzz-sin-coincidencia');
    await expect(page.getByText('Ninguna solicitud coincide con la búsqueda.')).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
    await expect(search).toBeFocused();

    // Abrir: detalle, URL con ?requestId= y foco en la cabecera.
    await search.fill(created[3].code);
    const axeList = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(axeList.violations.map((v) => v.id)).toEqual([]);
    await page.getByRole('button', { name: /^Abrir PRY-/ }).click();
    await expect(page).toHaveURL(new RegExp(`requestId=${created[3].id}`));
    await expect(page.getByRole('heading', { level: 2, name: `${tag} 03` })).toBeFocused();
    await expect(page.getByRole('list', { name: 'Controles de gobierno GC1 a GC5' })).toBeVisible();
    await expect(page.locator('#governance-request')).toHaveCount(0);
    const axeDetail = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(axeDetail.violations.map((v) => v.id)).toEqual([]);

    // Cambiar solicitud: vuelve a la lista, conserva la búsqueda y limpia la URL.
    await page.getByRole('button', { name: 'Cambiar solicitud' }).click();
    await expect(page).not.toHaveURL(/requestId=/);
    await expect(search).toBeFocused();
    await expect(search).toHaveValue(created[3].code);
    expect(writes).toEqual([]);
  });

  test('?requestId= abre la solicitud directamente y no envía datos', async ({ page, request }) => {
    const req = await createRequest(request, `E2E ola5 controles url ${ts}`);
    const writes: string[] = [];
    page.on('request', (r) => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) writes.push(r.method());
    });
    await page.goto(`/administracion/frameworks?requestId=${encodeURIComponent(req.id)}`);
    await expect(page.getByRole('list', { name: 'Controles de gobierno GC1 a GC5' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cambiar solicitud' })).toBeVisible();
    expect(writes).toEqual([]);
  });
});
