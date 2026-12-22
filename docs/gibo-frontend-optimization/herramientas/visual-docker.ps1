# Ejecuta el proyecto `visual` de Playwright dentro del contenedor Linux oficial
# (las líneas base visuales solo se generan en Linux). Requiere el entorno
# aislado en marcha (arrancar-entorno.ps1: web 3100, API 3101).
#
# No monta el repositorio (en Docker Desktop de Windows el montaje puede
# quedarse colgado): crea un contenedor `gibo-visual`, copia la configuración y
# e2e/ con `docker cp`, instala @playwright/test en el contenedor y, al final,
# copia de vuelta e2e/visual/__screenshots__ y test-results/.
#
# Uso, desde la raíz del repositorio:
#   powershell -NoProfile -File docs/gibo-frontend-optimization/herramientas/visual-docker.ps1 [-Actualizar] [-Extra '--repeat-each=2'] [-Conservar]
param(
  [switch]$Actualizar,
  [string]$Extra = '',
  [switch]$Conservar
)
$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
$imagen = 'mcr.microsoft.com/playwright:v1.63.0-noble'
$nombre = 'gibo-visual'

$existe = docker ps -a --filter "name=^$nombre$" --format '{{.Names}}'
if (-not $existe) {
  docker create --name $nombre --ipc=host -w /work $imagen sleep infinity | Out-Null
}
docker start $nombre | Out-Null
docker exec $nombre bash -c "test -d /work/node_modules/@playwright/test || (mkdir -p /work && cd /work && npm init -y >/dev/null && npm i --no-audit --no-fund @playwright/test@1.63.0 >/dev/null)"
docker exec $nombre bash -c 'rm -rf /work/e2e /work/test-results /work/playwright.config.ts'
docker cp (Join-Path $raiz 'playwright.config.ts') "${nombre}:/work/playwright.config.ts" | Out-Null
docker cp (Join-Path $raiz 'e2e') "${nombre}:/work/e2e" | Out-Null
docker cp (Join-Path $PSScriptRoot 'proxy-tcp.mjs') "${nombre}:/work/proxy-tcp.mjs" | Out-Null

$flags = if ($Actualizar) { '--update-snapshots' } else { '' }
$cmd = "cd /work && (node proxy-tcp.mjs host.docker.internal 3100 3101 >/dev/null &) && sleep 1 && " +
  "CI= NEXT_PUBLIC_API_BASE_URL=http://localhost:3101 E2E_WEB_URL=http://localhost:3100 E2E_API_URL=http://localhost:3101 " +
  "npx playwright test --project=visual --reporter=line $flags $Extra"
docker exec $nombre bash -c $cmd
$codigo = $LASTEXITCODE

$destino = Join-Path $raiz 'e2e/visual'
docker cp "${nombre}:/work/e2e/visual/__screenshots__" $destino 2>$null | Out-Null
docker cp "${nombre}:/work/test-results" $raiz 2>$null | Out-Null
docker exec $nombre bash -c 'pkill -f proxy-tcp.mjs || true' | Out-Null
if (-not $Conservar) { docker rm -f $nombre | Out-Null }
exit $codigo
