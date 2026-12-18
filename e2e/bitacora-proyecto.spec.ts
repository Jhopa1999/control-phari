import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, test } from '@playwright/test';

/**
 * Bitácora del proyecto (BL-095, diseño §9 y §10): escribir y editar una nota,
 * citar una tarea y verla en su bitácora, bloquear una tarea, agregar notas de
 * seguimiento y desbloquear con nota de cierre; axe en cada vista. Se ejecuta a
 * 1280 px y a 375 px, cada una con su propia solicitud para no compartir datos.
 *
 * El seed no crea solicitudes ni planes: cada bloque arma su prerrequisito por la
 * API real (misma cadena que plan-inline-status.spec.ts). El actor es el del
 * global-setup (jefe@demo.local, JEFE_AREA).
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const HEADERS = { 'X-Actor-Id': 'jefe@demo.local' } as const;

interface Fixture {
  requestId: string;
  requestCode: string;
  taskId: string;
  taskCode: string;
  taskTitle: string;
}

async function call<T>(
  api: APIRequestContext,
  method: 'get' | 'post' | 'patch',
  path: string,
  data?: Record<string, unknown>,
): Promise<T> {
  const res = await api[method](`${API_URL}${path}`, { headers: HEADERS, ...(data ? { data } : {}) });
  expect(res.ok(), `${method.toUpperCase()} ${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as T;
}

/** Solicitud en EN_PLANIFICACION con un plan, una fase y una tarea POR_HACER. */
async function createFixture(api: APIRequestContext, label: string): Promise<Fixture> {
  const ts = Date.now();
  const processes = await call<Array<{ id: string }>>(api, 'get', '/processes');
  const mainProcessId = processes[0].id;
  const req = await call<{ id: string; code: string }>(api, 'post', '/requests', {
    title: `E2E bitácora ${label} ${ts}`,
    mainProcessId,
  });
  await call(api, 'post', `/requests/${req.id}/triage`, { decision: 'CONTINUAR' });
  const asset = await call<{ id: string }>(api, 'post', '/assets', {
    processId: mainProcessId,
    name: `Activo E2E bitácora ${ts}`,
  });
  await call(api, 'post', `/assets/${asset.id}/status`, { targetStatus: 'ACTIVO' });
  await call(api, 'post', `/requests/${req.id}/asset`, { assetId: asset.id });
  await call(api, 'post', `/requests/${req.id}/priority`, {
    impact: 3,
    alignment: 3,
    riskControl: 3,
    urgency: 3,
    scope: 3,
    dataAvailability: 3,
    feasibility: 3,
    reuse: 3,
  });
  await call(api, 'post', `/requests/${req.id}/approval`, { decision: 'APROBAR' });
  const plan = await call<{ id: string }>(api, 'post', `/requests/${req.id}/plan`, {});
  const phase = await call<{ id: string }>(api, 'post', `/plans/${plan.id}/phases`, { name: 'Fase E2E' });
  const taskTitle = `Tarea bitácora ${label} ${ts}`;
  const task = await call<{ id: string; code: string }>(api, 'post', `/phases/${phase.id}/tasks`, {
    title: taskTitle,
  });
  return { requestId: req.id, requestCode: req.code, taskId: task.id, taskCode: task.code, taskTitle };
}

