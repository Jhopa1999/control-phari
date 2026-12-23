import { execFileSync } from 'node:child_process';
import { type APIRequestContext, type APIResponse, type Page, expect, test } from '@playwright/test';

/**
 * BL-099, entrega A: comportamiento de punta a punta (navegador → web → api-client
 * → API → Prisma → PostgreSQL) de los documentos requeridos para el cierre.
 *
 * Complementa a `cierre-documentos-ui.spec.ts` (aspecto, axe y contraste con
 * respuestas simuladas). Aquí todo es real salvo la subida del archivo, que se
 * simula porque el almacenamiento (S3) no existe en el entorno de pruebas:
 *
 * 1. Requisitos en Administración: el jefe define; líder e integrante solo leen;
 *    ADMIN no tiene el módulo; las escrituras de los otros roles dan 403.
 * 2. Requisitos por proceso (BI, Integraciones) y exclusión de un base.
 * 3. Correo del solicitante: 400 sin correo o inválido; filtro «Sin correo».
 * 4. Checklist y cierre en la ficha: enlace, envío a aprobación, aprobación del
 *    jefe, bloqueo con el nombre del requisito y solicitud de cierre al final.
 * 5. «Mi trabajo»: el líder de BI ve los documentos de su proceso y no los de otro.
 *
 * Datos con prefijo «E2E» y sufijo único. Los requisitos que crea se desactivan
 * al terminar (las maestras no se borran). Los solicitantes «históricos» sin
 * correo se insertan por SQL solo si `E2E_DB_CONTAINER` apunta a una BD aislada
 * de pruebas; sin ella esa comprobación se omite.
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const DB_CONTAINER = process.env.E2E_DB_CONTAINER;
const JEFE = 'jefe@demo.local';
const LIDER = 'lider@demo.local';
const INTEGRANTE = 'integrante@demo.local';
const ADMIN = 'admin@demo.local';
const ts = Date.now();

type Method = 'get' | 'post' | 'patch' | 'put';
interface Requirement {
  id: string;
  name: string;
  scope: 'BASE' | 'PROCESO';
  processId: string | null;
  active: boolean;
  excludedProcessIds: string[];
}
interface ChecklistItem {
  requirementId: string;
  name: string;
  status: 'PENDIENTE' | 'CARGADO' | 'EN_APROBACION' | 'RECHAZADO' | 'APROBADO';
  document: { id: string } | null;
}
interface ClosureStatus {
  requirements: ChecklistItem[];
  requirementsProgress: { total: number; approved: number; percent: number };
  canRequestClosure: boolean;
  blockers: string[];
  documentationRule: string;
}

function call(
  api: APIRequestContext,
  method: Method,
  path: string,
  actor: string,
  body?: Record<string, unknown>,
): Promise<APIResponse> {
  return api[method](`${API_URL}${path}`, {
    headers: { 'X-Actor-Id': actor },
    ...(body ? { data: body } : {}),
  });
}

async function ok<T>(
  api: APIRequestContext,
  method: Method,
  path: string,
  body?: Record<string, unknown>,
  actor = JEFE,
): Promise<T> {
  const res = await call(api, method, path, actor, body);
  expect(res.ok(), `${method.toUpperCase()} ${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (res.status() === 204 ? {} : await res.json()) as T;
}

async function asActor(page: Page, identifier: string): Promise<void> {
  await page.addInitScript((id) => window.localStorage.setItem('actorId', id), identifier);
}

let biId = '';
let idId = '';
let biReq: Requirement;
let idReq: Requirement;
let baseReqs: Requirement[] = [];
let excludedBase: Requirement | null = null;

interface Project {
  id: string;
  code: string;
  assetId: string;
}
let projectId: Project;
let projectBi: Project;

/** Solicitud en ejecución con plan autorizado y una tarea ya terminada (lista para cerrar). */
async function closableProject(api: APIRequestContext, processId: string, label: string): Promise<Project> {
  const me = await ok<{ userId: string }>(api, 'get', '/me/permissions');
  const req = await ok<{ id: string; code: string }>(api, 'post', '/requests', {
    title: `E2E ${label} ${ts}`,
    mainProcessId: processId,
  });
  await ok(api, 'post', `/requests/${req.id}/triage`, {
    decision: 'CONTINUAR',
    mainProcessId: processId,
    participantProcessIds: [processId],
  });
  const asset = await ok<{ id: string }>(api, 'post', '/assets', {
    processId,
    name: `E2E activo ${label} ${ts}`,
  });
  await ok(api, 'post', `/assets/${asset.id}/status`, { targetStatus: 'ACTIVO' });
  await ok(api, 'post', `/requests/${req.id}/asset`, { assetId: asset.id });
  await ok(api, 'post', `/requests/${req.id}/priority`, {
    impact: 3,
    alignment: 3,
    riskControl: 3,
    urgency: 3,
    scope: 3,
    dataAvailability: 3,
    feasibility: 3,
    reuse: 3,
  });
  await ok(api, 'post', `/requests/${req.id}/approval`, { decision: 'APROBAR' });
  const plan = await ok<{ id: string }>(api, 'post', `/requests/${req.id}/plan`, {});
  const phase = await ok<{ id: string }>(api, 'post', `/plans/${plan.id}/phases`, {
    name: 'Fase E2E',
    startDate: '2030-01-01',
    endDate: '2030-12-31',
  });
  const task = await ok<{ id: string }>(api, 'post', `/phases/${phase.id}/tasks`, {
    title: 'Tarea E2E',
    responsibleUserId: me.userId,
    startDate: '2030-02-01',
    endDate: '2030-02-10',
    estimateHours: 4,
  });
  await ok(api, 'patch', `/requests/${req.id}/plan`, { commitmentDate: '2030-02-20' });
  await ok(api, 'post', `/requests/${req.id}/plan/submit`, {});
  await ok(api, 'post', `/requests/${req.id}/plan/authorize`, {});
  for (const status of ['EN_CURSO', 'EN_REVISION', 'TERMINADA']) {
    await ok(api, 'patch', `/tasks/${task.id}/status`, {
      status,
      progress: 100,
      evidenceUrl: 'https://example.com/evidencia',
    });
  }
  return { id: req.id, code: req.code, assetId: asset.id };
}

