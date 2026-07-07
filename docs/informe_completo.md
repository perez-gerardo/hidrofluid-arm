# INFORME TÉCNICO COMPLETO — HIDROFLUID SERVICE AI
> Proyecto de Tesis — TECSUP Lima 2026  
> Carrera: Desarrollo de Software · 5to Ciclo  
> **Equipo:** Gerardo David Perez Antonio (arquitecto/backend) · Santiago Agustín Salas Perez (frontend)  
> **Asesor:** Jaime Gómez — TECSUP Lima  
> **Fecha:** Julio 2026

---

## 1. RESUMEN EJECUTIVO

**HIDROFLUID SERVICE AI** es un sistema de gestión empresarial integral con inteligencia artificial diseñado para **HIDROFLUID SERVICE S.A.C.**, empresa de servicios técnicos industriales ubicada en Santa Anita, Lima, Perú (RUC: 20556463680). El sistema automatiza la gestión operativa de órdenes de trabajo, cotizaciones y clientes, y genera contenido de marketing con IA directamente desde las fotos de los trabajos realizados, publicándolo en Facebook e Instagram de forma automática.

**Problema resuelto:** La empresa gestionaba todo en Excel y Google Drive sin trazabilidad, sin automatización de marketing y sin herramienta centralizada. El sistema elimina ese proceso manual y convierte cada trabajo realizado en una oportunidad de marketing.

**Resultado:** Sistema web completo en producción local con 13 módulos funcionales, 137+ pruebas automatizadas, integración real con Meta Graph API (publicación verificada en vivo el 7-Jul-2026), generación de imágenes con IA sin costo adicional, y arquitectura lista para deploy en Railway/Vercel.

---

## 2. EMPRESA CLIENTE

| Campo | Detalle |
|-------|---------|
| **Razón social** | HIDROFLUID SERVICE S.A.C. |
| **RUC** | 20556463680 |
| **Dirección** | Av. Colectora Mz C Lt 01 Urb. Sucre, Santa Anita, Lima |
| **Sector** | Automotriz e Industrial |
| **Email** | hidrofluid@hotmail.com |
| **Teléfonos** | 946897942 / 971537667 |

### Servicios que ofrece
- Mantenimiento y reparación de equipos industriales (hidráulicos, neumáticos)
- Servicio técnico de equipos Karcher y similares
- Alquiler de máquinas y herramientas
- Distribución de repuestos, consumibles e insumos

### Diagnóstico del problema
| Área | Problema identificado |
|------|-----------------------|
| Operativa | Todo en Excel y Google Drive — sin trazabilidad ni historial |
| Órdenes de Trabajo | Sin sistema centralizado — duplicidades frecuentes |
| Clientes | Sin CRM — registros dispersos en distintos archivos |
| Marketing | Sin área dedicada — publicaciones esporádicas e inconsistentes |
| Facturación | Cotizaciones en Word — sin control de estados ni versiones |

---

## 3. ARQUITECTURA DEL SISTEMA

### 3.1 Patrón arquitectónico: Monolito Modular

Se eligió **Monolito Modular con NestJS** en lugar de microservicios. Para un equipo de 2 desarrolladores en tiempo de tesis, los microservicios requieren orquestar deployments independientes, service discovery y DevOps dedicado sin beneficio real a esta escala. NestJS modular garantiza los mismos principios SOLID con un solo deploy.

```
hidrofluid-service-ai/          ← Monorepo Turborepo
├── apps/
│   ├── api/                    ← Backend NestJS 11 (puerto 3001)
│   │   └── src/modules/        ← 13 módulos independientes
│   └── web/                    ← Frontend Next.js 15 (puerto 3000)
│       └── src/features/       ← 1 View por módulo (feature-based)
└── packages/
    └── database/               ← Prisma schema (fuente de verdad única)
        └── schema.prisma
```

### 3.2 Flujo de comunicación

```
Next.js → Axios (JWT interceptor) → NestJS Controller → Service → Prisma → PostgreSQL
                                                                 ↓
                                                         RedisCacheService (TTL)
                                                                 ↓
Módulo IA → Gemini API (texto) → Pollinations.ai (imagen) → Gemini Imagen → Unsplash → SVG
                  ↓
Meta Graph API → Facebook Page + Instagram Business Account
                  ↓
n8n Webhooks → Email (SMTP) al cliente
```

### 3.3 Módulos implementados

