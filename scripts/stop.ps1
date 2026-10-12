# Apaga la API, la web y la base de datos de desarrollo
# Uso: .\scripts\stop.ps1   (o: npm run stop)
Set-Location (Split-Path -Parent $PSScriptRoot)

foreach ($puerto in 3000, 3001) {
  Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}
docker compose stop postgres
Write-Host "Todo apagado (API, web y base de datos)." -ForegroundColor Green
