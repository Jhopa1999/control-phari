import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, type Locator, type Page, expect, test } from '@playwright/test';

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

/* ------------------------------------------------------------------ PR-B */

interface Person {
  id: string;
  name: string;
}

const meetingIds: string[] = [];
const MEETING_DATE = '2026-03-10';

test.afterAll(async ({ request }) => {
  for (const id of meetingIds) {
    await request.delete(`${API_URL}/meetings/${id}`, { headers: HEADERS }).catch(() => undefined);
  }
});

async function meetingSetup(api: APIRequestContext): Promise<{
  process: { id: string; name: string };
  people: Person[];
  directory: Person[];
}> {
  const processes = (await (await api.get(`${API_URL}/processes`, { headers: HEADERS })).json()) as Array<{
    id: string;
    name: string;
  }>;
  const process = processes[0];
  const people = (await (
    await api.get(`${API_URL}/coordination/people?processId=${process.id}`, { headers: HEADERS })
  ).json()) as Person[];
  const directory = (await (
    await api.get(`${API_URL}/coordination/directory`, { headers: HEADERS })
  ).json()) as Person[];
  return { process, people, directory };
}

async function openNewActa(page: Page) {
  await page.goto('/seguimiento/reuniones');
  await page.getByRole('button', { name: 'Nueva acta' }).first().click();
  const form = page.getByRole('dialog', { name: 'Nueva acta de reunión' });
  await expect(form).toBeVisible();
  return form;
}

async function createMeetingApi(
  api: APIRequestContext,
  body: Record<string, unknown>,
): Promise<{ id: string }> {
  const created = (await send(api, 'post', '/meetings', body)) as { id: string };
  meetingIds.push(created.id);
  return created;
}