| # | Módulo | Ruta API | Descripción |
|---|--------|----------|-------------|
| 1 | `AuthModule` | `/api/v1/auth` | Login JWT, perfil, Guards globales |
| 2 | `UsersModule` | `/api/v1/users` | CRUD usuarios, roles, contraseñas, reactivar |
| 3 | `ClientesModule` | `/api/v1/clientes` | CRM clientes con soft delete |
| 4 | `CotizacionesModule` | `/api/v1/cotizaciones` | CRUD, estados, DOCX, PDF, email |
| 5 | `OrdenesModule` | `/api/v1/ordenes` | OTs, fotos Cloudinary, estados, técnicos |
| 6 | `MarketingModule` | `/api/v1/marketing` | Banco de contenido, aprobar, publicar, eliminar |
| 7 | `MetaModule` | `/api/v1/meta` | Credenciales Meta, publicar FB/IG, eliminar posts |
| 8 | `IaModule` | `/api/v1/ia` | Generar texto (Gemini), generar imagen (cascada) |
| 9 | `AgentesModule` | `/api/v1/agentes` | Config credenciales IA cifradas AES-256-GCM |
| 10 | `AutomationsModule` | `/api/v1/automatizaciones` | Estado de n8n webhooks |
| 11 | `DashboardModule` | `/api/v1/dashboard` | KPIs con cache Redis TTL 20s |
| 12 | `PrismaModule` | — | Servicio DB global |
| 13 | `CacheModule` (Redis) | — | RedisCacheService global con DEL real |

---

## 4. STACK TECNOLÓGICO COMPLETO

### 4.1 Backend — `apps/api`

| Tecnología | Versión exacta | Uso en el proyecto |
|------------|---------------|-------------------|
| **Node.js** | 20+ | Runtime JavaScript del servidor |
| **NestJS** | 11.0.1 | Framework principal — módulos, controllers, services, guards |
| **TypeScript** | 5.7.3 | Tipado estático — `any` prohibido en todo el proyecto |
| **Prisma ORM** | 5.22.0 | ORM con type-safety total, migraciones versionadas |
| **PostgreSQL** | 16 (Docker) | Base de datos relacional — 11 tablas, 15 índices |
| **Redis** | 7 (Docker) | Cache persistente — KPIs, clientes, usuarios, marketing |
| **ioredis** | 5.11.0 | Cliente Redis con soporte de comandos DEL nativos |
| **Passport.js** | 0.7.0 | Framework de autenticación con estrategia JWT |
| **passport-jwt** | 4.0.1 | Estrategia JWT para Passport |
| **@nestjs/jwt** | 11.0.2 | Módulo JWT de NestJS (sign + verify) |
| **bcrypt** | 5.1.1 | Hashing de contraseñas con salt adaptativo (10 rondas) |
| **class-validator** | 0.14.4 | Validación de DTOs con decoradores |
| **class-transformer** | 0.5.1 | Serialización/deserialización de objetos |
| **@nestjs/throttler** | 6.5.0 | Rate limiting global como `APP_GUARD` |
| **helmet** | 8.2.0 | Cabeceras HTTP de seguridad |
| **@nestjs/event-emitter** | 3.1.0 | Eventos internos síncronos entre módulos |
| **@nestjs/config** | 4.0.4 | Gestión de variables de entorno |
| **@google/generative-ai** | 0.24.1 | SDK oficial de Google Gemini AI |
| **cloudinary** | 2.10.0 | SDK Cloudinary para upload de imágenes |
| **pizzip** | 3.2.0 | Generación de DOCX desde plantilla Word (.docx) |
| **multer** | 2.1.1 | Middleware para recepción de archivos (multipart/form-data) |
| **sharp** | 0.33.5 | Procesamiento de imágenes (composición de flyers SVG) |
| **dotenv** | 17.4.1 | Carga de variables de entorno desde `.env` |
| **rxjs** | 7.8.1 | Streams reactivos (requerido por NestJS internamente) |

### 4.2 Frontend — `apps/web`

