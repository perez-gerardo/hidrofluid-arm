# 🧠 CONTEXTO GENERAL — HIDROFLUID SERVICE AI
> **Instrucción para IAs:** Lee este documento completo antes de escribir código o dar recomendaciones.
> Este es el documento de verdad del proyecto. Contiene decisiones arquitectónicas definitivas,
> stack acordado, estructura de repo y estado actual del avance.

---

## 👤 Equipo de Desarrollo

| Rol | Persona | GitHub |
|-----|---------|--------|
| Desarrollador Principal / Arquitecto | Gerardo Perez | `perez-gerardo` |
| Desarrollador Frontend | Santiago Salas | — |
| Asesor Académico | Jaime Gómez | TECSUP |
| Institución | TECSUP Lima | 5to Ciclo — Desarrollo de Software |

**Tipo de proyecto:** Tesis de grado + producto real para empresa cliente (HIDROFLUID SERVICE S.A.C.)

---

## 🏢 La Empresa — HIDROFLUID SERVICE S.A.C.

| Campo | Detalle |
|-------|---------|
| RUC | 20556463680 |
| Dirección | Av. Colectora Mz C Lt 01 Urb. Sucre, Santa Anita, Lima |
| Sector | Automotriz e Industrial |
| Email | hidrofluid@hotmail.com |
| Teléfonos | 946897942 / 971537667 |

### Servicios
- Mantenimiento y reparación de equipos industriales
- Servicio técnico de equipos Karcher y similares
- Alquiler de máquinas y herramientas
- Distribución de repuestos, consumibles e insumos

### Productos que comercializa
- Motores eléctricos trifásicos y monofásicos (0.5 HP — 1000 HP), reductores
- Equipos de taller: pintura, planchado, frenos, diagnóstico automotriz
- Hidrolavadoras (Karcher y otras marcas)
- Insumos: Loctite, lubricantes, abrasivos, EPP, señalización

---

## 🚫 Diagnóstico del Problema

### Operativo
- Toda la gestión se hace en Excel + Google Drive (disperso, sin control de versiones)
- No existe un sistema centralizado de Órdenes de Trabajo (OT)
- Duplicidad de registros, sin historial estructurado de clientes ni equipos
- Sin trazabilidad del estado de cada servicio

### Marketing / Comercial
- La empresa **no tiene área de marketing ni personal dedicado**
- Presencia digital prácticamente inexistente (publicaciones esporádicas)
- No aprovechan las fotos de los trabajos realizados para generar contenido
- Sin seguimiento comercial post-servicio (no hay email automático, no hay WhatsApp)
- Desean invertir en Meta Ads pero no tienen sistema de tracking ni métricas

---

## 🎯 Objetivo del Sistema

Construir un **Sistema Inteligente de Gestión Comercial y Operativa** que:
1. Centralice OTs, clientes y cotizaciones — eliminando Excel definitivamente
2. Genere contenido de marketing automáticamente con IA (Google Gemini) a partir de fotos reales de trabajos
3. Publique ese contenido directamente en Facebook e Instagram via Meta Graph API
4. Automatice flujos post-servicio (emails, notificaciones) usando BullMQ y n8n
5. Muestre métricas de campañas Meta Ads en el dashboard

---

## 🏗️ STACK TECNOLÓGICO DEFINITIVO

### 🖥️ Frontend — `apps/web`

| Tecnología | Versión | Uso |
|-----------|---------|-----|
| **Next.js** | 15 (App Router) | Framework principal — SSR para dashboard |
| **TypeScript** | 5.x | Tipado estático en todo el proyecto |
| **Tailwind CSS** | 4.x | Estilos utilitarios |
| **shadcn/ui** | latest | Componentes UI accesibles y profesionales |
| **Zustand** | 5.x | Estado global del cliente (sin Redux) |
| **React Hook Form + Zod** | latest | Formularios con validación end-to-end |
| **next-auth** | 5.x | Sesión/auth en Next.js (JWT strategy) |
| **Recharts** | 3.x | Gráficos del dashboard |
| **Axios** | latest | Cliente HTTP con interceptors para JWT |

> **¿Por qué Next.js y no React+Vite?**
> El sistema es una app de gestión interna que requiere auth, SSR para el dashboard, API routes, y manejo de sesión. Next.js App Router cubre todo eso nativamente. React+Vite con React Router es una SPA sin SSR — válida para prototipos, pero no para producción con auth y SEO.

