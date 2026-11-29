#!/usr/bin/env bash
# Respaldo de la base de producción (Neon) antes de desplegar migraciones.
# Lee DATABASE_URL de apps/api/.env.produccion (no se imprime) y guarda el volcado fuera del repositorio,
# en ~/Documents/Hidrofluid-respaldos. Neon usa PostgreSQL 18: el pg_dump corre en una imagen oficial postgres:18.
set -euo pipefail
cd "$(dirname "$0")/.."
URL=$(grep '^DATABASE_URL=' apps/api/.env.produccion | head -1 | cut -d= -f2- | tr -d '"')
[ -n "$URL" ] || { echo "No hay DATABASE_URL en apps/api/.env.produccion"; exit 1; }
DESTINO="$HOME/Documents/Hidrofluid-respaldos"
mkdir -p "$DESTINO"
ARCHIVO="$DESTINO/neon-$(date +%Y-%m-%d-%H%M).sql"
docker run --rm postgres:18-alpine pg_dump --no-owner --no-privileges "$URL" > "$ARCHIVO"
echo "Respaldo listo: $ARCHIVO ($(du -h "$ARCHIVO" | cut -f1), $(grep -c '^COPY ' "$ARCHIVO") tablas con datos)"
