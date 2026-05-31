# Sistema Inteligente de Gestión — HIDROFLUID SERVICE S.A.C.

**Tesis de Grado — TECSUP 5to Ciclo | Desarrollo de Software**

> Sistema que centraliza operaciones, usa IA (Gemini) para generar contenido de marketing y publica directamente en redes sociales via Meta Graph API.

---

## Credenciales de acceso (desarrollo local)

| Campo | Valor |
|-------|-------|
| **URL** | `http://localhost:3000` |
| **Email** | `admin@hidrofluid.com` |
| **Password** | `Admin123!` |
| **Rol** | Administrador |

> Para crear más usuarios usar `POST /api/v1/auth/registro` con un token de Admin.

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 15 + TypeScript + Tailwind CSS 4 + Turbopack |
| Backend | NestJS 11 + Prisma 5 + PostgreSQL 16 |
| Auth | JWT + next-auth v5 |
| Cache / Queue | Redis 7 + BullMQ |
| IA | Google Gemini API |
| Social | Meta Graph API (FB/IG) |
| Automatización | n8n (self-hosted) |
| Imágenes | Cloudinary |
| Email | Resend |
| Deploy | Vercel (web) + Railway (api/db/redis/n8n) |

## Estructura

```
apps/web    ← Next.js 15 App Router (frontend)
apps/api    ← NestJS 11 (backend API)
packages/database  ← Prisma schema + migrations
packages/types     ← DTOs compartidos
```

## Inicio rápido

```bash
# 1. Levantar servicios locales (PostgreSQL + Redis + n8n)
docker compose up -d

# 2. Instalar dependencias
npm install

# 3. Variables de entorno
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
# Editar ambos archivos con tus valores

# 4. Migración de base de datos
DATABASE_URL="postgresql://hidrofluid:hidrofluid_secret@localhost:5432/hidrofluid_dev" \
  npx prisma migrate dev --schema=packages/database/schema.prisma

# 5. Crear usuario admin inicial
# Ejecutar el seed desde apps/api/:
node -e "
const bcrypt = require('./node_modules/bcrypt');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url: 'postgresql://hidrofluid:hidrofluid_secret@localhost:5432/hidrofluid_dev' } } });
bcrypt.hash('Admin123!', 10).then(hash =>
  prisma.user.upsert({
    where: { email: 'admin@hidrofluid.com' },
    update: {},
    create: { email: 'admin@hidrofluid.com', password: hash, nombre: 'Gerardo', apellido: 'Perez', rol: 'ADMIN', activo: true }
  })
).then(() => { console.log('Admin creado'); return prisma.\$disconnect(); });
"

# 6. Iniciar en desarrollo
npm run dev --filter=api   # API en :3001
npm run dev --filter=web   # Frontend en :3000 (con Turbopack)
```

## Variables de entorno necesarias

**`apps/api/.env`**
```env
DATABASE_URL="postgresql://hidrofluid:hidrofluid_secret@localhost:5432/hidrofluid_dev"
JWT_SECRET="tu-jwt-secret"
JWT_EXPIRES_IN="7d"
REDIS_URL="redis://localhost:6379"
PORT=3001
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"
```

**`apps/web/.env.local`**
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=tu-nextauth-secret
```

## Módulos implementados

### Fase 1 — Core Operativo ✅
- Auth completo (login, JWT, Guards, Roles)
- Módulo Clientes (CRUD)
- Módulo Cotizaciones (CRUD)
- Módulo Órdenes de Trabajo (CRUD)
- Dashboard UI con navegación completa
- Login con next-auth v5

### Fase 2 — IA y Marketing (en progreso)
- [ ] Generador IA (Gemini)
- [ ] Banco de Contenido
- [ ] Publicación Meta Graph API

### Fase 3 — Bonus
- [ ] Meta Ads Dashboard
- [ ] n8n Flows automáticos
- [ ] Cotizaciones PDF

> Ver `CONTEXTO_PROYECTO.md` para documentación completa del proyecto, decisiones arquitectónicas y modelo de datos.