---

### ⚙️ Backend — `apps/api`

| Tecnología | Versión | Uso |
|-----------|---------|-----|
| **NestJS** | 11.x | Framework backend (Monolito Modular) |
| **TypeScript** | 5.x | Tipado estático |
| **Passport.js + JWT** | latest | Autenticación y Guards declarativos |
| **class-validator + class-transformer** | latest | Validación de DTOs |
| **@nestjs/throttler** | latest | Rate limiting por IP y por usuario |
| **BullMQ** | latest | Cola de jobs asíncronos |
| **@nestjs/event-emitter** | latest | Eventos internos síncronos entre módulos |
| **SSE (Server-Sent Events)** | nativo | Push del servidor al cliente para dashboard en tiempo real |

> **¿Por qué Monolito Modular y NO Microservicios?**
> Para 2 desarrolladores de tesis, los microservicios requieren orquestar deployments independientes, mensajería (Kafka/RabbitMQ), service discovery y DevOps dedicado. Con NestJS modular se obtienen los mismos principios (SOLID, separación de responsabilidades, DI) con un solo deploy. Cada módulo ya está desacoplado para extraerse como microservicio si HIDROFLUID escala en el futuro.

---

### 🗄️ Base de Datos y Persistencia

| Tecnología | Uso |
|-----------|-----|
| **PostgreSQL 16** | Base de datos relacional principal |
| **Prisma ORM** | Migraciones, type-safety, queries |
| **Redis 7** | Cache de sesiones + BullMQ queues + rate limiting |

---

### 🔄 Comunicación — Síncrona vs Asíncrona

#### Comunicación SÍNCRONA (HTTP REST)
Usada cuando el usuario necesita la respuesta inmediatamente para continuar:
```
POST /auth/login         → Devuelve JWT token
GET  /clientes           → Lista de clientes para la UI
POST /ordenes            → Crea una OT y devuelve el ID
GET  /dashboard/kpis     → Snapshot actual de métricas
POST /ia/generate-post   → Llama Gemini y devuelve el caption (puede ser lento, ~3-5s)
POST /social/publish     → Llama Meta Graph API y devuelve postId
```

#### Comunicación ASÍNCRONA (BullMQ Queues)
Usada para procesos que pueden ejecutarse en background sin bloquear al usuario:
```
OT marcada como COMPLETADA
  → Job encolado: "email-notificacion" → Worker → Resend API → Email al cliente
  → Job encolado: "ia-content-sugerencia" → Worker → Gemini → Guarda borrador
  → Webhook enviado a n8n → Flujo de seguimiento comercial
```

#### Comunicación en TIEMPO REAL (SSE — Server-Sent Events)
Usada para el dashboard que se actualiza sin que el usuario recargue:
```
Cliente abre /dashboard
  → EventSource conecta a GET /dashboard/stream
  → NestJS emite cada 10s: { otsPendientes, ingresosHoy, leadsNuevos }
  → React actualiza los KPI cards automáticamente
```

> **¿Por qué SSE y no WebSockets?**
> El dashboard solo necesita recibir datos DEL servidor (unidireccional). SSE es más simple,
> no requiere librerías adicionales, funciona perfectamente sobre HTTP/1.1 y es suficiente para este caso.
> WebSockets se justificaría si necesitáramos comunicación bidireccional en tiempo real (ej: chat).

---

### 🤖 Integraciones Externas

#### Google Gemini API (IA Generativa)
- **Uso:** Generar captions, hashtags y sugerencias de contenido para redes sociales a partir del contexto de una OT completada
- **Flujo:** `POST /ia/generate-post { ordenId, plataforma, tono }` → NestJS construye prompt con descripción del trabajo + imágenes → Gemini devuelve JSON estructurado `{ caption, hashtags, sugerenciaImagen }`
- **Modelo:** `gemini-1.5-flash` (rápido y económico para texto)

#### Meta Graph API (Facebook & Instagram)
- **Uso 1 — Publicar contenido:** Botón "Publicar en FB/IG" desde el banco de contenido
  ```
  POST /social/publish { contenidoId, imagenUrl, targetPlatform }
    → NestJS llama Graph API con Page Access Token
    → FB/IG devuelve postId
    → Sistema guarda estado PUBLICADO + URL del post
  ```
