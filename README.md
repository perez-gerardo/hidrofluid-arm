# Hidrofluid Service AI — Sistema ARM

Tesis de grado TECSUP 2026 · Diseño y Desarrollo de Software.

Es un sistema de gestión de relaciones con clientes asistida por agentes (ARM) para **HIDROFLUID SERVICE S.A.C.**, organizado en tres pilares:

| Pilar | Qué incluye |
|---|---|
| **Captar** | GeoScraper (búsqueda de negocios cercanos con OpenStreetMap), Campañas, Meta Ads |
| **Convertir** | Leads, WhatsApp, Clientes (embudo comercial), Cotizaciones (PDF con plantilla oficial, factura o boleta) |
| **Operar** | Órdenes de trabajo, Calendario |

Campañas, Meta Ads, WhatsApp, Leads y el Centro de agentes muestran **datos de demostración** hasta que se integren la Meta Marketing API, la WhatsApp Cloud API y Claude.

---

## Estructura

```
hidrofluid-service-ai/
├── apps/
│   ├── api/              Backend NestJS 11 (puerto 3001)
│   │   └── src/modules/  auth · users · clientes · prospeccion · cotizaciones
│   │                     ordenes · actividades (calendario) · dashboard · meta
│   └── web/              Frontend Next.js 15 (puerto 3000)
│       └── src/features/ una carpeta por pantalla del menú
├── packages/database/    Esquema de Prisma y migraciones
├── scripts/              simulacion.mjs · generar-cotizaciones.mjs
├── docs/
│   ├── MONOGRAFIA/             Documento de tesis (original y v2 ARM)
│   ├── capturas-pivot/         Capturas del sistema actual
│   ├── cotizaciones-generadas/ PDF de ejemplo
│   └── archivo-v1/             Documentación de la versión anterior
├── CEREBRO TESIS/        Bóveda Obsidian: estado actual, plan, diario y sprints
├── docker-compose.yml    PostgreSQL 16 para desarrollo
└── render.yaml           Despliegue en Render
```

---

## Arranque local

1. Encender **Docker Desktop**.
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Copiar las variables de entorno y completarlas. Las claves de API nunca se suben al repositorio.
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```
4. Aplicar las migraciones:
   ```bash
   npx prisma migrate deploy --schema=packages/database/schema.prisma
   ```
5. Levantar todo:
   - **Windows:** `.\start-dev.ps1`
   - **Mac:** `./start-dev.sh`

| | |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:3001/api/v1 |
| Usuario | `admin@hidrofluid.com` / `Admin123!` |

---

## Scripts útiles

```bash
node scripts/simulacion.mjs             # carga 4 empresas y 2 personas con su flujo completo
node scripts/generar-cotizaciones.mjs   # exporta todas las cotizaciones en PDF a docs/cotizaciones-generadas
cd apps/api && npx jest                 # pruebas unitarias
```

---

## Stack

Next.js 15 · React 19 · Tailwind 4 · Leaflet · Recharts · NestJS 11 · Prisma · PostgreSQL 16 · pdfmake · OpenStreetMap · Brevo · Render.

**Planificado:** Meta Marketing API, WhatsApp Cloud API, Conversions API, Anthropic Claude y Higgsfield.

## Equipo

| Rol | Persona |
|---|---|
| Desarrollo | Gerardo David Perez Antonio · Santiago Agustín Salas Perez |
| Asesor | Jaime Gómez — TECSUP Lima |