| Tecnología | Versión exacta | Uso en el proyecto |
|------------|---------------|-------------------|
| **Next.js** | 15.1.0 | Framework React con SSR, App Router, file-system routing |
| **React** | 19.0.0 | Librería UI declarativa |
| **TypeScript** | 5.4.0 | Tipado estático en todo el frontend |
| **Tailwind CSS** | 4.0.0 | Utility-first CSS con tokens `@theme` personalizados |
| **next-auth** | 5.0.0-beta.25 | Sesión JWT, CSRF, cookies seguras para Next.js |
| **Axios** | 1.7.0 | Cliente HTTP con interceptor JWT y `cachedGet` |
| **React Hook Form** | 7.53.0 | Formularios con mínimos re-renders (uncontrolled) |
| **Zod** | 3.23.0 | Validación de schemas con inferencia TypeScript |
| **@hookform/resolvers** | 3.9.0 | Bridge entre React Hook Form y Zod |
| **Recharts** | 3.8.1 | Gráficos SVG declarativos para el dashboard |
| **xlsx (SheetJS)** | 0.18.5 | Exportar reportes a Excel desde el navegador |
| **lucide-react** | 0.468.0 | Iconos SVG como componentes React (tree-shakeable) |
| **clsx** | 2.1.1 | Construcción condicional de clases CSS |
| **tailwind-merge** | 2.5.0 | Resolución de conflictos entre utilidades Tailwind |

### 4.3 Infraestructura y DevOps

| Herramienta | Versión | Uso |
|-------------|---------|-----|
| **Turborepo** | 2.x | Monorepo con cache de builds compartida |
| **Docker Compose** | 3.8 | PostgreSQL + Redis + n8n en contenedores aislados |
| **Jest** | 29.7.0 | Framework de testing (unitarios + E2E) |
| **Supertest** | 7.0.0 | HTTP assertions para tests E2E |
| **jest-mock-extended** | 4.0.1 | Mock type-safe de Prisma para tests unitarios |
| **ESLint** | 9.18.0 | Linting estático de TypeScript |
| **Prettier** | 3.4.2 | Formateo automático de código |
| **ts-jest** | 29.2.5 | Transformador TypeScript para Jest |

---

## 5. SERVICIOS EXTERNOS E INTEGRACIONES

### 5.1 Inteligencia Artificial — Generación de contenido

#### Google Gemini AI
- **Uso:** Generación de texto (captions, hashtags, análisis de fotos), enriquecimiento de prompts de imagen
- **Modelo configurado:** `gemini-2.0-flash` (configurable desde el panel de Agentes)
- **SDK:** `@google/generative-ai` v0.24.1
- **Endpoint clave:** `POST /api/v1/ia/generate-post`, `POST /api/v1/ia/generate-content`
- **Capacidad:** Análisis de fotos de OT → caption profesional con hashtags → publicación en redes

#### Cascada de generación de imágenes (sin costo adicional)

El sistema implementa una cascada de 4 niveles — si uno falla, pasa automáticamente al siguiente:

```
1. Foto de la OT (Cloudinary)   → Si la OT tiene foto real, se usa directamente
         ↓ (si no hay foto)
2. Pollinations.ai               → Generador IA primario (GRATIS, sin API key)
   flux-realism (modo trabajo)    URL: image.pollinations.ai/prompt/{PROMPT}
   flux (modo publicidad)         Parámetros: seed aleatorio, enhance=true, 1080x1080
         ↓ (si falla)
3. Gemini Imagen                 → Fallback con API key de Gemini
         ↓ (si falla)
4. Unsplash curado               → Stock photo por categoría de servicio (gratis)
         ↓ (si falla)
5. SVG offline                   → Imagen local generada con sharp + colores de marca
                                    Garantiza que SIEMPRE hay imagen
```

**Por qué este diseño:** Pollinations.ai es 100% gratuito y sin límites de tasa documentados para uso moderado. HuggingFace fue evaluado y descartado (token gratuito agotado con solo 2 generaciones; FLUX.1-dev requiere créditos de pago).

### 5.2 Meta Graph API (Facebook + Instagram)

- **Plataformas:** FACEBOOK + INSTAGRAM (THREADS removido del sistema)
- **Autenticación:** Page Access Token de larga duración (~60 días), cifrado AES-256-GCM en BD
- **Flujo Facebook:** `POST /{pageId}/photos` con `url` de Cloudinary + caption
- **Flujo Instagram:** Crear media container → poll de `status_code` hasta FINISHED → publicar → obtener permalink
- **Resiliencia:** `Promise.allSettled` — si Instagram falla, Facebook sigue adelante (y viceversa)
- **Eliminación:** `DELETE /{postId}` — best-effort si se rechaza o elimina contenido del sistema
- **Verificado en vivo:** 2 posts publicados exitosamente el 7-Jul-2026

### 5.3 Cloudinary (almacenamiento de imágenes)

- **Uso:** Fotos de OT (ANTES/DURANTE/DESPUES/EVIDENCIA), imágenes generadas por IA
- **SDK:** `cloudinary` v2.10.0
- **Validaciones:** Tipo MIME + tamaño máximo (10 MB imágenes, 100 MB video)
- **Por qué Cloudinary:** URLs permanentes y públicas que Meta Graph API puede acceder; transformaciones on-the-fly; no requiere configurar almacenamiento propio

