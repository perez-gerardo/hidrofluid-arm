# Arranca el sistema en modo producción (rápido) para demos y grabaciones en Windows
# Uso: .\scripts\start-demo.ps1   (requiere Docker Desktop encendido)
# La API y la web corren OCULTAS (sin ventanas de terminal); su salida queda en logs\. Para apagar: .\scripts\stop.ps1
# Para programar con recarga automática usa .\scripts\start-dev.ps1 (más lento: compila cada página al abrirla)

# Siempre se trabaja desde la raíz del repositorio, se ejecute desde donde se ejecute
Set-Location (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force logs | Out-Null

Write-Host "Levantando PostgreSQL (Docker)..." -ForegroundColor Cyan
docker compose up -d postgres

Write-Host "Compilando API y web (1-3 minutos)..." -ForegroundColor Cyan
Push-Location apps\api; npx nest build; Pop-Location
Push-Location apps\web; npx next build; Pop-Location

# Si ya hay algo escuchando en los puertos (una ejecución anterior), se cierra para no chocar
foreach ($puerto in 3000, 3001) {
  Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}

Write-Host "Iniciando API en http://localhost:3001/api/v1 (oculta)..." -ForegroundColor Green
Start-Process node -ArgumentList "dist/main" -WorkingDirectory "$PWD\apps\api" -WindowStyle Hidden `
  -RedirectStandardOutput "$PWD\logs\api.log" -RedirectStandardError "$PWD\logs\api.err.log"

Write-Host "Iniciando web en http://localhost:3000 (oculta)..." -ForegroundColor Blue
Start-Process node -ArgumentList "..\..\node_modules\next\dist\bin\next", "start", "--port", "3000" -WorkingDirectory "$PWD\apps\web" -WindowStyle Hidden `
  -RedirectStandardOutput "$PWD\logs\web.log" -RedirectStandardError "$PWD\logs\web.err.log"

# Espera a que respondan (hasta 60 s)
foreach ($url in "http://localhost:3001/api/v1/health", "http://localhost:3000/login") {
  $listo = $false
  for ($i = 0; $i -lt 30 -and -not $listo; $i++) {
    try { $listo = (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { Start-Sleep 2 }
  }
  if (-not $listo) { Write-Host "No respondió ${url}: revisa logs\" -ForegroundColor Red }
}

Write-Host ""
Write-Host "Listo. Usuario: admin@hidrofluid.com / Admin123!   Web: http://localhost:3000   (apagar: .\scripts\stop.ps1)" -ForegroundColor White
