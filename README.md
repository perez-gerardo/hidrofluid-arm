# Sistema Inteligente de Gestión — HIDROFLUID SERVICE S.A.C.

**Tesis de Grado — TECSUP 5to Ciclo | Desarrollo de Software**

> Sistema que centraliza operaciones, usa IA (Gemini) para generar contenido de marketing y publica directamente en redes sociales via Meta Graph API.

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15 + TypeScript + Tailwind + shadcn/ui |
| Backend | NestJS + Prisma + PostgreSQL |
| Cache / Queue | Redis + BullMQ |
| IA | Google Gemini API |
| Social | Meta Graph API (FB/IG) |
| Automatización | n8n (self-hosted) |
| Imágenes | Cloudinary |
| Email | Resend |
| Deploy | Vercel (web) + Railway (api/db/redis/n8n) |

## Estructura

```
apps/web    ← Next.js 15
apps/api    ← NestJS
packages/database  ← Prisma schema
packages/types     ← DTOs compartidos
```

## Inicio rápido

```bash
# 1. Levantar servicios locales
docker-compose up -d

# 2. Instalar dependencias
npm install

# 3. Variables de entorno
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# 4. Migración de base de datos
npm run db:migrate

# 5. Iniciar en desarrollo
npm run dev
```

## Módulos MVP

- **Fase 1**: Auth, CRM Clientes, Órdenes de Trabajo, Dashboard KPIs
- **Fase 2**: Generador IA, Banco de Contenido, Publicación Meta Graph
- **Fase 3**: Cotizaciones, n8n Flows, Meta Ads Dashboard

> Ver `CONTEXTO_PROYECTO.md` para documentación completa del proyecto, decisiones arquitectónicas y modelo de datos.