async function closure(api: APIRequestContext, requestId: string): Promise<ClosureStatus> {
  return ok<ClosureStatus>(api, 'get', `/requests/${requestId}/closure`);
}

/** Total de requisitos de la solicitud de Integraciones: base activos más el propio. No se fija en 4 porque el entorno puede tener más requisitos base que el seed mínimo. */
async function requirementsTotal(api: APIRequestContext): Promise<number> {
  return (await closure(api, projectId.id)).requirements.length;
}

/** Carga un enlace como documento del requisito, lo envía y (si se pide) lo aprueba. */
async function coverWithLink(
  api: APIRequestContext,
  project: Project,
  item: ChecklistItem,
  approve: boolean,
): Promise<void> {
  const doc = await ok<{ id: string }>(api, 'post', '/documents', {
    assetId: project.assetId,
    requestId: project.id,
    requirementId: item.requirementId,
    title: item.name,
    categoryCode: 'CIERRE',
    kind: 'ENLACE',
    linkUrl: 'https://example.com/e2e-documento-cierre',
  });
  await ok(api, 'post', `/documents/${doc.id}/submit-approval`, {});
  if (approve) await ok(api, 'post', `/documents/${doc.id}/review`, { decision: 'APROBAR' });
}

/** La cola muestra 5 proyectos y el resto tras «Ver N más»: se expande para no depender de cuántos haya. */
async function showAllPendingProjects(page: Page): Promise<void> {
  await expect(page.getByRole('link', { name: /^Abrir cierre de / }).first()).toBeVisible({ timeout: 60_000 });
  const more = page.getByRole('button', { name: /^Ver \d+ más$/ });
  if (await more.count()) await more.click();
}
test.beforeAll(async ({ request }) => {
  const processes = await ok<Array<{ id: string; code: string }>>(request, 'get', '/processes');
  biId = processes.find((p) => p.code === 'FIBI')!.id;
  idId = processes.find((p) => p.code === 'FIID')!.id;
  expect(biId && idId, 'el seed debe tener FIBI y FIID').toBeTruthy();
});