### 5.4 n8n (automatizaciones de email)

- **Uso:** Email de bienvenida al crear cliente + notificación al completar OT
- **Deployment actual:** Docker local (`localhost:5678`)
- **Workflows activos:** 2

| Workflow | Trigger backend | Acción n8n |
|----------|----------------|------------|
| Cliente nuevo | `POST /webhook/cliente-creado` | Email HTML de bienvenida vía SMTP |
| OT completada | `POST /webhook/ot-completada` | Email resumen del servicio al cliente |

### 5.5 Brevo (email transaccional)

- **Uso:** Envío de cotizaciones en PDF al email del cliente
- **API:** REST API de Brevo (ex Sendinblue)
- **Plan:** Free (300 emails/día — suficiente para operación de HIDROFLUID)

### 5.6 Unsplash (imágenes stock)

- **Uso:** Fallback nivel 4 en la cascada de generación de imágenes
- **Búsqueda:** Curada por categoría de servicio (ej: "hydraulic industrial service", "karcher cleaning equipment")
- **Costo:** Gratuito para uso moderado

---

## 6. BASE DE DATOS

### 6.1 Tablas implementadas (11 tablas)

| Tabla | Registros clave | Relaciones |
|-------|----------------|------------|
| `users` | id, email, password (bcrypt), nombre, rol, activo | → ordenes_trabajo |
| `clientes` | id, tipoCliente, nombre, ruc, email, telefono, activo | → cotizaciones, equipos, ordenes |
| `equipos` | id, clienteId, nombre, marca, modelo, serie | → ordenes_trabajo |
| `cotizaciones` | id, numero (COT-YYYY-NNN), items (JSON), total, igv, moneda, estado | → ordenes_trabajo |
| `ordenes_trabajo` | id, numero (OT-YYYY-NNN), costoEjecutado, tecnicosApoyo, estado | → imagenes, contenido |
| `imagenes` | id, ordenId, url (Cloudinary), publicId, tipo | — |
| `contenido_marketing` | id, titulo, texto, hashtags[], imagenUrl, plataforma[], estado | → publicaciones |
| `publicaciones_red_social` | id, contenidoId, plataforma, estado, postId, postUrl, intentos | — |
| `configuracion_agentes` | id, tipo, apiKeyCifrada, modelo, activo, estado | — |
| `configuracion_meta` | id (singleton), pageAccessTokenCifrado, pageId, igBusinessAccountId | — |

### 6.2 Enums definidos

```
Rol:              ADMIN | GERENTE | TECNICO
EstadoCotizacion: BORRADOR | ENVIADA | APROBADA | RECHAZADA | VENCIDA | CONVERTIDA_OT
EstadoOT:         PENDIENTE | EN_PROCESO | COMPLETADA | CANCELADA
EstadoContenido:  BORRADOR | APROBADO | PUBLICADO
Plataforma:       FACEBOOK | INSTAGRAM
TipoImagen:       ANTES | DURANTE | DESPUES | EVIDENCIA_GENERAL
TipoProveedorIa:  GEMINI | CLOUDINARY | OLLAMA
EstadoAgente:     CONECTADO | ERROR | NO_CONFIGURADO | INACTIVO
```

### 6.3 Decisiones técnicas de BD

- **Numeración sin duplicados:** `pg_advisory_xact_lock` dentro de `$transaction` para COT-YYYY-NNN y OT-YYYY-NNN — `count()+1` sin lock falla bajo PostgreSQL READ COMMITTED con creaciones concurrentes
- **Soft delete en clientes:** `activo: false` en vez de borrado físico — mantiene integridad referencial
- **15 índices** en columnas de filtros frecuentes — eliminó table scans de ~2s detectados en pruebas
- **PublicacionRedSocial:** `@@unique([contenidoId, plataforma])` — permite que Facebook tenga éxito e Instagram falle en el mismo contenido, con estado/postId/error independientes

---

## 7. SEGURIDAD IMPLEMENTADA

