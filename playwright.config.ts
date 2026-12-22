import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// URLs de la suite configurables por entorno: E2E_WEB_URL (web) y E2E_API_URL
// (API, se espera su /health). Sin variables valen lo mismo que en la CI.
const WEB_URL = process.env.E2E_WEB_URL ?? 'http://localhost:3000';
const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3001';
const API_HEALTH = `${API_URL}/health`;
const isCI = Boolean(process.env.CI);
// El proyecto `visual` (regresion visual) solo existe cuando se pide con
// `--project=visual` (`npm run test:visual`), para que `npm run test:e2e` siga
// corriendo solo la suite funcional. La marca se pasa a los workers por entorno.
const argv = process.argv;
if (argv.includes('--project=visual') || argv.some((a, i) => a === '--project' && argv[i + 1] === 'visual')) {
  process.env.PLAYWRIGHT_VISUAL = '1';
}
const withVisual = process.env.PLAYWRIGHT_VISUAL === '1';

/**
 * storageState con el actor de desarrollo preseleccionado en localStorage. Lo
 * genera e2e/global-setup.ts; el api-client lee `actorId` e inyecta X-Actor-Id,
 * de modo que la suite valida la autorizacion real del backend.
 */
const STORAGE_STATE_PATH = path.resolve(__dirname, 'e2e', '.auth', 'dev-actor.json');

/**
 * Configuracion E2E de la plantilla.
 *
 * Levanta automaticamente backend (NestJS) y frontend (Next.js) mediante los
 * scripts reales del repositorio. Requiere PostgreSQL local levantado
 * (npm run db:up): la suite valida la cadena completa navegador -> Next ->
 * api-client -> NestJS -> Prisma -> PostgreSQL.
 *
 * Workers = 1 porque la suite comparte el catalogo reservado E2E_CATALOG.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // En CI: lista en el log, anotaciones por test fallido (visibles en el check
  // del PR) y reporte HTML que el workflow publica como artefacto.
  reporter: isCI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : 'list',
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: WEB_URL,
    storageState: STORAGE_STATE_PATH,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  // Umbrales de la regresion visual calibrados en la Ola 0 de BL-102
  // (docs/gibo-frontend-optimization/12, seccion "Calibracion de regresion
  // visual"). VISUAL_THRESHOLD y VISUAL_MAX_DIFF_RATIO solo se usan para calibrar.
  expect: {
    toHaveScreenshot: {
      threshold: Number(process.env.VISUAL_THRESHOLD ?? 0.1),
      maxDiffPixelRatio: Number(process.env.VISUAL_MAX_DIFF_RATIO ?? 0),
      animations: 'disabled',
      caret: 'hide',
    },
  },
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  projects: [
    {
      // Suite funcional: no incluye la regresion visual (proyecto visual).
      name: 'chromium',
      testIgnore: /visual[\\/].*\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'] },
    },
    ...(withVisual
      ? [
          {
            // Regresion visual: ejecutar con test:visual. Lineas base solo de Linux.
            name: 'visual',
            testDir: './e2e/visual',
            timeout: 120_000,
            snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
            use: {
              ...devices['Desktop Chrome'],
              reducedMotion: 'reduce',
            },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'npm run dev:api',
      url: API_HEALTH,
      // La suite corre en modo dev-header. La CI no trae .env: sin AUTH_MODE la
      // API resuelve el actor por X-Actor-Id pero GET /dev/actors responde 404 y
      // el selector del menú muestra «No fue posible cargar los usuarios.».
      // ASSISTANT_MODEL_PROVIDER solo se reenvía si la persona la define (modelo
      // simulado, nunca en producción); sin ella la API usa el modelo real.
      env: {
        AUTH_MODE: process.env.AUTH_MODE ?? 'dev-header',
        ...(process.env.ASSISTANT_MODEL_PROVIDER
          ? { ASSISTANT_MODEL_PROVIDER: process.env.ASSISTANT_MODEL_PROVIDER }
          : {}),
      },
      reuseExistingServer: !isCI || process.env.E2E_REUSE_SERVERS === '1',
      timeout: 120_000,
    },
    {
      command: 'npm run dev:web',
      url: WEB_URL,
      reuseExistingServer: !isCI || process.env.E2E_REUSE_SERVERS === '1',
      timeout: 120_000,
    },
  ],
});
