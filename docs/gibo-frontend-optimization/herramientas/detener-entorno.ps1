# Detiene el entorno aislado de auditoría de UI (API 3101, web 3100) y, con -BorrarBd,
# elimina el contenedor gibo-audit-db y sus datos. No toca 5433, 3000 ni 3001.
# Uso: powershell -File detener-entorno.ps1 [-BorrarBd]
param([switch]$BorrarBd)
$ErrorActionPreference = 'Continue'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$estado = Join-Path $raiz '..\..\.agents\tasks\ui-audit'
$pidsFile = Join-Path $estado 'pids.json'

if (Test-Path $pidsFile) {
  $p = Get-Content $pidsFile -Raw | ConvertFrom-Json
  foreach ($id in $p.api, $p.web) { if ($id) { & taskkill /PID $id /T /F 2>$null | Out-Null } }
  Remove-Item $pidsFile -ErrorAction SilentlyContinue
}
# Respaldo: procesos que sigan escuchando en los puertos propios de la auditoría.
foreach ($puerto in 3100, 3101) {
  Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue |
    ForEach-Object { & taskkill /PID $_.OwningProcess /T /F 2>$null | Out-Null }
}
if ($BorrarBd) {
  docker rm -f gibo-audit-db 2>$null | Out-Null
  Write-Host 'Contenedor gibo-audit-db eliminado.'
} else {
  docker stop gibo-audit-db 2>$null | Out-Null
  Write-Host 'Contenedor gibo-audit-db detenido (datos conservados; usa -BorrarBd para eliminarlo).'
}
foreach ($v in 'DATABASE_URL','AUTH_MODE','PORT','CORS_ORIGINS','NEXT_PUBLIC_AUTH_MODE','NEXT_PUBLIC_API_BASE_URL','E2E_WEB_URL','E2E_API_URL') {
  Remove-Item "Env:$v" -ErrorAction SilentlyContinue
}
foreach ($puerto in 3100, 3101) {
  $ocupado = Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue
  Write-Host ("Puerto {0}: {1}" -f $puerto, $(if ($ocupado) { 'AÚN OCUPADO' } else { 'libre' }))
}
