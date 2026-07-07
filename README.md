# Sistema Inteligente de Gestión — HIDROFLUID SERVICE S.A.C.

**Tesis de Grado — TECSUP 2026 | Desarrollo de Software**

> Sistema de gestión empresarial integral con IA generativa, automatizaciones n8n y publicación directa en redes sociales vía Meta Graph API.

---

## Acceso rápido (desarrollo local)

| Campo | Valor |
|-------|-------|
| **Frontend** | `http://localhost:3000` |
| **API** | `http://localhost:3001/api/v1` |
| **Email admin** | `admin@hidrofluid.com` |
| **Password** | `Admin123!` |

---

## Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15 + TypeScript + Tailwind CSS 4 + Turbopack |
| Backend | NestJS 11 + Prisma 5 + PostgreSQL 16 |
| Auth | JWT (NestJS) + NextAuth v5 (frontend) |
| Cache | Redis 7 (KPI dashboard, rate limiting) |
| IA texto | Google Gemini API (captions, hashtags, análisis) |
| IA imagen | Hugging Face FLUX.1 → Gemini Imagen → fallback SVG |
| Redes sociales | Meta Graph API (Facebook + Instagram) |
| Automatizaciones | n8n self-hosted (webhooks cliente creado / OT completada) |
| Imágenes | Cloudinary (almacenamiento y transformación) |
| Email | Brevo API (cotizaciones PDF a clientes, sin restricción de destinatario) |
| Documentos | docxtemplater + LibreOffice (DOCX → PDF) |
| Deploy | Vercel (web) + Railway (api + db + redis + n8n) — Sprint 6 |

---

## Estructura del monorepo

```
hidrofluid-service-ai/
├── apps/
│   ├── api/          ← NestJS 11 (puerto 3001)
│   └── web/          ← Next.js 15 App Router (puerto 3000)
├── packages/
│   └── database/     ← Prisma schema + migraciones
├── docs/             ← Documentación técnica (leer LEER_PRIMERO.md)
└── docker-compose.yml
```

---

## Inicio rápido

```bash
# 1. Servicios Docker (PostgreSQL + Redis + n8n)
docker compose up -d

# 2. Dependencias
npm install

# 3. Variables de entorno
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
# Editar ambos con tus valores reales

# 4. Migrar base de datos
npx prisma migrate dev --schema=packages/database/schema.prisma

# 5. Seed inicial (admin + datos de ejemplo)
cd apps/api && npx ts-node -r tsconfig-paths/register ../../packages/database/prisma/seed.ts

# 6. Desarrollar
npm run dev          # Levanta api (:3001) y web (:3000) en paralelo con Turbopack
```

---

## Variables de entorno

### `apps/api/.env` (ver `.env.example` para la lista completa)

```env
# Base de datos
DATABASE_URL="postgresql://hidrofluid:hidrofluid_secret@localhost:5433/hidrofluid_dev"
JWT_SECRET="secreto-muy-largo-y-seguro"
JWT_EXPIRES_IN="7d"
REDIS_URL="redis://localhost:6379"

# IA
GEMINI_API_KEY="AIza..."
HF_ACCESS_TOKEN="hf_..."

# Cloudinary (imágenes)
CLOUDINARY_CLOUD_NAME="..."
CLOUDINARY_API_KEY="..."
CLOUDINARY_API_SECRET="..."

# Brevo (email transaccional)
BREVO_API_KEY="xkeysib-..."
BREVO_FROM_EMAIL="noreply@tuempresa.com"
BREVO_FROM_NAME="Hidrofluid Service S.A.C."

# Meta Graph API
META_APP_ID="..."
META_APP_SECRET="..."
META_PAGE_ID="..."
META_IG_USER_ID="..."

# n8n webhooks
N8N_WEBHOOK_CLIENTE_CREADO="http://localhost:5678/webhook/cliente-creado"
N8N_WEBHOOK_OT_COMPLETADA="http://localhost:5678/webhook/ot-completada"
AUTOMATION_WEBHOOK_SECRET="secreto-n8n"

PORT=3001
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"
```

### `apps/web/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=secreto-nextauth-largo
```

---

## Módulos implementados (Sprint 5 — julio 2026)

| Módulo | Estado | Descripción |
|--------|--------|-------------|
| Auth JWT + Roles (ADMIN / GERENTE / TÉCNICO) | ✅ | Guards, rate limiting (20 req/60s), refresh token |
| CRM Clientes | ✅ | CRUD completo, búsqueda, filtros |
| Cotizaciones | ✅ | CRUD + DOCX + PDF + envío por email (Brevo) |
| Órdenes de Trabajo | ✅ | Estados, técnicos de apoyo, inversión real, dirección |
| Gestión de Staff | ✅ | Usuarios internos, roles, activar/desactivar |
| Dashboard KPIs | ✅ | Métricas en tiempo real, caché Redis (5 min), gráficos |
| Reportes | ✅ | Exportación Excel, filtros por fecha |
| Generación de contenido IA | ✅ | Gemini + FLUX.1 + flyer compuesto con Sharp |
| Banco de Contenido Marketing | ✅ | BORRADOR → APROBADO → PUBLICADO |
| Publicación Meta Graph API | ✅ | Facebook + Instagram, token larga duración (60 días) |
| Automatizaciones n8n | ✅ | Email bienvenida cliente, notificación OT completada |
| Configuración Agentes IA | ✅ | Credenciales cifradas AES-256-GCM, multi-proveedor |
| Tests automatizados | ✅ | 133 pruebas (103 E2E + 30 unitarias) — ver `docs/TESTING.md` |
| Deploy Railway / Vercel | 🔄 | Sprint 6 |

---

## Tests

```bash
# Unitarios (desde apps/api/)
npx jest --testPathPattern "\.spec\.ts$"

# E2E — requiere Docker corriendo y DB de test migrada
npx jest --config ./test/jest-e2e.json --runInBand
```

Ver `docs/TESTING.md` para instrucciones completas, reset de DB de test y convenciones.

---

## Documentación técnica

| Archivo | Contenido |
|---------|-----------|
| `CONTEXTO_PROYECTO.md` | Empresa, problema, objetivos de tesis |
| `docs/LEER_PRIMERO.md` | **Empezar aquí** — índice de toda la documentación |
| `docs/ARQUITECTURA.md` | Decisiones de diseño, flujos, módulos |
| `docs/BASE_DE_DATOS.md` | Modelo de datos completo, reglas de negocio |
| `docs/ESTANDARES.md` | Convenciones de código, patrones reales |
| `docs/TESTING.md` | Suite de 133 pruebas, comandos, convenciones |
| `docs/LIBRERIAS.md` | Inventario de dependencias y decisiones técnicas |
| `docs/GUARDRAILS.md` | Lo que NUNCA hacer en este proyecto |
| `docs/SPRINTS.md` | Historial de sprints y estado actual |

---

## Equipo

| Rol | Persona |
|-----|---------|
| Arquitectura / Backend | Gerardo David Perez Antonio |
| Frontend / Integraciones | Santiago Agustín Salas Perez |
| Asesor | Jaime Gómez — TECSUP Lima |
