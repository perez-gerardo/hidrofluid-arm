# 🧠 CONTEXTO GENERAL — HIDROFLUID SERVICE AI
> **Instrucción para IAs:** Lee este documento completo antes de escribir código o dar recomendaciones.
> Este es el documento de verdad del proyecto. Contiene decisiones arquitectónicas definitivas,
> stack acordado, estructura de repo y estado actual del avance.

---

## 👤 Equipo de Desarrollo

| Rol | Persona | GitHub |
|-----|---------|--------|
| Desarrollador Principal / Arquitecto | Gerardo Perez | `perez-gerardo` |
| Desarrollador Frontend | `Santiago Salas` | — |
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
4. Automatice flujos post-servicio (notificaciones) usando eventos internos + webhooks a n8n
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
| **@nestjs/throttler** | latest | Rate limiting global (`APP_GUARD`) + límite específico en login |
| **@nestjs/event-emitter** | latest | Eventos internos síncronos entre módulos (`ot.completada`, `cliente.creado`, `contenido.aprobado`) |
| **ioredis** | latest | Cache persistente (KPIs de dashboard) — ver nota más abajo |
| **helmet** | latest | Cabeceras HTTP de seguridad |

> **¿Por qué Monolito Modular y NO Microservicios?**
> Para 2 desarrolladores de tesis, los microservicios requieren orquestar deployments independientes, mensajería (Kafka/RabbitMQ), service discovery y DevOps dedicado. Con NestJS modular se obtienen los mismos principios (SOLID, separación de responsabilidades, DI) con un solo deploy. Cada módulo ya está desacoplado para extraerse como microservicio si HIDROFLUID escala en el futuro.

---

### 🗄️ Base de Datos y Persistencia

| Tecnología | Uso |
|-----------|-----|
| **PostgreSQL 16** | Base de datos relacional principal |
| **Prisma ORM** | Migraciones, type-safety, queries |
| **Redis 7** | Cache persistente de KPIs (`RedisCacheService`, TTL corto) — degrada a cache-miss si no está disponible |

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

#### Comunicación ASÍNCRONA (eventos internos + webhooks n8n)
**Implementado realmente** (se descartó BullMQ — nunca llegó a tener un worker; las únicas tareas
que se necesitaban encolar eran disparos de webhook, ya cubiertos por `@nestjs/event-emitter` +
`fetch` fire-and-forget, sin justificar la infraestructura de colas):
```
OT marcada como COMPLETADA
  → eventEmitter.emit('ot.completada', {...})
  → MarketingService crea borrador de ContenidoMarketing automáticamente
  → AutomationsService envía webhook a N8N_WEBHOOK_OT_COMPLETADA (si está configurado)
```

#### Dashboard en tiempo real
**No implementado con SSE** — se descartó a favor de algo más simple y suficiente para el caso de
uso real: el backend expone `GET /dashboard/kpis?dias=N`, cacheado en Redis (TTL ~20s) para que
navegar entre páginas no vuelva a golpear la base de datos. El frontend pide ese endpoint al
montar la vista; no hay push del servidor. Para un dashboard interno de unos pocos usuarios
concurrentes, el polling/cache resuelve el mismo problema sin la complejidad de mantener
conexiones SSE abiertas.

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
- **Estado real:** El lado del backend está implementado (`AutomationsService`, módulo
  `automations/`) — escucha 3 eventos internos y dispara un webhook firmado
  (header `X-Automation-Secret`) a una URL leída de variable de entorno por cada uno:
  - `cliente.creado` → `N8N_WEBHOOK_CLIENTE_CREADO`
  - `ot.completada` → `N8N_WEBHOOK_OT_COMPLETADA` (incluye datos del cliente y del trabajo realizado)
  - `contenido.aprobado` → `N8N_WEBHOOK_CONTENIDO_APROBADO` (payload rico para publicar en redes)
  Si la variable de entorno correspondiente no está configurada, el evento solo se loguea como
  warning — no rompe el flujo principal.
