# Arranca el entorno aislado de auditoría de UI de GIBO.
#   BD:  contenedor gibo-audit-db (postgres:17-alpine) en localhost:5434
#   API: http://localhost:3101 (AUTH_MODE=dev-header)
#   Web: http://localhost:3100 (NEXT_PUBLIC_AUTH_MODE=dev-header)
# No usa `npm run db:up`, ni el Postgres de desarrollo (5433), ni los puertos 3000/3001.
# No deja variables de entorno en el shell: cada proceso hijo las recibe por `cmd /c set`.
# Uso: powershell -File arrancar-entorno.ps1 [-Webpack] [-SinDatosPrueba] [-Reiniciar]
param(
  [switch]$Webpack,        # fuerza webpack en lugar de Turbopack para la web
  [switch]$SinDatosPrueba, # no ejecuta datos-prueba/cargar-datos.mjs
  [switch]$Reiniciar       # borra el contenedor y los datos antes de crear la BD
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$estado = Join-Path $raiz '..\..\.agents\tasks\ui-audit'
New-Item -ItemType Directory -Force $estado | Out-Null
$estado = (Resolve-Path $estado).Path
$pidsFile = Join-Path $estado 'pids.json'

$contenedor = 'gibo-audit-db'
$dbPuerto = 5434; $apiPuerto = 3101; $webPuerto = 3100
$dbUrl = "postgresql://gibo_audit:gibo_audit_local@localhost:$dbPuerto/gibo_audit"

# Limpia variables que contaminan compose, Prisma y Playwright.
foreach ($v in 'DATABASE_URL','AUTH_MODE','PORT','CORS_ORIGINS','NEXT_PUBLIC_AUTH_MODE','NEXT_PUBLIC_API_BASE_URL','E2E_WEB_URL','E2E_API_URL','POSTGRES_PORT','POSTGRES_DB','POSTGRES_USER','POSTGRES_PASSWORD') {
  Remove-Item "Env:$v" -ErrorAction SilentlyContinue
}

function Puerto-Ocupado([int]$p) { [bool](Get-NetTCPConnection -State Listen -LocalPort $p -ErrorAction SilentlyContinue) }
foreach ($p in $apiPuerto, $webPuerto) {
  if (Puerto-Ocupado $p) { throw "El puerto $p ya está ocupado. Ejecuta detener-entorno.ps1 o libéralo." }
}

docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker no responde.' }

# --- Base de datos ---
if ($Reiniciar) { docker rm -f $contenedor 2>$null | Out-Null }
$existe = docker ps -a --filter "name=^$contenedor$" --format '{{.Names}}'
if (-not $existe) {
  if (Puerto-Ocupado $dbPuerto) { throw "El puerto $dbPuerto ya está ocupado por otro proceso." }
  docker run -d --name $contenedor `
    -e POSTGRES_DB=gibo_audit -e POSTGRES_USER=gibo_audit -e POSTGRES_PASSWORD=gibo_audit_local `
    -p "127.0.0.1:${dbPuerto}:5432" postgres:17-alpine | Out-Null
  $nueva = $true
} else {
  docker start $contenedor | Out-Null
  $nueva = $false
}
for ($i = 0; $i -lt 60; $i++) {
  docker exec $contenedor pg_isready -U gibo_audit -d gibo_audit 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) { break }
  Start-Sleep -Seconds 1
}
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL no quedó listo.' }
Write-Host "BD lista: $contenedor en localhost:$dbPuerto"

