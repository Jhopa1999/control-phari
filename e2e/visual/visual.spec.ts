import { expect, test, type Page } from '@playwright/test';

/**
 * Regresión visual (BL-102, Ola 0; docs/gibo-frontend-optimization/10 §6.2).
 *
 * 20 pantallas × 2 temas × 2 resoluciones con el jefe (80 capturas) más 10
 * capturas de acceso con el integrante y el administrador. Solo lectura.
 * Las líneas base se generan en Linux (contenedor de Playwright) y se versionan
 * en e2e/visual/__screenshots__. Requiere los datos de
 * docs/gibo-frontend-optimization/herramientas/datos-prueba (API 3101, web 3100).
 */

const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3101';
const RELOJ_FIJO = new Date('2026-12-22T15:00:00Z');

const RESOLUCIONES = [
  { clave: '1440x900', width: 1440, height: 900 },
  { clave: '1366x768', width: 1366, height: 768 },
] as const;
const TEMAS = ['claro', 'oscuro'] as const;

const PANTALLAS: ReadonlyArray<{ clave: string; ruta: string }> = [
  { clave: 'panel', ruta: '/inicio' },
  { clave: 'mi-trabajo', ruta: '/mi-trabajo' },
  { clave: 'solicitudes', ruta: '/demanda/solicitudes' },
  { clave: 'ficha-solicitud', ruta: '@ficha' },
  { clave: 'triage', ruta: '/demanda/triage' },
  { clave: 'priorizacion', ruta: '/demanda/priorizacion' },
  { clave: 'planificacion', ruta: '/seguimiento/plan' },
  { clave: 'capacidad', ruta: '/activos/capacidad' },
  { clave: 'portafolio', ruta: '/seguimiento/portafolio' },
  { clave: 'bitacora', ruta: '/seguimiento/bitacora' },
  { clave: 'reuniones', ruta: '/seguimiento/reuniones' },
  { clave: 'activos', ruta: '/activos/catalogo' },
  { clave: 'compromisos', ruta: '/seguimiento/compromisos' },
  { clave: 'tareas', ruta: '/seguimiento/tareas' },
  { clave: 'actividades-recurrentes', ruta: '/actividades-recurrentes' },
  { clave: 'maestras', ruta: '/administracion/maestras' },
  { clave: 'aprobaciones', ruta: '/administracion/revision' },
  { clave: 'equipo', ruta: '/gobierno/equipo' },
  { clave: 'agentes-ia', ruta: '/administracion/ia' },
  { clave: 'auditoria', ruta: '/gobierno/auditoria' },
  { clave: 'chat', ruta: '/chat' },
];

const ACCESO: ReadonlyArray<{ rol: string; actor: string }> = [
  { rol: 'integrante', actor: 'integrante@demo.local' },
  { rol: 'admin', actor: 'admin@demo.local' },
];
const PANTALLAS_ACCESO = [
  { clave: 'panel', ruta: '/inicio' },
  { clave: 'mi-trabajo', ruta: '/mi-trabajo' },
  { clave: 'equipo', ruta: '/gobierno/equipo' },
  { clave: 'maestras', ruta: '/administracion/maestras' },
  { clave: 'auditoria', ruta: '/gobierno/auditoria' },
];

const CSS_ESTABLE = [
  'nextjs-portal,[data-nextjs-toast],[data-next-badge-root],#__next-build-watcher{display:none!important}',
  '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}',
].join('');

async function idFichaSolicitud(): Promise<string> {
  const res = await fetch(`${API_URL}/portfolio`, { headers: { 'X-Actor-Id': 'jefe@demo.local' } });
  const lista = (await res.json()) as Array<{ id: string }>;
  if (!lista[0]) throw new Error('No hay solicitudes: cargue los datos de prueba.');
  return lista[0].id;
}

async function prepararPagina(page: Page, opts: { actor: string; tema: 'claro' | 'oscuro' }) {
  await page.clock.setFixedTime(RELOJ_FIJO);
  await page.emulateMedia({
    colorScheme: opts.tema === 'oscuro' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  await page.addInitScript(
    ([actor, tema]) => {
      localStorage.setItem('actorId', actor);
      localStorage.setItem('theme', tema);
    },
    [opts.actor, opts.tema === 'oscuro' ? 'dark' : 'light'],
  );
}

async function capturar(page: Page, ruta: string, nombre: string) {
  await page.goto(ruta, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
  // Espera a que terminen los estados de carga (esqueletos y regiones ocupadas).
  await expect(page.locator('.animate-pulse:visible, [aria-busy="true"]:visible')).toHaveCount(0, {
    timeout: 45_000,
  });
  await page.addStyleTag({ content: CSS_ESTABLE });
  await page.evaluate(() => document.fonts.ready);
  if (nombre.startsWith('auditoria-')) {
    // El total de eventos cambia de ancho entre cargas: se oculta sin alterar el diseño.
    await page.getByText(/\d+\s+eventos?/).evaluateAll((els) => els.forEach((el) => ((el as HTMLElement).style.visibility = 'hidden')));
  }
  await expect(page).toHaveScreenshot(`${nombre}.png`, {
    timeout: 20_000,
    // Aprobaciones se captura completa: las cuatro colas deben quedar documentadas.
    fullPage: nombre.startsWith('aprobaciones-'),
    mask: [
      // Aprobaciones: las fechas visibles dependen del día en que se cargaron los datos.
      ...(nombre.startsWith('aprobaciones-') ? [page.getByText(/\b\d{1,2} [a-z]{3,4}\.? \d{4}\b/i)] : []),
      page.locator('time'),
      // Horas visibles («9:10»): dependen del momento en que se cargaron los datos.
      page.getByText(/\b\d{1,2}:\d{2}\b/),
      page.locator('[data-slot="avatar"]'),
      // Auditoría: el orden de eventos con la misma marca de tiempo y su total no son deterministas entre cargas.
      ...(nombre.startsWith('auditoria-') ? [page.locator('tbody')] : []),
      page.locator('[aria-label*="otificacion" i], [aria-label*="otificación" i]'),
    ],
  });
}

test.describe('regresión visual: jefe', () => {
  for (const tema of TEMAS) {
    for (const res of RESOLUCIONES) {
      for (const pantalla of PANTALLAS) {
        test(`${pantalla.clave} · ${tema} · ${res.clave}`, async ({ page }) => {
          await page.setViewportSize({ width: res.width, height: res.height });
          await prepararPagina(page, { actor: 'jefe@demo.local', tema });
          const ruta = pantalla.ruta === '@ficha' ? `/demanda/solicitudes/${await idFichaSolicitud()}` : pantalla.ruta;
          await capturar(page, ruta, `${pantalla.clave}-${tema}-${res.clave}`);
        });
      }
    }
  }
});

test.describe('regresión visual: acceso por rol', () => {
  for (const { rol, actor } of ACCESO) {
    for (const pantalla of PANTALLAS_ACCESO) {
      test(`${rol} · ${pantalla.clave} · claro · 1440x900`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await prepararPagina(page, { actor, tema: 'claro' });
        await capturar(page, pantalla.ruta, `acceso-${rol}-${pantalla.clave}-claro-1440x900`);
      });
    }
  }
});