- **Lo que falta:** n8n en sí no está desplegado en Railway todavía, así que ningún workflow
  visual (seguimiento 24h/72h, bienvenida, alertas de stock) existe aún — el backend ya tiene
  el punto de entrada listo para cuando se configure.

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
hidrofluid-service-ai/          ← Repo principal
│
├── apps/
│   ├── web/                    ← Next.js 15 (Frontend)
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (auth)/
│   │       │   │   └── login/page.tsx
│   │       │   └── (dashboard)/
│   │       │       ├── layout.tsx          ← Sidebar + Header
│   │       │       ├── dashboard/          ← KPIs (ADMIN/GERENTE)
│   │       │       ├── clientes/           ← CRM (ADMIN/GERENTE)
│   │       │       ├── cotizaciones/       ← (ADMIN/GERENTE)
│   │       │       ├── ordenes/            ← Órdenes de Trabajo (todos los roles)
│   │       │       ├── staff/              ← Personal/RRHH (ADMIN/GERENTE)
│   │       │       ├── ia/                 ← Generador IA (ADMIN/GERENTE)
│   │       │       ├── agentes/            ← Config proveedores IA/Cloudinary (ADMIN/GERENTE)
│   │       │       ├── contenido/          ← Banco de Contenido (ADMIN/GERENTE)
│   │       │       ├── automatizaciones/   ← Vista informativa de webhooks n8n
│   │       │       └── reportes/           ← (ADMIN/GERENTE)
│   │       ├── components/{layout,ui,settings,providers}/
│   │       ├── features/<modulo>/components/   ← un *View.tsx por módulo (no hooks/ ni services/ separados)
│   │       ├── middleware.ts                    ← auth + control de acceso por rol y ruta
│   │       └── lib/
│   │           ├── api.ts                  ← axios con interceptor JWT + cache en memoria (cachedGet)
│   │           ├── server-api.ts           ← fetch desde Server Components (serverFetch)
│   │           └── auth.ts                 ← next-auth config
│   │
│   └── api/                    ← NestJS (Backend)
│       └── src/
│           ├── modules/
│           │   ├── auth/         ← JWT, Guards, Passport strategies
│           │   ├── users/        ← Usuarios del sistema y roles
│           │   ├── clientes/     ← CRM completo
│           │   ├── cotizaciones/ ← CRUD + transiciones + export DOCX
│           │   ├── ordenes/      ← Work Orders (OT) + upload Cloudinary
│           │   ├── cloudinary/   ← Subida/borrado de imágenes y media
│           │   ├── ia/           ← Integración Gemini + Hugging Face (cascada de imágenes)
│           │   ├── agentes/      ← Credenciales cifradas de proveedores IA/Cloudinary
│           │   ├── marketing/    ← Banco de Contenido + payload/callback n8n
│           │   ├── automations/  ← Listeners de eventos → webhooks n8n
│           │   ├── cache/        ← RedisCacheService (cache persistente, no en memoria)
│           │   └── dashboard/    ← KPIs (cacheados en Redis)
│           ├── common/
│           │   ├── decorators/            ← @Roles(), @CurrentUser()
│           │   ├── guards/                ← JwtAuthGuard, RolesGuard
│           │   ├── interceptors/          ← Response transformer
│           │   ├── filters/               ← Global exception filter
│           │   └── crypto/                ← SecretCryptoService (AES-256-GCM)
│           └── main.ts
│
├── packages/
│   └── database/               ← Prisma schema compartido
│       ├── schema.prisma       ← Fuente de verdad del modelo de datos
│       ├── migrations/
│       └── prisma/seed.ts      ← seed idempotente (3 cuentas + datos de ejemplo)
│
├── docker-compose.yml          ← PostgreSQL + Redis + n8n (desarrollo local)
├── turbo.json
├── package.json                ← Workspace root
├── .gitignore
├── README.md
└── CONTEXTO_PROYECTO.md        ← Este archivo
```

---

## 📂 Prototipo inicial (histórico)

Antes de converger en el stack definitivo, Santiago avanzó un prototipo visual en React 19 + Vite
(referencia de diseño) y Gerardo uno en NestJS básico. Ninguno de los dos se convirtió en el
producto final — la carpeta `prototype/` que los contenía ya no existe en el repo; todo el código
vivo está en `apps/web` (Next.js 15) y `apps/api` (NestJS 11, reescrito sobre la base conceptual
del prototipo de Gerardo).

---

## 🗄️ Modelo de Datos (Prisma Schema)

> Resumen — la fuente de verdad real es `packages/database/schema.prisma`. 9 modelos, 7 enums.

```prisma
enum Rol              { ADMIN  GERENTE  TECNICO }
enum TipoCliente       { EMPRESA  PERSONA_NATURAL }
enum EstadoCotizacion  { BORRADOR  ENVIADA  APROBADA  RECHAZADA  VENCIDA  CONVERTIDA_OT }
enum EstadoOT          { PENDIENTE  EN_PROCESO  COMPLETADA  CANCELADA }
enum Prioridad         { BAJA  MEDIA  ALTA  URGENTE }
enum TipoImagen        { ANTES  DURANTE  DESPUES  EVIDENCIA_GENERAL }
enum Plataforma        { FACEBOOK  INSTAGRAM  THREADS }   // ContenidoMarketing.plataforma es Plataforma[] (array)
enum EstadoContenido   { BORRADOR  APROBADO  PUBLICADO  RECHAZADO }
enum TipoProveedorIa   { GEMINI  CLOUDINARY  OLLAMA }
enum EstadoAgente      { CONECTADO  ERROR  NO_CONFIGURADO  INACTIVO }