function Invocar-Cmd([string]$vars, [string]$comando, [string]$dir) {
  $linea = "$vars $comando"
  $p = Start-Process -FilePath cmd.exe -ArgumentList '/c', "`"$linea`"" -WorkingDirectory $dir -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { throw "Falló: $comando (código $($p.ExitCode))" }
}

# --- Migraciones y seed del repositorio (solo si la BD es nueva) ---
Invocar-Cmd "set DATABASE_URL=$dbUrl&&" 'npm run prisma:generate --workspace apps/api' $raiz
if ($nueva) {
  Invocar-Cmd "set DATABASE_URL=$dbUrl&&" 'npm run prisma:migrate:deploy --workspace apps/api' $raiz
  Invocar-Cmd "set DATABASE_URL=$dbUrl&&" 'npm run prisma:seed --workspace apps/api' $raiz
}
Invocar-Cmd '' 'npm run build --workspace packages/api-client' $raiz

# --- API y web ---
$pids = @{}
$vApi = "set DATABASE_URL=$dbUrl&& set AUTH_MODE=dev-header&& set PORT=$apiPuerto&& set CORS_ORIGINS=http://localhost:$webPuerto&& set APP_WEB_URL=http://localhost:$webPuerto&& set LOG_PRETTY=false&& set RECURRING_ACTIVITY_SCHEDULER_ENABLED=false&& set COMMITMENT_SCHEDULER_ENABLED=false&&"
$api = Start-Process -FilePath cmd.exe -ArgumentList '/c', "`"$vApi npm run start:dev --workspace apps/api`"" `
  -WorkingDirectory $raiz -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput (Join-Path $estado 'api.log') -RedirectStandardError (Join-Path $estado 'api.err.log')
$pids.api = $api.Id

function Esperar([string]$url, [int]$seg) {
  for ($i = 0; $i -lt $seg; $i++) {
    try { $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5; if ($r.StatusCode -lt 500) { return $true } } catch { if ($_.Exception.Response) { return $true } }
    Start-Sleep -Seconds 2
  }
  return $false
}
if (-not (Esperar "http://localhost:$apiPuerto/health" 90)) { throw "La API no respondió en $apiPuerto. Revisa $estado\api.err.log" }
Write-Host "API lista: http://localhost:$apiPuerto (PID $($api.Id))"

function Iniciar-Web([bool]$conWebpack) {
  $flag = if ($conWebpack) { '--webpack' } else { '' }
  $vWeb = "set NEXT_PUBLIC_AUTH_MODE=dev-header&& set NEXT_PUBLIC_API_BASE_URL=http://localhost:$apiPuerto&& set NEXT_TELEMETRY_DISABLED=1&&"
  Start-Process -FilePath cmd.exe -ArgumentList '/c', "`"$vWeb npx next dev -p $webPuerto $flag`"" `
    -WorkingDirectory (Join-Path $raiz 'apps\web') -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $estado 'web.log') -RedirectStandardError (Join-Path $estado 'web.err.log')
}
$web = Iniciar-Web $Webpack.IsPresent
$pids.web = $web.Id
$pids.webpack = $Webpack.IsPresent
if (-not (Esperar "http://localhost:$webPuerto/" 120)) {
  if (-not $Webpack) {
    Write-Host 'La web no respondió con Turbopack; se reintenta con webpack.'
    & taskkill /PID $web.Id /T /F | Out-Null
    $web = Iniciar-Web $true
    $pids.web = $web.Id; $pids.webpack = $true
    if (-not (Esperar "http://localhost:$webPuerto/" 120)) { throw "La web no respondió en $webPuerto. Revisa $estado\web.err.log" }
  } else { throw "La web no respondió en $webPuerto. Revisa $estado\web.err.log" }
}
$pids | ConvertTo-Json | Set-Content $pidsFile -Encoding ascii
Write-Host "Web lista: http://localhost:$webPuerto (PID $($pids.web), webpack=$($pids.webpack))"

# --- Datos de prueba ---
if (-not $SinDatosPrueba) {
  $cargar = Join-Path $PSScriptRoot 'datos-prueba\cargar-datos.mjs'
  & node $cargar --api "http://localhost:$apiPuerto"
  if ($LASTEXITCODE -ne 0) { throw 'La carga de datos de prueba falló (ver salida).' }
}
Write-Host 'Entorno listo. Usuarios: admin@, jefe@, lider@, integrante@demo.local (modo dev-header).'
