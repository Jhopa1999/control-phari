import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, type Page, expect, test } from '@playwright/test';
import type { components } from '../packages/api-client/src/generated/schema';

/**
 * BL-099, entrega A (web): documentos de cierre, correo del solicitante,
 * checklist de cierre y cola de Mi trabajo.
 *
 * Verifica, en claro y oscuro y a 375 px, con axe (sin violaciones serias o
 * críticas), sin desplazamiento horizontal y con el contraste medido (4,5:1) de
 * los cinco tonos de estado del requisito:
 * - Administración > Documentos de cierre (jefe con edición, líder en solo lectura).
 * - Administración > Solicitantes, con y sin `?sinCorreo=1` (con datos del seed).
 * - Bloque de cierre de la ficha con los cinco estados de requisito y los
 *   diálogos de carga de archivo y de enlace.
 * - Bloque de documentos pendientes de Mi trabajo y el salto a `#cierre`.
 *
 * Crea sus datos por la API real (prefijo «E2E») y simula solo las lecturas
 * del estado de cierre y de la cola de pendientes, que dependen de una
 * solicitud ya en cierre. Con E2E_CONTRASTE_DIR guarda las razones medidas.
 */
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const JEFE = 'jefe@demo.local';
const LIDER = 'lider@demo.local';
const ts = Date.now();

type ClosureStatus = components['schemas']['ClosureStatusDto'];
type ClosureItem = components['schemas']['ClosureRequirementItemDto'];
type Pending = components['schemas']['PendingClosureDocumentsDto'];

const ITEM_NAMES = {
  PENDIENTE: 'Plantilla de reporte E2E',
  CARGADO: 'Arquitectura E2E',
  EN_APROBACION: 'Acta de cierre E2E',
  RECHAZADO: 'Manual técnico E2E',
  APROBADO: 'Contrato de datos E2E',
} as const;

const VIEWPORTS = [
  { name: '1280', width: 1280, height: 800 },
  { name: '375', width: 375, height: 800 },
] as const;
const SCHEMES = ['light', 'dark'] as const;

let processId = '';
let requestId = '';
let requestCode = '';
let requirementId = '';