- **Uso 2 — Métricas Ads:** Dashboard con impresiones, clics y conversiones de campañas activas
  ```
  GET /social/ads-metrics
    → NestJS consulta Marketing API de Meta
    → Devuelve métricas para pintar en Recharts
  ```
- **Auth requerida:** Page Access Token (long-lived) + permisos: `pages_manage_posts`, `ads_read`

#### Cloudinary
- **Uso:** Upload y optimización de fotos de trabajos reales (las que suben los técnicos en campo)
- **Flujo:** Frontend sube imagen → Cloudinary devuelve URL permanente → Se guarda en DB → Gemini usa esa URL para contexto visual

#### Resend
- **Uso:** Emails transaccionales (confirmación de OT creada, notificación de OT completada, cotizaciones)
- **Ventaja sobre SendGrid:** API más limpia, SDK oficial para Node.js, tier gratuito generoso

#### n8n (Self-hosted)
- **Uso:** Automatizaciones de negocio visuales que el cliente puede modificar sin tocar código
- **Flujos implementados:**
  1. **Post-servicio:** OT completada → espera 24h → email de seguimiento al cliente → si no responde, otro en 72h
  2. **Bienvenida:** Cliente nuevo creado en CRM → email de bienvenida + WhatsApp
  3. **Alerta stock:** (Fase 3) producto por debajo de stock mínimo → notificación al admin
- **Integración:** NestJS envía webhook a n8n cuando ocurre un evento de negocio. n8n orquesta el resto.
- **Deploy:** Self-hosted en Railway (gratis en tier básico)

---

### 🚀 Infraestructura y Deploy

| Servicio | Qué corre ahí | Costo |
|---------|--------------|-------|
| **Vercel** | Frontend (Next.js) | Gratis |
| **Railway** | Backend NestJS + PostgreSQL + Redis + n8n | Gratis (tier) |
| **GitHub Actions** | CI/CD: lint + build en cada PR | Gratis |
| **Cloudinary** | Imágenes | Gratis (25GB) |
| **Resend** | Emails | Gratis (3000/mes) |

> **Docker Compose** solo para desarrollo local. En producción todo corre en Railway.

---

## 📁 Estructura del Repositorio (Monorepo con Turborepo)

```
hidrofluid-service-ai/          ← Repo principal (GitHub: perez-gerardo)
│
├── apps/
│   ├── web/                    ← Next.js 15 (Frontend DEFINITIVO)
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (auth)/
│   │       │   │   └── login/page.tsx
│   │       │   └── (dashboard)/
│   │       │       ├── layout.tsx          ← Sidebar + Navbar
│   │       │       ├── page.tsx            ← Dashboard KPIs + SSE
│   │       │       ├── clientes/           ← CRM
│   │       │       ├── ordenes/            ← Órdenes de Trabajo
│   │       │       ├── contenido/
│   │       │       │   └── generar/        ← Generador IA
│   │       │       └── reportes/
│   │       ├── components/
│   │       │   ├── ui/                     ← shadcn/ui
│   │       │   ├── layout/
│   │       │   ├── dashboard/
│   │       │   ├── clientes/
│   │       │   └── ordenes/
│   │       ├── lib/
│   │       │   ├── api.ts                  ← axios instance con JWT interceptor
│   │       │   └── auth.ts                 ← next-auth config
│   │       └── store/                      ← Zustand stores
│   │
│   └── api/                    ← NestJS (Backend)
│       └── src/
│           ├── modules/
│           │   ├── auth/       ← JWT, Guards, Passport strategies
│           │   ├── users/      ← Usuarios del sistema y roles
│           │   ├── clientes/   ← CRM completo
│           │   ├── ordenes/    ← Work Orders (OT)
│           │   ├── contenido/  ← Banco de contenido + upload Cloudinary
│           │   ├── ia/         ← Integración Gemini API
│           │   ├── social/     ← Meta Graph API (publicar + métricas)
│           │   └── dashboard/  ← KPIs + SSE stream
│           ├── workers/
│           │   ├── email.worker.ts        ← BullMQ → Resend
│           │   └── ia-content.worker.ts   ← BullMQ → Gemini async
│           ├── common/
│           │   ├── decorators/            ← @Roles(), @CurrentUser()
│           │   ├── guards/                ← JwtAuthGuard, RolesGuard
│           │   ├── interceptors/          ← Response transformer, Logger
│           │   └── filters/               ← Global exception filter
│           └── main.ts
│
├── packages/
│   ├── database/               ← Prisma schema compartido
│   │   ├── schema.prisma       ← Fuente de verdad del modelo de datos
│   │   └── migrations/
│   └── types/                  ← DTOs e interfaces TypeScript compartidos
│
├── prototype/                  ← Prototipo de Santiago (React+Vite) — REFERENCIA VISUAL
│   ├── frontend/               ← React 19 + Vite + Tailwind (UI de referencia)
│   └── backend/                ← NestJS básico (referencia de módulos)
│
├── docker-compose.yml          ← PostgreSQL + Redis + n8n (desarrollo local)
├── turbo.json
├── package.json                ← Workspace root
├── .gitignore
├── README.md
└── CONTEXTO_PROYECTO.md        ← Este archivo
```