| Medida | Implementación | Problema que resuelve |
|--------|---------------|----------------------|
| **Rate limiting** | `ThrottlerGuard` como `APP_GUARD` — 10 req/s global, 5 intentos/60s en login | Ataques de fuerza bruta contra login |
| **Hashing de contraseñas** | `bcrypt` con 10 rondas de salt | Contraseñas no reversibles si hay fuga de BD |
| **JWT stateless** | `passport-jwt` + `@nestjs/jwt` — payload contiene `userId`, `email`, `rol` | Autenticación sin sesiones en servidor |
| **Cabeceras HTTP** | `helmet()` — `X-Content-Type-Options`, `X-Frame-Options`, `CSP`, etc. | Clickjacking, MIME sniffing |
| **Cifrado AES-256-GCM** | `SecretCryptoService` para API keys de Gemini, Cloudinary y Meta | Credenciales no legibles en BD ni en logs |
| **Guards declarativos** | `JwtAuthGuard` + `RolesGuard` en cada controller | Un endpoint sin guard falla en revisión de código |
| **Prevención IDOR** | Técnicos solo acceden a sus propias OTs (`tecnicoId = userId`) | Un técnico no puede ver/modificar OTs de otros |
| **Estados terminales** | OT en COMPLETADA/CANCELADA rechaza cualquier PATCH — 400 | Un técnico no puede "reabrir" una OT cerrada |
| **Admin permanente** | `admin@hidrofluid.com` no puede borrarse, desactivarse ni cambiar de rol | Protección contra lockout accidental del sistema |
| **Webhook firmado** | `crypto.timingSafeEqual` en callbacks de n8n | Previene inyección de payloads externos |
| **Validación de archivos** | MIME type + tamaño máximo antes de upload a Cloudinary | Evita upload de ejecutables o archivos excesivamente grandes |

### Bugs de seguridad encontrados y corregidos durante auditoría

1. **ThrottlerGuard no aplicado** — estaba configurado pero sin `APP_GUARD`, ningún límite funcionaba
2. **IDOR en OTs** — PATCH solo exigía estar autenticado, un técnico podía reasignar OTs de otros
3. **Race condition en numeración** — `count()+create()` generaba duplicados bajo concurrencia
4. **Fallback hardcodeado en crypto** — `SecretCryptoService` aceptaba clave vacía; ahora falla explícitamente
5. **Webhook secreto opcional** — solo se exigía en `NODE_ENV=production` exacto; ahora siempre

---

## 8. SISTEMA DE CACHÉ (Redis)

| Módulo | Claves Redis | TTL | Invalidación |
|--------|-------------|-----|-------------|
| Dashboard | `dashboard:kpis:{rangoDias}` | 20 s | Ninguna (datos históricos toleran stale) |
| Clientes | `clientes:lista:{activo}:{limite}` | 20 s | `eliminar()` en crear/actualizar/desactivar |
| Usuarios | `users:lista` | 60 s | `eliminar()` en crear/actualizar/desactivar |
| Marketing | `marketing:lista:{estado\|todos}` | 25 s | `eliminar()` en todas las mutaciones |

**Método de invalidación:** `RedisCacheService.eliminar(...claves)` emite `DEL` a Redis. Se descartó el workaround `guardar(key, null, 0)` que causaba `ERR invalid expire time in 'set' command` (Redis rechaza `SET EX=0`).

---

## 9. SUITE DE PRUEBAS

### 9.1 Resumen

| Tipo | Cantidad | Herramientas | BD |
|------|----------|-------------|-----|
| Unitarias | **34** | Jest + jest-mock-extended | Prisma mockeado (sin DB real) |
| E2E (integración) | **103** | Jest + Supertest | `hidrofluid_test` (PostgreSQL separada) |
| **Total** | **137+** | | |

### 9.2 Cobertura de tests E2E (103 casos)

| Módulo | Casos de prueba destacados |
|--------|---------------------------|
| **Auth** | Login válido/inválido, rate limiting (20 intentos → 429), Guards 401/403 |
| **Usuarios** | CRUD por rol, protección del admin principal, cambio de password |
| **Clientes** | CRUD completo, soft delete, filtros, `?activo=false` (bug corregido) |
| **Cotizaciones** | IGV 18%, DOCX válido (firma ZIP/PK), transiciones de estado, moneda PEN/USD |
| **OTs** | RBAC fino por técnico, estados terminales, `fechaFin` fijada por servidor |
| **Marketing** | Aprobar, rechazar, publicar, eliminar con Meta mock |
| **IA** | Generación de texto/imagen, modos publicidad/trabajo |
| **Dashboard** | KPIs correctos, cache Redis TTL |
| **Agentes** | Cifrado/enmascarado de API keys |
| **Concurrencia** | 2 creaciones simultáneas de OT → numeración sin duplicados |

### 9.3 Cobertura de tests unitarios (34 casos)