async function ok<T>(
  api: APIRequestContext,
  method: 'get' | 'post' | 'patch',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const res = await api[method](`${API_URL}${path}`, {
    headers: { 'X-Actor-Id': JEFE },
    ...(body ? { data: body } : {}),
  });
  expect(res.ok(), `${method.toUpperCase()} ${path} → ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as T;
}

function item(
  status: ClosureItem['status'],
  extra: Partial<ClosureItem> = {},
): ClosureItem {
  const name = ITEM_NAMES[status];
  return {
    requirementId: `00000000-0000-4000-8000-0000000000${status.length}`,
    name,
    instructions: 'Súbelo en PDF o comparte el enlace del repositorio.',
    scope: 'PROCESO',
    processId,
    hasGuide: false,
    guideFileName: null,
    status,
    document:
      status === 'PENDIENTE'
        ? null
        : {
            id: `10000000-0000-4000-8000-0000000000${status.length}`,
            code: 'DOC-0001',
            title: name,
            status: status === 'RECHAZADO' ? 'RECHAZADO' : 'VIGENTE',
            reviewReason: status === 'RECHAZADO' ? 'Falta el diagrama de despliegue.' : null,
            versionId: `20000000-0000-4000-8000-0000000000${status.length}`,
            versionNumber: 1,
            kind: 'ARCHIVO',
            fileName: 'documento-e2e.pdf',
            sizeBytes: 654_321,
            linkUrl: null,
          },
    ...extra,
  };
}

function closureStatus(): ClosureStatus {
  const requirements = [
    item('PENDIENTE'),
    item('CARGADO'),
    item('EN_APROBACION'),
    item('RECHAZADO'),
    item('APROBADO'),
  ];
  return {
    requestId,
    requestCode,
    requestTitle: `E2E cierre documentos ${ts}`,
    requestState: 'EN_EJECUCION',
    phase: 'PENDIENTE_DOCUMENTACION',
    tasksTotal: 2,
    tasksCompleted: 2,
    documents: [],
    assetId: null,
    documentationRule: 'REQUISITOS',
    requirements,
    requirementsProgress: { total: 5, approved: 1, percent: 20 },
    canRequestClosure: false,
    blockers: ['Faltan documentos de cierre por aprobar.'],
    pending: null,
    history: [],
    closedAt: null,
    closedByName: null,
  };
}

function pendingDocs(): Pending {
  const items = (['PENDIENTE', 'CARGADO', 'EN_APROBACION', 'RECHAZADO', 'APROBADO'] as const).map(
    (status) => ({
      requirementId: `00000000-0000-4000-8000-0000000000${status.length}`,
      name: ITEM_NAMES[status],
      scope: 'PROCESO' as const,
      processId,
      status,
      documentId: null,
      reviewReason: status === 'RECHAZADO' ? 'Falta el diagrama de despliegue.' : null,
    }),
  );
  return {
    totalDocuments: 4,
    projects: [
      {
        requestId,
        requestCode,
        requestTitle: `E2E cierre documentos ${ts}`,
        hasRejected: true,
        progress: { total: 5, approved: 1, percent: 20 },
        items,
      },
    ],
  };
}

async function asActor(page: Page, identifier: string): Promise<void> {
  await page.addInitScript((id) => window.localStorage.setItem('actorId', id), identifier);
}

async function mockClosure(page: Page): Promise<void> {
  await page.route(/\/requests\/[^/]+\/closure(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    return route.fulfill({ json: closureStatus() });
  });
  await page.route(/\/closure\/pending-documents(\?.*)?$/, (route) =>
    route.fulfill({ json: pendingDocs() }),
  );
}

async function expectNoSeriousViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    serious,
    `${label}: ${JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target) })))}`,
  ).toEqual([]);
}

async function expectNoHorizontalScroll(page: Page, label: string): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${label}: desplazamiento horizontal de ${overflow} px`).toBeLessThanOrEqual(0);
}

/** Recorre claro/oscuro y 1280/375 px; ejecuta `check` en cada combinación. */
async function acrossViews(
  page: Page,
  label: string,
  check: (view: string) => Promise<void> = async () => {},
): Promise<void> {
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(150);
      const view = `${label} [${scheme}, ${vp.name}]`;
      const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      expect(dark, `${view}: el tema no coincide`).toBe(scheme === 'dark');
      await expectNoHorizontalScroll(page, view);
      await expectNoSeriousViolations(page, view);
      await check(view);
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** Luminancia relativa de un color `rgb()`/`rgba()`/`oklch` ya resuelto por el navegador. */
async function contrastOf(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return -1;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = (css: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000';
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    // Fondo efectivo: compone los fondos translúcidos hacia arriba hasta un fondo opaco.
    const layers: Array<[number, number, number, number]> = [];
    for (let n: HTMLElement | null = el; n; n = n.parentElement) {
      const bg = rgba(getComputedStyle(n).backgroundColor);
      if (bg[3] > 0) layers.push(bg);
      if (bg[3] >= 1) break;
    }
    let base: [number, number, number] = [255, 255, 255];
    for (const [r, g, b, a] of layers.reverse()) {
      base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)];
    }
    const [fr, fg, fb, fa] = rgba(getComputedStyle(el).color);
    const fg2 = [fr * fa + base[0] * (1 - fa), fg * fa + base[1] * (1 - fa), fb * fa + base[2] * (1 - fa)];
    const lum = (c: number[]): number => {
      const [r, g, b] = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const l1 = lum(fg2);
    const l2 = lum(base);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }, selector);
}