---

## 📂 Estado Actual del Prototipo (Santiago)

El compañero Santiago avanzó un prototipo usando:
- **Frontend:** React 19 + Vite + Tailwind CSS 4 + React Router 7 + Recharts + Lucide + Motion
- **Backend:** NestJS 11 básico con módulos: `auth`, `clients`, `work-orders`, `ia`, `marketing`, `staff`, `reports`, `automations`, `audit`

**Decisión tomada:** Este prototipo NO se convierte en el producto final. Se integra como `prototype/` en el repo para:
1. Extraer la lógica visual y los componentes como **referencia de diseño**
2. Reutilizar la estructura de módulos del backend NestJS como base
3. Migrar gradualmente a Next.js 15 (el stack definitivo acordado)

**¿Por qué no usar React+Vite como está?**
- No tiene SSR (necesario para dashboard con datos frescos)
- Auth compleja de implementar sin next-auth
- Dos repos separados complican el monorepo y el deploy conjunto

---

## 🗄️ Modelo de Datos (Prisma Schema)

```prisma
enum Rol { ADMIN  GERENTE  TECNICO }
enum EstadoOT { PENDIENTE  EN_PROCESO  COMPLETADA  CANCELADA }
enum Prioridad { BAJA  MEDIA  ALTA  URGENTE }
enum Plataforma { FACEBOOK  INSTAGRAM  AMBOS }
enum EstadoContenido { BORRADOR  APROBADO  PUBLICADO  RECHAZADO }

model User {
  id, email, password, nombre, apellido, telefono, rol, activo
  → relación: ordenes (como técnico asignado)
}

model Cliente {
  id, nombre, empresa, telefono, email, direccion, ruc, notas, activo
  → relaciones: ordenes, cotizaciones
}

model OrdenTrabajo {
  id, numero (OT-2025-001), descripcion, estado, prioridad
  clienteId, tecnicoId, fechaInicio, fechaFin, observaciones, totalCosto
  → relaciones: cliente, tecnico, imagenes, contenidos
}

model Imagen {
  id, url (Cloudinary), publicId, nombre, ordenId
}

model ContenidoMarketing {
  id, titulo, texto, hashtags[], imagenUrl, plataforma, estado
  publicadoAt, postId (Meta), postUrl, ordenId
}

model Cotizacion {
  id, numero (COT-2025-001), clienteId, descripcion
  items (JSON), subtotal, igv, total, estado, validaHasta, notas
}
```

---

## 🔑 Variables de Entorno (Backend)

```env
# Database
DATABASE_URL="postgresql://hidrofluid:secret@localhost:5432/hidrofluid_dev"

# Auth
JWT_SECRET="..."
JWT_EXPIRES_IN="7d"

# Redis
REDIS_URL="redis://localhost:6379"

# Gemini AI
GEMINI_API_KEY="AIza..."

# Meta Graph API
META_APP_ID="..."
META_APP_SECRET="..."
META_PAGE_ACCESS_TOKEN="..."    # Long-lived token (60 días, renovable)
META_PAGE_ID="..."

# Cloudinary
CLOUDINARY_CLOUD_NAME="..."
CLOUDINARY_API_KEY="..."
CLOUDINARY_API_SECRET="..."

# Resend
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="noreply@hidrofluid.com"

# App
PORT=3001
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"
```

---

## 📋 Roles del Sistema