test.describe('PR-B · Acta de reunión por secciones', () => {
  test('paridad: el POST /meetings lleva los mismos datos de siempre', async ({ page, request }) => {
    const { process, people, directory } = await meetingSetup(request);
    const responsible = people[0];
    const participant = directory.find((p) => p.id !== responsible.id)!;
    const title = `E2E ola5 acta cuerpo ${ts}`;
    const form = await openNewActa(page);
    await form.getByRole('combobox', { name: 'Proceso', exact: true }).click();
    await page.getByRole('option', { name: process.name, exact: true }).click();
    await form.getByLabel('Título').fill(title);
    await form.getByLabel('Fecha').fill(MEETING_DATE);
    await form.getByLabel('Hora (HH:mm)').fill('10:00');
    await form.getByRole('combobox', { name: 'Horas de duración' }).click();
    await page.getByRole('option', { name: '1 h', exact: true }).click();
    await form.getByRole('combobox', { name: 'Responsable' }).click();
    await page.getByRole('option', { name: responsible.name, exact: true }).click();
    await form.getByRole('checkbox', { name: new RegExp(participant.name) }).check();
    await form.locator('#reu-external-input').fill('  Proveedor   Externo  ');
    await form.getByRole('button', { name: 'Agregar' }).click();
    await form.getByLabel('Agenda', { exact: true }).fill('  Tema uno  ');
    await form.getByLabel('Decisiones y acuerdos').fill('  Se acordó A  ');
    await form.getByLabel('Observaciones').fill('  Nota B  ');
    const posted = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/meetings'));
    await form.getByRole('button', { name: 'Crear acta' }).click();
    const req = await posted;
    expect(req.postDataJSON()).toEqual({
      processId: process.id,
      title,
      meetingDate: MEETING_DATE,
      meetingTime: '10:00',
      durationMinutes: 60,
      responsibleUserId: responsible.id,
      participantUserIds: [participant.id],
      externalParticipants: ['Proveedor Externo'],
      agenda: 'Tema uno',
      decisions: 'Se acordó A',
      notes: 'Nota B',
    });
    await expect(form).toBeHidden();
    const resp = await req.response();
    meetingIds.push(((await resp!.json()) as { id: string }).id);
  });

  test('paridad: el PATCH solo envía participantes si cambiaron y siempre la duración', async ({
    page,
    request,
  }) => {
    const { process, people, directory } = await meetingSetup(request);
    const [first, second] = directory.filter((p) => p.id !== people[0].id);
    const title = `E2E ola5 acta editar ${ts}`;
    const meeting = await createMeetingApi(request, {
      processId: process.id,
      title,
      meetingDate: MEETING_DATE,
      durationMinutes: 45,
      participantUserIds: [first.id],
      externalParticipants: ['E2E ola5 externo'],
    });
    const edit = async (change: (form: Locator) => Promise<void>) => {
      await page.goto(`/seguimiento/reuniones?meetingId=${meeting.id}`);
      await page.getByRole('button', { name: 'Editar acta' }).click();
      const form = page.getByRole('dialog', { name: 'Editar acta' });
      await expect(form).toBeVisible();
      await change(form);
      const patched = page.waitForRequest((r) => r.method() === 'PATCH' && r.url().endsWith(`/meetings/${meeting.id}`));
      await form.getByRole('button', { name: 'Guardar cambios' }).click();
      const body = (await patched).postDataJSON() as Record<string, unknown>;
      await expect(form).toBeHidden();
      return body;
    };

    const onlyTitle = await edit(async (form) => {
      await form.getByLabel('Título').fill(`${title} v2`);
    });
    expect(onlyTitle.title).toBe(`${title} v2`);
    expect('participantUserIds' in onlyTitle).toBe(false);
    expect('externalParticipants' in onlyTitle).toBe(false);
    expect('processId' in onlyTitle).toBe(false);
    expect(onlyTitle.durationMinutes).toBe(45);

    const withParticipant = await edit(async (form) => {
      await form.getByRole('checkbox', { name: new RegExp(second.name) }).check();
    });
    expect([...(withParticipant.participantUserIds as string[])].sort()).toEqual([first.id, second.id].sort());
    expect('externalParticipants' in withParticipant).toBe(false);
    expect(withParticipant.durationMinutes).toBe(45);
  });

  test('navegación de secciones, orden de Tab, foco al primer error y foco inicial', async ({ page, request }) => {
    const { process } = await meetingSetup(request);
    const form = await openNewActa(page);
    const nav = form.getByRole('navigation', { name: 'Secciones del formulario' });
    await expect(nav.getByRole('button')).toHaveText(['Datos generales', 'Personas', 'Contenido del acta']);
    // Ningún texto suelto: un \n literal en el JSX se mostraría como texto.
    expect(await form.innerText()).not.toContain('\\n');
    // El foco inicial sigue en «Proceso», no en la navegación.
    await expect(form.getByRole('combobox', { name: 'Proceso', exact: true })).toBeFocused();

    // (a) La navegación desplaza el cuerpo del diálogo, no la página ni la URL.
    const hashBefore = await page.evaluate(() => location.hash);
    for (const [label, id] of [
      ['Contenido del acta', 'reu-sec-contenido'],
      ['Personas', 'reu-sec-personas'],
      ['Datos generales', 'reu-sec-datos'],
    ] as const) {
      await nav.getByRole('button', { name: label }).click();
      await expect(nav.getByRole('button', { name: label })).toHaveAttribute('aria-current', 'location');
      await expect
        .poll(async () =>
          page.evaluate((sectionId) => {
            const el = document.getElementById(sectionId)!;
            const body = el.parentElement!;
            const nv = body.querySelector('nav')!;
            return Math.abs(el.getBoundingClientRect().top - nv.getBoundingClientRect().bottom) < 24;
          }, id),
        )
        .toBe(true);
      expect(await page.evaluate(() => location.hash)).toBe(hashBefore);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    }

    // (b) Tab recorre los campos en el orden de siempre (con proceso elegido, Responsable se habilita).
    await form.getByRole('combobox', { name: 'Proceso', exact: true }).click();
    await page.getByRole('option', { name: process.name, exact: true }).click();
    await expect(form.getByRole('combobox', { name: 'Responsable' })).toBeEnabled();
    await expect(form.getByRole('combobox', { name: 'Responsable' })).not.toContainText('Cargando');
    await form.getByRole('combobox', { name: 'Proceso', exact: true }).focus();
    const seen: string[] = [];
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press('Tab');
      const id = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el ? el.id || el.getAttribute('aria-label') || (el.textContent ?? '').trim() : '';
      });
      seen.push(id);
      if (id === 'Crear acta') break;
    }
    const expected = ['reu-title', 'reu-date', 'reu-time', 'Horas de duración', 'reu-responsible', 'reu-participants-search', 'reu-external-input', 'reu-agenda', 'reu-decisions', 'reu-notes', 'Cancelar', 'Crear acta'];
    let cursor = -1;
    for (const id of expected) {
      const idx = seen.indexOf(id, cursor + 1);
      expect(idx, `«${id}» tras la posición ${cursor} en ${JSON.stringify(seen)}`).toBeGreaterThan(cursor);
      cursor = idx;
    }

    // (c) Enviar vacío enfoca «Proceso» aunque la sección esté fuera de vista.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Nueva acta' }).first().click();
    await nav.getByRole('button', { name: 'Contenido del acta' }).click();
    const writes: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST') writes.push(r.url());
    });
    await form.getByRole('button', { name: 'Crear acta' }).click();
    await expect(form.getByRole('combobox', { name: 'Proceso', exact: true })).toBeFocused();
    await expect(form.getByText('Selecciona un proceso.')).toBeVisible();
    await expect(form.getByText('El título es obligatorio.')).toBeVisible();
    expect(writes.filter((u) => u.endsWith('/meetings'))).toEqual([]);
  });

  test('axe en Nueva y Editar acta, y a 390 px; acta cerrada sin edición ni IA', async ({ page, request }) => {
    const { process } = await meetingSetup(request);
    const scan = async () =>
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations.map(
        (v) => v.id,
      );
    const form = await openNewActa(page);
    await expect(form.getByText('Ayuda de IA').or(form.getByRole('heading', { name: 'Contenido del acta' }))).toBeVisible();
    expect(await scan()).toEqual([]);
    await page.setViewportSize({ width: 390, height: 667 });
    await expect(form).toBeVisible();
    expect(await scan()).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press('Escape');

    const open = await createMeetingApi(request, {
      processId: process.id,
      title: `E2E ola5 acta axe ${ts}`,
      meetingDate: MEETING_DATE,
      decisions: 'Decisión',
      durationMinutes: 60,
    });
    await page.goto(`/seguimiento/reuniones?meetingId=${open.id}`);
    await page.getByRole('button', { name: 'Editar acta' }).click();
    await expect(page.getByRole('dialog', { name: 'Editar acta' })).toBeVisible();
    expect(await scan()).toEqual([]);
    await page.keyboard.press('Escape');

    // Acta cerrada: no se puede abrir el formulario de edición, así que tampoco la IA ni su enlace.
    await send(request, 'post', `/meetings/${open.id}/close`);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Editar acta' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Secciones del formulario' })).toHaveCount(0);
  });
});