| Archivo | Qué prueba |
|---------|-----------|
| `secret-crypto.service.spec.ts` | Cifrado AES-256-GCM: round-trip, clave faltante |
| `agentes.service.spec.ts` | CRUD credenciales, obtenerModeloGemini |
| `cotizaciones.service.spec.ts` | IGV, totales, transiciones, DOCX |
| `dashboard.service.spec.ts` | Cache hit/miss, cálculo de KPIs |
| `marketing.service.spec.ts` | Validación hashtags (>25 → error), normalización, estados |

---

## 10. FLUJO DE NEGOCIO PRINCIPAL

```
CLIENTE registrado en CRM
    └── evento → n8n → email de bienvenida al cliente

COTIZACIÓN generada (BORRADOR → ENVIADA → APROBADA)
    └── DOCX descargable / PDF por email

COTIZACIÓN APROBADA → "Convertir en OT"
    └── OT creada automáticamente (número OT-YYYY-NNN único)

TÉCNICO ejecuta la OT
    ├── Sube fotos (ANTES | DURANTE | DESPUES) → Cloudinary
    ├── Completa diagnóstico, trabajo realizado, observaciones
    └── Cambia estado: PENDIENTE → EN_PROCESO → COMPLETADA

OT COMPLETADA
    ├── evento → n8n → email notificación al cliente
    └── MarketingModule crea borrador de contenido automáticamente
          → Gemini analiza la foto + tipo de servicio
          → Genera caption profesional + hashtags relevantes

ADMIN/GERENTE revisa en Banco de Contenido
    ├── Regenera imagen con IA si lo desea
    ├── Edita caption si lo desea
    ├── Aprueba → estado APROBADO
    └── Rechaza → elimina permanentemente de BD + Meta (best-effort)

PUBLICAR en redes sociales
    ├── Facebook: POST /{pageId}/photos → postId + postUrl
    ├── Instagram: container → poll → publish → permalink
    └── Promise.allSettled: fallo en una plataforma no cancela la otra
          → Si ≥1 éxito → estado PUBLICADO
          → Si todo falla → 400, queda en APROBADO (reintentable)

ELIMINAR publicación
    └── DELETE /marketing/:id
          → Elimina posts de Meta Graph API (best-effort)
          → Borra de BD en cascade
```

---

## 11. HERRAMIENTAS DE DESARROLLO

### 11.1 Herramientas usadas por los desarrolladores

| Herramienta | Tipo | Uso |
|-------------|------|-----|
| **VS Code** | IDE | Desarrollo principal |
| **Git + GitHub** | Control de versiones | Repositorio `perez-gerardo/hidrofluid-service-ai` |
| **Docker Desktop** | Contenedores | PostgreSQL + Redis + n8n en local |
| **Postman** | API testing | Probar endpoints durante desarrollo |
| **TablePlus / pgAdmin** | DB GUI | Inspeccionar tablas PostgreSQL |
| **Google AI Studio** | Prototipado | Diseño del prototipo visual inicial |
| **Turborepo CLI** | Monorepo | Build, dev, lint unificados |
| **Node.js 20+** | Runtime | Requerido por NestJS y Next.js |
| **npm** | Package manager | Gestión de dependencias |

### 11.2 Plataformas web utilizadas

| Plataforma | URL | Uso |
|------------|-----|-----|
| **GitHub** | github.com | Repositorio de código + CI/CD futuro |
| **Google AI Studio** | aistudio.google.com | Obtener API key de Gemini + testear prompts |
| **Google Cloud Console** | console.cloud.google.com | Gestión de API keys de Gemini |
| **Cloudinary Console** | cloudinary.com/console | Gestión de imágenes subidas + configuración |
| **Meta for Developers** | developers.facebook.com | Crear App, obtener Page Access Token, configurar IG |
| **Pollinations.ai** | pollinations.ai | Generador de imágenes IA primario (sin registro) |
| **Unsplash** | unsplash.com | Stock photos fallback (sin API key en cascada curada) |
| **Brevo** | brevo.com | Email transaccional — obtener API key SMTP |
| **n8n** | n8n.io | Configurar workflows de automatización |
| **Railway** | railway.app | Deploy de API + PostgreSQL + Redis (pendiente producción) |
| **Vercel** | vercel.com | Deploy de frontend Next.js (pendiente producción) |
| **Docker Hub** | hub.docker.com | Imágenes oficiales de PostgreSQL/Redis/n8n |
| **npm registry** | npmjs.com | Paquetes de Node.js |
| **Prisma Docs** | prisma.io/docs | Referencia ORM |
| **NestJS Docs** | docs.nestjs.com | Referencia framework backend |

