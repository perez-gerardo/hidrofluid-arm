#!/bin/bash
# start-dev.sh — arrancar todo el entorno de desarrollo en Mac con un solo comando
# Uso: ./start-dev.sh

set -e

# Asegura que Homebrew y Node estén en el PATH
eval "$(/opt/homebrew/bin/brew shellenv zsh)" 2>/dev/null || true

echo "🐳  Levantando PostgreSQL y Redis..."
docker compose up -d postgres redis
sleep 2

echo "✅  Contenedores listos"
echo ""
echo "🚀  Iniciando Backend NestJS (puerto 3001)..."
osascript -e 'tell app "Terminal" to do script "cd ~/Desktop/hidrofluid-service-ai/apps/api && eval \"$(/opt/homebrew/bin/brew shellenv zsh)\" && npm run start:dev"'

sleep 2

echo "🌐  Iniciando Frontend Next.js (puerto 3000)..."
osascript -e 'tell app "Terminal" to do script "cd ~/Desktop/hidrofluid-service-ai/apps/web && eval \"$(/opt/homebrew/bin/brew shellenv zsh)\" && npm run dev"'

echo ""
echo "✅  Abre http://localhost:3000 en tu navegador"
echo "   admin@hidrofluid.com  /  Admin123!"
