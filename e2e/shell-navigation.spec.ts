import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { paginationHeaders, serveRequestList } from './helpers/server-list-mock';
// Solo tipo: lib/api-client.ts lanza al evaluarse sin NEXT_PUBLIC_API_BASE_URL.
// lib/requests.ts importa Request pero no lo reexporta.
import type { Request } from '../apps/web/src/lib/api-client';

/**
 * Shell y navegación (design §8 y §20, «e2e/shell-navigation.spec.ts»):
 * grupos del menú y página activa, filtrado por permisos, cajón móvil, riel,
 * skip link, ruta inexistente y (paso 8) conteo, paginación, sin resultados y
 * orden del listado de Solicitudes. Ninguna URL cambia con el rediseño.
 *
 * Solo depende del seed (actores y permisos), como el resto de la suite: usa
 * el storageState del jefe y, para otros actores o la preferencia del riel,
 * addInitScript con el mismo patrón que responsible-selector.spec.ts. No crea
 * ni modifica datos.
 */

// Origen de la web: WEB_ORIGIN o, si falta, E2E_WEB_URL (el mismo de
// playwright.config.ts). Sin variables vale lo mismo que en la CI.
const WEB_ORIGIN =
  process.env.WEB_ORIGIN ?? process.env.E2E_WEB_URL ?? 'http://localhost:3000';
// Integrante BI (seed): sin triage, priorización, aprobaciones, plan,
// indicadores, equipo ni maestras (MODULE_MATRIX).
const INTEGRANTE_IDENTIFIER = 'integrante@demo.local';

/** Títulos de los grupos de la app Demanda, en orden (el primero no tiene título). */
const APP_GROUP_LABELS = ['Demanda', 'Ejecución', 'Seguimiento', 'Activos y conocimiento'];
/** Grupos transversales, dentro de la sección «Workspace» (plegada por defecto). */
const WORKSPACE_GROUP_LABELS = ['Gobierno', 'Administración'];

/** Escribe claves de localStorage antes de cada carga, solo en el origen de la web. */
async function seedLocalStorage(
  context: BrowserContext,
  entries: Record<string, string>,
): Promise<void> {
  await context.addInitScript(
    ([origin, values]) => {
      if (window.location.origin === origin) {
        for (const [key, value] of Object.entries(values)) {
          window.localStorage.setItem(key, value);
        }
      }
    },
    [WEB_ORIGIN, entries] as const,
  );
}

const mainNav = (page: Page) =>
  page.getByRole('navigation', { name: 'Navegación principal', exact: true });

