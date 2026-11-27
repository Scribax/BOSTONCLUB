param(
  [switch]$Build,
  [switch]$SeedAdmin,
  [switch]$LanWeb,
  [switch]$StartMobile,
  [switch]$Down,
  [switch]$ResetDb
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$ComposeFile = Join-Path $RepoRoot "docker-compose.local.yml"

function Get-DockerCommand {
  $cmd = Get-Command docker -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $defaultExe = "C:\Program Files\Docker\Docker\resources\bin\docker.exe"
  if (Test-Path $defaultExe) { return $defaultExe }
  return $null
}

function Get-LanIp {
  $ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.InterfaceAlias -notmatch "Loopback|vEthernet|Docker|WSL" -and $_.IPAddress -notlike "169.254.*" -and $_.IPAddress -ne "127.0.0.1" } |
    Select-Object -ExpandProperty IPAddress
  if ($ips) { return @($ips)[0] }
  return "127.0.0.1"
}

$docker = Get-DockerCommand
if (-not $docker) {
  Write-Host "Docker no esta instalado o no se encuentra en PATH." -ForegroundColor Red
  Write-Host "Instala Docker Desktop con WSL2 antes de continuar." -ForegroundColor Yellow
  exit 1
}
$dockerBin = Split-Path -Parent $docker
if ($env:Path -notlike "*$dockerBin*") {
  $env:Path = "$dockerBin;$env:Path"
}

if ($ResetDb) {
  Write-Host "Deteniendo contenedores y limpiando volumenes locales..." -ForegroundColor Yellow
  & $docker compose -f $ComposeFile down -v
  exit 0
}

if ($Down) {
  Write-Host "Deteniendo stack local..." -ForegroundColor Yellow
  & $docker compose -f $ComposeFile down
  exit 0
}

& $docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host "Docker Desktop no esta en ejecucion. Abre Docker Desktop y espera a que muestre 'Engine running'." -ForegroundColor Red
  exit 1
}

$lanIp = Get-LanIp
$env:LOCAL_CORS_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081,http://127.0.0.1:8081,http://$lanIp`:3000,http://$lanIp`:8081"
if ($LanWeb) {
  $env:LOCAL_API_URL = "http://$lanIp`:8082/api"
} else {
  $env:LOCAL_API_URL = "http://localhost:8082/api"
}

$composeArgs = @("compose", "-f", $ComposeFile, "up", "-d")
if ($Build -or $LanWeb) {
  $composeArgs += "--build"
}

Write-Host "Levantando Boston Club local (API build URL: $($env:LOCAL_API_URL))..." -ForegroundColor Cyan
& $docker @composeArgs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if ($SeedAdmin) {
  Write-Host "Ejecutando setup inicial (admin + ClubSettings)..." -ForegroundColor Cyan
  & $docker compose -f $ComposeFile exec -T backend node setup-admin.js
}

Write-Host ""
Write-Host "=== BOSTON CLUB LOCAL LISTO ===" -ForegroundColor Green
Write-Host "Web / Cliente : http://localhost:3000"
Write-Host "Panel Admin   : http://localhost:3000/admin"
Write-Host "API Health    : http://localhost:8082/api/health"
Write-Host "Mailpit Inbox : http://localhost:8025"
Write-Host "Expo API LAN  : http://$lanIp`:8082/api"
Write-Host ""
Write-Host "Nota: ejecuta -SeedAdmin la primera vez para crear el admin y ClubSettings." -ForegroundColor Gray

if ($StartMobile) {
  $MobileDir = Join-Path $RepoRoot "mobile"
  $env:EXPO_PUBLIC_API_URL = "http://$lanIp`:8082/api"
  Write-Host "Iniciando Expo con EXPO_PUBLIC_API_URL=$($env:EXPO_PUBLIC_API_URL)..." -ForegroundColor Cyan
  Push-Location $MobileDir
  try {
    npx expo start --go
  } finally {
    Pop-Location
  }
}
