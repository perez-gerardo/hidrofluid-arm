# Arranca el entorno de desarrollo en Windows
# Uso: .\scripts\start-dev.ps1   (requiere Docker Desktop encendido y apps/api/.env configurado)

# Siempre se trabaja desde la raíz del repositorio, se ejecute desde donde se ejecute
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "Levantando PostgreSQL (Docker)..." -ForegroundColor Cyan
docker compose up -d postgres

Write-Host "Iniciando API NestJS en http://localhost:3001/api/v1 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd apps\api; npm run start:dev"

Write-Host "Iniciando web Next.js en http://localhost:3000 ..." -ForegroundColor Blue
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd apps\web; npm run dev"

Write-Host ""
Write-Host "Listo. Usuario: admin@hidrofluid.com / Admin123!" -ForegroundColor White