| Rol | Permisos |
|-----|---------|
| `ADMIN` | Acceso total — configuración, usuarios, todos los módulos |
| `GERENTE` | Dashboard completo, reportes, aprobar contenido, ver métricas Meta Ads |
| `TECNICO` | Crear/actualizar OTs, subir fotos, ver sus propias OTs asignadas |

---

## 📋 Backlog Priorizado

### Fase 1 — Core Operativo (MVP mínimo para tesis)
- [ ] Scaffold monorepo + Docker Compose funcional
- [ ] Prisma schema + primera migración
- [ ] Auth: register, login, JWT, Guards, Roles
- [ ] Módulo Clientes: CRUD + búsqueda + paginación
- [ ] Módulo OT: CRUD + estados + asignación de técnico
- [ ] Upload imágenes a Cloudinary desde OT
- [ ] Dashboard KPIs (endpoint + SSE stream)
- [ ] Frontend: Login + Layout (Sidebar/Navbar)
- [ ] Frontend: Módulo Clientes (tabla + formulario)
- [ ] Frontend: Módulo OT (tabla + formulario + cambio de estado)
- [ ] Frontend: Dashboard con gráficos en tiempo real
- [ ] Worker Email: notificación al completar OT (BullMQ + Resend)

### Fase 2 — Diferenciador IA (el "wow factor" de la tesis)
- [ ] Integración Gemini API (módulo `ia`)
- [ ] Endpoint `POST /ia/generate-post`
- [ ] Módulo Banco de Contenido (CRUD + estados)
- [ ] Integración Meta Graph API (módulo `social`)
- [ ] Endpoint `POST /social/publish`
- [ ] Frontend: Módulo Generador IA + vista de aprobación
- [ ] Frontend: Banco de Contenido con botón Publicar
- [ ] n8n self-hosted en Railway
- [ ] Flujo n8n: post-OT completada

### Fase 3 — Bonus si da el tiempo
- [ ] Módulo Cotizaciones (PDF generado)
- [ ] Meta Ads Dashboard (métricas de campañas)
- [ ] Prospección / Pipeline comercial
- [ ] Flujos n8n adicionales (bienvenida, alertas)

---

## 🔗 Links del Proyecto

| Recurso | URL |
|---------|-----|
| **Repositorio GitHub** | `https://github.com/perez-gerardo/hidrofluid-service-ai` |
| **Frontend (Vercel)** | Pendiente de deploy |
| **Backend (Railway)** | Pendiente de deploy |
| **n8n Dashboard** | Pendiente de deploy |

---

## 🛑 Decisiones Técnicas Clave — Para el Documento de Tesis

1. **Monolito Modular vs Microservicios:** Se eligió el monolito modular con NestJS porque para un equipo de 2 desarrolladores en tiempo de tesis, los microservicios añaden overhead de infraestructura (service discovery, mensajería distribuida, deployments independientes) sin beneficios reales a esta escala. La arquitectura modular garantiza el mismo nivel de desacoplamiento y puede evolucionar a microservicios si Hidrofluid escala.

2. **SSE vs WebSockets para el Dashboard:** Server-Sent Events (SSE) es suficiente para el caso de uso de un dashboard (flujo unidireccional servidor→cliente). Es más simple, funciona sobre HTTP estándar y no requiere dependencias adicionales. WebSockets se justificaría para comunicación bidireccional en tiempo real como un chat.

3. **BullMQ vs n8n:** Ambos conviven con roles diferenciados. BullMQ maneja jobs técnicos ligados al código (emails transaccionales, procesamiento de imágenes). n8n maneja flujos de negocio que el usuario final podría ajustar (secuencias de seguimiento, alertas). Esta combinación es el **workflow agéntico** que diferencia la tesis.

4. **Meta Graph API — Publicación directa:** Integrar el botón "Publicar en FB/IG" directamente desde el sistema es el diferenciador más visible de la tesis. Convierte un sistema de gestión operativa en una plataforma de marketing integrada. El flujo completo (foto del trabajo → Gemini genera caption → se publica en redes) es demostrable en 30 segundos ante el jurado.

5. **Prisma como única fuente de verdad:** Todo el modelo de datos vive en `packages/database/schema.prisma`. Los tipos generados por Prisma se comparten entre `apps/api` y potencialmente `apps/web` a través del workspace. Esto elimina la duplicación de tipos y garantiza consistencia.

---

*Última actualización: Mayo 2026 — Gerardo Perez & Santiago Salas*
*Versión del documento: 2.0*
