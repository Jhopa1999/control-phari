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
