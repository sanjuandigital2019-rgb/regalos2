# Base de datos de desarrollo local (PostgreSQL propio del proyecto, puerto 5440).
# No se inicia sola al reiniciar la computadora: correr antes de trabajar.
#
#   powershell -File scripts/dev-db.ps1 start
#   powershell -File scripts/dev-db.ps1 stop
#   powershell -File scripts/dev-db.ps1 status
#
# Los datos viven fuera del repositorio, en ..\regalos2-dev-db (o en REGALOS_DEV_DB).
# Las claves estan ahi mismo (superuser.pw, regalos_dev.pw) y en apps/backend/.env.

param(
  [ValidateSet("start", "stop", "status")]
  [string]$Action = "start"
)

$ErrorActionPreference = "Stop"

$dataDir = $env:REGALOS_DEV_DB
if (-not $dataDir) {
  $dataDir = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) "regalos2-dev-db"
}
if (-not (Test-Path (Join-Path $dataDir "PG_VERSION"))) {
  throw "No existe la base de desarrollo en $dataDir."
}

$version = (Get-Content (Join-Path $dataDir "PG_VERSION") -TotalCount 1).Trim()
$pgCtl = Join-Path $env:ProgramFiles "PostgreSQL\$version\bin\pg_ctl.exe"
if (-not (Test-Path $pgCtl)) {
  throw "No se encontro PostgreSQL $version en $pgCtl."
}

switch ($Action) {
  "start" {
    & $pgCtl -D $dataDir status *> $null
    if ($LASTEXITCODE -eq 0) {
      Write-Output "La base de desarrollo ya esta corriendo (puerto 5440)."
      break
    }
    & $pgCtl -D $dataDir -l (Join-Path $dataDir "server.log") -w start
  }
  "stop" { & $pgCtl -D $dataDir -w stop }
  "status" { & $pgCtl -D $dataDir status }
}
