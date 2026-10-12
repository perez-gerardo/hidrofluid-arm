# Arranca el sistema en modo producción (rápido) para demos y grabaciones en Windows
# Uso: .\scripts\start-demo.ps1   (requiere Docker Desktop encendido)
# Para programar con recarga automática usa .\scripts\start-dev.ps1 (más lento: compila cada página al abrirla)

# Siempre se trabaja desde la raíz del repositorio, se ejecute desde donde se ejecute
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "Levantando PostgreSQL (Docker)..." -ForegroundColor Cyan
docker compose up -d postgres

Write-Host "Compilando API y web (1-3 minutos)..." -ForegroundColor Cyan
Push-Location apps\api; npx nest build; Pop-Location
Push-Location apps\web; npx next build; Pop-Location

Write-Host "Iniciando API en http://localhost:3001/api/v1 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='API Hidrofluid :3001'; cd apps\api; node dist/main"

Write-Host "Iniciando web en http://localhost:3000 ..." -ForegroundColor Blue
Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$host.UI.RawUI.WindowTitle='WEB Hidrofluid :3000'; cd apps\web; npx next start --port 3000"

Write-Host ""
Write-Host "Listo. Usuario: admin@hidrofluid.com / Admin123!  (no cierres las dos ventanas nuevas)" -ForegroundColor White
