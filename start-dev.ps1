# Script de inicio para desarrollo local
# Uso: .\start-dev.ps1
# Requiere: Docker Desktop corriendo

Write-Host "🐳 Levantando contenedores..." -ForegroundColor Cyan
docker-compose up -d postgres redis
Start-Sleep -Seconds 3

# Variables de entorno para el backend
$env:DATABASE_URL = "postgresql://hidrofluid:hidrofluid_secret@127.0.0.1:5433/hidrofluid_dev?schema=public"
$env:PORT         = "3002"
$env:JWT_SECRET   = "hidrofluid_dev_secret_cambia_esto_en_produccion_2026"
$env:JWT_EXPIRES_IN = "7d"
$env:FRONTEND_URL = "http://localhost:3000"
$env:NODE_ENV     = "development"

Write-Host "🚀 Iniciando backend NestJS en puerto 3002..." -ForegroundColor Green
Set-Location apps\api
Start-Process powershell -ArgumentList "-NoExit", "-Command", `
  "`$env:DATABASE_URL='postgresql://hidrofluid:hidrofluid_secret@127.0.0.1:5433/hidrofluid_dev?schema=public'; `$env:PORT='3002'; `$env:JWT_SECRET='hidrofluid_dev_secret_cambia_esto_en_produccion_2026'; `$env:JWT_EXPIRES_IN='7d'; `$env:FRONTEND_URL='http://localhost:3000'; `$env:NODE_ENV='development'; npm run start:dev"

Set-Location ..\..\
Write-Host "🌐 Iniciando frontend Next.js en puerto 3000..." -ForegroundColor Blue
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd apps\web; npm run dev"

Write-Host ""
Write-Host "✅ Entorno de desarrollo iniciado:" -ForegroundColor Green
Write-Host "   Frontend:  http://localhost:3000" -ForegroundColor White
Write-Host "   Backend:   http://localhost:3002/api/v1" -ForegroundColor White
Write-Host "   DB:        postgresql://127.0.0.1:5433/hidrofluid_dev" -ForegroundColor White
Write-Host ""
Write-Host "📧 Credenciales de prueba:" -ForegroundColor Yellow
Write-Host "   admin@hidrofluid.com    / Admin123!" -ForegroundColor White
Write-Host "   hidrofluid@hotmail.com  / Hidrofluid2026!" -ForegroundColor White
Write-Host "   gerente@hidrofluid.com  / Gerente123!" -ForegroundColor White
Write-Host "   tecnico@hidrofluid.com  / Tecnico123!" -ForegroundColor White
