# Hidrofluid Service AI — Sistema ARM

Tesis de grado TECSUP 2026 · Diseño y Desarrollo de Software.

Sistema de gestión de relaciones con clientes asistida por agentes (ARM) para **HIDROFLUID SERVICE S.A.C.**, organizado en tres pilares:

| Pilar | Qué incluye |
|---|---|
| **Captar** | GeoScraper (negocios cercanos con OpenStreetMap), Campañas, Meta Ads |
| **Convertir** | Leads, WhatsApp, Clientes (embudo comercial), Cotizaciones (PDF con plantilla oficial, factura o boleta) |
| **Operar** | Órdenes de trabajo, Calendario |
| **Sistema** | Centro de Agentes, Configuración (conexiones), Usuarios |

Todo trabaja con la base de datos real. Meta, WhatsApp Cloud y Claude están programados y probados; se activan al pegar sus claves en **Configuración → Conectar Meta y WhatsApp** (ver [docs/GUIA_CONEXIONES.md](docs/GUIA_CONEXIONES.md)). Sin claves, el sistema funciona con reglas y registro manual.

---

## Estructura

```
hidrofluid-service-ai/
├── apps/
│   ├── api/                Backend NestJS 11 (puerto 3001)
│   │   ├── src/modules/    auth · users · clientes · prospeccion · cotizaciones · ordenes · actividades
│   │   │                   dashboard · campanas · whatsapp · agentes · meta · webhooks · ai · integraciones
│   │   │                   tiempo-real (SSE) · cache · prisma
│   │   └── test/           pruebas e2e (supertest)
│   └── web/                Frontend Next.js 15 (puerto 3000)
│       └── src/features/   una carpeta por pantalla del menú
├── packages/database/      Esquema de Prisma y migraciones
├── scripts/                arranque (start-demo, start-dev) y utilidades (simulacion, generar-cotizaciones)
├── docs/                   documentación, monografía y capturas (ver docs/README.md)
├── CEREBRO TESIS/          Bóveda Obsidian: estado actual, plan, diario y sprints
├── docker-compose.yml      PostgreSQL 16 para desarrollo
├── render.yaml             Despliegue en Render
└── turbo.json              Monorepo (workspaces apps/* y packages/*)
```

---

## Arranque local

1. Encender **Docker Desktop**.
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Copiar las variables de entorno y completarlas. Las claves nunca se suben al repositorio.
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```
4. Aplicar las migraciones:
   ```bash
   npx prisma migrate deploy --schema=packages/database/schema.prisma
   ```
5. Levantar todo:

   | Para… | Windows | Mac |
   |---|---|---|
   | Demo o grabación (rápido) | `npm run demo` | — |
   | Programar (recarga automática, más lento) | `npm run dev:win` | `./scripts/start-dev.sh` |

| | |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:3001/api/v1 |
| Usuario | `admin@hidrofluid.com` / `Admin123!` (solo en desarrollo) |
| Apagar todo | `npm run stop` |

---

## Comandos útiles

```bash
npm run simulacion      # carga 4 empresas y 2 personas con su flujo completo
npm run cotizaciones    # exporta todas las cotizaciones en PDF a docs/cotizaciones-generadas

cd apps/api && npx jest                                          # pruebas unitarias
cd apps/api && npx jest --config ./test/jest-e2e.json --runInBand   # pruebas e2e (necesitan la BD hidrofluid_test)
cd apps/api && npm run lint        # y lo mismo en apps/web
```

---

## Stack

Next.js 15 · React 19 · Tailwind 4 · Leaflet · Recharts · NestJS 11 · Prisma · PostgreSQL 16 · pdfmake · OpenStreetMap · Brevo · Meta Marketing API · WhatsApp Cloud API · Anthropic Claude · Render.

## Equipo

| Rol | Persona |
|---|---|
| Desarrollo | Gerardo David Perez Antonio · Santiago Agustín Salas Perez |
| Asesor | Jaime Gómez — TECSUP Lima |