---

## 12. TABLA DE COSTOS APROXIMADOS

> Los costos están calculados para una empresa pequeña como HIDROFLUID con ~50 servicios/mes,
> ~20 publicaciones/mes en redes y 5-10 usuarios del sistema.

### 12.1 Costo de desarrollo (único — proyecto de tesis)

| Ítem | Costo estimado | Notas |
|------|---------------|-------|
| Horas de desarrollo (2 devs × 4 meses) | Sin costo monetario directo | Proyecto de tesis |
| Licencias de software de desarrollo | $0 | Todas las herramientas son free/open source |
| Hardware de desarrollo | Computadoras propias del equipo | — |
| **Subtotal desarrollo** | **$0** | Costo real en tesis |

### 12.2 Costo mensual en producción

#### Servicios de IA

| Servicio | Plan | Costo mensual | Límite relevante |
|----------|------|--------------|-----------------|
| **Google Gemini API** (texto) | Free tier | **$0** | 15 RPM, 1M tokens/día → suficiente para ~500 generaciones |
| | Pay-as-you-go (si supera free) | ~$0.50–2 USD | $0.075/1M tokens entrada (Gemini 2.0 Flash) |
| **Pollinations.ai** (imágenes IA) | Gratuito | **$0** | Sin límite documentado para uso moderado |
| **Unsplash** (imágenes stock fallback) | Free API | **$0** | 50 req/hora (demo) → 5000 req/hora (con registro gratuito) |
| **Gemini Imagen** (fallback imágenes) | Incluido en Gemini API | **$0** | Compartido con tokens de Gemini |

#### Almacenamiento y CDN

| Servicio | Plan | Costo mensual | Límite relevante |
|----------|------|--------------|-----------------|
| **Cloudinary** | Free (Starter) | **$0** | 25 créditos/mes, 25 GB storage, 25 GB bandwidth |
| | Si se supera (Crecer plan) | $89 USD/mes | 225 créditos/mes → muy improbable para HIDROFLUID |

> **Estimación para HIDROFLUID:** ~50 fotos/mes × ~0.5 crédito c/u = 25 créditos → justo en el free tier.

#### Redes sociales y email

| Servicio | Plan | Costo mensual | Notas |
|----------|------|--------------|-------|
| **Meta Graph API** | Gratuito | **$0** | Publicar en páginas propias es gratis |
| **Meta Ads** (campañas) | Variable | $50–500 USD | Presupuesto de anuncios — no incluido en el sistema |
| **Brevo** (email transaccional) | Free | **$0** | 300 emails/día → suficiente para cotizaciones |
| | Starter (si se supera) | $25 USD/mes | 20,000 emails/mes |
| **n8n** (automatizaciones) | Self-hosted Docker | **$0** | Solo costo del servidor donde corra |
| | n8n Cloud | $20 USD/mes | 2,500 ejecuciones/mes → suficiente |

#### Hosting en producción

| Servicio | Plan | Costo mensual | Qué incluye |
|----------|------|--------------|-------------|
| **Railway** (backend) | Starter | $5 USD (crédito incluido) | NestJS API ($5/mes estimado) |
| **Railway** (PostgreSQL) | Complemento | ~$5–10 USD/mes | 1 GB storage, backups automáticos |
| **Railway** (Redis) | Complemento | ~$5 USD/mes | 512 MB memoria |
| **Vercel** (frontend) | Hobby | **$0** | Next.js en CDN global |
| | Pro (recomendado para empresa) | $20 USD/mes | Sin límite de bandwidth, analytics |
| **Dominio** (opcional) | — | ~$1.25 USD/mes | $15 USD/año en Namecheap/GoDaddy |

### 12.3 Resumen de costos mensuales en producción

| Escenario | Costo mensual estimado |
|-----------|----------------------|
| **Desarrollo local** (sin deploy) | **$0** |
| **Producción mínima** (Vercel Hobby + Railway básico) | **$15–20 USD/mes** |
| **Producción recomendada** (Vercel Pro + Railway completo + dominio) | **$35–55 USD/mes** |
| **Con Meta Ads activos** (presupuesto básico de anuncios) | **$85–200 USD/mes** |

### 12.4 Comparativa con alternativas

