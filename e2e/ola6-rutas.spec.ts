import { expect, test, type BrowserContext } from '@playwright/test';

/**
 * BL-102, ola 6, PR a (rutas y configuración, D-04).
 *
 * - Las rutas duplicadas se conservan: no se eliminan ni se redirigen.
 * - `/seguimiento/proyectos` abre para el jefe sin redirigir.
 * - H-046: el administrador ve `/administracion/ia` cargada y sin aviso de «No tienes acceso»;
 *   el jefe sí ve el aviso (la API le responde 403).
 *
 * La solicitud la crea la propia prueba con el prefijo «E2E ola6».
 */
const WEB_ORIGIN = process.env.E2E_WEB_URL ?? 'http://localhost:3000';
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const HEADERS = { 'X-Actor-Id': 'jefe@demo.local' } as const;
const NO_ACCESS = /No tienes acceso/;

async function actAs(context: BrowserContext, identifier: string): Promise<void> {
  await context.addInitScript(
    ([origin, id]) => {
      if (window.location.origin === origin) {
        window.localStorage.setItem('actorId', id);
      }
    },
    [WEB_ORIGIN, identifier],
  );
}

test.describe('Rutas duplicadas: se conservan sin redirigir', () => {
  test('/catalogs y /administracion/maestras abren la misma pantalla', async ({ page }) => {
    for (const path of ['/catalogs', '/administracion/maestras']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Maestras', level: 1 })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
    }
  });

  test('/seguimiento/proyectos abre para el jefe sin redirigir', async ({ page }) => {
    await page.goto('/seguimiento/proyectos');
    await expect(page.getByRole('heading', { name: 'Proyectos', level: 1 })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/seguimiento/proyectos');
  });

  test('la ficha abre por la ruta canónica y por la del Portafolio', async ({ page, request }) => {
    const title = `E2E ola6 rutas ${Date.now()}`;
    const processes = await request.get(`${API_URL}/processes`, { headers: HEADERS });
    expect(processes.ok()).toBeTruthy();
    const mainProcessId = ((await processes.json()) as Array<{ id: string }>)[0].id;
    const created = await request.post(`${API_URL}/requests`, {
      headers: HEADERS,
      data: { title, mainProcessId },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    const { id } = (await created.json()) as { id: string };

    for (const path of [`/demanda/solicitudes/${id}`, `/seguimiento/portafolio/${id}`]) {
      await page.goto(path);
      await expect(page.getByText(title).first()).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
    }
  });
});

test.describe('Agentes de IA (H-046)', () => {
  test('el administrador ve la pantalla cargada y ningún aviso de acceso', async ({
    page,
    context,
  }) => {
    await actAs(context, 'admin@demo.local');
    await page.goto('/administracion/ia');
    await expect(page.getByRole('heading', { name: 'Agentes de IA', level: 1 })).toBeVisible();
    await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
    await expect(page.locator('main').getByText(NO_ACCESS)).toHaveCount(0);
  });

  test('el jefe sigue viendo el aviso de acceso', async ({ page }) => {
    await page.goto('/administracion/ia');
    await expect(page.locator('main').getByText(NO_ACCESS)).toBeVisible();
  });
});