/** Violaciones serias o críticas de la vista actual (WCAG A y AA). */
async function seriousViolations(page: Page, scope?: string): Promise<string[]> {
  const builder = new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  const results = await (scope ? builder.include(scope) : builder).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.length} nodo(s)`);
}

async function publish(page: Page, text: string): Promise<void> {
  await page.getByRole('combobox', { name: 'Nota', exact: true }).fill(text);
  const [response] = await Promise.all([
    page.waitForResponse((r) => /\/notes$/.test(r.url()) && r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Publicar nota' }).click(),
  ]);
  expect(response.status()).toBe(201);
}

for (const viewport of [
  { name: '1280 px', width: 1280, height: 900 },
  { name: '375 px', width: 375, height: 800 },
]) {
  test.describe(`Bitácora del proyecto a ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });
    let fx: Fixture;

    test.beforeAll(async ({ request }) => {
      fx = await createFixture(request, String(viewport.width));
    });

    test('escribe y edita una nota, cita una tarea y la ve en su bitácora; el texto HTML se muestra literal', async ({
      page,
    }) => {
      await page.goto(`/demanda/solicitudes/${fx.requestId}?tab=bitacora`);
      await expect(page.getByRole('heading', { name: 'Nueva nota en', exact: false })).toBeVisible();

      // Nota de la solicitud que cita la tarea por su ID visible, con HTML que debe verse literal.
      const note = `Decisión del comité sobre ${fx.taskCode}: <script>alert(1)</script>`;
      await publish(page, note);
      await expect(page.getByText(note, { exact: false })).toBeVisible();
      await expect(page.locator('script', { hasText: 'alert(1)' })).toHaveCount(0);

      // Edición dentro de la ventana: el autor ve «editada» y las versiones.
      await page.getByRole('button', { name: 'Acciones de la nota' }).first().click();
      await page.getByRole('menuitem', { name: 'Editar' }).click();
      const editor = page.getByRole('combobox', { name: 'Texto de la nota' });
      await editor.fill(`Decisión corregida sobre ${fx.taskCode}`);
      const [edit] = await Promise.all([
        page.waitForResponse((r) => /\/project-notes\/[^/]+$/.test(r.url()) && r.request().method() === 'PATCH'),
        page.getByRole('button', { name: 'Guardar cambios' }).click(),
      ]);
      expect(edit.status()).toBe(200);
      await expect(page.getByText(`Decisión corregida sobre ${fx.taskCode}`)).toBeVisible();
      await page.getByRole('button', { name: 'Nota editada, ver versiones' }).first().click();
      await expect(page.getByRole('dialog').getByText(/Decisión del comité/)).toBeVisible();
      await page.keyboard.press('Escape');

      // La bitácora de la tarea muestra la nota como «Mencionada desde…».
      await page.goto(`/seguimiento/tareas?taskId=${fx.taskId}&tab=bitacora`);
      await expect(page.getByText('Mencionada desde')).toBeVisible();
      await expect(page.getByText(`Decisión corregida sobre ${fx.taskCode}`)).toBeVisible();

      // Una nota propia de la tarea aparece también en la línea de tiempo de la solicitud.
      const own = `Seguimiento propio de la tarea ${Date.now()}`;
      await publish(page, own);
      await expect(page.getByText(own)).toBeVisible();
      await page.goto(`/demanda/solicitudes/${fx.requestId}?tab=bitacora`);
      await expect(page.getByText(own)).toBeVisible();
      await expect(page.getByText('En la tarea').first()).toBeVisible();
    });

    test('bloquea una tarea, agrega notas de seguimiento y desbloquea con nota de cierre', async ({ page }) => {
      const reason = `Falta el acceso al servidor ${Date.now()}`;

      if (viewport.width >= 640) {
        // Bloqueo desde el listado del plan (diálogo de motivo existente).
        await page.goto(`/seguimiento/plan?requestId=${encodeURIComponent(fx.requestId)}`);
        const row = page.getByRole('row', { name: new RegExp(fx.taskTitle) });
        await expect(row).toBeVisible();
        await row.getByRole('button', { name: new RegExp(`Cambiar estado de .*${fx.taskTitle}`) }).click();
        await page.getByRole('menuitem', { name: 'Bloqueada' }).click();
        const dialog = page.getByRole('dialog', { name: 'Marcar como bloqueada' });
        await dialog.getByLabel('Motivo del bloqueo (obligatorio)').fill(reason);
        const [blocked] = await Promise.all([
          page.waitForResponse((r) => /\/tasks\/[^/]+\/status$/.test(r.url()) && r.request().method() === 'PATCH'),
          dialog.getByRole('button', { name: 'Marcar como bloqueada' }).click(),
        ]);
        expect(blocked.status()).toBe(200);
      } else {
        // En móvil el listado del plan son tarjetas: el bloqueo va por la API (la UI se cubre a 1280 px).
        await call(page.request, 'patch', `/tasks/${fx.taskId}/status`, { status: 'BLOQUEADA', blockedReason: reason });
      }

      // La restricción queda abierta en la solicitud y en la tarea, con el motivo.
      await page.goto(`/demanda/solicitudes/${fx.requestId}?tab=bitacora`);
      const open = page.getByRole('article').filter({ hasText: 'Restricción abierta' });
      await expect(open.first()).toBeVisible({ timeout: 15_000 });
      await expect(open.first().getByText(reason)).toBeVisible();

      // Nota de seguimiento desde la tarea.
      await page.goto(`/seguimiento/tareas?taskId=${fx.taskId}&tab=bitacora`);
      await expect(page.getByRole('article').filter({ hasText: 'Restricción abierta' })).toBeVisible();
      const follow = `Se pidió el acceso a TI ${Date.now()}`;
      await publish(page, follow);
      await expect(page.getByText(follow)).toBeVisible();
      await expect(page.getByText('1 nota de seguimiento').or(page.getByText(/1 nota de seguimiento/)).first()).toBeVisible();
      // La cabecera de la tarea (control de avance) es anterior a la bitácora: se revisa el panel de la pestaña.
      expect(await seriousViolations(page, '[role="tabpanel"][data-state="active"]')).toEqual([]);

      // Desbloqueo con nota de cierre desde Resumen.
      await page.getByRole('tab', { name: /^Resumen/ }).click();
      await page.getByRole('combobox', { name: /Siguiente paso/ }).click();
      await page.getByRole('option', { name: 'Retomar' }).click();
      const closing = `Llegó el acceso ${Date.now()}`;
      await page.getByLabel('Nota de cierre (opcional)').fill(closing);
      const [unblocked] = await Promise.all([
        page.waitForResponse((r) => /\/tasks\/[^/]+\/status$/.test(r.url()) && r.request().method() === 'PATCH'),
        page.getByRole('button', { name: 'Retomar' }).click(),
      ]);
      expect(unblocked.status()).toBe(200);
      expect(unblocked.request().postDataJSON()).toMatchObject({ status: 'EN_CURSO', closingNote: closing });

      // El periodo queda cerrado con su nota de cierre, y no hay restricción abierta.
      await page.goto(`/demanda/solicitudes/${fx.requestId}?tab=bitacora`);
      await expect(page.getByRole('article').filter({ hasText: 'Restricción abierta' })).toHaveCount(0);
      await page.getByText(/^Restricciones cerradas \(1\)/).click();
      await page.locator('details ul summary').first().click();
      await expect(page.getByText(closing).first()).toBeVisible();
      await expect(page.getByText(reason).first()).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);

      // Un segundo bloqueo abre un periodo nuevo y conserva el primero (API).
      await call(page.request, 'patch', `/tasks/${fx.taskId}/status`, {
        status: 'BLOQUEADA',
        blockedReason: 'Segundo bloqueo',
      });
      const periods = await call<{ items: Array<{ open: boolean }> }>(
        page.request,
        'get',
        `/requests/${fx.requestId}/restrictions?scope=project%2Btasks`,
      );
      expect(periods.items.filter((p) => p.open)).toHaveLength(1);
      expect(periods.items.filter((p) => !p.open)).toHaveLength(1);
    });

    test('la solicitud sin restricciones y con notas no tiene violaciones serias de accesibilidad', async ({
      page,
    }) => {
      await page.goto(`/demanda/solicitudes/${fx.requestId}?tab=bitacora`);
      await expect(page.getByRole('combobox', { name: 'Nota', exact: true })).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
    test('tema oscuro: una nota y una restricción abierta no tienen violaciones serias de accesibilidad', async ({
      page,
    }) => {
      await page.addInitScript(() => window.localStorage.setItem('theme', 'dark'));
      const dark = await createFixture(page.request, `${viewport.width}-oscuro`);
      await call(page.request, 'patch', `/tasks/${dark.taskId}/status`, {
        status: 'BLOQUEADA',
        blockedReason: `Espera de aprobación ${Date.now()}`,
      });

      await page.goto(`/demanda/solicitudes/${dark.requestId}?tab=bitacora`);
      await publish(page, `Nota en tema oscuro sobre ${dark.taskCode}`);
      await expect(page.getByText(`Nota en tema oscuro sobre ${dark.taskCode}`)).toBeVisible();
      await expect(page.getByRole('article').filter({ hasText: 'Restricción abierta' }).first()).toBeVisible({
        timeout: 15_000,
      });
      expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);
      expect(await seriousViolations(page)).toEqual([]);

      await page.goto(`/seguimiento/tareas?taskId=${dark.taskId}&tab=bitacora`);
      await expect(page.getByRole('article').filter({ hasText: 'Restricción abierta' })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);
      expect(await seriousViolations(page, '[role="tabpanel"][data-state="active"]')).toEqual([]);
    });
  });
}
