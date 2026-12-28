import { type APIRequestContext, expect, test } from '@playwright/test';
import { addDaysIso, mondayOfIso, weekLabelSpoken } from '../apps/web/src/lib/capacity-format';
import { createActiveAsset } from './helpers/activo-activo';

/**
 * BL-087, fase 1: caso de aceptación del criterio 5 (docs/design/capacidad-semanal-ui.md).
 *
 * Persona con horario de 42 h y 35 h planificadas en una semana futura (5 h lun,
 * 7 h mar, 12,5 h mié, 10,5 h jue). Con el jueves como medio día y el viernes como
 * festivo: 118 %, Sobrecarga, «35 h de 29,75 h» y 2 días sobre capacidad. Sin las
 * excepciones: 83 %, Normal, «35 h de 42 h».
 * La semana se calcula a partir de hoy (dos semanas después de la actual): la API
 * no planifica horas en semanas pasadas, así que una fecha fija caduca.
 * Las excepciones son globales: la prueba crea y elimina las suyas (motivo «E2E …»)
 * y exige una BD aislada, sin otras excepciones en esas fechas.
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const JEFE = 'jefe@demo.local';
const WEEK = addDaysIso(mondayOfIso(new Date().toISOString().slice(0, 10)), 14);
const day = (offset: number): string => addDaysIso(WEEK, offset);
const NEXT_WEEK = day(7);
const nextWeekSpoken = weekLabelSpoken(NEXT_WEEK);
const NEXT_WEEK_STATUS = `${nextWeekSpoken.charAt(0).toUpperCase()}${nextWeekSpoken.slice(1)}:`;
const ts = Date.now();
const person = { id: '', name: `E2E Aceptación capacidad ${ts}` };
let exceptionIds: string[] = [];

async function call<T = Record<string, unknown>>(
  api: APIRequestContext,
  method: 'get' | 'post' | 'patch' | 'put' | 'delete',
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

async function createExceptions(api: APIRequestContext): Promise<void> {
  const half = await call<{ id: string }>(api, 'post', '/capacity/exceptions', {
    dateFrom: day(3),
    dateTo: day(3),
    workPercent: 50,
    reason: 'E2E Nochebuena',
  });
  const holiday = await call<{ id: string }>(api, 'post', '/capacity/exceptions', {
    dateFrom: day(4),
    dateTo: day(4),
    workPercent: 0,
    reason: 'E2E Navidad',
  });
  exceptionIds = [half.id, holiday.id];
}

async function deleteExceptions(api: APIRequestContext): Promise<void> {
  for (const id of exceptionIds) {
    await call(api, 'delete', `/capacity/exceptions/${id}`);
  }
  exceptionIds = [];
}

test.describe.serial('Capacidad semanal: caso de aceptación del criterio 5', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test.beforeAll(async ({ request }) => {
    const processes = await call<Array<{ id: string; code: string }>>(request, 'get', '/processes');
    const fibiId = processes.find((p) => p.code === 'FIBI')!.id;
    const user = await call<{ id: string }>(request, 'post', '/users', {
      identifier: `e2e.aceptacion.capacidad.${ts}@demo.local`,
      name: person.name,
    });
    person.id = user.id;
    await call(request, 'post', '/grants', { userId: user.id, roleCode: 'INTEGRANTE', processId: fibiId });
    const days = [1, 2, 3, 4].map((weekday) => ({ weekday, start: '07:30', end: '17:00', breakMinutes: 60 }));
    days.push({ weekday: 5, start: '07:30', end: '16:30', breakMinutes: 60 });
    await call(request, 'put', `/capacity/schedules/${user.id}`, {
      effectiveFrom: '2026-01-05',
      useDefault: false,
      days,
    });

    const req = await call<{ id: string }>(request, 'post', '/requests', {
      title: `E2E aceptación capacidad ${ts}`,
      mainProcessId: fibiId,
    });
    await call(request, 'post', `/requests/${req.id}/triage`, {
      decision: 'CONTINUAR',
      mainProcessId: fibiId,
      participantProcessIds: [fibiId],
    });
    const asset = await createActiveAsset(request, { processId: fibiId, name: `E2E Activo aceptación ${ts}` });
    await call(request, 'post', `/requests/${req.id}/asset`, { assetId: asset.id });
    await call(request, 'post', `/requests/${req.id}/priority`, {
      impact: 3,
      alignment: 3,
      riskControl: 3,
      urgency: 3,
      scope: 3,
      dataAvailability: 3,
      feasibility: 3,
      reuse: 3,
    });
    await call(request, 'post', `/requests/${req.id}/approval`, { decision: 'APROBAR' });
    const plan = await call<{ id: string }>(request, 'post', `/requests/${req.id}/plan`, {});
    const phase = await call<{ id: string }>(request, 'post', `/plans/${plan.id}/phases`, {
      name: 'Fase aceptación',
      startDate: WEEK,
      endDate: day(10),
    });
    // Las horas estimadas son enteras: 12,5 h y 10,5 h salen de 25 h y 21 h con
    // avance del 50 % (planificado = horas estimadas × lo que falta de avance).
    const tasks: Array<{ date: string; hours: number; progress: number }> = [
      { date: day(0), hours: 5, progress: 0 },
      { date: day(1), hours: 7, progress: 0 },
      { date: day(2), hours: 25, progress: 50 },
      { date: day(3), hours: 21, progress: 50 },
    ];
    const created: Array<{ id: string; progress: number }> = [];
    for (const t of tasks) {
      const task = await call<{ id: string }>(request, 'post', `/phases/${phase.id}/tasks`, {
        title: `Tarea aceptación ${t.date} ${ts}`,
        responsibleUserId: user.id,
        startDate: t.date,
        endDate: t.date,
        estimateHours: t.hours,
      });
      created.push({ id: task.id, progress: t.progress });
    }
    await call(request, 'patch', `/requests/${req.id}/plan`, { commitmentDate: day(10) });
    await call(request, 'post', `/requests/${req.id}/plan/submit`, {});
    await call(request, 'post', `/requests/${req.id}/plan/authorize`, {});
    for (const t of created.filter((c) => c.progress > 0)) {
      await call(request, 'patch', `/tasks/${t.id}/status`, { status: 'EN_CURSO', progress: t.progress });
    }
    await createExceptions(request);
  });

  test.afterAll(async ({ request }) => {
    await deleteExceptions(request);
  });

  test('con festivo y medio día: 118 %, Sobrecarga, 35 h de 29,75 h, 2 días sobre capacidad', async ({ page }) => {
    await page.goto(`/activos/capacidad?semana=${WEEK}`);
    const cell = page.locator(`[data-cell="${person.id}|${WEEK}"]:visible`);
    await expect(cell).toBeVisible({ timeout: 20_000 });
    await expect(cell).toContainText('118');
    await expect(cell.getByText('Sobrecarga', { exact: true })).toBeVisible();
    await expect(cell).toContainText(/35\sh de 29,75\sh/);
    await expect(cell).toContainText('2 días sobre capacidad');
    const dir = process.env.E2E_CAPTURAS_DIR;
    if (dir) {
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.screenshot({ path: `${dir}/criterio5-con-excepciones-${scheme}-1280.png`, fullPage: true });
      }
      await page.emulateMedia({ colorScheme: 'light' });
    }
    await cell.click();
    const sheet = page.getByRole('dialog', { name: 'Detalle de la semana' });
    await expect(sheet.getByRole('heading', { name: 'Tareas de la semana (4)' })).toBeVisible({ timeout: 15_000 });
    await expect(sheet).toContainText('Medio día');
    await expect(sheet).toContainText('Festivo');
    await expect(sheet.getByText('Total de la semana').locator('..')).toContainText(/35\sh/);
    if (dir) await page.screenshot({ path: `${dir}/criterio5-detalle-con-excepciones-light-1280.png`, fullPage: true });
  });

  test('teclado de la matriz, navegación del panel y validaciones del horario', async ({ page }) => {
    await page.goto(`/activos/capacidad?semana=${WEEK}`);
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    const cell = page.locator(`[data-cell="${person.id}|${WEEK}"]:visible`);
    await expect(cell).toBeVisible({ timeout: 20_000 });

    // Criterio 20: una sola parada de tabulación; flechas, Inicio y Fin.
    const grid = page.getByRole('grid', { name: 'Capacidad semanal por persona' });
    await expect(grid.locator('[tabindex="0"]')).toHaveCount(1);
    await cell.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator(`[data-cell="${person.id}|${NEXT_WEEK}"]:visible`)).toBeFocused();
    await page.keyboard.press('Home');
    await expect(cell).toBeFocused();
    await expect(grid.locator('[tabindex="0"]')).toHaveCount(1);

    // Criterio 10: Intro abre; anterior y siguiente no cierran y el foco se queda; Esc devuelve el foco.
    await page.keyboard.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Detalle de la semana' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('heading', { name: 'Tareas de la semana (4)' })).toBeVisible({ timeout: 15_000 });
    const next = sheet.getByRole('button', { name: 'Semana siguiente' });
    await next.click();
    await expect(sheet.getByRole('status').filter({ hasText: NEXT_WEEK_STATUS })).toHaveCount(1);
    await expect(next).toBeFocused();
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Semana anterior' }).click();
    await expect(sheet.getByRole('heading', { name: 'Tareas de la semana (4)' })).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(cell).toBeFocused();

    // Criterio 15: mensajes junto al campo y foco al primer campo inválido.
    await cell.click();
    await sheet.getByRole('button', { name: `Editar horario de ${person.name}` }).click();
    const dialog = page.getByRole('dialog', { name: `Editar horario de ${person.name}` });
    await expect(dialog).toBeVisible();
    await dialog.locator('#horario-form-1-end').fill('07:30');
    await dialog.getByRole('button', { name: 'Guardar horario' }).click();
    await expect(dialog.getByText('La hora de salida debe ser posterior a la de entrada.')).toBeVisible();
    await expect(dialog.locator('#horario-form-1-end')).toBeFocused();
    await dialog.locator('#horario-form-1-end').fill('17:00');
    await dialog.locator('#horario-form-1-break').fill('570');
    await dialog.getByRole('button', { name: 'Guardar horario' }).click();
    await expect(dialog.getByText('El almuerzo debe ser menor que la jornada de 9,5 h.')).toBeVisible();
    await expect(dialog.locator('#horario-form-1-break')).toBeFocused();
    const dir = process.env.E2E_CAPTURAS_DIR;
    if (dir) await page.screenshot({ path: `${dir}/criterio15-validaciones-light-1280.png` });
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Descartar cambios' }).click();
    await expect(dialog).toBeHidden();
  });

  test('integrante: abre «Mi semana», sin matriz ni edición, con su descripción', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('actorId', 'integrante@demo.local'));
    await page.goto('/activos/capacidad');
    await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Tu horario frente a las tareas que te tocan esta semana.')).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Vistas de capacidad' });
    await expect(nav.getByRole('link')).toHaveText(['Mi semana', 'Mensual']);
    await expect(page.getByRole('grid')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Editar (mi )?horario/ })).toHaveCount(0);

    await page.goto('/activos/capacidad?vista=semanal');
    await expect(page).toHaveURL(/vista=mi-semana/);
    await expect(page.getByRole('heading', { name: 'Tu semana' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Tu horario frente a las tareas que te tocan esta semana.')).toBeVisible();
  });

  test('líder: Horarios en solo lectura para plantilla y festivos; el jefe sí los edita', async ({ page }) => {
    await page.goto('/activos/capacidad?vista=horarios');
    await expect(page.getByRole('button', { name: 'Nueva excepción' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Editar plantilla|Crear plantilla/ })).toBeVisible();

    await page.addInitScript(() => window.localStorage.setItem('actorId', 'lider@demo.local'));
    await page.goto('/activos/capacidad?vista=horarios');
    await expect(page.getByRole('heading', { name: 'Festivos y medios días' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Solo el jefe de área puede cambiar los festivos.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nueva excepción' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Editar plantilla|Crear plantilla/ })).toHaveCount(0);
  });

  test('sin excepciones: 83 %, Normal, 35 h de 42 h, 2 días sobre capacidad', async ({ page, request }) => {
    await deleteExceptions(request);
    await page.goto(`/activos/capacidad?semana=${WEEK}`);
    const cell = page.locator(`[data-cell="${person.id}|${WEEK}"]:visible`);
    await expect(cell).toBeVisible({ timeout: 20_000 });
    await expect(cell).toContainText('83');
    await expect(cell.getByText('Normal', { exact: true })).toBeVisible();
    await expect(cell).toContainText(/35\sh de 42\sh/);
    await expect(cell).toContainText('2 días sobre capacidad');
    const dir = process.env.E2E_CAPTURAS_DIR;
    if (dir) await page.screenshot({ path: `${dir}/criterio5-sin-excepciones-light-1280.png`, fullPage: true });
  });
});