/* ------------------------------------------------------------------ PR-C */

const REASON = 'Falta definir el alcance y el resultado esperado.';
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

interface Proc {
  id: string;
  name: string;
}

async function processList(api: APIRequestContext): Promise<Proc[]> {
  const res = await api.get(`${API_URL}/processes`, { headers: HEADERS });
  return (await res.json()) as Proc[];
}

/** Solicitud en Registrada, con o sin proceso principal. */
async function registered(api: APIRequestContext, title: string, withProcess: boolean): Promise<{ id: string; code: string }> {
  const body: Record<string, unknown> = { title };
  if (withProcess) body.mainProcessId = await mainProcessId(api);
  const req = await send(api, 'post', '/requests', body);
  return { id: req.id as string, code: req.code as string };
}

async function activeAsset(api: APIRequestContext, processId: string, name: string): Promise<{ id: string }> {
  const asset = await send(api, 'post', '/assets', { processId, name });
  await send(api, 'post', `/assets/${asset.id}/status`, { targetStatus: 'ACTIVO' });
  return { id: asset.id as string };
}

async function pickFirstOption(page: Page, trigger: Locator): Promise<void> {
  await trigger.click();
  // La opción 0 es «Sin especificar»: se elige la primera real.
  await page.getByRole('option').nth(1).click();
}