| Opción | Costo mensual | Limitaciones |
|--------|--------------|-------------|
| **Nuestro sistema (Railway + Vercel)** | $35–55 USD | Setup inicial requerido |
| Salesforce CRM básico | $25 USD/usuario/mes | Sin marketing IA integrado |
| HubSpot CRM + Marketing | $50–800 USD/mes | Sin integración personalizada |
| Hootsuite (solo redes sociales) | $49 USD/mes | Sin gestión de OT/cotizaciones |
| Sistema a medida en agencia | $3,000–10,000 USD desarrollo | Sin IA integrada |

> **Conclusión:** El sistema desarrollado tiene un costo operativo de **$35–55 USD/mes** para una empresa como HIDROFLUID, con funcionalidades que en el mercado costarían entre $75–800 USD/mes combinando varias herramientas, sin la integración end-to-end que tiene este sistema.

---

## 13. MÉTRICAS DEL PROYECTO

| Métrica | Valor |
|---------|-------|
| **Sprints completados** | 6 (Sprint 0 al 5 + transversal de calidad) |
| **Módulos NestJS implementados** | 13 |
| **Tablas en PostgreSQL** | 11 |
| **Migraciones Prisma aplicadas** | 8 |
| **Endpoints REST** | ~47 rutas |
| **Pruebas automatizadas totales** | 137+ |
| **Pruebas E2E** | 103 (Jest + Supertest + DB real) |
| **Pruebas unitarias** | 34 (jest-mock-extended) |
| **Bugs de seguridad encontrados y corregidos** | 5 |
| **Bugs de lógica encontrados y corregidos** | 7 |
| **Librerías eliminadas (código muerto)** | 6 (bullmq, zustand, pdfkit, framer-motion, @nestjs/bullmq, HuggingFace) |
| **Publicaciones reales en Meta** | 2 (verificadas 7-Jul-2026) |
| **Duración del proyecto** | ~4 meses (Mar–Jul 2026) |

---

## 14. DECISIONES TÉCNICAS CLAVE (Para documento de tesis)

### Por qué Monolito Modular y no Microservicios
Para 2 desarrolladores en tiempo de tesis, los microservicios requieren service discovery, mensajería distribuida y DevOps dedicado sin beneficio real. NestJS modular garantiza los mismos principios SOLID con un solo deploy, y cada módulo está diseñado para poder extraerse como microservicio cuando HIDROFLUID escale.

### Por qué cache Redis y no SSE para el dashboard
El caso de uso real (pocos usuarios internos consultando KPIs) no necesita push del servidor. Cache con TTL corto (20s) resuelve el mismo problema con mucho menos complejidad operativa que mantener conexiones SSE abiertas indefinidamente.

### Por qué publicación directa y no a través de n8n
n8n agrega una capa externa de fallo para algo crítico (publicar en redes). La integración directa con Meta Graph API desde el backend es más robusta, más rápida y permite feedback inmediato de errores reales de Meta en el mismo request.

### Por qué Pollinations.ai y no Midjourney/DALL-E
Pollinations.ai es completamente gratuito, sin API key, y genera imágenes de calidad suficiente para publicidad en redes sociales de una PyME. Midjourney ($10–$30/mes) y DALL-E (pago por imagen) añaden costo operativo sin una diferencia de calidad que justifique el gasto para este caso de uso.

### Por qué Prisma ORM
Generación automática de tipos TypeScript desde el schema — se define una vez y sirve como tipo de TypeScript, validador de runtime y documentación viva del modelo de datos. TypeORM tiene bugs históricos con relaciones complejas y Sequelize no genera tipos automáticamente.

---

## 15. ESTADO ACTUAL Y PRÓXIMOS PASOS

### Estado actual (Julio 2026)
✅ Sistema completo y funcional en entorno local  
✅ 137+ pruebas automatizadas pasando  
✅ Integración real con Meta Graph API verificada  
✅ Seguridad auditada y hardening completo  
✅ Documentación técnica completa en `docs/`  

### Próximos pasos recomendados
1. **Deploy en Railway** — API + PostgreSQL + Redis (~2 horas de configuración)
2. **Deploy en Vercel** — Frontend Next.js (~30 minutos)
3. **Módulo Equipos** — CRUD faltante (modelo ya en BD)
4. **Paginación** en listados de clientes, OTs y cotizaciones
5. **Meta Ads Dashboard** — métricas de campañas via Graph API

---

*Gerardo David Perez Antonio & Santiago Agustín Salas Perez — TECSUP Lima 2026*  
*Proyecto de Tesis: Sistema de Gestión Empresarial con IA para HIDROFLUID SERVICE S.A.C.*