// Las maestras no se borran: se desactivan los requisitos propios y se restituye el base excluido.
test.afterAll(async ({ request }) => {
  // Por prefijo y no por variable: si un fallo reinicia el worker se pierde el estado del módulo.
  const all = await call(request, 'get', '/closure/requirements', JEFE);
  if (all.ok()) {
    for (const r of (await all.json()) as Requirement[]) {
      if (r.active && r.name.startsWith('E2E ')) {
        await call(request, 'patch', `/closure/requirements/${r.id}`, JEFE, { active: false });
      }
    }
  }
  if (excludedBase) {
    await call(request, 'put', `/closure/requirements/${excludedBase.id}/exclusions`, JEFE, {
      processIds: excludedBase.excludedProcessIds,
    });
  }
});

test.describe.serial('Requisitos de cierre: quién define y cómo se resuelven (BL-099 A)', () => {
  test('solo el jefe de área crea y edita; líder, integrante y ADMIN reciben 403; los tres roles de área leen', async ({
    request,
  }) => {
    biReq = await ok<Requirement>(request, 'post', '/closure/requirements', {
      scope: 'PROCESO',
      processId: biId,
      name: `E2E Plantilla BI ${ts}`,
      instructions: 'Plantilla del reporte.',
    });
    idReq = await ok<Requirement>(request, 'post', '/closure/requirements', {
      scope: 'PROCESO',
      processId: idId,
      name: `E2E Contrato de datos ${ts}`,
      instructions: 'Contrato de datos firmado.',
    });
    await ok(request, 'patch', `/closure/requirements/${idReq.id}`, { instructions: 'Contrato de datos vigente.' });

    for (const actor of [LIDER, INTEGRANTE, ADMIN]) {
      const create = await call(request, 'post', '/closure/requirements', actor, {
        scope: 'PROCESO',
        processId: biId,
        name: `E2E intruso ${actor} ${ts}`,
      });
      expect(create.status(), `crear como ${actor}`).toBe(403);
      const edit = await call(request, 'patch', `/closure/requirements/${biReq.id}`, actor, { name: 'Hackeado' });
      expect(edit.status(), `editar como ${actor}`).toBe(403);
      const exclude = await call(request, 'put', `/closure/requirements/${biReq.id}/exclusions`, actor, {
        processIds: [],
      });
      expect(exclude.status(), `excluir como ${actor}`).toBe(403);
    }

    for (const actor of [JEFE, LIDER, INTEGRANTE]) {
      const list = await ok<Requirement[]>(request, 'get', '/closure/requirements', undefined, actor);
      expect(list.map((r) => r.name), `lectura como ${actor}`).toContain(biReq.name);
    }
    // El nombre no cambió por los intentos rechazados.
    const after = await ok<Requirement[]>(request, 'get', '/closure/requirements');
    expect(after.find((r) => r.id === biReq.id)?.name).toBe(`E2E Plantilla BI ${ts}`);
    baseReqs = after.filter((r) => r.scope === 'BASE' && r.active);
    expect(baseReqs.map((r) => r.name)).toEqual(
      expect.arrayContaining(['Arquitectura', 'Acta de cierre', 'Manual técnico']),
    );
  });

  test('un proyecto de BI exige los base y su plantilla; uno de Integraciones, los base y su contrato', async ({
    request,
  }) => {
    projectBi = await closableProject(request, biId, 'cierre BI');
    projectId = await closableProject(request, idId, 'cierre Integraciones');

    const bi = await closure(request, projectBi.id);
    const names = bi.requirements.map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(['Arquitectura', 'Acta de cierre', 'Manual técnico', biReq.name]));
    expect(names).not.toContain(idReq.name);
    expect(bi.documentationRule).toBe('REQUISITOS');

    const integ = await closure(request, projectId.id);
    const integNames = integ.requirements.map((r) => r.name);
    expect(integNames).toEqual(
      expect.arrayContaining(['Arquitectura', 'Acta de cierre', 'Manual técnico', idReq.name]),
    );
    expect(integNames).not.toContain(biReq.name);
    expect(integ.requirements.every((r) => r.status === 'PENDIENTE')).toBe(true);
    expect(integ.requirementsProgress.approved).toBe(0);
  });

  test('un base excluido en todos los procesos involucrados deja de exigirse y se vuelve a exigir al restituirlo', async ({
    request,
  }) => {
    const manual = baseReqs.find((r) => r.name === 'Manual técnico')!;
    excludedBase = manual;
    await ok(request, 'put', `/closure/requirements/${manual.id}/exclusions`, {
      processIds: [...new Set([...manual.excludedProcessIds, idId])],
    });
    const without = await closure(request, projectId.id);
    expect(without.requirements.map((r) => r.name)).not.toContain('Manual técnico');
    // El proyecto de BI sigue pidiéndolo: la exclusión es por proceso.
    expect((await closure(request, projectBi.id)).requirements.map((r) => r.name)).toContain('Manual técnico');

    await ok(request, 'put', `/closure/requirements/${manual.id}/exclusions`, {
      processIds: manual.excludedProcessIds,
    });
    expect((await closure(request, projectId.id)).requirements.map((r) => r.name)).toContain('Manual técnico');
    excludedBase = null;
  });

  test('UI: el jefe crea un documento de proceso; el líder y el integrante lo ven sin controles de edición; ADMIN no tiene el módulo', async ({
    page,
  }) => {
    const name = `E2E Documento UI ${ts}`;
    await asActor(page, JEFE);
    await page.goto('/administracion/documentos-cierre');
    await expect(page.getByRole('heading', { name: 'Documentos de cierre', level: 1 })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByRole('heading', { name: 'Documentos base' })).toBeVisible();
    const createButton = page.getByRole('button', { name: 'Documento de BI', exact: true });
    // Las secciones de proceso son plegables: se abre la de BI si hace falta.
    if (!(await createButton.isVisible())) {
      await page.getByRole('button', { name: /^BI/ }).first().click();
    }
    await createButton.click();
    const dialog = page.getByRole('dialog', { name: 'Nuevo documento de BI' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Nombre').fill(name);
    await dialog.getByLabel('Instrucciones para quien lo carga').fill('Creado por la prueba E2E.');
    const created = page.waitForResponse(
      (r) => r.url().endsWith('/closure/requirements') && r.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Crear' }).click();
    expect((await created).status()).toBe(201);
    await expect(page.getByText(name, { exact: true }).first()).toBeAttached();

    // Se deja inactivo para no exigirlo a otras pruebas.
    const list = await (await page.request.get(`${API_URL}/closure/requirements`, { headers: { 'X-Actor-Id': JEFE } })).json();
    const uiReq = (list as Requirement[]).find((r) => r.name === name);
    expect(uiReq, 'el requisito creado por la UI debe existir').toBeTruthy();
    await page.request.patch(`${API_URL}/closure/requirements/${uiReq!.id}`, {
      headers: { 'X-Actor-Id': JEFE },
      data: { active: false },
    });

    for (const actor of [LIDER, INTEGRANTE]) {
      const other = await page.context().newPage();
      await asActor(other, actor);
      await other.goto('/administracion/documentos-cierre');
      await expect(other.getByRole('heading', { name: 'Documentos de cierre', level: 1 })).toBeVisible({
        timeout: 60_000,
      });
      await expect(other.getByRole('heading', { name: 'Documentos base' })).toBeVisible();
      await expect(other.getByRole('button', { name: /Nuevo documento base|^Documento de / })).toHaveCount(0);
      await expect(other.getByRole('button', { name: /^Editar$/ })).toHaveCount(0);
      await other.close();
    }

    const admin = await page.context().newPage();
    await asActor(admin, ADMIN);
    await admin.goto('/administracion/documentos-cierre');
    await expect(admin.getByRole('heading', { name: 'Documentos base' })).toHaveCount(0);
    await expect(admin.getByRole('button', { name: /Nuevo documento base/ })).toHaveCount(0);
    await admin.close();
  });
});

test.describe.serial('Correo del solicitante (BL-099 A)', () => {
  const area = { id: '' };

  test.beforeAll(async ({ request }) => {
    const areas = await ok<Array<{ id: string }>>(request, 'get', '/areas');
    area.id = areas[0].id;
  });

  test('crear o editar un solicitante sin correo o con uno inválido responde 400; con correo lo guarda normalizado', async ({
    request,
  }) => {
    for (const email of [undefined, '', 'sin-arroba', 'a@b']) {
      const res = await call(request, 'post', '/requesters', JEFE, {
        name: `E2E Solicitante ${ts}`,
        areaId: area.id,
        ...(email === undefined ? {} : { email }),
      });
      expect(res.status(), `correo ${String(email)}`).toBe(400);
    }
    const good = await ok<{ id: string; email: string }>(request, 'post', '/requesters', {
      name: `E2E Solicitante ${ts}`,
      areaId: area.id,
      email: `  E2E.Solicitante.${ts}@Empresa.com `,
    });
    expect(good.email).toBe(`e2e.solicitante.${ts}@empresa.com`);
    const bad = await call(request, 'patch', `/requesters/${good.id}`, JEFE, { email: 'no-es-correo' });
    expect(bad.status()).toBe(400);
    // Se inactiva para no ensuciar el selector de otras pruebas.
    await ok(request, 'patch', `/requesters/${good.id}`, { active: false });
  });

  test('el filtro «Sin correo» muestra a los históricos sin correo y «Agregar correo» los completa', async ({
    page,
    request,
  }) => {
    test.skip(!DB_CONTAINER, 'Requiere E2E_DB_CONTAINER (BD aislada) para sembrar un solicitante histórico sin correo.');
    const name = `E2E Histórico ${ts}`;
    const sql =
      `INSERT INTO requesters (id, name, name_key, email, area_id, active, created_at, updated_at) ` +
      `VALUES (gen_random_uuid(), '${name}', lower('${name}'), NULL, '${area.id}', true, now(), now());`;
    execFileSync('docker', ['exec', DB_CONTAINER!, 'psql', '-U', 'e2e', '-d', 'e2e', '-v', 'ON_ERROR_STOP=1', '-c', sql]);

    // API: el filtro devuelve al histórico con email nulo y no a los que tienen correo.
    const withoutEmail = await ok<Array<{ name: string; email: string | null }>>(
      request,
      'get',
      '/requesters?withoutEmail=true',
    );
    expect(withoutEmail.find((r) => r.name === name)?.email).toBeNull();
    expect(withoutEmail.every((r) => r.email === null)).toBe(true);

    await asActor(page, JEFE);
    await page.goto('/administracion/solicitantes?sinCorreo=1');
    await expect(page.getByRole('heading', { name: 'Solicitantes', level: 1 })).toBeVisible({ timeout: 60_000 });
    const filter = page.getByLabel(/^Sin correo \(\d+\)$/);
    await expect(filter).toBeChecked();
    const row = page.getByRole('row', { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await expect(page.getByText('no tiene correo').first().or(page.getByText('no tienen correo').first())).toBeVisible();

    await row.getByRole('button', { name: /Agregar correo/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar solicitante' });
    await dialog.getByLabel('Correo').fill('correo-invalido');
    // Un correo mal formado se rechaza junto al campo, sin llegar a la API.
    let patches = 0;
    page.on('request', (r) => {
      if (r.method() === 'PATCH' && r.url().includes('/requesters/')) patches += 1;
    });
    await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(dialog.getByText('Escribe un correo válido, por ejemplo nombre@empresa.com.')).toBeVisible();
    expect(patches).toBe(0);
    await dialog.getByLabel('Correo').fill(`historico.${ts}@empresa.com`);
    const saved = page.waitForResponse((r) => r.url().includes('/requesters/') && r.request().method() === 'PATCH');
    await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
    expect((await saved).status()).toBe(200);
    await expect(page.getByRole('row', { name: new RegExp(name) })).toHaveCount(0);

    // Limpieza con filtro estricto por el nombre de la prueba.
    execFileSync('docker', [
      'exec', DB_CONTAINER!, 'psql', '-U', 'e2e', '-d', 'e2e', '-c',
      `UPDATE requesters SET active = false WHERE name = '${name}';`,
    ]);
  });
});

test.describe.serial('Checklist y cierre en la ficha (BL-099 A)', () => {
  test('no se puede solicitar el cierre mientras falte un requisito y el mensaje dice cuál', async ({ request }) => {
    const status = await closure(request, projectId.id);
    expect(status.canRequestClosure).toBe(false);
    expect(status.blockers.join(' ')).toContain('Falta aprobar: Arquitectura');
    const res = await call(request, 'post', `/requests/${projectId.id}/closure`, JEFE, {});
    expect(res.status()).toBeGreaterThanOrEqual(400);
    expect(res.status()).toBeLessThan(500);
    expect(await res.text()).toContain(idReq.name);
  });

  test('UI: el checklist muestra los requisitos, un enlace cubre uno, se envía a aprobación y el jefe lo aprueba', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await asActor(page, JEFE);
    await page.goto(`/demanda/solicitudes/${projectId.id}`);
    const panel = page.locator('#cierre');
    await expect(panel.getByText(`0 de ${await requirementsTotal(page.request)} aprobados`).first()).toBeVisible({ timeout: 60_000 });
    for (const name of ['Arquitectura', 'Acta de cierre', 'Manual técnico', idReq.name]) {
      await expect(panel.getByText(name, { exact: false }).first()).toBeVisible();
    }
    await expect(panel.getByRole('button', { name: 'Solicitar cierre' })).toBeDisabled();

    // Enlace por la UI.
    await page.getByRole('button', { name: `Agregar enlace para ${idReq.name}` }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Enlace' }).fill('ftp://no-valido');
    await dialog.getByRole('button', { name: 'Cargar', exact: true }).click();
    await expect(dialog).toBeVisible(); // un enlace que no es http(s) no se acepta
    await dialog.getByRole('textbox', { name: 'Enlace' }).fill('https://example.com/contrato-de-datos');
    const uploaded = page.waitForResponse((r) => r.url().endsWith('/documents') && r.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Cargar', exact: true }).click();
    expect((await uploaded).status()).toBe(201);
    await expect(dialog).toHaveCount(0);

    const submit = page.getByRole('button', { name: `Enviar a aprobación ${idReq.name}` });
    await expect(submit).toBeVisible();
    const submitted = page.waitForResponse((r) => r.url().includes('/submit-approval') && r.request().method() === 'POST');
    await submit.click();
    expect((await submitted).ok()).toBeTruthy();
    await expect(submit).toHaveCount(0);
    expect((await closure(page.request, projectId.id)).requirements.find((r) => r.name === idReq.name)?.status).toBe(
      'EN_APROBACION',
    );

    // El jefe aprueba (flujo existente de Documentos) y el requisito pasa a Aprobado.
    const item = (await closure(page.request, projectId.id)).requirements.find((r) => r.name === idReq.name)!;
    await ok(page.request, 'post', `/documents/${item.document!.id}/review`, { decision: 'APROBAR' });
    await page.reload();
    await expect(page.locator('#cierre').getByText(`1 de ${await requirementsTotal(page.request)} aprobados`).first()).toBeVisible({ timeout: 60_000 });
    const after = await closure(page.request, projectId.id);
    expect(after.requirements.find((r) => r.name === idReq.name)?.status).toBe('APROBADO');
    expect(after.requirementsProgress.approved).toBe(1);
    expect(after.canRequestClosure).toBe(false);
    expect(after.blockers.join(' ')).not.toContain(idReq.name);
  });

  test('UI: cargar un archivo envía el PDF al requisito (almacenamiento simulado)', async ({ page }) => {
    await asActor(page, JEFE);
    let seen: { contentType: string; body: string } | null = null;
    await page.route(/\/documents\/upload$/, async (route) => {
      const req = route.request();
      seen = { contentType: req.headers()['content-type'] ?? '', body: req.postDataBuffer()?.toString('latin1') ?? '' };
      await route.fulfill({ status: 503, json: { message: 'Simulado: sin almacenamiento en pruebas.' } });
    });
    await page.goto(`/demanda/solicitudes/${projectId.id}`);
    await expect(page.locator('#cierre').getByText(`1 de ${await requirementsTotal(page.request)} aprobados`).first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: 'Cargar archivo para Arquitectura' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('input[type="file"]').setInputFiles({
      name: 'arquitectura-e2e.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n% E2E\n'),
    });
    await expect(dialog.getByText('arquitectura-e2e.pdf')).toBeVisible();
    const sent = page.waitForResponse(/\/documents\/upload$/);
    await dialog.getByRole('button', { name: 'Cargar', exact: true }).click();
    expect((await sent).status()).toBe(503);
    expect(seen).not.toBeNull();
    expect(seen!.contentType).toContain('multipart/form-data');
    expect(seen!.body).toContain('arquitectura-e2e.pdf');
    // Un fallo del almacenamiento deja el diálogo abierto y el requisito sin cambios.
    await expect(dialog).toBeVisible();
    expect((await closure(page.request, projectId.id)).requirements.find((r) => r.name === 'Arquitectura')?.status).toBe(
      'PENDIENTE',
    );
  });

  test('con todos los requisitos aprobados se habilita «Solicitar cierre» y la solicitud queda pendiente', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const pending = (await closure(page.request, projectId.id)).requirements.filter((r) => r.status !== 'APROBADO');
    // Todos los base activos (el entorno puede tener más que el seed mínimo) menos el requisito propio ya aprobado por la UI.
    expect(pending.map((r) => r.name).sort()).toEqual(baseReqs.map((r) => r.name).sort());
    // Uno rechazado antes de aprobarse: el bloqueo lo nombra.
    const rejected = await ok<{ id: string }>(page.request, 'post', '/documents', {
      assetId: projectId.assetId,
      requestId: projectId.id,
      requirementId: pending[0].requirementId,
      title: pending[0].name,
      categoryCode: 'CIERRE',
      kind: 'ENLACE',
      linkUrl: 'https://example.com/e2e-rechazado',
    });
    await ok(page.request, 'post', `/documents/${rejected.id}/submit-approval`, {});
    await ok(page.request, 'post', `/documents/${rejected.id}/review`, { decision: 'RECHAZAR', reason: 'Falta el diagrama.' });
    const afterReject = await closure(page.request, projectId.id);
    expect(afterReject.requirements.find((r) => r.requirementId === pending[0].requirementId)?.status).toBe('RECHAZADO');
    expect(afterReject.blockers.join(' ')).toContain(pending[0].name);

    for (const item of pending) await coverWithLink(page.request, projectId, item, true);
    const ready = await closure(page.request, projectId.id);
    expect(ready.requirementsProgress).toMatchObject({ total: baseReqs.length + 1, approved: baseReqs.length + 1, percent: 100 });
    expect(ready.canRequestClosure).toBe(true);

    await asActor(page, JEFE);
    await page.goto(`/demanda/solicitudes/${projectId.id}`);
    const button = page.locator('#cierre').getByRole('button', { name: 'Solicitar cierre' });
    await expect(button).toBeEnabled({ timeout: 60_000 });
    await button.click();
    const confirmed = page.waitForResponse(
      (r) => r.url().endsWith(`/requests/${projectId.id}/closure`) && r.request().method() === 'POST',
    );
    await page.getByRole('alertdialog').getByRole('button', { name: 'Solicitar cierre' }).click();
    expect((await confirmed).ok()).toBeTruthy();
    const requested = await ok<{ pending: { status: string } | null }>(
      page.request,
      'get',
      `/requests/${projectId.id}/closure`,
    );
    expect(requested.pending?.status).toBe('PENDIENTE');
  });
});

test.describe.serial('Mi trabajo: documentos pendientes (BL-099 A)', () => {
  test('el líder de BI ve los documentos pendientes de su proceso y no los de Integraciones', async ({ page, request }) => {
    test.setTimeout(120_000);
    // Otro proyecto de Integraciones con documentos pendientes: el líder (solo BI) no debe verlo.
    const other = await closableProject(request, idId, 'mi trabajo Integraciones');
    await asActor(page, LIDER);
    await page.addInitScript(() => window.localStorage.setItem('miTrabajoDocsCierreAbierto', 'abierto'));
    await page.goto('/mi-trabajo');
    await showAllPendingProjects(page);
    const list = page.getByRole('list', { name: `Documentos pendientes de ${projectBi.code}` });
    await expect(list).toBeVisible({ timeout: 60_000 });
    for (const name of ['Arquitectura', 'Acta de cierre', 'Manual técnico', biReq.name]) {
      await expect(list.getByText(name, { exact: false }).first()).toBeVisible();
    }
    await expect(list.getByText(idReq.name)).toHaveCount(0);
    await expect(page.getByRole('list', { name: `Documentos pendientes de ${other.code}` })).toHaveCount(0);
    await expect(page.getByRole('list', { name: `Documentos pendientes de ${projectId.code}` })).toHaveCount(0);

    await page.getByRole('link', { name: `Abrir cierre de ${projectBi.code}` }).click();
    await expect(page).toHaveURL(new RegExp(`/demanda/solicitudes/${projectBi.id}#cierre$`));

    // El jefe, que ve todos los procesos, sí ve el de Integraciones.
    const jefe = await page.context().newPage();
    await asActor(jefe, JEFE);
    await jefe.addInitScript(() => window.localStorage.setItem('miTrabajoDocsCierreAbierto', 'abierto'));
    await jefe.goto('/mi-trabajo');
    await showAllPendingProjects(jefe);
    await expect(jefe.getByRole('list', { name: `Documentos pendientes de ${other.code}` })).toBeVisible({
      timeout: 60_000,
    });
    await jefe.close();

    // Cuando el documento se aprueba deja de aparecer como pendiente para el líder.
    for (const item of (await closure(request, projectBi.id)).requirements) {
      await coverWithLink(request, projectBi, item, true);
    }
    const pendingAfter = await ok<{ projects: Array<{ requestCode: string }> }>(
      request,
      'get',
      '/closure/pending-documents',
      undefined,
      LIDER,
    );
    expect(pendingAfter.projects.map((p) => p.requestCode)).not.toContain(projectBi.code);
    await page.goto('/mi-trabajo');
    await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('list', { name: `Documentos pendientes de ${projectBi.code}` })).toHaveCount(0);
  });
});