async function setTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
}

/** Recorre Tab y devuelve el identificador de cada parada hasta el botón indicado. */
async function tabStops(page: Page, stopAt: string, max = 80): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return '';
      if (el.id.startsWith('triage-participant-')) return 'triage-participant';
      if (el.id.startsWith('triage-decision-')) return 'triage-decision';
      return el.id || (el.textContent ?? '').trim();
    });
    if (seen[seen.length - 1] !== id) seen.push(id);
    if (id === stopAt) break;
  }
  return seen;
}

function expectSubsequence(seen: string[], expected: string[]): void {
  let cursor = -1;
  for (const id of expected) {
    const idx = seen.indexOf(id, cursor + 1);
    expect(idx, `«${id}» tras la posición ${cursor} en ${JSON.stringify(seen)}`).toBeGreaterThan(cursor);
    cursor = idx;
  }
}

async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const b = await locator.boundingBox();
  expect(b).not.toBeNull();
  return b!;
}

test.describe('PR-C · Triage y Priorización: acción principal al pie', () => {
  test('paridad Triage Continuar: el POST /triage y el POST /asset llevan los mismos datos de siempre', async ({
    page,
    request,
  }) => {
    const procs = await processList(request);
    const [main, extra] = procs;
    const asset = await activeAsset(request, main.id, `E2E ola5 activo triage ${ts}`);
    const req = await registered(request, `E2E ola5 triage cuerpo ${ts}`, false);
    await page.goto(`/demanda/triage?requestId=${encodeURIComponent(req.id)}`);
    await expect(page.getByRole('button', { name: 'Guardar triage' })).toBeVisible();

    await page.locator('#triage-asset').click();
    await page.getByRole('option', { name: `E2E ola5 activo triage ${ts}` }).click();
    await pickFirstOption(page, page.locator('#triage-type'));
    await pickFirstOption(page, page.locator('#triage-criticality'));
    await page.locator('#triage-effort').fill('8');
    await page.locator('#triage-main-process').click();
    await page.getByRole('option', { name: main.name, exact: true }).click();
    await page.getByRole('checkbox', { name: extra.name, exact: true }).check();
    await expect(page.locator('#triage-responsible')).toBeEnabled();
    await expect(page.locator('#triage-responsible')).not.toContainText('Cargando');
    await pickFirstOption(page, page.locator('#triage-responsible'));
    await page.locator('#triage-dependencies').fill('  Depende de A  ');
    await page.locator('#triage-notes').fill('  Nota B  ');
    // En CI el desplegable recién cerrado puede tragarse el primer clic: se espera
    // a que desaparezca y se reintenta sobre la etiqueta hasta que quede marcada.
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(async () => {
      await page.locator('label:has(#triage-decision-CONTINUAR)').click();
      await expect(page.locator('#triage-decision-CONTINUAR')).toBeChecked({ timeout: 1_000 });
    }).toPass({ timeout: 10_000 });

    const posted = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith(`/requests/${req.id}/triage`));
    const assoc = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith(`/requests/${req.id}/asset`));
    await page.getByRole('button', { name: 'Guardar triage' }).click();
    const body = (await posted).postDataJSON() as Record<string, unknown>;
    expect(body).toEqual({
      decision: 'CONTINUAR',
      mainProcessId: main.id,
      demandTypeCode: expect.any(String),
      criticalityCode: expect.any(String),
      totalEffortHours: 8,
      mainResponsibleUserId: expect.any(String),
      participantProcessIds: [extra.id],
      dependencies: 'Depende de A',
      notes: 'Nota B',
    });
    expect('sizeCode' in body).toBe(false);
    expect('dataAvailabilityCode' in body).toBe(false);
    expect('reason' in body).toBe(false);
    expect((await assoc).postDataJSON()).toEqual({ assetId: asset.id });
    await expect(page.getByText('Triage registrado.')).toBeVisible();
  });

  test('paridad Triage Devolver: lleva reason recortado y no lleva mainProcessId si la solicitud ya tenía proceso', async ({
    page,
    request,
  }) => {
    const req = await registered(request, `E2E ola5 triage devolver ${ts}`, true);
    await page.goto(`/demanda/triage?requestId=${encodeURIComponent(req.id)}`);
    await page.locator('#triage-decision-DEVOLVER').check({ force: true });
    await page.locator('#triage-reason').fill(`  ${REASON}  `);
    const posted = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith(`/requests/${req.id}/triage`));
    await page.getByRole('button', { name: 'Devolver solicitud' }).click();
    const body = (await posted).postDataJSON() as Record<string, unknown>;
    expect(body).toEqual({ decision: 'DEVOLVER', participantProcessIds: [], reason: REASON });
    expect('mainProcessId' in body).toBe(false);
  });

  test('el botón existe una sola vez, queda visible a 1366×768 y la disposición es compacta a 1440×900', async ({
    page,
    request,
  }) => {
    const req = await registered(request, `E2E ola5 triage layout ${ts}`, false);
    const url = `/demanda/triage?requestId=${encodeURIComponent(req.id)}`;

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(url);
    const submit = page.getByRole('button', { name: 'Guardar triage' });
    await expect(submit).toHaveCount(1);
    await expect(submit).toBeVisible();
    const form = page.locator('#triage-form');
    const formBox = await box(form);
    expect(formBox.height).toBeGreaterThan(768);
    const b = await box(submit);
    expect(b.y + b.height).toBeLessThanOrEqual(768);

    // Devolver mantiene un único botón y el motivo queda pegado a la decisión.
    await page.locator('#triage-decision-DEVOLVER').check({ force: true });
    await expect(page.getByRole('button', { name: 'Devolver solicitud' })).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Guardar triage|Rechazar solicitud/ })).toHaveCount(0);
    const decisionBox = await box(page.locator('#triage-decision-DEVOLVER'));
    const reasonBox = await box(page.locator('#triage-reason'));
    expect(reasonBox.y - decisionBox.y).toBeLessThan(400);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('#triage-decision-CONTINUAR').check({ force: true });
    await expect(page.getByRole('button', { name: 'Guardar triage' })).toHaveCount(1);
    const wide = await box(form);
    test.info().annotations.push({ type: 'altura-triage-1440x900', description: `${Math.round(wide.height)} px` });
    expect(wide.height).toBeLessThan(1200);
    // Dos columnas: «Activo base» a la izquierda de «Proceso principal».
    const activo = await box(form.getByRole('heading', { level: 3, name: 'Activo base' }));
    const proceso = await box(form.getByRole('heading', { level: 3, name: 'Proceso principal' }));
    expect(proceso.x).toBeGreaterThan(activo.x + 100);
    expect(Math.abs(proceso.y - activo.y)).toBeLessThan(40);
  });

  test('ficha lateral por contenedor en Triage y Priorización; apilada si el detalle es estrecho', async ({
    page,
    request,
  }) => {
    const prio = await readyToPrioritize(request, `E2E ola5 prio layout ${ts}`);
    const triageReq = await registered(request, `E2E ola5 triage ficha ${ts}`, true);
    const cases = [
      { url: `/demanda/triage?requestId=${encodeURIComponent(triageReq.id)}`, form: '#triage-form', facts: '#triage-facts-title' },
      { url: `/demanda/priorizacion?requestId=${encodeURIComponent(prio.id)}`, form: '#priority-form', facts: '#priority-facts-title' },
    ];
    for (const c of cases) {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto(c.url);
      await expect(page.locator(c.form)).toBeVisible();
      const f = await box(page.locator(c.form));
      const side = await box(page.locator(c.facts));
      expect(side.x, `ficha lateral en ${c.url}`).toBeGreaterThan(f.x + f.width - 8);

      await page.setViewportSize({ width: 1366, height: 768 });
      await expect(page.locator(c.form)).toBeVisible();
      const f2 = await box(page.locator(c.form));
      const stacked = await box(page.locator(c.facts));
      expect(stacked.y, `ficha apilada en ${c.url}`).toBeGreaterThan(f2.y + f2.height - 8);
    }
  });

  test('Priorización: botón único al pie, visible a 1366×768, y «Detalle registrado» bajo el formulario', async ({
    page,
    request,
  }) => {
    const req = await readyToPrioritize(request, `E2E ola5 prio pie ${ts}`);
    await send(request, 'post', `/requests/${req.id}/priority`, { ...FULL, justification: 'Previa' });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`/demanda/priorizacion?requestId=${encodeURIComponent(req.id)}`);
    const submit = page.getByRole('button', { name: 'Guardar evaluación' });
    await expect(submit).toHaveCount(1);
    await expect(submit).toBeVisible();
    const b = await box(submit);
    expect(b.y + b.height).toBeLessThanOrEqual(768);
    const form = await box(page.locator('#priority-form'));
    test.info().annotations.push({ type: 'altura-priorizacion-1366x768', description: `${Math.round(form.height)} px` });
    // El detalle registrado sigue visible y debajo del formulario (no se oculta ni se mueve).
    const detail = page.getByRole('heading', { name: 'Detalle de la priorización registrada' });
    await expect(detail).toBeVisible();
    expect((await box(detail)).y).toBeGreaterThan(form.y + form.height - 8);
    await expect(page.getByText(/Una nueva evaluación reemplaza la del/)).toBeVisible();
  });

  test('orden de Tab igual al visual en dos columnas, en una columna y a 390 px', async ({ page, request }) => {
    const [main] = await processList(request);
    const req = await registered(request, `E2E ola5 triage tab ${ts}`, false);
    const expected = [
      'triage-asset',
      'triage-type',
      'triage-criticality',
      'triage-size',
      'triage-data',
      'triage-effort',
      'triage-main-process',
      'triage-participant',
      'triage-responsible',
      'triage-dependencies',
      'triage-notes',
      'triage-decision',
      'Guardar triage',
    ];
    for (const size of [
      { width: 1440, height: 900 },
      { width: 700, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto(`/demanda/triage?requestId=${encodeURIComponent(req.id)}`);
      await page.locator('#triage-main-process').click();
      await page.getByRole('option', { name: main.name, exact: true }).click();
      await expect(page.locator('#triage-responsible')).toBeEnabled();
      await expect(page.locator('#triage-responsible')).not.toContainText('Cargando');
      // El desplegable debe haberse cerrado del todo (Radix oculta el resto mientras dura).
      await expect(page.getByRole('listbox')).toHaveCount(0);
      await expect(page.locator('#triage-criticality')).not.toHaveAttribute('aria-hidden', 'true');
      await page.locator('#triage-asset').focus();
      const seen = await tabStops(page, 'Guardar triage');
      expectSubsequence(['triage-asset', ...seen], expected);
    }
  });

  test('errores: el foco va al primer campo con error y no queda tapado por las barras', async ({ page, request }) => {
    const triageReq = await registered(request, `E2E ola5 triage error ${ts}`, false);
    const withProcess = await registered(request, `E2E ola5 triage motivo ${ts}`, true);
    const prio = await readyToPrioritize(request, `E2E ola5 prio error ${ts}`);
    await page.setViewportSize({ width: 1366, height: 768 });

    const visibleBetweenBars = async (target: Locator, bar: Locator): Promise<void> => {
      const t = await box(target);
      const barBox = await box(bar);
      expect(t.y, 'bajo la barra superior').toBeGreaterThanOrEqual(100);
      expect(t.y + t.height, 'sobre la barra de acción').toBeLessThanOrEqual(barBox.y + 1);
    };

    // Continuar sin proceso ni activo: enfoca el proceso principal.
    await page.goto(`/demanda/triage?requestId=${encodeURIComponent(triageReq.id)}`);
    await page.locator('#triage-decision-CONTINUAR').check({ force: true });
    await page.getByRole('button', { name: 'Guardar triage' }).click();
    await expect(page.locator('#triage-main-process')).toBeFocused();
    await expect(page.getByText('Para continuar debes elegir el proceso principal de la solicitud.')).toBeVisible();
    const bar = page.getByRole('button', { name: 'Guardar triage' }).locator('xpath=../..');
    await visibleBetweenBars(page.locator('#triage-main-process'), bar);
    const writes: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST') writes.push(r.url());
    });

    // Devolver con motivo corto: enfoca el motivo.
    await page.goto(`/demanda/triage?requestId=${encodeURIComponent(withProcess.id)}`);
    await page.locator('#triage-decision-DEVOLVER').check({ force: true });
    await page.locator('#triage-reason').fill('corto');
    await page.getByRole('button', { name: 'Devolver solicitud' }).click();
    await expect(page.locator('#triage-reason')).toBeFocused();
    await visibleBetweenBars(page.locator('#triage-reason'), page.getByRole('button', { name: 'Devolver solicitud' }).locator('xpath=../..'));

    // Priorización incompleta: enfoca el primer criterio.
    await page.goto(`/demanda/priorizacion?requestId=${encodeURIComponent(prio.id)}`);
    await page.getByRole('button', { name: 'Guardar evaluación' }).click();
    await expect(page.locator('#priority-impact-1')).toBeFocused();
    await visibleBetweenBars(
      page.locator('label:has(#priority-impact-1)'),
      page.getByRole('button', { name: 'Guardar evaluación' }).locator('xpath=../..'),
    );
    expect(writes.filter((u) => u.endsWith('/triage') || u.endsWith('/priority'))).toEqual([]);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`axe sin violaciones con Devolver activo y con errores a 1440, 1366 y 390 px (${theme})`, async ({
      page,
      request,
    }) => {
      test.setTimeout(120_000);
      await setTheme(page, theme);
      const triageReq = await registered(request, `E2E ola5 triage axe ${theme} ${ts}`, false);
      const prio = await readyToPrioritize(request, `E2E ola5 prio axe ${theme} ${ts}`);
      const scan = async () =>
        (await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`);
      for (const width of [1440, 1366, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 768 });
        await page.goto(`/demanda/triage?requestId=${encodeURIComponent(triageReq.id)}`);
        await page.locator('#triage-decision-DEVOLVER').check({ force: true });
        await expect(page.locator('#triage-reason')).toBeVisible();
        expect(await scan(), `Triage Devolver ${width}`).toEqual([]);
        await page.getByRole('button', { name: 'Devolver solicitud' }).click();
        await expect(page.getByText('Escribe el motivo de la devolución.')).toBeVisible();
        expect(await scan(), `Triage con errores ${width}`).toEqual([]);
        await page.locator('#triage-decision-CONTINUAR').check({ force: true });
        await page.getByRole('button', { name: 'Guardar triage' }).click();
        await expect(page.locator('#triage-main-process')).toBeFocused();
        expect(await scan(), `Triage Continuar con errores ${width}`).toEqual([]);

        await page.goto(`/demanda/priorizacion?requestId=${encodeURIComponent(prio.id)}`);
        await page.getByRole('button', { name: 'Guardar evaluación' }).click();
        await expect(page.locator('#priority-impact-1')).toBeFocused();
        expect(await scan(), `Priorización con errores ${width}`).toEqual([]);
      }
    });
  }
});
