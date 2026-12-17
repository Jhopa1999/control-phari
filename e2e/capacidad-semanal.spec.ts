import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, type Page, expect, test } from '@playwright/test';
import { createActiveAsset } from './helpers/activo-activo';

/**
 * BL-087, fase 1: vista Semanal de /activos/capacidad.
 *
 * Crea por la API real (prefijo «E2E») una persona con horario propio de 42 h
 * (lunes a jueves 7:30 a 17:00 y viernes 7:30 a 16:30, con 60 min de almuerzo)
 * y una solicitud con plan autorizado que le carga 50 h en la semana del 14 al
 * 20 de enero de 2030: 50 / 42 = 119 %, Sobrecarga. No toca la plantilla por
 * defecto ni a los usuarios demo. Cada anchura (1280 y 375 px) abre la matriz,
 * el detalle de la celda, edita el horario (con una vigencia propia para no
 * chocar con la otra anchura) y comprueba que ?vista=mensual abre la vista
 * mensual. Con E2E_CAPTURAS_DIR guarda capturas en claro y oscuro.
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const JEFE = 'jefe@demo.local';
const WEEK = '2030-01-14';
const ts = Date.now();
// Las tarjetas móviles paginan a 25 personas (UI §10.2) y la BD de e2e acumula personas
// de corridas anteriores. «0» y el sufijo decreciente dejan a la persona de la corrida
// más reciente al principio del orden por nombre, en la primera página.
const person = { id: '', name: `E2E 0 Capacidad semanal ${9_999_999_999_999 - ts}` };

async function ok<T = Record<string, unknown>>(
  api: APIRequestContext,
  method: 'get' | 'post' | 'patch' | 'put',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const res = await api[method](`${API_URL}${path}`, {
    headers: { 'X-Actor-Id': JEFE },
    ...(body ? { data: body } : {}),
  });
  expect(res.ok(), `${method.toUpperCase()} ${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (res.status() === 204 ? {} : await res.json()) as T;
}

const SCHEDULE_42H = [1, 2, 3, 4].map((weekday) => ({
  weekday,
  start: '07:30',
  end: '17:00',
  breakMinutes: 60,
}));
SCHEDULE_42H.push({ weekday: 5, start: '07:30', end: '16:30', breakMinutes: 60 });

test.beforeAll(async ({ request }) => {
  const processes = await ok<Array<{ id: string; code: string }>>(request, 'get', '/processes');
  const fibi = processes.find((p) => p.code === 'FIBI');
  expect(fibi, 'el seed debe tener el proceso FIBI').toBeTruthy();
  const fibiId = fibi!.id;

  const user = await ok<{ id: string }>(request, 'post', '/users', {
    identifier: `e2e.capacidad.semanal.${ts}@demo.local`,
    name: person.name,
  });
  person.id = user.id;
  await ok(request, 'post', '/grants', { userId: user.id, roleCode: 'INTEGRANTE', processId: fibiId });
  // Vigente desde una fecha pasada: el diálogo precarga el horario que rige hoy
  // (GET /capacity/schedules no trae versiones futuras; punto abierto 13, diferido).
  await ok(request, 'put', `/capacity/schedules/${user.id}`, {
    effectiveFrom: '2026-01-05',
    useDefault: false,
    days: SCHEDULE_42H,
  });

  const req = await ok<{ id: string }>(request, 'post', '/requests', {
    title: `E2E capacidad semanal ${ts}`,
    mainProcessId: fibiId,
  });
  await ok(request, 'post', `/requests/${req.id}/triage`, {
    decision: 'CONTINUAR',
    mainProcessId: fibiId,
    participantProcessIds: [fibiId],
  });
  const asset = await createActiveAsset(request, {
    processId: fibiId,
    name: `E2E Activo capacidad semanal ${ts}`,
  });
  await ok(request, 'post', `/requests/${req.id}/asset`, { assetId: asset.id });
  await ok(request, 'post', `/requests/${req.id}/priority`, {
    impact: 3,
    alignment: 3,
    riskControl: 3,
    urgency: 3,
    scope: 3,
    dataAvailability: 3,
    feasibility: 3,
    reuse: 3,
  });
  await ok(request, 'post', `/requests/${req.id}/approval`, { decision: 'APROBAR' });
  const plan = await ok<{ id: string }>(request, 'post', `/requests/${req.id}/plan`, {});
  const phase = await ok<{ id: string }>(request, 'post', `/plans/${plan.id}/phases`, {
    name: 'Fase capacidad semanal',
    startDate: '2030-01-01',
    endDate: '2030-01-31',
  });
  await ok(request, 'post', `/phases/${phase.id}/tasks`, {
    title: `Tarea semanal ${ts}`,
    responsibleUserId: user.id,
    startDate: '2030-01-14',
    endDate: '2030-01-18',
    estimateHours: 50,
  });
  await ok(request, 'patch', `/requests/${req.id}/plan`, { commitmentDate: '2030-01-31' });
  await ok(request, 'post', `/requests/${req.id}/plan/submit`, {});
  await ok(request, 'post', `/requests/${req.id}/plan/authorize`, {});

  // La API ya calcula la celda: 50 h de 42 h, Sobrecarga.
  const weekly = await ok<{
    personas: Array<{ userId: string; celdas: Array<{ planificado: number; capacidad: number; estado: string }> }>;
  }>(request, 'get', `/capacity/weekly?weekStart=${WEEK}&weeks=1&userId=${user.id}`);
  expect(weekly.personas[0].celdas[0]).toMatchObject({ planificado: 50, capacidad: 42, estado: 'SOBRECARGA' });
});

async function axeClean(page: Page): Promise<void> {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const results = await new AxeBuilder({ page }).disableRules(['label-content-name-mismatch']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, `${scheme}: ${JSON.stringify(serious.map((v) => v.id))}`).toEqual([]);
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

async function capture(page: Page, name: string, width: number): Promise<void> {
  const dir = process.env.E2E_CAPTURAS_DIR;
  if (!dir) return;
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: `${dir}/${name}-${scheme}-${width}.png`, fullPage: true });
    // En móvil la página completa es demasiado alta para revisarla: también el viewport.
    if (width < 768) await page.screenshot({ path: `${dir}/${name}-${scheme}-${width}-viewport.png` });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

const VIEWPORTS = [
  { width: 1280, height: 800, effectiveFrom: '2030-01-21' },
  { width: 375, height: 812, effectiveFrom: '2030-01-28' },
] as const;

for (const viewport of VIEWPORTS) {
  test.describe.serial(`Capacidad semanal a ${viewport.width} px`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('matriz, detalle de la celda y edición del horario', async ({ page }) => {
      // Tres pasadas de axe en dos temas y, con E2E_CAPTURAS_DIR, capturas de página
      // completa (a 375 px pasan de 13 000 px de alto) superan el tope de 30 s.
      test.setTimeout(90_000);
      await page.goto(`/activos/capacidad?semana=${WEEK}`);
      // El indicador de Next en modo dev (nextjs-portal, abajo a la izquierda) tapa el pie
      // del diálogo a pantalla completa en 375 px; no existe en el build de producción.
      await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
      await expect(page.getByRole('heading', { level: 1, name: 'Capacidad' })).toBeVisible();
      const nav = page.getByRole('navigation', { name: 'Vistas de capacidad' });
      await expect(nav.getByRole('link', { name: 'Semanal' })).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('heading', { name: 'Matriz de capacidad semanal' })).toBeVisible();

      const cell = page.locator(`[data-cell="${person.id}|${WEEK}"]:visible`);
      await expect(cell).toBeVisible({ timeout: 20_000 });
      await expect(cell).toContainText('119');
      await expect(cell.getByText('Sobrecarga', { exact: true })).toBeVisible();
      await expect(cell).toContainText(/50\sh de 42\sh/);
      if (viewport.width >= 768) {
        await expect(page.getByRole('grid', { name: 'Capacidad semanal por persona' })).toBeVisible();
      } else {
        await expect(page.getByRole('list', { name: 'Capacidad semanal por persona' })).toBeVisible();
        const scroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(scroll).toBeLessThanOrEqual(1);
      }
      await axeClean(page);
      await cell.scrollIntoViewIfNeeded();
      await capture(page, 'capacidad-semanal', viewport.width);

      // Detalle de la celda: la suma de las tareas es el planificado de la celda.
      await cell.click();
      const sheet = page.getByRole('dialog', { name: 'Detalle de la semana' });
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText(person.name);
      await expect(sheet.getByRole('heading', { name: 'Días de la semana' })).toBeVisible();
      await expect(sheet.getByRole('heading', { name: 'Tareas de la semana (1)' })).toBeVisible({ timeout: 15_000 });
      await expect(sheet.getByText(`Tarea semanal ${ts}`)).toBeVisible();
      const total = sheet.getByText('Total de la semana').locator('..');
      await expect(total).toContainText(/50\sh/);
      await expect(sheet.getByText('Es igual al planificado de la celda.')).toBeVisible();
      await axeClean(page);
      await capture(page, 'capacidad-semanal-detalle', viewport.width);

      // Editar el horario desde el panel.
      await sheet.getByRole('button', { name: `Editar horario de ${person.name}` }).click();
      const dialog = page.getByRole('dialog', { name: `Editar horario de ${person.name}` });
      await expect(dialog).toBeVisible();
      const totalStatus = dialog.getByRole('status').filter({ hasText: 'Total semanal' });
      await expect(totalStatus).toHaveText('Total semanal: 42 h');
      await dialog.locator('#horario-form-desde').fill(viewport.effectiveFrom);
      await dialog.locator('#horario-form-5-end').fill('16:00');
      await expect(totalStatus).toHaveText('Total semanal: 41,5 h');
      await axeClean(page);
      await capture(page, 'capacidad-semanal-horario', viewport.width);
      await dialog.getByRole('button', { name: 'Guardar horario' }).click();
      await expect(page.getByText(`Horario de ${person.name} guardado.`, { exact: false })).toBeVisible();
      await expect(dialog).toBeHidden();
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
    });

    test('Mi semana y Horarios cargan para el jefe', async ({ page }) => {
      await page.goto('/activos/capacidad?vista=mi-semana');
      await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Días de la semana' })).toBeVisible({ timeout: 15_000 });
      await axeClean(page);
      await capture(page, 'capacidad-mi-semana', viewport.width);

      await page.goto('/activos/capacidad?vista=horarios');
      await expect(page.getByRole('heading', { name: /Horarios del equipo/ })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Festivos y medios días' })).toBeVisible();
      // La lista pagina a 25 filas y E2E_CATALOG acumula personas de otras corridas:
      // la persona de la prueba puede quedar en otra página. Basta con que la lista cargue.
      await expect(page.getByRole('heading', { name: /Horarios del equipo \(\d+\)/ })).toBeVisible({ timeout: 15_000 });
      await expect(
        page.getByRole('button', { name: /^Editar horario de / }).locator('visible=true').first(),
      ).toBeVisible();
      await axeClean(page);
      await capture(page, 'capacidad-horarios', viewport.width);
    });

    test('?vista=mensual abre la vista mensual', async ({ page }) => {
      await page.goto('/activos/capacidad?vista=mensual');
      await expect(page.getByRole('heading', { level: 1, name: 'Capacidad' })).toBeVisible();
      await expect(page.getByText('Disponibilidad y carga del equipo por mes, dentro de tu alcance.')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Resumen de carga' })).toBeVisible();
      const nav = page.getByRole('navigation', { name: 'Vistas de capacidad' });
      await expect(nav.getByRole('link', { name: 'Mensual' })).toHaveAttribute('aria-current', 'page');
    });
  });
}
