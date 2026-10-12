# Arranca el entorno de desarrollo en Windows (con recarga automática)
# Uso: .\scripts\start-dev.ps1   (requiere Docker Desktop encendido y apps/api/.env configurado)
# La API y la web corren OCULTAS (sin ventanas de terminal); su salida queda en logs\. Para apagar: .\scripts\stop.ps1

# Siempre se trabaja desde la raíz del repositorio, se ejecute desde donde se ejecute
Set-Location (Split-Path -Parent $PSScriptRoot)
New-Item -ItemType Directory -Force logs | Out-Null

Write-Host "Levantando PostgreSQL (Docker)..." -ForegroundColor Cyan
docker compose up -d postgres

Write-Host "Iniciando API NestJS en http://localhost:3001/api/v1 (oculta)..." -ForegroundColor Green
Start-Process cmd -ArgumentList "/c", "npm run start:dev" -WorkingDirectory "$PWD\apps\api" -WindowStyle Hidden `
  -RedirectStandardOutput "$PWD\logs\api.log" -RedirectStandardError "$PWD\logs\api.err.log"

Write-Host "Iniciando web Next.js en http://localhost:3000 (oculta)..." -ForegroundColor Blue
Start-Process cmd -ArgumentList "/c", "npm run dev" -WorkingDirectory "$PWD\apps\web" -WindowStyle Hidden `
  -RedirectStandardOutput "$PWD\logs\web.log" -RedirectStandardError "$PWD\logs\web.err.log"

Write-Host ""
Write-Host "Listo (la primera carga de cada página tarda unos segundos). Usuario: admin@hidrofluid.com / Admin123!" -ForegroundColor White
Write-Host "Salida en logs\api.log y logs\web.log. Apagar: .\scripts\stop.ps1" -ForegroundColor White
