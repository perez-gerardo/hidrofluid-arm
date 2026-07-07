# ARQUITECTURA — HIDROFLUID SERVICE AI

## Patrón general: Monolito Modular

NestJS con separación por dominios. NO microservicios para esta tesis.
Cada módulo es autocontenido: controller + service + DTOs.

## Stack definitivo

### Backend (`apps/api`)
- **NestJS 11** — framework principal
- **Prisma ORM 5** — acceso a DB, migraciones, tipos generados
- **PostgreSQL 16** (puerto 5433 vía Docker) — base de datos relacional
- **Redis 7** (`ioredis`) — cache persistente de KPIs del dashboard (TTL ~20s)
- **Passport.js + JWT** — autenticación stateless
- **class-validator + class-transformer** — validación de DTOs
- **@nestjs/throttler** — rate limiting global (registrado como `APP_GUARD`)
- **helmet** — cabeceras HTTP de seguridad
- **@nestjs/event-emitter** — eventos internos entre módulos (desacopla lógica)
- **PizZip** — generación de DOCX desde plantilla Word real

> **BullMQ y SSE se evaluaron y descartaron:**
> - BullMQ: nunca tuvo un worker real. La IA es síncrona; los webhooks a n8n son `fetch` fire-and-forget. Se removió como dependencia sin uso.
> - SSE: reemplazado por cache Redis con TTL corto — suficiente para un dashboard interno de pocos usuarios.

### Frontend (`apps/web`)
- **Next.js 15 (App Router)** — SSR + file-system routing
- **TypeScript** — tipado estático
- **Tailwind CSS 4** — utility-first con tokens `@theme`
- **shadcn/ui** — componentes base (Button, Input, Dialog, etc.)
- **React Hook Form + Zod** — formularios y validación
- **next-auth v5** — sesión y JWT en el cliente
- **Axios** — cliente HTTP con interceptor JWT + `cachedGet` (cache en memoria por ruta)
- **Recharts** — gráficos del dashboard (responsive, declarativo)
- **xlsx (SheetJS)** — exportar reportes a Excel desde el cliente sin round-trip

> **Zustand se removió:** cero stores creados. Estado global = `useSession()` de next-auth; estado de UI = `useState` local por componente.

### Infraestructura
- **Turborepo** — monorepo con cache de builds compartida
- **Docker Compose** — PostgreSQL + Redis + n8n en desarrollo local
- **Vercel** — deploy del frontend (pendiente)
- **Railway** — deploy del backend + DB + Redis + n8n (pendiente)

## Estructura de carpetas

### NestJS — `apps/api/src/modules/<nombre>/`
```
clientes/
├── clientes.module.ts
├── clientes.controller.ts   ← Solo HTTP, delega al service
├── clientes.service.ts      ← Toda la lógica de negocio
├── dto/
│   ├── create-cliente.dto.ts
│   ├── update-cliente.dto.ts
│   └── query-cliente.dto.ts
└── clientes.service.spec.ts ← Tests unitarios
```
**Regla:** El controller NO tiene lógica. Solo valida DTOs y llama al service.

### Next.js — `apps/web/src/features/<nombre>/`
Arquitectura feature-based plana — cada módulo es un único `*View.tsx`:
```
ordenes/
└── components/
    └── WorkOrdersView.tsx   ← fetch + estado + JSX del módulo completo
```
Los tipos de dominio compartidos viven en `apps/web/src/types/domain.ts`.

## Módulos del sistema

| Módulo | Ruta base API | Descripción |
|--------|--------------|-------------|
| `AuthModule` | `/api/v1/auth` | Login, perfil, JWT |
| `UsersModule` | `/api/v1/users` | CRUD usuarios + roles + contraseñas |
| `ClientesModule` | `/api/v1/clientes` | CRM clientes |
| `CotizacionesModule` | `/api/v1/cotizaciones` | CRUD + DOCX + PDF |
| `OrdenesModule` | `/api/v1/ordenes` | OTs + fotos + estados |
| `MarketingModule` | `/api/v1/marketing` | Banco de contenido + publicar + eliminar |
| `MetaModule` | `/api/v1/meta` | Credenciales Meta + publicar FB/IG |
| `IaModule` | `/api/v1/ia` | Generar texto e imagen con IA |
| `AgentesModule` | `/api/v1/agentes` | Config credenciales IA (Gemini/Cloudinary) |
| `AutomationsModule` | `/api/v1/automatizaciones` | Estado de automatizaciones |
| `DashboardModule` | `/api/v1/dashboard` | KPIs en tiempo real |
| `PrismaModule` | — | Servicio DB (global) |