model User {
  id, email, password (bcrypt), nombre, apellido, telefono?, rol, activo
  → ordenesComoTecnico (OrdenTrabajo[])
}

model Cliente {
  id, tipoCliente, nombre, razonSocial?, ruc? (único), contactoPrincipal?,
  telefono, email?, direccion?, notas?, activo
  → cotizaciones, equipos, ordenes
}

model Equipo {
  id, clienteId, nombre, marca?, modelo?, serie?, descripcion?, activo
  → ordenes   // modelo existe, sin controller/service propio todavía
}

model Cotizacion {
  id, numero (COT-YYYY-NNN, único), clienteId, descripcion, items (JSON),
  subtotal, igv, total (Decimal), moneda ("PEN"|"USD"), estado, validaHasta, notas?
  → orden (OrdenTrabajo? — relación 1:1, una cotización aprobada genera exactamente una OT)
}

model OrdenTrabajo {
  id, numero (OT-YYYY-NNN, único), cotizacionId (único), clienteId, equipoId?, tecnicoId,
  estado, prioridad, problemaReportado, tecnicosApoyo?, diagnostico?, trabajoRealizado?,
  observaciones?, costoEjecutado? (Decimal), fechaInicio, fechaFin?
  → cotizacion, cliente, equipo?, tecnico, imagenes[], contenidos[]
}

model Imagen {
  id, ordenId, url (Cloudinary), publicId, tipo, nombre?
}

model ContenidoMarketing {
  id, ordenId?, titulo, texto, hashtags (String[]), imagenUrl?,
  plataforma (Plataforma[]), estado, publicadoAt?, postId?, postUrl?
}

model ConfiguracionAgente {
  id, tipo (único), nombre, modelo, apiKeyCifrada?, apiSecretCifrada?, cloudName?,
  baseUrl?, activo, tokensEntrada, tokensSalida, solicitudes, estado, ultimoError?, ultimaPruebaAt?
  // credenciales cifradas con AES-256-GCM (SecretCryptoService) — nunca en texto plano
}
```

**Índices implementados** (no solo "recomendados" — ya están en migraciones aplicadas):
`Cliente.activo`; `Cotizacion.clienteId/estado/createdAt`;
`OrdenTrabajo.clienteId/tecnicoId/estado/createdAt`; `ContenidoMarketing.estado/ordenId`.

---

## 🔑 Variables de Entorno (Backend)

```env
# Database
DATABASE_URL="postgresql://hidrofluid:secret@localhost:5432/hidrofluid_dev"

# Auth
JWT_SECRET="..."
JWT_EXPIRES_IN="7d"

# Redis (solo cache persistente — no se usa para colas de trabajo)
REDIS_URL="redis://localhost:6379"

# Gemini AI
GEMINI_API_KEY="AIza..."
# Hugging Face — opcional, primer eslabón de la cascada de generación de imágenes IA
HF_ACCESS_TOKEN="hf_..."

# Cifrado de credenciales guardadas en Agentes (IA) — AES-256-GCM
AGENTS_ENCRYPTION_KEY="..."

# Meta Graph API (reservado — aún no se lee en código, publicación a Meta está simulada)
META_APP_ID="..."
META_APP_SECRET="..."
META_PAGE_ACCESS_TOKEN="..."
META_PAGE_ID="..."

# Cloudinary
CLOUDINARY_CLOUD_NAME="..."
CLOUDINARY_API_KEY="..."
CLOUDINARY_API_SECRET="..."

# Resend (reservado — aún no se lee en código, sin worker implementado)
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="noreply@hidrofluid.com"

# Automatización externa / n8n
AUTOMATION_WEBHOOK_SECRET="..."          # firma el callback que n8n llama de vuelta
N8N_WEBHOOK_CLIENTE_CREADO="..."
N8N_WEBHOOK_OT_COMPLETADA="..."
N8N_WEBHOOK_CONTENIDO_APROBADO="..."

