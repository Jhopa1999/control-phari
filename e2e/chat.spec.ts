import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

/**
 * Chat de GIBO, fase 1 (BL-091, docs/design/chat-gibo.md, secciones 11 y 12).
 *
 * Dos actores reales (jefe y líder del seed) abren cada uno su contexto de
 * navegador y conversan contra la API en modo dev-header, a 1280 y a 375 px.
 * Las precondiciones (personas, grupos) se crean por API con la cabecera
 * `X-Actor-Id`; lo que se prueba (envío, tiempo real, edición, canales,
 * contadores) se hace desde la interfaz. Cada prueba usa textos y nombres
 * únicos para poder repetirse sobre la misma base.
 */
const WEB_URL = process.env.E2E_WEB_URL ?? 'http://localhost:3000';
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';

const JEFE = 'jefe@demo.local';
const LIDER = 'lider@demo.local';
const INTEGRANTE = 'integrante@demo.local';

const VIEWPORTS = [
  { name: '1280 px', width: 1280, height: 800 },
  { name: '375 px', width: 375, height: 700 },
] as const;

/** Tiempo máximo para que lo enviado por una persona aparezca en la otra (criterio: menos de 2 s). */
const REALTIME_MS = 2_000;

const unique = (prefix: string): string => `E2E ${prefix} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function apiAs(
  playwright: { request: { newContext: (o: object) => Promise<APIRequestContext> } },
  identifier: string,
): Promise<APIRequestContext> {
  return playwright.request.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { 'X-Actor-Id': identifier },
  });
}

async function personId(api: APIRequestContext, name: string): Promise<string> {
  const response = await api.get('/chat/people', { params: { q: name } });
  expect(response.ok()).toBeTruthy();
  const people = (await response.json()) as Array<{ id: string; name: string }>;
  const found = people.find((p) => p.name.toLowerCase().includes(name.toLowerCase()));
  expect(found, `persona «${name}» en el seed`).toBeTruthy();
  return found!.id;
}

/** Contexto de navegador de una persona: actor en localStorage, tema y sin el indicador de Next. */
async function openAs(
  browser: Browser,
  identifier: string,
  viewport: { width: number; height: number },
  theme: 'light' | 'dark' = 'light',
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(WEB_URL).origin,
          localStorage: [
            { name: 'actorId', value: identifier },
            { name: 'theme', value: theme },
          ],
        },
      ],
    },
  });
  // El indicador de Next (solo en desarrollo) puede tapar botones a 375 px.
  await context.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = 'nextjs-portal { display: none !important; }';
      document.head.append(style);
    });
  });
  return { context, page: await context.newPage() };
}

/** Texto dentro del hilo abierto (a 1280 px la lista también lo muestra como vista previa). */
const inThread = (page: Page, text: string) => page.getByRole('log').getByText(text, { exact: true }).first();

const composer = (page: Page) => page.getByRole('combobox', { name: /^Mensaje para/ });

async function openThread(page: Page, conversationId: string): Promise<void> {
  await page.goto(`/chat?c=${conversationId}`);
  await expect(composer(page)).toBeVisible();
}

async function send(page: Page, text: string): Promise<void> {
  await composer(page).fill(text);
  await page.getByRole('button', { name: 'Enviar mensaje' }).click();
  await expect(inThread(page, text)).toBeVisible();
}

async function openDirect(api: APIRequestContext, userId: string): Promise<string> {
  const response = await api.post('/chat/direct', { data: { userId } });
  expect(response.ok()).toBeTruthy();
  return ((await response.json()) as { id: string }).id;
}

async function postMessage(
  api: APIRequestContext,
  conversationId: string,
  body: string,
  mentionUserIds: string[] = [],
): Promise<void> {
  // La suite comparte personas y envía más de ENVIO_MAX_POR_MINUTO mensajes por minuto:
  // ante un 429 se espera a que se libere la ventana en lugar de fallar.
  for (let attempt = 0; ; attempt += 1) {
    const response = await api.post(`/chat/conversations/${conversationId}/messages`, {
      data: { body, ...(mentionUserIds.length > 0 ? { mentionUserIds } : {}) },
    });
    if (response.status() === 429 && attempt < 14) {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      continue;
    }
    expect(response.status()).toBe(201);
    return;
  }
}

async function unreadTotal(api: APIRequestContext): Promise<{ total: number; mentions: number }> {
  const response = await api.get('/chat/unread');
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as { total: number; mentions: number };
}

for (const viewport of VIEWPORTS) {
  test.describe(`Chat de GIBO a ${viewport.name}`, () => {
    // Un envío puede esperar la ventana del límite por minuto (ver postMessage).
    test.describe.configure({ timeout: 120_000 });
    test('dos personas conversan en un directo en tiempo real, sin recargar', async ({ browser, playwright }) => {
      const jefeApi = await apiAs(playwright, JEFE);
      const liderApi = await apiAs(playwright, LIDER);
      const liderId = await personId(jefeApi, 'Lider');
      const jefeId = await personId(liderApi, 'Jefe');

      // Un segundo intento (y uno desde el otro lado) reutiliza el mismo directo.
      const directId = await openDirect(jefeApi, liderId);
      expect(await openDirect(jefeApi, liderId)).toBe(directId);
      expect(await openDirect(liderApi, jefeId)).toBe(directId);

      const a = await openAs(browser, JEFE, viewport);
      const b = await openAs(browser, LIDER, viewport);
      try {
        await openThread(a.page, directId);
        await openThread(b.page, directId);
        // Marca para comprobar que la página de B no se recargó.
        await b.page.evaluate(() => {
          (window as unknown as { __sinRecargar: boolean }).__sinRecargar = true;
        });

        const ida = unique('Hola desde jefe');
        await send(a.page, ida);
        await expect(inThread(b.page, ida)).toBeVisible({ timeout: REALTIME_MS });

        const vuelta = unique('Respuesta del líder');
        await send(b.page, vuelta);
        await expect(inThread(a.page, vuelta)).toBeVisible({ timeout: REALTIME_MS });

        expect(
          await b.page.evaluate(() => (window as unknown as { __sinRecargar?: boolean }).__sinRecargar),
        ).toBe(true);
      } finally {
        await a.context.close();
        await b.context.close();
        await jefeApi.dispose();
        await liderApi.dispose();
      }
    });

    test('editar muestra «editado» y eliminar deja «Mensaje eliminado» en ambas personas', async ({
      browser,
      playwright,
    }) => {
      const jefeApi = await apiAs(playwright, JEFE);
      const liderId = await personId(jefeApi, 'Lider');
      const directId = await openDirect(jefeApi, liderId);
      const a = await openAs(browser, JEFE, viewport);
      const b = await openAs(browser, LIDER, viewport);
      try {
        await openThread(a.page, directId);
        await openThread(b.page, directId);

        const original = unique('Texto original');
        const corrected = unique('Texto corregido');
        await send(a.page, original);
        await expect(inThread(b.page, original)).toBeVisible({ timeout: REALTIME_MS });

        const bubble = a.page.getByRole('listitem').filter({ hasText: original });
        await bubble.getByRole('button', { name: 'Acciones del mensaje' }).click();
        await a.page.getByRole('menuitem', { name: 'Editar' }).click();
        await a.page.getByRole('textbox', { name: 'Editar mensaje' }).fill(corrected);
        await a.page.getByRole('button', { name: 'Guardar' }).click();
        await expect(inThread(a.page, corrected)).toBeVisible();
        await expect(a.page.getByRole('listitem').filter({ hasText: corrected })).toContainText('editado');
        await expect(inThread(b.page, corrected)).toBeVisible({ timeout: REALTIME_MS });
        await expect(inThread(b.page, original)).toHaveCount(0);

        const edited = a.page.getByRole('listitem').filter({ hasText: corrected });
        await edited.getByRole('button', { name: 'Acciones del mensaje' }).click();
        await a.page.getByRole('menuitem', { name: 'Eliminar' }).click();
        await a.page.getByRole('alertdialog').or(a.page.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }).click();
        await expect(inThread(a.page, corrected)).toHaveCount(0);
        await expect(a.page.getByRole('log').getByText('Mensaje eliminado').last()).toBeVisible();
        await expect(inThread(b.page, corrected)).toHaveCount(0, { timeout: REALTIME_MS });
        await expect(b.page.getByRole('log').getByText('Mensaje eliminado').last()).toBeVisible();
      } finally {
        await a.context.close();
        await b.context.close();
        await jefeApi.dispose();
      }
    });

    test('un líder crea un canal público, otra persona lo explora y se une, y puede escribir', async ({
      browser,
      playwright,
    }) => {
      const channelName = unique('canal-e2e');
      const a = await openAs(browser, LIDER, viewport);
      const b = await openAs(browser, JEFE, viewport);
      try {
        await a.page.goto('/chat');
        await a.page.getByRole('button', { name: 'Nueva conversación' }).first().click();
        const dialog = a.page.getByRole('dialog', { name: 'Nueva conversación' });
        await dialog.getByText('Canal', { exact: true }).click();
        await dialog.getByLabel('Nombre del canal').fill(channelName);
        await dialog.getByRole('radio', { name: /Público/ }).check();
        await dialog.getByRole('button', { name: 'Crear canal' }).click();
        await expect(composer(a.page)).toBeVisible();
        await expect(a.page).toHaveURL(/\/chat\?c=/);

        await b.page.goto('/chat');
        await b.page.getByRole('button', { name: 'Explorar canales' }).click();
        const explore = b.page.getByRole('dialog', { name: 'Explorar canales' });
        await explore.getByRole('searchbox', { name: 'Buscar canales' }).or(explore.getByPlaceholder('Buscar canales')).fill(channelName);
        await explore.getByRole('button', { name: new RegExp(`Unirme a .*${channelName}`) }).click();
        await expect(composer(b.page)).toBeVisible();

        const text = unique('Bienvenidos al canal');
        await send(b.page, text);
        await expect(inThread(a.page, text)).toBeVisible({ timeout: REALTIME_MS });
      } finally {
        await a.context.close();
        await b.context.close();
      }
      void playwright;
    });

    test('mención y no leídos: la cabecera avisa, coincide con la lista y baja al leer', async ({
      browser,
      playwright,
    }) => {
      const jefeApi = await apiAs(playwright, JEFE);
      const liderApi = await apiAs(playwright, LIDER);
      const integranteApi = await apiAs(playwright, INTEGRANTE);
      const liderId = await personId(jefeApi, 'Lider');
      const integranteId = await personId(jefeApi, 'Integrante');

      const group = await jefeApi.post('/chat/conversations', {
        data: { type: 'GRUPO', name: unique('Grupo e2e'), memberIds: [liderId, integranteId] },
      });
      expect(group.status()).toBe(201);
      const groupId = ((await group.json()) as { id: string }).id;

      const b = await openAs(browser, LIDER, viewport);
      try {
        await b.page.goto('/chat');
        await expect(b.page.getByRole('navigation', { name: 'Conversaciones' })).toBeVisible();
        const before = await unreadTotal(liderApi);

        await postMessage(jefeApi, groupId, unique('@Lider Generico revisa esto'), [liderId]);

        // La cabecera se actualiza sin recargar y destaca la mención.
        const trigger = b.page.getByRole('link', { name: /^Chat, \d+ sin leer, \d+ con mención/ });
        await expect(trigger).toBeVisible({ timeout: 5_000 });
        const after = await unreadTotal(liderApi);
        expect(after.total).toBe(before.total + 1);
        expect(after.mentions).toBe(before.mentions + 1);

        // Notificación de la mención.
        const notifications = await liderApi.get('/notifications', { params: { unreadOnly: 'true', take: '50' } });
        expect(notifications.ok()).toBeTruthy();
        const payload = (await notifications.json()) as unknown;
        const items = (Array.isArray(payload) ? payload : ((payload as { items?: unknown[] }).items ?? [])) as Array<{
          type: string;
          link?: string | null;
        }>;
        expect(items.some((n) => n.type === 'CHAT_MENTION' && (n.link ?? '').includes(groupId))).toBe(true);

        // El contador de la cabecera es la suma de la lista de conversaciones no archivadas.
        const list = await liderApi.get('/chat/conversations');
        const rows = (await list.json()) as Array<{ unreadCount: number; archivedAt: string | null }>;
        const sum = rows.filter((r) => !r.archivedAt).reduce((n, r) => n + r.unreadCount, 0);
        expect(sum).toBe(after.total);

        // Al abrir la conversación se lee y el contador baja.
        await openThread(b.page, groupId);
        await expect
          .poll(async () => (await unreadTotal(liderApi)).total, { timeout: 5_000 })
          .toBe(after.total - 1);
      } finally {
        await b.context.close();
      }

      // Varios directos seguidos se agrupan en una sola notificación no leída.
      const directId = await openDirect(jefeApi, integranteId);
      for (let i = 0; i < 3; i += 1) await postMessage(jefeApi, directId, unique(`Directo ${i}`));
      const pending = await integranteApi.get('/notifications', { params: { unreadOnly: 'true', take: '50' } });
      const payload = (await pending.json()) as unknown;
      const items = (Array.isArray(payload) ? payload : ((payload as { items?: unknown[] }).items ?? [])) as Array<{
        type: string;
        link?: string | null;
      }>;
      expect(items.filter((n) => n.type === 'CHAT_DIRECT_MESSAGE' && (n.link ?? '').includes(directId))).toHaveLength(1);

      await Promise.all([jefeApi.dispose(), liderApi.dispose(), integranteApi.dispose()]);
    });

    test('un código PRY citado muestra la ficha a quien puede verlo y solo el código a quien no', async ({
      browser,
      playwright,
    }) => {
      const jefeApi = await apiAs(playwright, JEFE);
      const liderId = await personId(jefeApi, 'Lider');
      const directId = await openDirect(jefeApi, liderId);
      const code = 'PRY-4242';
      await postMessage(jefeApi, directId, `${unique('Mira')} ${code}`);

      const resolution = {
        type: 'REQUEST',
        id: '00000000-0000-4000-8000-000000004242',
        code,
        title: 'Solicitud citada en el chat',
        requestId: '00000000-0000-4000-8000-000000004242',
        requestCode: code,
        requestTitle: 'Solicitud citada en el chat',
        requestStatus: 'EN_EJECUCION',
        status: 'EN_EJECUCION',
        processName: null,
      };
      const a = await openAs(browser, JEFE, viewport);
      const b = await openAs(browser, LIDER, viewport);
      try {
        await a.page.route(`**/codes/${code}`, (route) =>
          route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(resolution) }),
        );
        await b.page.route(`**/codes/${code}`, (route) =>
          route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'Sin acceso.' }) }),
        );
        await openThread(a.page, directId);
        await openThread(b.page, directId);
        await expect(a.page.getByRole('log').getByText('Solicitud citada en el chat').first()).toBeVisible();
        await expect(a.page.getByRole('log').getByText(code).first()).toBeVisible();
        await expect(b.page.getByRole('log').getByText(code).first()).toBeVisible();
        await expect(b.page.getByRole('log').getByText('Solicitud citada en el chat')).toHaveCount(0);
      } finally {
        await a.context.close();
        await b.context.close();
        await jefeApi.dispose();
      }
    });

    test('un texto con HTML o <script> se muestra literal y no se ejecuta', async ({ browser, playwright }) => {
      const jefeApi = await apiAs(playwright, JEFE);
      const liderId = await personId(jefeApi, 'Lider');
      const directId = await openDirect(jefeApi, liderId);
      const hostile = `${unique('xss')} <script>window.__xss=1</script><img src=x onerror="window.__xss=1"><b>negrita</b>`;
      const a = await openAs(browser, JEFE, viewport);
      const b = await openAs(browser, LIDER, viewport);
      try {
        await openThread(a.page, directId);
        await openThread(b.page, directId);
        await composer(a.page).fill(hostile);
        await a.page.getByRole('button', { name: 'Enviar mensaje' }).click();
        for (const page of [a.page, b.page]) {
          await expect(page.getByRole('log').getByText('<script>window.__xss=1</script>').first()).toBeVisible({
            timeout: REALTIME_MS,
          });
          await expect(page.getByRole('log').getByText('<b>negrita</b>').first()).toBeVisible();
          expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
          await expect(page.locator('img[src="x"]')).toHaveCount(0);
        }
      } finally {
        await a.context.close();
        await b.context.close();
        await jefeApi.dispose();
      }
    });

    test('tras cortar y recuperar la conexión no se pierde ningún mensaje', async ({ browser, playwright }) => {
      test.setTimeout(120_000);
      const jefeApi = await apiAs(playwright, JEFE);
      const liderId = await personId(jefeApi, 'Lider');
      const directId = await openDirect(jefeApi, liderId);
      const b = await openAs(browser, LIDER, viewport);
      try {
        await openThread(b.page, directId);
        const first = unique('Antes del corte');
        await postMessage(jefeApi, directId, first);
        await expect(inThread(b.page, first)).toBeVisible({ timeout: REALTIME_MS });

        await b.context.setOffline(true);
        const missed = [unique('Durante el corte 1'), unique('Durante el corte 2'), unique('Durante el corte 3')];
        for (const text of missed) await postMessage(jefeApi, directId, text);
        await b.page.waitForTimeout(1_500);
        await b.context.setOffline(false);

        for (const text of missed) {
          await expect(inThread(b.page, text)).toBeVisible({ timeout: 40_000 });
        }
        // Y el tiempo real vuelve a funcionar.
        const later = unique('Después del corte');
        await postMessage(jefeApi, directId, later);
        await expect(inThread(b.page, later)).toBeVisible({ timeout: 10_000 });
      } finally {
        await b.context.close();
        await jefeApi.dispose();
      }
    });

    for (const theme of ['light', 'dark'] as const) {
      test(`axe: lista e hilo sin violaciones serias en tema ${theme === 'light' ? 'claro' : 'oscuro'}`, async ({
        browser,
        playwright,
      }) => {
        const jefeApi = await apiAs(playwright, JEFE);
        const liderId = await personId(jefeApi, 'Lider');
        const directId = await openDirect(jefeApi, liderId);
        await postMessage(jefeApi, directId, unique('Mensaje para axe'));
        const a = await openAs(browser, JEFE, viewport, theme);
        try {
          const scan = async (): Promise<void> => {
            const results = await new AxeBuilder({ page: a.page })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
              .analyze();
            const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
            expect(
              serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
            ).toEqual([]);
          };
          await a.page.goto('/chat');
          await expect(a.page.getByRole('navigation', { name: 'Conversaciones' })).toBeVisible();
          await expect(a.page.getByRole('heading', { level: 1, name: 'Chat' })).toBeVisible();
          await scan();
          await openThread(a.page, directId);
          await expect(a.page.getByRole('log', { name: /^Mensajes de/ })).toBeVisible();
          await scan();
          expect(await a.page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
            theme === 'dark',
          );
        } finally {
          await a.context.close();
          await jefeApi.dispose();
        }
      });
    }
  });
}

test.describe('Chat de GIBO: permisos por tipo de conversación', () => {
  test('un integrante no crea canales públicos (403) pero sí privados; un canal privado ajeno responde 404', async ({
    playwright,
  }) => {
    const integranteApi = await apiAs(playwright, INTEGRANTE);
    const jefeApi = await apiAs(playwright, JEFE);
    const publicChannel = await integranteApi.post('/chat/conversations', {
      data: { type: 'CANAL', name: unique('pub-e2e'), visibility: 'PUBLICO' },
    });
    expect(publicChannel.status()).toBe(403);

    const privateChannel = await integranteApi.post('/chat/conversations', {
      data: { type: 'CANAL', name: unique('priv-e2e'), visibility: 'PRIVADO' },
    });
    expect(privateChannel.status()).toBe(201);
    const privateId = ((await privateChannel.json()) as { id: string }).id;

    // El jefe no es miembro: ni lo ve ni lo lee ni escribe.
    expect((await jefeApi.get(`/chat/conversations/${privateId}`)).status()).toBe(404);
    expect((await jefeApi.get(`/chat/conversations/${privateId}/messages`)).status()).toBe(404);
    const channels = await jefeApi.get('/chat/channels', { params: { pageSize: '100' } });
    expect(JSON.stringify(await channels.json())).not.toContain(privateId);

    await Promise.all([integranteApi.dispose(), jefeApi.dispose()]);
  });

  test('en un canal de solo anuncios un integrante lee pero no publica (403)', async ({ playwright }) => {
    const liderApi = await apiAs(playwright, LIDER);
    const integranteApi = await apiAs(playwright, INTEGRANTE);
    const created = await liderApi.post('/chat/conversations', {
      data: { type: 'CANAL', name: unique('anuncios-e2e'), visibility: 'PUBLICO', announceOnly: true },
    });
    expect(created.status()).toBe(201);
    const channelId = ((await created.json()) as { id: string }).id;
    await postMessage(liderApi, channelId, unique('Anuncio'));

    expect((await integranteApi.post(`/chat/conversations/${channelId}/join`)).ok()).toBeTruthy();
    expect((await integranteApi.get(`/chat/conversations/${channelId}/messages`)).ok()).toBeTruthy();
    const blocked = await integranteApi.post(`/chat/conversations/${channelId}/messages`, {
      data: { body: 'No debería publicarse' },
    });
    expect(blocked.status()).toBe(403);

    await Promise.all([liderApi.dispose(), integranteApi.dispose()]);
  });
});