## Flujos de comunicación

### HTTP REST (síncrono)
```
Next.js → Axios (con JWT) → NestJS Controller → Service → Prisma → PostgreSQL
```

### Eventos internos (asíncrono — sin BullMQ)
```
OrdenesService.actualizar() → eventemitter.emit('ot.completada', {...})
                                    ↓
                    AutomationsService (@OnEvent) → fetch POST n8n webhook (fire-and-forget)
                    MarketingService  (@OnEvent) → crea borrador ContenidoMarketing en BD

ClientesService.crear() → eventemitter.emit('cliente.creado', {...})
                                    ↓
                    AutomationsService (@OnEvent) → fetch POST n8n webhook (fire-and-forget)
```

### Cache Redis — capas activas

| Módulo | Clave(s) | TTL | Invalidación |
|--------|----------|-----|-------------|
| Dashboard | `dashboard:kpis:{rangoDias}` | 20 s | Ninguna (datos históricos toleran stale) |
| Clientes | `clientes:lista:{activo}:{limite}` | 20 s | `RedisCacheService.eliminar()` en crear/actualizar/desactivar |
| Usuarios | `users:lista` | 60 s | `RedisCacheService.eliminar()` en crear/actualizar/desactivar |
| Marketing | `marketing:lista:{estado\|todos}` | 25 s | `RedisCacheService.eliminar()` en todas las mutaciones |

**Patrón de invalidación:** usar siempre `cache.eliminar(...claves)` (Redis `DEL`). NUNCA `cache.guardar(key, null, 0)` — Redis rechaza `SET EX=0` con error.

## Flujo de negocio principal

```
1. CLIENTE registrado en CRM
   └── evento 'cliente.creado' → n8n → email de bienvenida al cliente

2. COTIZACIÓN generada (BORRADOR → ENVIADA → APROBADA)
   └── DOCX descargable desde el sistema

3. COTIZACIÓN APROBADA → botón "Convertir en OT"
   └── OrdenesService.crear() valida estado APROBADA, crea OT, cambia cotización a CONVERTIDA_OT

4. TÉCNICO ejecuta la OT
   ├── Sube fotos: POST /ordenes/:id/imagenes (ANTES|DURANTE|DESPUES)
   ├── Agrega diagnóstico, trabajo realizado, observaciones
   └── Cambia estado: PENDIENTE → EN_PROCESO → COMPLETADA

5. OT COMPLETADA
   ├── evento 'ot.completada' → n8n → email de notificación al cliente
   └── MarketingModule crea borrador ContenidoMarketing automáticamente

6. ADMIN/GERENTE ve el borrador en Banco de Contenido
   ├── Puede generar caption mejorado: POST /ia/generate-post {ordenId, plataforma}
   ├── Edita el caption si lo desea
   ├── Aprueba: PATCH /marketing/:id/aprobar → estado APROBADO
   └── Rechaza: PATCH /marketing/:id/rechazar → elimina permanentemente de BD + Meta API (best-effort)
       (No queda ningún registro en estado RECHAZADO — rechazar = borrar)

7. PUBLICAR o ELIMINAR desde el Banco de Contenido
   ├── PATCH /marketing/:id/publicar
         → MetaPublicacionService.publicarContenido()
         → Promise.allSettled para cada plataforma del array
         → Para FACEBOOK: POST /{pageId}/photos (Meta Graph API)
         → Para INSTAGRAM: crear container → poll status → publicar → obtener permalink
         → Upsert en publicaciones_red_social (una fila por plataforma)
         → Si ≥1 plataforma exitosa → estado PUBLICADO en contenido_marketing
         → Si todas fallaron → BadRequestException, contenido queda en APROBADO (reintentable)
   └── DELETE /marketing/:id
         → Elimina posts publicados en Meta (best-effort, Promise.allSettled)
         → Borra registro de BD (contenido_marketing + publicaciones_red_social en cascade)
```