test.describe('escritorio 1440×900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('el menú agrupa la navegación por flujo y marca la página actual', async ({
    page,
  }) => {
    await page.goto('/inicio');
    const menu = mainNav(page);

    // Un grupo de entrada sin título y los 4 grupos de la app Demanda, en orden.
    // Desde /inicio (grupo de entrada, sin título) todos los grupos con título y
    // la sección «Workspace» llegan plegados: se despliegan para comprobar el
    // orden completo.
    const lists = menu.getByRole('list');
    await expect(lists).toHaveCount(1);
    for (const label of APP_GROUP_LABELS) {
      const group = menu.getByRole('button', { name: label, exact: true });
      await expect(group).toHaveAttribute('aria-expanded', 'false');
      await group.click();
      await expect(group).toHaveAttribute('aria-expanded', 'true');
    }
    await expect(lists).toHaveCount(APP_GROUP_LABELS.length + 1);
    await expect(lists.first().getByRole('link')).toHaveText([
      'Panel del área',
      'Mi trabajo',
      'Actividades recurrentes',
    ]);
    for (const [index, label] of APP_GROUP_LABELS.entries()) {
      await expect(lists.nth(index + 1)).toHaveAccessibleName(label);
    }
    const workspace = menu.getByRole('button', { name: 'Workspace', exact: true });
    await expect(workspace).toHaveAttribute('aria-expanded', 'false');
    await workspace.click();
    await expect(workspace).toHaveAttribute('aria-expanded', 'true');
    await expect(lists).toHaveCount(APP_GROUP_LABELS.length + WORKSPACE_GROUP_LABELS.length + 1);
    for (const [index, label] of WORKSPACE_GROUP_LABELS.entries()) {
      await expect(lists.nth(APP_GROUP_LABELS.length + 1 + index)).toHaveAccessibleName(label);
    }    // El menú no usa encabezados.
    await expect(menu.getByRole('heading')).toHaveCount(0);

    const solicitudes = menu.getByRole('link', { name: 'Solicitudes', exact: true });
    await solicitudes.click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Solicitudes', exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL('/demanda/solicitudes');
    await expect(solicitudes).toHaveAttribute('aria-current', 'page');
    await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test('solo el grupo de la ruta activa llega abierto; lo que el usuario despliega se recuerda y navegar no escribe en localStorage', async ({
    page,
  }) => {
    await page.goto('/demanda/solicitudes');
    const menu = mainNav(page);
    const group = (name: string) => menu.getByRole('button', { name, exact: true });
    const triage = menu.getByRole('link', { name: 'Triage', exact: true });
    const planificacion = menu.getByRole('link', { name: 'Planificación', exact: true });

    // Sin preferencias: el grupo activo abierto y el resto plegado.
    await expect(group('Demanda')).toHaveAttribute('aria-expanded', 'true');
    await expect(triage).toBeVisible();
    for (const label of ['Ejecución', 'Seguimiento', 'Activos y conocimiento', 'Workspace']) {
      await expect(group(label)).toHaveAttribute('aria-expanded', 'false');
    }
    // La apertura por llegada no se guarda.
    const navKeys = () =>
      page.evaluate(() => Object.keys(window.localStorage).filter((key) => key.startsWith('nav')));
    expect(await navKeys()).toEqual([]);

    // Cambiar de ruta (Demanda → Administración → Demanda) tampoco escribe.
    await menu.getByRole('link', { name: 'Solicitudes', exact: true }).click();
    await page.goto('/administracion/maestras');
    await expect(group('Workspace')).toHaveAttribute('aria-expanded', 'true');
    await expect(group('Demanda')).toHaveAttribute('aria-expanded', 'false');
    await page.goto('/demanda/solicitudes');
    await expect(group('Demanda')).toHaveAttribute('aria-expanded', 'true');
    await expect(group('Workspace')).toHaveAttribute('aria-expanded', 'false');
    expect(await navKeys()).toEqual([]);

    // Un despliegue manual se recuerda al recargar; el pliegue manual también.
    await group('Ejecución').click();
    await expect(planificacion).toBeVisible();
    expect(await navKeys()).toEqual(['navOpenGroups']);
    await page.reload();
    await expect(group('Ejecución')).toHaveAttribute('aria-expanded', 'true');
    await expect(planificacion).toBeVisible();
    await group('Ejecución').click();
    await expect(planificacion).toBeHidden();
    await page.reload();
    await expect(group('Ejecución')).toHaveAttribute('aria-expanded', 'false');

    // Plegar a mano el grupo activo se respeta mientras no se cambie de ruta.
    await group('Demanda').click();
    await expect(triage).toBeHidden();
    await expect(group('Demanda')).toHaveAttribute('aria-expanded', 'false');
  });

  test('1440×900 con la BD limpia: el menú no se desplaza ni en rutas de Gobierno y Administración', async ({
    page,
  }) => {
    for (const ruta of ['/demanda/solicitudes', '/gobierno/auditoria', '/administracion/maestras']) {
      await page.goto(ruta);
      const menu = mainNav(page);
      await expect(menu.getByRole('link').first()).toBeVisible();
      const medida = await menu.evaluate((nav) => ({
        scroll: nav.scrollHeight,
        client: nav.clientHeight,
      }));
      expect(medida.scroll, ruta).toBeLessThanOrEqual(medida.client);
    }
    // El último ítem del menú queda dentro del viewport.
    await expect(mainNav(page).getByRole('link').last()).toBeInViewport();
  });
  test('el integrante solo ve los módulos que tiene habilitados', async ({
    page,
    context,
  }) => {
    await seedLocalStorage(context, { actorId: INTEGRANTE_IDENTIFIER });
    await page.goto('/inicio');
    const menu = mainNav(page);
    // Los grupos llegan plegados: se abren todos para que la comprobación sea real.
    await expect(menu.getByRole('link', { name: 'Panel del área', exact: true })).toBeVisible();
    const plegados = menu.locator('button[aria-expanded="false"]');
    while ((await plegados.count()) > 0) await plegados.first().click();

    for (const label of ['Panel del área', 'Mi trabajo', 'Solicitudes', 'Capacidad']) {
      await expect(menu.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    for (const label of [
      'Triage',
      'Priorización',
      'Aprobaciones',
      'Planificación',
      'Indicadores',
      'Equipo y permisos',
      'Maestras',
    ]) {
      await expect(menu.getByRole('link', { name: label, exact: true })).toHaveCount(0);
    }
  });

  test('Novedades se retiró: no está en el menú y su ruta antigua lleva a la Bitácora', async ({ page }) => {
    await page.goto('/seguimiento/novedades');
    await expect(page).toHaveURL(/\/seguimiento\/bitacora$/);
    await expect(mainNav(page).getByRole('link', { name: 'Novedades', exact: true })).toHaveCount(0);
  });

  test('Tareas marca «Mi trabajo» y /catalogs marca «Maestras»', async ({ page }) => {
    const menu = mainNav(page);

    await page.goto('/seguimiento/tareas');
    await expect(
      menu.getByRole('link', { name: 'Mi trabajo', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);

    await page.goto('/catalogs');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Maestras', exact: true }),
    ).toBeVisible();
    await expect(
      menu.getByRole('link', { name: 'Maestras', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);
  });
});

test.describe('workspace y aplicaciones 1440×900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('el selector de aplicaciones se maneja con teclado y lleva al inicio del workspace', async ({
    page,
  }) => {
    await page.goto('/inicio');
    const aside = page.getByRole('complementary', { name: 'Menú lateral' });
    const trigger = page.getByRole('button', { name: 'Aplicaciones', exact: true });
    await expect(trigger).toBeVisible();
    // El menú lateral ya no lleva selector de aplicaciones ni buscador.
    await expect(aside.getByRole('button', { name: 'Aplicaciones', exact: true })).toHaveCount(0);
    await expect(aside.getByRole('button', { name: /Buscar/ })).toHaveCount(0);

    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    // Con una sola app el selector sigue activo: app actual y acceso al launcher.
    await expect(menu.getByRole('menuitem', { name: /^Demanda\s*, aplicación actual$/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await trigger.click();
    await page.getByRole('menuitem', { name: 'Inicio del workspace' }).click();
    await expect(page).toHaveURL('/aplicaciones');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    // Dos apps (Demanda y Chat): una tarjeta por app, con un enlace a su inicio.
    const apps = page.getByRole('list', { name: 'Aplicaciones disponibles' });
    await expect(apps.getByRole('link')).toHaveCount(2);
    await apps.getByRole('link', { name: 'Demanda' }).click();
    await expect(page).toHaveURL('/inicio');
  });

  test('la sección Workspace se despliega sola en una pantalla transversal y las migas lo reflejan', async ({
    page,
  }) => {
    await page.goto('/gobierno/auditoria');
    const menu = mainNav(page);
    await expect(menu.getByRole('button', { name: 'Workspace', exact: true })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(menu.getByRole('link', { name: 'Auditoría', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const crumbs = page.getByRole('navigation', { name: 'Ubicación en el workspace' });
    await expect(crumbs).toContainText('Workspace');
    await expect(crumbs).toContainText('Gobierno');

    await page.goto('/demanda/solicitudes');
    await expect(
      page.getByRole('navigation', { name: 'Ubicación en el workspace' }),
    ).toContainText('Demanda');
  });
});

test.describe('migas del workspace (H-007) 1440×900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  /** Ruta → tramo esperado tras «Workspace» (null = solo «Workspace») y si es enlace. */
  type Esperado = { ruta: string; tramo: string | null; enlace?: boolean };

  async function comprobar(page: Page, casos: Esperado[]): Promise<void> {
    for (const caso of casos) {
      await page.goto(caso.ruta);
      const migas = page.getByRole('navigation', { name: 'Ubicación en el workspace' });
      await expect(migas.getByText('Workspace', { exact: true }), caso.ruta).toBeVisible();
      const items = migas.getByRole('listitem');
      if (caso.tramo === null) {
        await expect(items, caso.ruta).toHaveCount(1);
        continue;
      }
      await expect(items, caso.ruta).toHaveCount(2);
      await expect(items.nth(1), caso.ruta).toHaveText(caso.tramo);
      await expect(items.nth(1).getByRole('link'), caso.ruta).toHaveCount(caso.enlace ? 1 : 0);
    }
  }

  test('jefe: la ubicación sale de la ruta, no del historial', async ({ context, page }) => {
    // El historial dice «Chat»: no debe influir en ninguna miga.
    await seedLocalStorage(context, { activeAppId: 'chat' });
    await comprobar(page, [
      { ruta: '/demanda/solicitudes', tramo: 'Demanda', enlace: true },
      { ruta: '/seguimiento/proyectos', tramo: 'Demanda', enlace: true },
      { ruta: '/seguimiento/tareas', tramo: 'Demanda', enlace: true },
      { ruta: '/catalogs', tramo: 'Administración' },
      { ruta: '/chat', tramo: 'Chat', enlace: true },
      { ruta: '/perfil', tramo: 'Cuenta' },
      { ruta: '/cambiar-contrasena', tramo: 'Cuenta' },
      { ruta: '/asistente/nueva', tramo: 'Asistente' },
      { ruta: '/aplicaciones', tramo: null },
      { ruta: '/ruta-que-no-existe', tramo: null },
    ]);
  });

  test('administrador: /mi-trabajo dice Demanda y /gobierno dice Gobierno aunque el historial sea Chat', async ({
    context,
    page,
  }) => {
    await seedLocalStorage(context, { actorId: 'admin@demo.local', activeAppId: 'chat' });
    await comprobar(page, [
      { ruta: '/mi-trabajo', tramo: 'Demanda', enlace: true },
      { ruta: '/gobierno/mis-permisos', tramo: 'Gobierno' },
      { ruta: '/perfil', tramo: 'Cuenta' },
    ]);
  });

  test('integrante: una ruta de Administración que no ve se nombra Administración', async ({
    context,
    page,
  }) => {
    await seedLocalStorage(context, { actorId: INTEGRANTE_IDENTIFIER, activeAppId: 'demanda' });
    await comprobar(page, [
      { ruta: '/administracion/maestras', tramo: 'Administración' },
      { ruta: '/seguimiento/tareas', tramo: 'Demanda', enlace: true },
    ]);
  });
});
test.describe('móvil 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // El sidebar de escritorio sigue en el DOM, oculto: los locators del cajón
  // se acotan al diálogo «Menú principal».
  const drawer = (page: Page) =>
    page.getByRole('dialog', { name: 'Menú principal', exact: true });
  const menuButton = (page: Page) =>
    page.getByRole('button', { name: 'Abrir menú', exact: true });

  test('el cajón navega, se cierra y devuelve el foco a «Abrir menú»', async ({
    page,
  }) => {
    await page.goto('/inicio');
    await expect(
      page.getByRole('complementary', { name: 'Menú lateral', includeHidden: true }),
    ).toBeHidden();

    await menuButton(page).click();
    await expect(drawer(page)).toBeVisible();

    // Desde /inicio el grupo «Demanda» llega plegado.
    await drawer(page).getByRole('button', { name: 'Demanda', exact: true }).click();
    await drawer(page).getByRole('link', { name: 'Solicitudes', exact: true }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Solicitudes', exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL('/demanda/solicitudes');
    await expect(drawer(page)).toHaveCount(0);
    await expect(menuButton(page)).toBeFocused();
  });

  test('el cajón lleva el botón «Aplicaciones» en su cabecera y elegir una app lo cierra', async ({
    page,
  }) => {
    await page.goto('/inicio');
    await menuButton(page).click();
    await expect(drawer(page)).toBeVisible();

    const apps = drawer(page).getByRole('button', { name: 'Aplicaciones', exact: true });
    await expect(apps).toBeVisible();
    await expect(drawer(page).getByRole('button', { name: /Buscar/ })).toHaveCount(0);
    await apps.click();
    await page.getByRole('menuitem', { name: /^Demanda\s*, aplicación actual$/ }).click();
    await expect(drawer(page)).toHaveCount(0);
  });

  test('con la preferencia de riel guardada, el cajón no abre tooltips', async ({
    page,
    context,
  }) => {
    await seedLocalStorage(context, { sidebarCollapsed: 'true' });
    await page.goto('/inicio');

    // Se abre con teclado: así el foco que se mueve después también es
    // :focus-visible y un tooltip se abriría si el cajón tuviera alguno.
    await menuButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(drawer(page)).toBeVisible();

    await drawer(page).getByRole('button', { name: 'Demanda', exact: true }).click();
    const link = drawer(page).getByRole('link', { name: 'Solicitudes', exact: true });
    await link.focus();
    await expect(link).toBeFocused();
    await expect(page.getByRole('tooltip')).toHaveCount(0);
  });
});

test.describe('riel 1100×800', () => {
  test.use({ viewport: { width: 1100, height: 800 } });

  test('el botón del riel expande el menú, conserva el foco y recuerda la preferencia', async ({
    page,
  }) => {
    await page.goto('/inicio');
    const menu = mainNav(page);
    const solicitudes = menu.getByRole('link', { name: 'Solicitudes', exact: true });
    const solicitudesText = solicitudes.getByText('Solicitudes', { exact: true });
    const expand = page.getByRole('button', { name: 'Expandir menú', exact: true });
    const collapse = page.getByRole('button', { name: 'Contraer menú', exact: true });

    // Riel por defecto: los enlaces conservan su nombre y solo existe el botón
    // visible (el otro tiene display: none y sale del árbol de accesibilidad).
    await expect(solicitudes).toBeVisible();
    await expect(expand).toHaveCount(1);
    await expect(collapse).toHaveCount(0);
    // En riel la etiqueta es sr-only (1 × 1 px).
    await expect
      .poll(async () => (await solicitudesText.boundingBox())?.width ?? 0)
      .toBeLessThanOrEqual(1);

    await expand.focus();
    await page.keyboard.press('Enter');
    await expect(collapse).toBeFocused();
    await expect(expand).toHaveCount(0);
    // Expandido, el grupo «Demanda» llega plegado desde /inicio.
    await menu.getByRole('button', { name: 'Demanda', exact: true }).click();
    await expect
      .poll(async () => (await solicitudesText.boundingBox())?.width ?? 0)
      .toBeGreaterThan(1);

    // La preferencia se guarda: tras recargar sigue expandido.
    await page.reload();
    await expect(collapse).toBeVisible();
    await expect(expand).toHaveCount(0);
  });
});

test.describe('barra superior con el menú en riel 1100×800', () => {
  test.use({ viewport: { width: 1100, height: 800 } });

  test('el selector de aplicaciones sigue en la barra superior con el menú en riel', async ({
    page,
  }) => {
    await page.goto('/inicio');
    const aside = page.getByRole('complementary', { name: 'Menú lateral' });
    await expect(aside.getByRole('button', { name: 'Aplicaciones', exact: true })).toHaveCount(0);
    await expect(aside.getByRole('button', { name: /Buscar/ })).toHaveCount(0);

    const trigger = page.getByRole('button', { name: 'Aplicaciones', exact: true });
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(page.getByRole('menuitem', { name: 'Inicio del workspace' })).toBeVisible();
  });
});

test.describe('altura reducida 1280×640', () => {
  test.use({ viewport: { width: 1280, height: 640 } });

  test('con el menú expandido se llega al último enlace de Workspace', async ({ page }) => {
    await page.goto('/inicio');
    const menu = mainNav(page);
    const workspace = menu.getByRole('button', { name: 'Workspace', exact: true });
    await expect(workspace).toHaveAttribute('aria-expanded', 'false');
    await workspace.click();
    const last = menu.getByRole('link').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  });
});

test('el primer Tab enfoca «Saltar al contenido» y Enter lleva el foco al contenido', async ({
  page,
}) => {
  await page.goto('/inicio');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Saltar al contenido', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#contenido')).toBeFocused();
});

// Paso 8: listado de Solicitudes con un fixture de 30 solicitudes. El seed no
// crea solicitudes y la CI parte de una base limpia, así que se intercepta solo
// el GET del listado: la petición llega a la API real (autenticación, permisos
// y CORS reales) y solo se sustituye el cuerpo. No abre fichas ni menús: los
// ids del fixture no existen en la base.
const PROCESS_ID = '00000000-0000-4000-8000-000000000000'; // no existe: la columna Proceso muestra «—»
const FIXTURE_STATES = [
  'REGISTRADA',
  'EN_TRIAGE',
  'BACKLOG_PRIORIZADO',
  'COMPROMETIDA',
  'EN_EJECUCION',
  'CERRADA',
];
const FIXTURE_BANDS: Array<[number, string] | null> = [
  null,
  [84, 'P1 · Primera consideración para compromiso'],
  [70, 'P2 · Programación en el horizonte cercano'],
  [52, 'P3 · Planificación ordinaria según capacidad'],
  [30, 'P4 · Reserva de demanda, reformulación o cierre motivado'],
]; // mismas glosas que devuelve la API

function fakeRequest(i: number): Request {
  const n = String(i).padStart(2, '0');
  const at = new Date(Date.UTC(2026, 0, i, 12)).toISOString(); // registeredAt crece con i
  const band = FIXTURE_BANDS[i % FIXTURE_BANDS.length];
  return {
    id: `00000000-0000-4000-8000-0000000000${n}`,
    title: `Solicitud e2e ${n}`,
    registeredAt: at,
    createdAt: at,
    updatedAt: at,
    requesterArea: null,
    requesterName: null,
    functionalOwner: null,
    targetDate: null,
    referenceUrl: null,
    expectedResult: null,
    initialCommitmentDate: null,
    changeJustification: null,
    mainProcessId: PROCESS_ID, // string en el contrato: no admite null
    participants: [],
    operationalState: FIXTURE_STATES[i % FIXTURE_STATES.length],
    currentTriageDecision: band ? 'CONTINUAR' : null,
    currentScore: band ? band[0] : null,
    priorityLabel: band ? band[1] : null,
  };
}

const FIXTURE = Array.from({ length: 30 }, (_, i) => fakeRequest(i + 1));

test('Solicitudes cuenta, pagina, filtra y ordena en el servidor (fixture de 30)', async ({
  page,
}) => {
  await page.route(
    (url) => url.pathname.endsWith('/requests'),
    async (route) => {
      // El resto de métodos sigue a la API sin cambios.
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch(); // estado y cabeceras reales (CORS incluido)
      // Oleada 3 (PR-B): el servidor filtra, ordena y pagina; el mock aplica los
      // mismos parámetros y devuelve el total en X-Total-Count.
      const served = serveRequestList(FIXTURE, new URL(route.request().url()));
      await route.fulfill({
        response,
        json: served.rows,
        headers: { ...response.headers(), ...paginationHeaders(served.total) },
      });
    },
  );
  await page.goto('/demanda/solicitudes'); // la ruta se registra antes de navegar

  const count = page.getByRole('group', { name: 'Filtros de solicitudes' }).getByRole('status');
  const region = page.getByRole('region', { name: 'Tabla de solicitudes' });
  const rows = region.getByRole('row'); // la fila 0 es la de encabezados
  const registro = region.getByRole('columnheader', { name: 'Registro, ordenar' });
  const sorted = region.locator('th[aria-sort]');

  // Conteo y paginación. toHaveText sobre el conteo: «30 solicitudes» también
  // está dentro de la paginación.
  await expect(count).toHaveText('30 solicitudes');
  const pagination = page.getByRole('navigation', { name: 'Paginación de solicitudes' });
  await expect(pagination).toContainText('Mostrando 1–25 de 30 solicitudes');
  await expect(pagination).toContainText('Página 1 de 2');
  await expect(rows).toHaveCount(26);
  await expect(rows.nth(1).getByText('—', { exact: true }).first()).toBeVisible();

  // Sin resultados: un solo «Limpiar filtros», en el toolbar.
  const search = page.locator('#sol-buscar');
  await search.fill('zzz sin coincidencias e2e');
  await expect(count).toHaveText('0 solicitudes');
  await expect(page.getByText('Ninguna solicitud coincide con la búsqueda o los filtros.')).toBeVisible();
  const clear = page.getByRole('button', { name: 'Limpiar filtros', exact: true });
  await expect(clear).toHaveCount(1);
  await clear.click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(count).toHaveText('30 solicitudes');

  // Orden real de la columna Registro, no solo el atributo.
  await expect(registro).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.nth(1)).toContainText('Solicitud e2e 30');
  await expect(sorted).toHaveCount(1);

  await registro.getByRole('button', { name: 'Registro, ordenar' }).click();
  await expect(registro).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.nth(1)).toContainText('Solicitud e2e 01');
  await expect(sorted).toHaveCount(1);

  await registro.getByRole('button', { name: 'Registro, ordenar' }).click();
  await expect(registro).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.nth(1)).toContainText('Solicitud e2e 30');
  await expect(sorted).toHaveCount(1);
});

test('una ruta inexistente responde 404 con su propia pantalla', async ({ page }) => {
  const response = await page.goto('/ruta-inexistente');
  expect(response?.status()).toBe(404);
  const main = page.getByRole('main');
  await expect(
    main.getByRole('heading', { level: 1, name: 'Página no encontrada', exact: true }),
  ).toBeVisible();
  await expect(
    main.getByRole('link', { name: 'Ir al Panel del área', exact: true }),
  ).toBeVisible();
});