test.beforeAll(async ({ request }) => {
  const processes = await ok<Array<{ id: string; code: string }>>(request, 'get', '/processes');
  const fibi = processes.find((p) => p.code === 'FIBI');
  expect(fibi, 'el seed debe tener el proceso FIBI').toBeTruthy();
  processId = fibi!.id;

  // Un requisito propio del proceso para que su sección tenga contenido.
  const created = await ok<{ id: string }>(request, 'post', '/closure/requirements', {
    scope: 'PROCESO',
    processId,
    name: `E2E Plantilla ${ts}`,
    instructions: 'Instrucción de prueba.',
  });
  requirementId = created.id;

  const req = await ok<{ id: string; code: string }>(request, 'post', '/requests', {
    title: `E2E cierre documentos ${ts}`,
    mainProcessId: processId,
  });
  requestId = req.id;
  requestCode = req.code;
});

// Desactiva el requisito propio (las maestras no se borran) para no exigirlo a otras pruebas.
test.afterAll(async ({ request }) => {
  if (requirementId) await ok(request, 'patch', `/closure/requirements/${requirementId}`, { active: false });
});

test.describe('documentos de cierre (BL-099 A, web)', () => {
  // Cada prueba recorre claro/oscuro y dos anchos con axe: necesita más que los 30 s por defecto.
  test.describe.configure({ timeout: 240_000 });

  test('Administración > Documentos de cierre: jefe edita, líder solo lee', async ({ page }) => {
    await asActor(page, JEFE);
    await page.goto('/administracion/documentos-cierre');
    await expect(page.getByRole('heading', { name: 'Documentos de cierre', level: 1 })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByRole('heading', { name: 'Documentos base' })).toBeVisible();
    // Aparece en la sección del proceso (plegable); basta con que esté en la página.
    await expect(page.getByText(`E2E Plantilla ${ts}`, { exact: true })).toBeAttached();
    await expect(page.getByRole('button', { name: /Agregar|Nuevo/ }).first()).toBeVisible();
    await acrossViews(page, 'documentos-cierre (jefe)');

    await page.context().clearCookies();
    const lider = await page.context().newPage();
    await asActor(lider, LIDER);
    await lider.goto('/administracion/documentos-cierre');
    await expect(lider.getByRole('heading', { name: 'Documentos de cierre', level: 1 })).toBeVisible({
      timeout: 60_000,
    });
    await expect(lider.getByRole('button', { name: /^(Agregar|Nuevo)/ })).toHaveCount(0);
    await acrossViews(lider, 'documentos-cierre (líder, solo lectura)');
    await lider.close();
  });

  test('Administración > Solicitantes: columna Correo y filtro «Sin correo»', async ({ page }) => {
    await asActor(page, JEFE);
    await page.goto('/administracion/solicitantes');
    await expect(page.getByRole('heading', { name: 'Solicitantes', level: 1 })).toBeVisible({
      timeout: 60_000,
    });
    await acrossViews(page, 'solicitantes');

    await page.goto('/administracion/solicitantes?sinCorreo=1');
    await expect(page.getByRole('heading', { name: 'Solicitantes', level: 1 })).toBeVisible({
      timeout: 60_000,
    });
    await acrossViews(page, 'solicitantes?sinCorreo=1');
  });

  test('Ficha: bloque de cierre con los cinco estados, diálogos y contraste', async ({ page }) => {
    await asActor(page, JEFE);
    await mockClosure(page);
    await page.goto(`/demanda/solicitudes/${requestId}`);
    const closure = page.locator('#cierre');
    await expect(closure.getByText('Documentos de cierre').first()).toBeVisible({ timeout: 60_000 });
    for (const name of Object.values(ITEM_NAMES)) {
      await expect(closure.getByText(name, { exact: false }).first()).toBeVisible();
    }
    await expect(closure.getByText('1 de 5 aprobados').first()).toBeVisible();

    // Contraste de las insignias de estado en ambos temas (≥ 4,5:1).
    const ratios: Record<string, number> = {};
    for (const scheme of SCHEMES) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(150);
      // Insignias de estado (Badge: span h-5 rounded-md) y textos en tono peligro.
      const probes = await closure.evaluate((root) => {
        const nodes = [...new Set([
          ...root.querySelectorAll<HTMLElement>('span.h-5.rounded-md'),
          ...root.querySelectorAll<HTMLElement>('.text-danger'),
        ])].filter((n) => (n.textContent ?? '').trim() !== '');
        return nodes.map((n, i) => {
          n.setAttribute('data-contrast-probe', String(i));
          return `${n.classList.contains('text-danger') && !n.classList.contains('h-5') ? 'texto-peligro' : 'insignia'}: ${(n.textContent ?? '').trim().slice(0, 40)}`;
        });
      });
      expect(probes.length, 'debe haber insignias de estado que medir').toBeGreaterThanOrEqual(5);
      for (const [i, label] of probes.entries()) {
        const ratio = await contrastOf(page, `[data-contrast-probe="${i}"]`);
        ratios[`${scheme} · ${label}`] = Math.round(ratio * 100) / 100;
        expect(ratio, `contraste de «${label}» en ${scheme}: ${ratio}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    const dir = process.env.E2E_CONTRASTE_DIR;
    if (dir) {
      const { mkdir, writeFile } = await import('node:fs/promises');
      await mkdir(dir, { recursive: true });
      await writeFile(`${dir}/contraste-cierre.json`, JSON.stringify(ratios, null, 2), 'utf8');
    }
    await page.emulateMedia({ colorScheme: 'light' });

    await acrossViews(page, 'ficha: bloque de cierre');

    // Cargar archivo y agregar enlace (diálogos), operables con teclado.
    const fileButton = page.getByRole('button', { name: `Cargar archivo para ${ITEM_NAMES.PENDIENTE}` });
    await fileButton.focus();
    await page.keyboard.press('Enter');
    const fileDialog = page.getByRole('dialog');
    await expect(fileDialog).toBeVisible();
    await acrossViews(page, 'diálogo: cargar archivo');
    await page.keyboard.press('Escape');
    await expect(fileDialog).toHaveCount(0);

    const linkButton = page.getByRole('button', { name: `Agregar enlace para ${ITEM_NAMES.PENDIENTE}` });
    await linkButton.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await acrossViews(page, 'diálogo: agregar enlace');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Enviar a aprobación y reemplazar existen en sus estados.
    await expect(
      page.getByRole('button', { name: `Enviar a aprobación ${ITEM_NAMES.CARGADO}` }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: `Cargar versión nueva de ${ITEM_NAMES.RECHAZADO}` }),
    ).toBeVisible();
  });

  test('Mi trabajo: documentos pendientes y salto a #cierre', async ({ page }) => {
    await asActor(page, JEFE);
    await mockClosure(page);
    // La cola nace plegada; se abre recordando la preferencia, como haría la persona.
    await page.addInitScript(() => window.localStorage.setItem('miTrabajoDocsCierreAbierto', 'abierto'));
    await page.goto('/mi-trabajo');
    const list = page.getByRole('list', { name: `Documentos pendientes de ${requestCode}` });
    await expect(list).toBeVisible({ timeout: 60_000 });
    await acrossViews(page, 'mi-trabajo');

    await page.getByRole('link', { name: `Abrir cierre de ${requestCode}` }).click();
    await expect(page).toHaveURL(new RegExp(`/demanda/solicitudes/${requestId}#cierre$`));
    const closure = page.locator('#cierre');
    await expect(closure.getByText('Documentos de cierre').first()).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () => closure.evaluate((el) => Math.round(el.getBoundingClientRect().top)), {
        message: 'la ficha debe desplazarse hasta el bloque de cierre',
        timeout: 10_000,
      })
      .toBeLessThan(200);
  });
});
