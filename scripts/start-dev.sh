#!/bin/bash
# Arranca el entorno de desarrollo en Mac
# Uso: ./scripts/start-dev.sh   (requiere Docker Desktop encendido y apps/api/.env configurado)

set -e
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
eval "$(/opt/homebrew/bin/brew shellenv zsh)" 2>/dev/null || true

echo "Levantando PostgreSQL (Docker)..."
cd "$RAIZ" && docker compose up -d postgres

echo "Iniciando API NestJS en http://localhost:3001/api/v1 ..."
osascript -e "tell app \"Terminal\" to do script \"cd '$RAIZ/apps/api' && npm run start:dev\""

echo "Iniciando web Next.js en http://localhost:3000 ..."
osascript -e "tell app \"Terminal\" to do script \"cd '$RAIZ/apps/web' && npm run dev\""

echo ""
echo "Listo. Usuario: admin@hidrofluid.com / Admin123!"