# App
PORT=3001
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"
```

---

## 📋 Roles del Sistema

| Rol | Permisos |
|-----|---------|
| `ADMIN` | Acceso total — usuarios, todos los módulos |
| `GERENTE` | En el código real: todo excepto gestión de usuarios (puede editar clientes/cotizaciones, generar y aprobar contenido IA, y administrar credenciales de Agentes — esto último difiere de una versión anterior de esta tabla que decía "solo ADMIN"; confirmado en `agentes.controller.ts`) |
| `TECNICO` | Solo Órdenes de Trabajo: ver y actualizar las suyas (diagnóstico, trabajo realizado, completar), subir fotos. No puede cancelar, reasignar a otro técnico, ni fijar el costo ejecutado — eso es exclusivo de ADMIN/GERENTE |

---

## 📋 Backlog Priorizado (Estado real — junio 2026)

### Fase 1 — Core Operativo
- [x] Scaffold monorepo + Docker Compose funcional
- [x] Prisma schema + primera migración (7 modelos, `packages/database/schema.prisma`)
- [x] Auth: login, JWT, Guards, RolesGuard, decoradores `@CurrentUser()` / `@Roles()`
- [x] Módulo Clientes: CRUD completo (`apps/api/src/modules/clientes/`)
- [x] Módulo OT: CRUD + estados + asignación de técnico + emisión de eventos (`ot.creada`, `ot.completada`)
- [x] Upload imágenes a Cloudinary desde OT — **IMPLEMENTADO** (`CloudinaryService`, endpoint `POST /ordenes/:id/imagenes?tipo=`)
- [x] Frontend: Login + Layout (Sidebar/Navbar)
- [x] Frontend: Módulo Clientes (tabla + formulario — `features/clientes/`)
- [x] Frontend: Módulo OT (lista + kanban + modal detalle + subir foto + botón Generar IA — `features/ordenes/`)
- [x] Frontend: Dashboard con gráficos Recharts — `GET /dashboard/kpis` cacheado en Redis (TTL ~20s), no SSE
- [x] Rate limiting real: `ThrottlerGuard` registrado globalmente (`APP_GUARD`) + límite estricto en login
- [x] Seguridad: `helmet()`, cifrado AES-256-GCM de credenciales, fix de IDOR en OTs, locks de Postgres contra condiciones de carrera en numeración
- [x] Suite de pruebas: 103 E2E (Jest + Supertest, DB de test aislada) + 30 unitarias (jest-mock-extended)
- [ ] Email transaccional (Resend) — **PENDIENTE**, sin worker; se descartó BullMQ (nunca tuvo processor, se retiró del proyecto)

### Fase 2 — Diferenciador IA
- [x] Integración Gemini API (`modules/ia/`, modelo `gemini-1.5-flash`, con fallback local si no hay GEMINI_API_KEY)
- [x] Endpoint `POST /api/v1/ia/generate-post` (recibe `ordenId`, `plataforma`, `tono`)
- [x] Módulo Marketing/Banco de Contenido (`modules/marketing/`) — CRUD + flujo BORRADOR→APROBADO→PUBLICADO
- [x] Endpoint `GET /api/v1/marketing/:id/n8n-payload` — prepara el payload estructurado para enviar a n8n
- [x] Endpoint `POST /api/v1/marketing/publication-callback` — webhook que recibe confirmación de n8n tras publicar
- [x] `@OnEvent('ot.completada')` en `MarketingService` — crea borrador de contenido automáticamente al cerrar OT
- [x] Frontend: Banco de Contenido con filtros, aprobación, rechazo (`features/contenido/`)
- [x] Frontend: Modal "Generar con IA" desde OT completada (en `WorkOrdersView` y en `ContentBankView`)
- [ ] Meta Graph API directa — **NO implementada** (el botón "Publicar" llama a `/aprobar` otra vez; se delegó a n8n)
- [ ] n8n self-hosted en Railway — **PENDIENTE**
- [ ] Flujo n8n: post-OT completada — **PENDIENTE** (el hook webhook está listo en el backend, falta configurar n8n)

### Fase 2 complementaria — Cotizaciones
- [x] Módulo Cotizaciones: CRUD + IGV automático + transiciones de estado + `moneda` (PEN/USD)
- [x] Generación DOCX (`pizzip`, plantilla Word real) de cotizaciones — el export a PDF vía
      `pdfkit` se eliminó (código muerto, sin ningún controller que lo llamara; el flujo real
      siempre fue DOCX)
- [x] Endpoint "Convertir cotización en OT" desde la vista de cotizaciones (`QuotesView.tsx`)

### Fase 3 — Bonus
- [ ] Módulo Equipos: endpoints CRUD para `Equipo` (modelo en schema.prisma, **sin controller/service todavía**)
- [ ] Meta Ads Dashboard (métricas de campañas)
- [ ] Paginación en endpoints (actualmente devuelven todos los registros sin paginación)
- [ ] Módulo Reportes exportar Excel (librería `xlsx` instalada en web, sin integración backend)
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

2. **Cache en Redis vs SSE para el Dashboard (decisión revisada):** Se planeó originalmente SSE para push en tiempo real, pero se descartó — el caso de uso real (pocos usuarios internos consultando KPIs) no necesita push del servidor. Se implementó en su lugar `GET /dashboard/kpis` con cache en Redis de TTL corto: resuelve el mismo problema de "no recalcular todo en cada navegación" con muchísima menos complejidad operativa que mantener conexiones SSE abiertas.

3. **BullMQ retirado del proyecto (decisión revisada):** Se instaló inicialmente para jobs asíncronos (emails, generación de IA), pero nunca llegó a tener un `processor`/worker real — la generación de contenido IA siempre fue síncrona (`POST /ia/generate-post` espera la respuesta de Gemini directamente) y los envíos a n8n son simples llamadas `fetch` fire-and-forget desde `AutomationsService`, sin necesidad de cola. Se eliminó la dependencia (`bullmq`, `@nestjs/bullmq`) como código muerto en vez de mantener infraestructura sin usar.

4. **Meta Graph API — Publicación directa:** Integrar el botón "Publicar en FB/IG" directamente desde el sistema es el diferenciador más visible de la tesis. Convierte un sistema de gestión operativa en una plataforma de marketing integrada. El flujo completo (foto del trabajo → Gemini genera caption → se publica en redes) es demostrable en 30 segundos ante el jurado.

5. **Prisma como única fuente de verdad:** Todo el modelo de datos vive en `packages/database/schema.prisma`. Los tipos generados por Prisma se comparten entre `apps/api` y potencialmente `apps/web` a través del workspace. Esto elimina la duplicación de tipos y garantiza consistencia.

---

## ⚠️ Notas técnicas importantes (descubiertas revisando el código real)

1. **Formato de respuesta API (corregido):** Éxito → `{ exito: true, datos: T, timestamp }`
   (`ResponseInterceptor`). Error → `{ statusCode, error, mensaje, timestamp, path }`
   (`HttpExceptionFilter`) — **sin campo `exito`**, y el texto del error va en `mensaje`, no en
   `error` (`error` es el nombre de la excepción, ej. `"BadRequestException"`). Una versión
   anterior de esta nota decía que los errores también llevaban `exito: false`; no es así.

2. **Prefix global:** Todos los endpoints tienen el prefijo `/api/v1/` (configurado en `main.ts`).

3. **Seed (reescrito):** `packages/database/prisma/seed.ts` crea las 3 cuentas canónicas
   (`admin@hidrofluid.com`, `gerente@hidrofluid.com`, `tecnico@hidrofluid.com`) y, si la base está
   vacía, datos de ejemplo realistas (4 clientes, 4 cotizaciones en distintos estados, 2 OTs, 1
   contenido de marketing). Es idempotente — correrlo de nuevo no duplica datos ni borra los reales,
   y reactiva las 3 cuentas si alguien las desactivó probando el panel de Personal.

4. **Tipos de dominio:** No existe `packages/types/` (se eliminó, estaba vacío). Los tipos viven en
   `apps/web/src/types/domain.ts` (frontend) y se generan desde `@prisma/client` (backend).

5. **Cloudinary implementado:** `CloudinaryService` valida tipo MIME y tamaño máximo (10MB
   imágenes, 100MB video) antes de subir. Usado desde Órdenes (fotos de evidencia) y Marketing
   (media de contenido).

6. **Módulo Equipos ausente:** El modelo `Equipo` existe en Prisma pero no hay
   `equipos.controller.ts` ni `equipos.service.ts` — gap de alcance conocido, no código muerto
   accidental.

7. **Sin paginación:** Los endpoints de clientes, órdenes y cotizaciones devuelven todos los
   registros. Implementar cuando el volumen de datos crezca.

8. **Suite de pruebas real:** 103 casos E2E (Jest + Supertest contra una base `hidrofluid_test`
   aislada, reseteada antes de cada corrida limpia) + 30 unitarias (`jest-mock-extended` mockeando
   Prisma). Cubren auth, RBAC por rol, transiciones de estado, condiciones de carrera, e IDOR.

---

*Última actualización: 28 de junio de 2026*
*Versión del documento: 4.0 (sincronizado contra el código real tras auditoría de seguridad,
limpieza de código muerto y corrección de bugs de lógica)*