## Integración n8n (automatizaciones de email)

n8n corre en Docker (local) en `localhost:5678`. Tiene 2 workflows activos:

| Workflow | Trigger | Acción |
|----------|---------|--------|
| Cliente Nuevo → Email Bienvenida | `POST /webhook/cliente-creado` | Formatea email HTML + lo envía via SMTP |
| OT Completada → Notificación Cliente | `POST /webhook/ot-completada` | Formatea resumen de servicio + lo envía via SMTP |

Los webhooks los dispara `AutomationsService` en el backend. Si la URL no está configurada,
solo registra un warning — no rompe el flujo principal.

## Integración Meta Graph API (publicación directa)

Módulo `apps/api/src/modules/meta/` — 4 archivos:

| Archivo | Responsabilidad |
|---------|----------------|
| `meta-graph.service.ts` | Cliente HTTP puro hacia Graph API. Publica foto en Facebook (`POST /{pageId}/photos`). Publica en Instagram (2 pasos: container → poll → publish → permalink). **Elimina post publicado** (`DELETE /{postId}` — best-effort, nunca lanza excepción). Mapea errores de Meta a mensajes en español. |
| `meta-credenciales.service.ts` | CRUD de `ConfiguracionMeta` (singleton "default"). Cifra/descifra con `SecretCryptoService`. Fallback a variables de entorno si la BD no tiene nada. |
| `meta-publicacion.service.ts` | Orquestador de publicación y eliminación. `publicarContenido(contenido)` itera plataformas, usa `Promise.allSettled`, hace upsert de `PublicacionRedSocial`, omite reintentar plataformas ya publicadas. `eliminarPostsPublicados(publicaciones[])` llama `MetaGraphService.eliminarPost()` por cada post en estado CONECTADO — best-effort con `Promise.allSettled`. |
| `meta.controller.ts` | `GET /api/v1/meta/credenciales`, `PATCH /api/v1/meta/credenciales`, `POST /api/v1/meta/credenciales/probar` |

## Roles y permisos

| Módulo | ADMIN | GERENTE | TECNICO |
|--------|-------|---------|---------|
| Usuarios (CRUD, contraseñas) | ✅ | ❌ | ❌ |
| Clientes | CRUD | CRUD | ❌ |
| Cotizaciones | CRUD + DOCX + PDF | CRUD + DOCX + PDF | ❌ |
| OTs — ver | ✅ todas | ✅ todas | ✅ solo las suyas |
| OTs — editar (diagnóstico, trabajo) | ✅ | ✅ | ✅ solo las suyas |
| OTs — cambiar estado | ✅ (no reabrir COMPLETADA/CANCELADA) | ✅ (misma regla) | Solo las suyas, no a CANCELADA |
| OTs — costoEjecutado | ✅ | ✅ | ❌ |
| Subir fotos a OT | ✅ | ✅ | ✅ solo a las suyas |
| Dashboard KPIs | ✅ | ✅ | ❌ |
| Generador IA | ✅ | ✅ | ❌ |
| Banco de Contenido | CRUD | Aprobar/Rechazar/Publicar | ❌ |
| Agentes IA (credenciales) | ✅ | ✅ | ❌ |
| Meta (credenciales FB/IG) | ✅ | ✅ | ❌ |
| Reportes | ✅ | ✅ | ❌ |

## Respuesta de la API — formato estándar

```json
{ "exito": true, "datos": { ... }, "timestamp": "2026-07-01T..." }
```

El interceptor global (`TransformInterceptor`) envuelve automáticamente todas las respuestas.
Los errores usan `{ "statusCode": 4xx, "error": "...", "mensaje": "..." }`.
