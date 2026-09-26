# INFORME TÉCNICO COMPLETO — HIDROFLUID SERVICE AI
> Proyecto de Tesis — TECSUP Lima 2026  
> Carrera: Desarrollo de Software · 5to Ciclo  
> **Equipo:** Gerardo David Perez Antonio (arquitecto/backend) · Santiago Agustín Salas Perez (frontend/IA)  
> **Asesor:** Jaime Gómez — TECSUP Lima  
> **Fecha:** Julio 2026  
> **Versión del documento:** 2.0 — revisión de emergencia aplicada

---

## 1. RESUMEN EJECUTIVO

**HIDROFLUID SERVICE AI** es un sistema de gestión empresarial integral con inteligencia artificial, diseñado y desarrollado como proyecto de tesis para **HIDROFLUID SERVICE S.A.C.**, empresa de servicios técnicos industriales ubicada en Santa Anita, Lima, Perú.

### Problema resuelto
La empresa gestionaba clientes, órdenes de trabajo y cotizaciones en hojas Excel dispersas, sin trazabilidad, sin historial de equipos, sin automatización de marketing y sin herramienta centralizada. Cada trabajo realizado quedaba documentado solo internamente; ninguno se convertía en contenido de marketing para atraer nuevos clientes.

### Solución implementada
Sistema web full-stack que automatiza el ciclo completo del negocio:
1. Registro de clientes (CRM) → Cotización con PDF automático → Orden de Trabajo (OT)
2. El técnico ejecuta la OT y sube fotos desde su celular
3. Al completar la OT, la IA analiza las fotos y genera automáticamente contenido de marketing profesional
4. El gerente revisa y publica en Facebook e Instagram con un clic
5. Reportes exportables a Excel con métricas reales de rentabilidad

### Resultados
- **13 módulos NestJS** completamente funcionales
- **11 tablas PostgreSQL** con 9 migraciones versionadas
- **137+ pruebas automatizadas** (34 unitarias + 103 E2E)
- **Integración real con Meta Graph API** — 2 publicaciones verificadas en vivo el 7-Jul-2026
- **Generación de imágenes IA sin costo adicional** — cascada de 5 niveles
- **Arquitectura lista para deploy** en Render (backend) + Vercel (frontend)
- **Costo operativo:** $0 en desarrollo local; $15–55 USD/mes en producción

---

## 2. EMPRESA CLIENTE

| Campo | Detalle |
|-------|---------|
| **Razón social** | HIDROFLUID SERVICE S.A.C. |
| **RUC** | 20556463680 |
| **Dirección** | Av. Colectora Mz C Lt 01 Urb. Sucre, Santa Anita, Lima, Perú |
| **Sector** | Automotriz e Industrial |
| **Email comercial** | hidrofluid@hotmail.com |
| **Teléfonos** | 946 897 942 / 971 537 667 |
| **WhatsApp** | https://wa.me/51946897942 |
| **Redes sociales** | Facebook e Instagram activos |

### 2.1 Servicios que ofrece HIDROFLUID
- Mantenimiento y reparación de motores eléctricos (trifásicos y monofásicos)
- Servicio técnico de equipos Karcher y similares (hidrolavadoras industriales)
- Alquiler de máquinas y herramientas industriales
- Equipos de taller: diagnóstico automotriz, pintura y planchado
- Distribución de insumos y repuestos (Loctite, lubricantes, EPP)
- Atención en Lima y provincias

### 2.2 Diagnóstico del problema (análisis inicial)

| Área | Problema identificado | Impacto |
|------|----------------------|---------|
| **Clientes** | Registros en Excel y contactos de WhatsApp sin CRM | Pérdida de historial, clientes sin seguimiento |
| **Cotizaciones** | Documentos Word enviados por email, sin control de estados | Sin saber si la cotización fue aceptada o rechazada |
| **Órdenes de Trabajo** | Sin sistema — anotaciones en papel o cuaderno | Duplicidades, pérdida de información técnica |
| **Facturación** | Sin control de montos cobrados vs invertidos | Sin datos reales de rentabilidad |
| **Marketing** | Publicaciones esporádicas e inconsistentes | Presencia débil en redes, sin estrategia |
| **Fotografía** | Fotos de trabajos en celulares personales sin organizar | Trabajo de calidad sin visibilidad pública |

---

## 3. ARQUITECTURA DEL SISTEMA

### 3.1 Decisión arquitectónica: Monolito Modular

Se eligió **Monolito Modular con NestJS** en lugar de microservicios por las siguientes razones:

| Criterio | Monolito Modular | Microservicios |
|----------|-----------------|----------------|
| Equipo de desarrollo | ✅ 2 personas — ideal | ❌ Requiere DevOps dedicado |
| Tiempo de desarrollo | ✅ Desarrollo más rápido | ❌ Orquestación compleja |
| Deployment | ✅ 1 deploy único | ❌ N deployments independientes |
| Debugging | ✅ Stack trace unificado | ❌ Tracing distribuido necesario |
| Escalabilidad futura | ✅ Cada módulo extraíble | ✅ Nativamente distribuido |
| Costo operativo | ✅ 1 servidor | ❌ N servidores |

**Conclusión:** Para un equipo de 2 desarrolladores en tiempo de tesis, el monolito modular entrega los mismos principios SOLID y separación de responsabilidades, con un costo operativo y complejidad dramáticamente menor.

### 3.2 Estructura del monorepo

```
hidrofluid-service-ai/           ← Monorepo gestionado con Turborepo 2.x
│
├── apps/
│   ├── api/                     ← Backend NestJS 11 (puerto 3001)
│   │   ├── src/
│   │   │   ├── app.module.ts    ← Módulo raíz — importa todos los módulos
│   │   │   ├── main.ts          ← Bootstrap — CORS, pipes, guards globales
│   │   │   └── modules/
│   │   │       ├── auth/        ← Login JWT, perfil, cambio de contraseña
│   │   │       ├── users/       ← CRUD usuarios con roles
│   │   │       ├── clientes/    ← CRM de clientes
│   │   │       ├── cotizaciones/ ← Cotizaciones + DOCX + email Brevo
│   │   │       ├── ordenes/     ← Órdenes de trabajo + Cloudinary
│   │   │       ├── marketing/   ← Banco de contenido
│   │   │       ├── meta/        ← Integración Meta Graph API
│   │   │       ├── ia/          ← Gemini AI + cascada de imágenes
│   │   │       ├── agentes/     ← Config de credenciales cifradas AES-256-GCM
│   │   │       ├── automations/ ← n8n webhooks (cliente + OT completada)
│   │   │       ├── dashboard/   ← KPIs con cache Redis
│   │   │       ├── prisma/      ← @Global() — servicio DB único
│   │   │       └── cache/       ← @Global() — RedisCacheService
│   │   └── test/                ← 103 tests E2E + mocks
│   │
│   └── web/                     ← Frontend Next.js 15 (puerto 3000)
│       ├── src/
│       │   ├── app/(dashboard)/ ← Rutas del App Router con layouts
│       │   ├── features/        ← 1 directorio por módulo (feature-based)
│       │   │   ├── dashboard/
│       │   │   ├── clientes/
│       │   │   ├── cotizaciones/
│       │   │   ├── ordenes/
│       │   │   ├── contenido/
│       │   │   ├── reportes/
│       │   │   ├── staff/
│       │   │   ├── automatizaciones/
│       │   │   ├── agentes/
│       │   │   └── ia/
│       │   ├── components/      ← Componentes reutilizables (Header, Sidebar, etc.)
│       │   ├── lib/             ← api.ts (Axios + cachedGet), auth.ts, server-api.ts
│       │   └── types/           ← domain.ts — interfaces TypeScript del dominio
│       └── public/
│
└── packages/
    └── database/                ← Fuente de verdad única del modelo de datos
        ├── schema.prisma        ← 11 tablas, 9 enums, 15 índices
        └── migrations/          ← 9 migraciones versionadas
```

### 3.3 Flujo completo de comunicación

```
CLIENTE (navegador)
    │
    │ HTTPS (JWT en header Authorization: Bearer <token>)
    ▼
NEXT.JS 15 (Vercel / localhost:3000)
    │  App Router + Server Components
    │  Axios interceptor (adjunta JWT automáticamente)
    │  cachedGet() — caché del lado cliente con TTL
    ▼
NESTJS 11 API (Render / localhost:3001)
    │  Módulo raíz → Guards JWT → Guards Roles → Controller → Service
    │
    ├──▶ PrismaService → PostgreSQL 16
    │         11 tablas, 9 migraciones, 15 índices, transacciones
    │
    ├──▶ RedisCacheService → Redis 7
    │         KPIs TTL 20s, Clientes TTL 20s, Users TTL 60s, Marketing TTL 25s
    │
    ├──▶ Google Gemini API (gemini-2.0-flash)
    │         Generación de captions, hashtags, análisis de fotos de OT
    │
    ├──▶ Pollinations.ai (imagen IA primaria — sin costo)
    │         URL: image.pollinations.ai/prompt/{PROMPT}?seed=&enhance=true
    │         → Si falla ↓
    ├──▶ Gemini Imagen (fallback nivel 2)
    │         → Si falla ↓
    ├──▶ Unsplash curado (fallback nivel 3)
    │         → Si falla ↓
    ├──▶ SVG offline con sharp (fallback nivel 4 — nunca falla)
    │
    ├──▶ Cloudinary (fotos de OT + imágenes IA)
    │         Upload, CDN, URLs permanentes y públicas
    │
    ├──▶ Meta Graph API (Facebook + Instagram)
    │         Publicar posts con imagen + caption
    │         Proceso Instagram: container → poll → publish → permalink
    │
    ├──▶ Brevo API REST (email transaccional)
    │         Cotizaciones en PDF adjunto al cliente
    │
    └──▶ n8n Webhooks (email automatizaciones)
              POST /webhook/cliente-creado → email de bienvenida
              POST /webhook/ot-completada → email notificación al cliente
```

### 3.4 Módulos NestJS implementados (13 módulos)

| # | Módulo | Controlador | Endpoints clave | Descripción |
|---|--------|-------------|----------------|-------------|
| 1 | `AuthModule` | `auth.controller.ts` | POST /login, GET /perfil, PATCH /cambiar-password | JWT stateless, bcrypt, Guards |
| 2 | `UsersModule` | `users.controller.ts` | GET /users/tecnicos, POST /users, PATCH /:id, PATCH /:id/desactivar | CRUD usuarios con roles |
| 3 | `ClientesModule` | `clientes.controller.ts` | GET /clientes, POST /clientes, PATCH /:id, PATCH /:id/desactivar | CRM con soft delete |
| 4 | `CotizacionesModule` | `cotizaciones.controller.ts` | POST /cotizaciones, PATCH /:id/enviar, PATCH /:id/aprobar, POST /:id/enviar-email, GET /:id/pdf | Estados + DOCX + Brevo |
| 5 | `OrdenesModule` | `ordenes.controller.ts` | POST /ordenes, PATCH /:id/estado, POST /:id/imagenes, DELETE /:id/imagenes/:imgId | OTs + Cloudinary multipart |
| 6 | `MarketingModule` | `marketing.controller.ts` | GET /marketing, POST /marketing, PATCH /:id/aprobar, PATCH /:id/publicar, DELETE /:id | Banco de contenido |
| 7 | `MetaModule` | `meta.controller.ts` + `meta-credenciales.controller.ts` | POST /meta/publicar/:id, DELETE /meta/posts/:postId, GET /meta/credenciales, POST /meta/probar | Meta Graph API |
| 8 | `IaModule` | `ia.controller.ts` | POST /ia/generate-post, POST /ia/generate-content, POST /ia/generate-image, POST /ia/generate-images | Gemini + cascada imágenes |
| 9 | `AgentesModule` | `agentes.controller.ts` | GET /agentes, PATCH /agentes/:tipo, POST /agentes/:tipo/probar | Config cifrada AES-256-GCM |
| 10 | `AutomationsModule` | `automations.controller.ts` | GET /automatizaciones | Estado de flujos n8n |
| 11 | `DashboardModule` | `dashboard.controller.ts` | GET /dashboard/kpis | KPIs con Redis TTL 20s |
| 12 | `PrismaModule` | — | — | @Global() — servicio BD único |
| 13 | `CacheModule` | — | — | @Global() — RedisCacheService |

---

## 4. BASE DE DATOS — DESCRIPCIÓN COMPLETA

### 4.1 Motor de base de datos

- **Motor:** PostgreSQL 16
- **ORM:** Prisma 5.22.0 (type-safe, migraciones versionadas, types generados automáticamente)
- **Entorno local:** Docker Compose — imagen `postgres:16-alpine`
- **Entorno producción:** Render PostgreSQL (managed service)
- **Nombre de BD:** `hidrofluid_dev` (desarrollo) / `hidrofluid_test` (pruebas E2E)

### 4.2 Esquema completo de tablas

---

#### TABLA: `users` — Usuarios internos del sistema

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único generado automáticamente |
| `email` | TEXT | String | UNIQUE, NOT NULL | Email de acceso al sistema — no puede repetirse |
| `password` | TEXT | String | NOT NULL | Hash bcrypt con 10 rondas de salt |
| `nombre` | TEXT | String | NOT NULL | Primer nombre del usuario |
| `apellido` | TEXT | String | NOT NULL | Apellido del usuario |
| `telefono` | TEXT | String? | NULL | Teléfono de contacto (opcional) |
| `rol` | ENUM Rol | Rol | NOT NULL, DEFAULT TECNICO | Rol del usuario: ADMIN, GERENTE o TECNICO |
| `activo` | BOOLEAN | Boolean | NOT NULL, DEFAULT true | Control de acceso — false = no puede iniciar sesión |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación del registro |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Actualización automática en cada PATCH |

**Relaciones:**
- `ordenes_trabajo` ← UN usuario tiene MUCHAS órdenes como técnico asignado

**Reglas de negocio importantes:**
- La cuenta `admin@hidrofluid.com` NUNCA puede borrarse, desactivarse ni cambiar de rol
- El email del admin principal no puede modificarse
- Al registrar un usuario nuevo, se invalida el caché Redis de usuarios

---

#### TABLA: `clientes` — Clientes de Hidrofluid

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `tipoCliente` | ENUM TipoCliente | TipoCliente | NOT NULL | EMPRESA o PERSONA_NATURAL |
| `nombre` | TEXT | String | NOT NULL | Razón social (empresa) o nombre completo (persona) |
| `razonSocial` | TEXT | String? | NULL | Solo para EMPRESA — nombre legal completo |
| `ruc` | TEXT | String? | UNIQUE, NULL | Solo EMPRESA — 11 dígitos, único en el sistema |
| `contactoPrincipal` | TEXT | String? | NULL | Nombre del representante o persona de contacto |
| `telefono` | TEXT | String | NOT NULL | Teléfono de contacto obligatorio |
| `email` | TEXT | String? | NULL | Email para recibir cotizaciones y notificaciones |
| `direccion` | TEXT | String? | NULL | Dirección del cliente o empresa |
| `notas` | TEXT | String? | NULL | Notas internas (no visibles para el cliente) |
| `activo` | BOOLEAN | Boolean | NOT NULL, DEFAULT true | Soft delete — false = inactivo, historial conservado |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de registro |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Índices:** `clientes_activo_idx` en columna `activo` — acelera filtros de activos/inactivos

**Relaciones:**
- `cotizaciones` ← UN cliente tiene MUCHAS cotizaciones
- `equipos` ← UN cliente tiene MUCHOS equipos registrados
- `ordenes_trabajo` ← UN cliente tiene MUCHAS órdenes de trabajo

**Reglas de negocio:**
- Soft delete: `activo = false` en lugar de borrado físico (preserva integridad referencial)
- El RUC es opcional pero si se ingresa debe ser único en el sistema

---

#### TABLA: `equipos` — Equipos del cliente con historial

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `clienteId` | TEXT | String | FK → clientes.id, NOT NULL | Cliente propietario del equipo |
| `nombre` | TEXT | String | NOT NULL | Nombre del equipo (ej: "Hidrolavadora Karcher K5") |
| `marca` | TEXT | String? | NULL | Fabricante (ej: Karcher, ABB, Siemens) |
| `modelo` | TEXT | String? | NULL | Modelo específico del equipo |
| `serie` | TEXT | String? | NULL | Número de serie para identificación única |
| `descripcion` | TEXT | String? | NULL | Descripción técnica adicional |
| `activo` | BOOLEAN | Boolean | NOT NULL, DEFAULT true | Soft delete del equipo |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de registro |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Relaciones:**
- `cliente` → FK hacia `clientes.id` (CASCADE implícito vía Prisma)
- `ordenes_trabajo` ← UNA OT puede referenciar al equipo que se repara

---

#### TABLA: `cotizaciones` — Cotizaciones comerciales

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `numero` | TEXT | String | UNIQUE, NOT NULL | Número correlativo: `COT-2026-001` |
| `clienteId` | TEXT | String | FK → clientes.id, NOT NULL | Cliente al que se cotiza |
| `descripcion` | TEXT | String | NOT NULL | Descripción general del trabajo a cotizar |
| `items` | JSONB | Json | NOT NULL | Array JSON: `[{concepto, cantidad, precioUnit, subtotal}]` |
| `subtotal` | DECIMAL(10,2) | Decimal | NOT NULL | Suma de todos los ítems (sin IGV) |
| `igv` | DECIMAL(10,2) | Decimal | NOT NULL | 18% del subtotal solo si `metodoPago = 'tarjeta'`; 0 en el resto |
| `total` | DECIMAL(10,2) | Decimal | NOT NULL | `subtotal + igv` |
| `estado` | ENUM EstadoCotizacion | EstadoCotizacion | NOT NULL, DEFAULT BORRADOR | Estado actual en el flujo |
| `moneda` | TEXT | String | NOT NULL, DEFAULT 'PEN' | 'PEN' (Soles) o 'USD' (Dólares) |
| `metodo_pago` | TEXT | String? | NULL | 'tarjeta', 'efectivo', 'yape', 'plin', 'transferencia' |
| `validaHasta` | TIMESTAMP | DateTime | NOT NULL | Fecha de vencimiento de la cotización |
| `notas` | TEXT | String? | NULL | Notas para el cliente (aparecen en el DOCX/PDF) |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Índices:** `cotizaciones_clienteId_idx`, `cotizaciones_estado_idx`, `cotizaciones_createdAt_idx`

**Relaciones:**
- `cliente` → FK hacia `clientes.id`
- `orden` ← UNA cotización aprobada genera EXACTAMENTE UNA orden de trabajo (relación 1:1 opcional)

**Reglas de negocio críticas:**
- El número `COT-YYYY-NNN` se genera dentro de una transacción PostgreSQL con `pg_advisory_xact_lock` para prevenir duplicados bajo concurrencia
- Solo aplica IGV 18% cuando `metodoPago = 'tarjeta'` — las demás formas de pago no tienen IGV
- Los ítems se almacenan como JSON, permitiendo cualquier número de líneas
- Solo se puede eliminar una cotización en estado RECHAZADA

**Flujo de estados:**
```
BORRADOR → ENVIADA → APROBADA → CONVERTIDA_OT
                  ↘ RECHAZADA
         ↘ VENCIDA (si pasa validaHasta sin respuesta)
```

---

#### TABLA: `ordenes_trabajo` — Órdenes de Trabajo (OTs)

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `numero` | TEXT | String | UNIQUE, NOT NULL | Número correlativo: `OT-2026-001` |
| `cotizacionId` | TEXT | String | FK → cotizaciones.id, UNIQUE, NOT NULL | Cotización que originó esta OT (relación 1:1) |
| `clienteId` | TEXT | String | FK → clientes.id, NOT NULL | Cliente al que se presta el servicio |
| `equipoId` | TEXT | String? | FK → equipos.id, NULL | Equipo que se repara (opcional si no está registrado) |
| `tecnicoId` | TEXT | String | FK → users.id, NOT NULL | Técnico responsable principal |
| `estado` | ENUM EstadoOT | EstadoOT | NOT NULL, DEFAULT PENDIENTE | Estado actual de la orden |
| `prioridad` | ENUM Prioridad | Prioridad | NOT NULL, DEFAULT MEDIA | Nivel de urgencia |
| `problemaReportado` | TEXT | String | NOT NULL | Lo que el cliente reporta como problema |
| `tecnicosApoyo` | TEXT | String? | NULL | Nombres de técnicos adicionales (texto libre: "Juan P., Carlos M.") |
| `diagnostico` | TEXT | String? | NULL | Diagnóstico técnico (se llena durante la ejecución) |
| `trabajoRealizado` | TEXT | String? | NULL | Descripción detallada del trabajo hecho |
| `observaciones` | TEXT | String? | NULL | Notas adicionales o recomendaciones |
| `costoEjecutado` | DECIMAL(10,2) | Decimal? | NULL | Costo real de ejecución (puede diferir de la cotización) |
| `fechaInicio` | TIMESTAMP | DateTime | NOT NULL | Fecha de inicio del servicio |
| `fechaFin` | TIMESTAMP | DateTime? | NULL | Se fija automáticamente al completar la OT |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Índices:** `ordenes_trabajo_clienteId_idx`, `ordenes_trabajo_tecnicoId_idx`, `ordenes_trabajo_estado_idx`, `ordenes_trabajo_createdAt_idx`

**Relaciones:**
- `cotizacion` → FK única hacia `cotizaciones.id` (garantiza exactamente 1 OT por cotización)
- `cliente` → FK hacia `clientes.id`
- `equipo` → FK hacia `equipos.id` (opcional)
- `tecnico` → FK hacia `users.id`
- `imagenes` ← UNA OT tiene MUCHAS imágenes (CASCADE onDelete)
- `contenidos` ← UNA OT puede tener MUCHOS contenidos de marketing

**Reglas de negocio críticas:**
- `fechaFin` es fijada por el servidor al marcar como COMPLETADA (no editable por el cliente)
- Solo el técnico asignado (`tecnicoId === userId`) puede modificar la OT (RBAC fino)
- COMPLETADA y CANCELADA son estados terminales — ningún PATCH posterior es aceptado
- El número `OT-YYYY-NNN` usa `pg_advisory_xact_lock` (mismo mecanismo que COT)

**Flujo de estados:**
```
PENDIENTE → EN_PROCESO → COMPLETADA (terminal)
         ↘ CANCELADA (terminal, solo ADMIN/GERENTE)
```

---

#### TABLA: `imagenes` — Fotografías de las OTs

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `ordenId` | TEXT | String | FK → ordenes_trabajo.id, NOT NULL | OT a la que pertenece la foto |
| `url` | TEXT | String | NOT NULL | URL pública de Cloudinary (CDN global) |
| `publicId` | TEXT | String | NOT NULL | ID de Cloudinary para gestión (delete, transform) |
| `tipo` | ENUM TipoImagen | TipoImagen | NOT NULL, DEFAULT EVIDENCIA_GENERAL | Clasificación de la foto |
| `nombre` | TEXT | String? | NULL | Nombre descriptivo de la imagen (opcional) |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de subida |

**Relaciones:**
- `orden` → FK hacia `ordenes_trabajo.id` con **onDelete: Cascade** — al eliminar la OT se eliminan sus imágenes

**Tipos de imagen (TipoImagen):**
- `ANTES` — Estado del equipo antes de intervenir
- `DURANTE` — El técnico trabajando / proceso en ejecución
- `DESPUES` — Estado del equipo reparado (la más importante para marketing)
- `EVIDENCIA_GENERAL` — Otras fotos del trabajo

**Flujo de subida:**
```
Técnico selecciona foto (JPG/PNG/WEBP ≤10MB)
  → multer recibe multipart/form-data
  → Validación MIME + tamaño
  → cloudinary.uploader.upload_stream()
  → Guarda url + publicId en BD
```

---

#### TABLA: `contenido_marketing` — Contenido de marketing generado por IA

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `ordenId` | TEXT | String? | FK → ordenes_trabajo.id, NULL | OT que originó el contenido (null si creado manualmente) |
| `titulo` | TEXT | String | NOT NULL | Título del contenido generado por Gemini |
| `texto` | TEXT | String | NOT NULL | Caption completo para la publicación |
| `hashtags` | TEXT[] | String[] | NOT NULL, DEFAULT [] | Array de hashtags (ej: ["#Hidrofluid", "#Lima"]) |
| `imagenUrl` | TEXT | String? | NULL | URL de la imagen generada por IA o subida |
| `plataforma` | Plataforma[] | Plataforma[] | NOT NULL, DEFAULT [] | Plataformas destino: [FACEBOOK, INSTAGRAM] |
| `estado` | ENUM EstadoContenido | EstadoContenido | NOT NULL, DEFAULT BORRADOR | Estado en el flujo de aprobación |
| `publicadoAt` | TIMESTAMP | DateTime? | NULL | Fecha en que se publicó en redes |
| `postId` | TEXT | String? | NULL | ID devuelto por Meta Graph API (legacy — ahora en publicaciones_red_social) |
| `postUrl` | TEXT | String? | NULL | URL del post en la red social |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Índices:** `contenido_marketing_estado_idx`, `contenido_marketing_ordenId_idx`

**Relaciones:**
- `orden` → FK hacia `ordenes_trabajo.id` (nullable)
- `publicaciones` ← UN contenido tiene MUCHAS publicaciones por red social (tabla separada)

**Flujo de estados:**
```
BORRADOR → APROBADO → PUBLICADO
        ↘ (rechazado) → Eliminado permanentemente de BD
```

---

#### TABLA: `publicaciones_red_social` — Registro por plataforma de cada publicación

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `contenidoId` | TEXT | String | FK → contenido_marketing.id, NOT NULL | Contenido al que pertenece |
| `plataforma` | ENUM Plataforma | Plataforma | NOT NULL | FACEBOOK o INSTAGRAM |
| `estado` | ENUM EstadoAgente | EstadoAgente | NOT NULL, DEFAULT NO_CONFIGURADO | Estado de la publicación en esa red |
| `postId` | TEXT | String? | NULL | ID del post devuelto por Meta Graph API |
| `postUrl` | TEXT | String? | NULL | URL pública del post en Facebook/Instagram |
| `ultimoError` | TEXT | String? | NULL | Mensaje de error real de Meta si falló |
| `intentos` | INTEGER | Int | NOT NULL, DEFAULT 0 | Contador de intentos de publicación |
| `publicadoAt` | TIMESTAMP | DateTime? | NULL | Fecha exacta de publicación exitosa |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Índice único:** `@@unique([contenidoId, plataforma])` — garantiza exactamente una fila por (contenido, plataforma)

**Relaciones:**
- `contenido` → FK hacia `contenido_marketing.id` con **onDelete: Cascade**

**Por qué esta tabla existe separada:**
Meta Graph API devuelve un `postId`/`postUrl` distinto para Facebook e Instagram. Si Facebook tiene éxito e Instagram falla (o viceversa), el sistema puede registrar el éxito parcial y reintentar solo la plataforma fallida sin perder el estado de la exitosa.

---

#### TABLA: `configuracion_agentes` — Configuración de proveedores IA

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, CUID() | Identificador único |
| `tipo` | ENUM TipoProveedorIa | TipoProveedorIa | UNIQUE, NOT NULL | GEMINI, CLOUDINARY u OLLAMA — uno por tipo |
| `nombre` | TEXT | String | NOT NULL | Nombre descriptivo (ej: "Google Gemini AI") |
| `modelo` | TEXT | String | NOT NULL, DEFAULT "" | Modelo activo (ej: "gemini-2.0-flash") |
| `apiKeyCifrada` | TEXT | String? | NULL | API Key cifrada con AES-256-GCM |
| `apiSecretCifrada` | TEXT | String? | NULL | API Secret cifrado (solo para Cloudinary) |
| `cloudName` | TEXT | String? | NULL | Cloud Name de Cloudinary (no es secreto) |
| `baseUrl` | TEXT | String? | NULL | URL base (solo para Ollama, ej: "http://localhost:11434") |
| `activo` | BOOLEAN | Boolean | NOT NULL, DEFAULT true | Si el agente está habilitado o deshabilitado |
| `tokensEntrada` | INTEGER | Int | NOT NULL, DEFAULT 0 | Tokens de entrada acumulados (Gemini) |
| `tokensSalida` | INTEGER | Int | NOT NULL, DEFAULT 0 | Tokens de salida acumulados (Gemini) |
| `solicitudes` | INTEGER | Int | NOT NULL, DEFAULT 0 | Total de llamadas realizadas |
| `estado` | ENUM EstadoAgente | EstadoAgente | NOT NULL, DEFAULT NO_CONFIGURADO | Estado actual de la conexión |
| `ultimoError` | TEXT | String? | NULL | Último mensaje de error de la API |
| `ultimaPruebaAt` | TIMESTAMP | DateTime? | NULL | Fecha del último test de conexión |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación del registro |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Algoritmo de cifrado:** AES-256-GCM con `AGENTS_ENCRYPTION_KEY` de env vars — la clave es de 32 bytes mínimo. Se descifra en memoria solo cuando se necesita llamar a la API.

---

#### TABLA: `configuracion_meta` — Credenciales de Meta Graph API (singleton)

| Campo | Tipo PostgreSQL | Prisma | Restricciones | Descripción |
|-------|----------------|--------|---------------|-------------|
| `id` | TEXT | String | PK, DEFAULT "default" | Siempre "default" — fila única (singleton) |
| `appId` | TEXT | String? | NULL | App ID de Meta for Developers |
| `appSecretCifrado` | TEXT | String? | NULL | App Secret cifrado con AES-256-GCM |
| `pageAccessTokenCifrado` | TEXT | String? | NULL | Page Access Token cifrado (expira ~60 días) |
| `pageId` | TEXT | String? | NULL | ID numérico de la Página de Facebook |
| `igBusinessAccountId` | TEXT | String? | NULL | ID de la cuenta de Instagram Business vinculada |
| `pageNombreCache` | TEXT | String? | NULL | Nombre de la Página (cacheado tras probar conexión) |
| `igUsernameCache` | TEXT | String? | NULL | Usuario de Instagram (cacheado) |
| `estado` | ENUM EstadoAgente | EstadoAgente | NOT NULL, DEFAULT NO_CONFIGURADO | Estado actual |
| `ultimoError` | TEXT | String? | NULL | Último error de Meta Graph API |
| `ultimaPruebaAt` | TIMESTAMP | DateTime? | NULL | Fecha del último test exitoso |
| `tokenExpiraAt` | TIMESTAMP | DateTime? | NULL | Fecha de expiración del Page Access Token |
| `createdAt` | TIMESTAMP | DateTime | NOT NULL, DEFAULT now() | Fecha de creación |
| `updatedAt` | TIMESTAMP | DateTime | NOT NULL, @updatedAt | Última modificación |

**Patrón Singleton:** El `id` siempre es `"default"`. Se usa `upsert({ where: { id: "default" }, create: {...}, update: {} })` para evitar race conditions al crear la primera fila.

---

### 4.3 Enums definidos en el sistema

| Enum | Valores | Uso |
|------|---------|-----|
| `Rol` | ADMIN, GERENTE, TECNICO | Control de acceso por rol en todo el sistema |
| `TipoCliente` | EMPRESA, PERSONA_NATURAL | Tipo de cliente en el CRM |
| `EstadoCotizacion` | BORRADOR, ENVIADA, APROBADA, RECHAZADA, VENCIDA, CONVERTIDA_OT | Flujo de vida de una cotización |
| `EstadoOT` | PENDIENTE, EN_PROCESO, COMPLETADA, CANCELADA | Flujo de vida de una OT |
| `Prioridad` | BAJA, MEDIA, ALTA, URGENTE | Nivel de urgencia de una OT |
| `TipoImagen` | ANTES, DURANTE, DESPUES, EVIDENCIA_GENERAL | Clasificación de fotos de OT |
| `Plataforma` | FACEBOOK, INSTAGRAM, THREADS | Redes sociales (THREADS inactivo en UI) |
| `EstadoContenido` | BORRADOR, APROBADO, PUBLICADO, RECHAZADO | Flujo de vida del contenido de marketing |
| `TipoProveedorIa` | GEMINI, CLOUDINARY, OLLAMA | Tipos de agentes IA configurables |
| `EstadoAgente` | CONECTADO, ERROR, NO_CONFIGURADO, INACTIVO | Estado de conexión de un agente |

### 4.4 Índices de rendimiento (15 índices)

| Tabla | Columna indexada | Nombre del índice | Razón |
|-------|-----------------|-------------------|-------|
| `clientes` | `activo` | `clientes_activo_idx` | Filtrar activos/inactivos — consulta más frecuente |
| `cotizaciones` | `clienteId` | `cotizaciones_clienteId_idx` | Historial de cotizaciones por cliente |
| `cotizaciones` | `estado` | `cotizaciones_estado_idx` | Filtrar por BORRADOR, ENVIADA, APROBADA, etc. |
| `cotizaciones` | `createdAt` | `cotizaciones_createdAt_idx` | Reportes por período |
| `ordenes_trabajo` | `clienteId` | `ordenes_trabajo_clienteId_idx` | Historial de OTs por cliente |
| `ordenes_trabajo` | `tecnicoId` | `ordenes_trabajo_tecnicoId_idx` | OTs por técnico (vista del técnico) |
| `ordenes_trabajo` | `estado` | `ordenes_trabajo_estado_idx` | Filtrar por PENDIENTE, EN_PROCESO, etc. |
| `ordenes_trabajo` | `createdAt` | `ordenes_trabajo_createdAt_idx` | Reportes por período |
| `contenido_marketing` | `estado` | `contenido_marketing_estado_idx` | Banco de contenido por estado |
| `contenido_marketing` | `ordenId` | `contenido_marketing_ordenId_idx` | Contenido generado de una OT específica |
| `configuracion_agentes` | `tipo` | (UNIQUE) | Garantiza un solo registro por proveedor IA |
| `publicaciones_red_social` | `(contenidoId, plataforma)` | (UNIQUE compuesto) | Evita duplicar publicaciones por plataforma |
| `clientes` | `ruc` | (UNIQUE) | Evita clientes con el mismo RUC |
| `cotizaciones` | `numero` | (UNIQUE) | Evita números de cotización duplicados |
| `ordenes_trabajo` | `numero` | (UNIQUE) | Evita números de OT duplicados |

**Impacto medido:** La adición de índices en Sprint 4 eliminó table scans que tardaban ~2s en consultas de listados con muchos registros.

### 4.5 Historial de migraciones (9 migraciones)

| # | Fecha | Nombre | Qué cambió |
|---|-------|--------|------------|
| 1 | 2026-05-31 | `20260531073318_init` | Schema inicial: tablas users, clientes, equipos, cotizaciones, ordenes_trabajo, imagenes, contenido_marketing + todos los enums |
| 2 | 2026-06-09 | `20260609120000_agentes_ia` | Nuevas tablas: `configuracion_agentes` + enums `TipoProveedorIa`, `EstadoAgente` |
| 3 | 2026-06-10 | `20260610010000_tecnicos_apoyo` | `ALTER TABLE ordenes_trabajo ADD COLUMN tecnicosApoyo TEXT` |
| 4 | 2026-06-11 | `20260611000000_plataforma_threads` | `ALTER TYPE Plataforma ADD VALUE 'THREADS'` (drift — valor ya existía en dev) |
| 5 | 2026-06-12 | `20260612000000_cotizacion_moneda` | `ALTER TABLE cotizaciones ADD COLUMN moneda TEXT NOT NULL DEFAULT 'PEN'` (drift) |
| 6 | 2026-06-13 | `20260613000000_contenido_plataforma_array` | Cambio de `plataforma TEXT` a `plataforma Plataforma[]` en `contenido_marketing` |
| 7 | 2026-06-28 | `20260628000000_add_performance_indexes` | 10 índices de rendimiento en tablas con table scans detectados |
| 8 | 2026-06-29 | `20260629000000_meta_publicaciones` | Nueva tabla `publicaciones_red_social` + nueva tabla `configuracion_meta` |
| 9 | 2026-07-07 | `20260707000000_cotizacion_metodo_pago` | `ALTER TABLE cotizaciones ADD COLUMN metodo_pago TEXT` |

### 4.6 Decisiones técnicas de base de datos

**Numeración sin duplicados bajo concurrencia:**
```sql
-- Dentro de una transacción PostgreSQL:
SELECT pg_advisory_xact_lock(hashtext('cotizacion_numero'));
SELECT COUNT(*) FROM cotizaciones WHERE numero LIKE 'COT-2026-%';
-- → Incrementar y usar como siguiente número
INSERT INTO cotizaciones (numero, ...) VALUES ('COT-2026-001', ...);
-- Lock se libera al commit/rollback de la transacción
```
Sin este lock, dos requests concurrentes que lean `COUNT()=0` generarían ambas `COT-2026-001`, causando una violación de UNIQUE y error 500.

**Soft delete en clientes:**
`activo = false` en lugar de `DELETE FROM clientes WHERE id = ?`. Razones:
1. Preserva integridad referencial (cotizaciones y OTs antiguas siguen apuntando al cliente)
2. El historial del cliente se mantiene en reportes históricos
3. El cliente puede ser reactivado si vuelve a contactar a Hidrofluid

**Items de cotización como JSON:**
Los ítems se almacenan como `JSONB` porque tienen número variable de líneas (1 a 50+) y Prisma no puede modelar de forma eficiente relaciones muchos-a-muchos entre ítems y cotizaciones para este caso de uso. El trade-off es que los ítems no son consultables individualmente por SQL, pero esto no es necesario — solo se leen en el contexto de la cotización completa.

---

## 5. STACK TECNOLÓGICO COMPLETO

### 5.1 Backend — `apps/api`

| Tecnología | Versión | Licencia | Uso en el proyecto |
|------------|---------|----------|-------------------|
| **Node.js** | 20.x LTS | MIT | Runtime JavaScript del servidor |
| **NestJS** | 11.0.1 | MIT | Framework principal — módulos, DI, controllers, services, guards |
| **TypeScript** | 5.7.3 | Apache 2.0 | Tipado estático — `any` prohibido en todo el proyecto |
| **Prisma ORM** | 5.22.0 | Apache 2.0 | ORM con type-safety, migraciones, generación automática de tipos |
| **PostgreSQL** | 16 | PostgreSQL License | Base de datos relacional principal |
| **Redis** | 7 | BSD 3-Clause | Cache persistente — TTL por módulo |
| **ioredis** | 5.11.0 | MIT | Cliente Redis — comandos DEL nativos (vs el workaround `SET EX=0`) |
| **Passport.js** | 0.7.0 | MIT | Framework de autenticación modular |
| **passport-jwt** | 4.0.1 | MIT | Estrategia JWT para Passport — extrae Bearer token del header |
| **@nestjs/jwt** | 11.0.2 | MIT | Módulo JWT de NestJS — `sign()` y `verify()` |
| **bcrypt** | 5.1.1 | MIT | Hashing de contraseñas — 10 rondas de salt (bcrypt adaptativo) |
| **class-validator** | 0.14.4 | MIT | Validación de DTOs con decoradores (`@IsString`, `@IsEmail`, etc.) |
| **class-transformer** | 0.5.1 | MIT | Transformación de objetos (`@Type`, `@Transform`) |
| **@nestjs/throttler** | 6.5.0 | MIT | Rate limiting global — 10 req/s, 5 intentos/60s en login |
| **helmet** | 8.2.0 | MIT | Cabeceras HTTP de seguridad (`X-Frame-Options`, `CSP`, etc.) |
| **@nestjs/event-emitter** | 3.1.0 | MIT | Eventos internos síncronos — `cliente.creado`, `ot.completada` |
| **@nestjs/config** | 4.0.4 | MIT | Carga y validación de variables de entorno |
| **@google/generative-ai** | 0.24.1 | Apache 2.0 | SDK oficial Google Gemini AI — `generateContent()` |
| **cloudinary** | 2.10.0 | MIT | SDK Cloudinary — upload, delete, transformaciones |
| **pizzip** | 3.2.0 | MIT | Manipulación de archivos ZIP/DOCX (formato Office Open XML) |
| **multer** | 2.1.1 | MIT | Middleware multipart/form-data para recepción de archivos |
| **sharp** | 0.33.5 | Apache 2.0 | Procesamiento de imágenes — composición de flyers SVG en memoria |
| **dotenv** | 17.4.1 | BSD 2-Clause | Carga de variables de entorno desde `.env` |
| **rxjs** | 7.8.1 | Apache 2.0 | Streams reactivos (requerido internamente por NestJS) |

### 5.2 Frontend — `apps/web`

| Tecnología | Versión | Licencia | Uso en el proyecto |
|------------|---------|----------|-------------------|
| **Next.js** | 15.1.0 | MIT | Framework React — App Router, SSR, file-system routing |
| **React** | 19.0.0 | MIT | Librería UI declarativa |
| **TypeScript** | 5.4.0 | Apache 2.0 | Tipado estático en todo el frontend |
| **Tailwind CSS** | 4.0.0 | MIT | Utility-first CSS — tokens `@theme` para colores de marca |
| **next-auth** | 5.0.0-beta.25 | ISC | Sesión JWT, CSRF, cookies HttpOnly para Next.js |
| **Axios** | 1.7.0 | MIT | Cliente HTTP — interceptor JWT automático + `cachedGet()` |
| **React Hook Form** | 7.53.0 | MIT | Formularios — mínimos re-renders con uncontrolled inputs |
| **Zod** | 3.23.0 | MIT | Validación de schemas con inferencia TypeScript |
| **@hookform/resolvers** | 3.9.0 | MIT | Bridge entre React Hook Form y Zod |
| **Recharts** | 3.8.1 | MIT | Gráficos SVG para dashboard y reportes |
| **xlsx (SheetJS)** | 0.18.5 | Apache 2.0 | Exportar reportes a Excel — cargado dinámicamente (~600 KB) |
| **lucide-react** | 0.468.0 | ISC | Iconos SVG como componentes React (tree-shakeable) |
| **clsx** | 2.1.1 | MIT | Construcción condicional de clases CSS |
| **tailwind-merge** | 2.5.0 | MIT | Resolución de conflictos entre utilidades Tailwind |

### 5.3 Infraestructura y DevOps

| Herramienta | Versión | Licencia | Uso |
|-------------|---------|----------|-----|
| **Turborepo** | 2.x | MIT | Monorepo con cache de builds compartida entre api y web |
| **Docker Compose** | 3.8 | Apache 2.0 | PostgreSQL 16 + Redis 7 + n8n en contenedores locales |
| **Jest** | 29.7.0 | MIT | Framework de testing — unitarios y E2E |
| **Supertest** | 7.0.0 | MIT | HTTP testing de endpoints NestJS en los tests E2E |
| **jest-mock-extended** | 4.0.1 | MIT | Mock type-safe de PrismaClient en tests unitarios |
| **ts-jest** | 29.2.5 | MIT | Transformador TypeScript para Jest |
| **ESLint** | 9.18.0 | MIT | Linting estático con reglas NestJS + React |
| **Prettier** | 3.4.2 | MIT | Formateo automático de código |

### 5.4 Herramientas de desarrollo (IDEs, utilidades)

| Herramienta | Tipo | Licencia | Uso en el proyecto |
|-------------|------|----------|-------------------|
| **VS Code** | IDE | MIT | Desarrollo principal de frontend y backend |
| **Git** | VCS | GPL 2.0 | Control de versiones local |
| **GitHub** | Repositorio | Propietario (free tier) | Repositorio remoto + historial de commits |
| **Docker Desktop** | Contenedores | Propietario (free personal) | Correr PostgreSQL, Redis y n8n localmente |
| **Postman** | API testing | Propietario (free tier) | Probar y documentar endpoints durante desarrollo |
| **TablePlus / pgAdmin** | DB GUI | TablePlus (trial) / pgAdmin (MIT) | Inspeccionar tablas PostgreSQL visualmente |
| **Node.js NVM** | Runtime manager | MIT | Gestionar versiones de Node.js |
| **npm** | Package manager | Artistic License 2.0 | Gestión de dependencias |
| **Google AI Studio** | Prototipado | Propietario (free tier) | Diseñar y testear prompts de Gemini |
| **Turborepo CLI** | Monorepo | MIT | `turbo dev`, `turbo build`, `turbo lint` |

---

## 6. SERVICIOS EXTERNOS E INTEGRACIONES

### 6.1 Google Gemini AI — Generación de texto

- **Servicio:** Google Gemini API (Generative AI)
- **Modelo usado:** `gemini-2.0-flash` (configurable desde panel de Agentes)
- **SDK:** `@google/generative-ai` v0.24.1
- **Autenticación:** API Key almacenada cifrada en BD con AES-256-GCM
- **Endpoints que lo usan:**
  - `POST /api/v1/ia/generate-post` — Caption desde foto de OT
  - `POST /api/v1/ia/generate-content` — Caption libre sin OT
  - `POST /api/v1/ia/generate-images` — Enriquecimiento de prompt de imagen
- **Capacidades usadas:**
  - Análisis de texto (descripción del servicio) → caption profesional con hashtags
  - Análisis de contexto de OT (problema + diagnóstico + trabajo) → post de marketing
  - Formato de respuesta: JSON estructurado `{titulo, caption, hashtags[], sugerenciaImagen}`

### 6.2 Cascada de generación de imágenes (5 niveles)

El sistema garantiza que SIEMPRE habrá una imagen, sin importar qué falle:

```
Nivel 1 — Foto real de la OT (Cloudinary)
  ¿La OT tiene foto tipo DESPUES o EVIDENCIA_GENERAL?
  ├── SÍ → Se usa directamente (mejor opción — foto real del trabajo)
  └── NO → Nivel 2

Nivel 2 — Pollinations.ai (IA gratuita)
  URL: https://image.pollinations.ai/prompt/{PROMPT_ENCODED}
  Parámetros: ?seed={random}&enhance=true&width=1080&height=1080
  Modelos: flux-realism (modo trabajo) / flux (modo publicidad)
  ├── ÉXITO → Imagen generada por IA de alta calidad
  └── FALLO → Nivel 3

Nivel 3 — Gemini Imagen (fallback pago)
  Usa la API key configurada en Agentes IA
  ├── ÉXITO → Imagen generada por Gemini
  └── FALLO → Nivel 4

Nivel 4 — Unsplash curado (stock gratuito)
  Búsqueda por categoría: "hydraulic industrial service", "karcher cleaning equipment"
  ├── ÉXITO → Foto de stock profesional
  └── FALLO → Nivel 5

Nivel 5 — SVG offline con sharp (nunca falla)
  Imagen local generada con sharp + colores de marca de Hidrofluid
  ✅ SIEMPRE disponible — no requiere red
```

**Por qué Pollinations.ai como primario:**
- 100% gratuito, sin API key, sin registro
- Calidad suficiente para publicidad de PyME en redes sociales
- Comparativa: Midjourney ($10–$30/mes), DALL-E (pago por imagen), HuggingFace (tokens agotados rápidamente)

### 6.3 Meta Graph API v21.0 — Facebook + Instagram

- **URL base:** `https://graph.facebook.com/v21.0`
- **Autenticación:** Page Access Token de larga duración (~60 días) cifrado en BD
- **Plataformas activas:** FACEBOOK + INSTAGRAM (THREADS removido)

**Flujo de publicación en Facebook:**
```
POST https://graph.facebook.com/v21.0/{pageId}/photos
Body: { url: cloudinary_url, caption: texto_con_hashtags, access_token: PAGE_TOKEN }
→ Response: { id: "123456789_987654321" }
→ postUrl: https://www.facebook.com/{pageId}/posts/{postId}
```

**Flujo de publicación en Instagram (2 pasos + polling):**
```
PASO 1 — Crear media container:
POST https://graph.facebook.com/v21.0/{igUserId}/media
Body: { image_url: cloudinary_url, caption: texto_con_hashtags, access_token: PAGE_TOKEN }
→ Response: { id: "container_id" }

PASO 2 — Poll hasta que el container esté listo:
GET https://graph.facebook.com/v21.0/{container_id}?fields=status_code
→ Esperar hasta status_code = "FINISHED" (hasta 30 segundos)

PASO 3 — Publicar:
POST https://graph.facebook.com/v21.0/{igUserId}/media_publish
Body: { creation_id: container_id, access_token: PAGE_TOKEN }
→ Response: { id: "ig_post_id" }
→ postUrl: https://www.instagram.com/p/{shortcode}/
```

**Resiliencia:** `Promise.allSettled()` — si Instagram falla, Facebook sigue adelante (y viceversa). El resultado se registra en `publicaciones_red_social` con estado y error real por plataforma.

**Eliminar publicación:**
```
DELETE https://graph.facebook.com/v21.0/{postId}?access_token={PAGE_TOKEN}
→ Response: { success: true }
```

### 6.4 Cloudinary — Almacenamiento de imágenes

- **Plan usado:** Free Starter (25 créditos/mes, 25 GB storage, 25 GB bandwidth)
- **SDK:** `cloudinary` v2.10.0
- **Upload stream:** `cloudinary.uploader.upload_stream()` — sin guardar en disco
- **Validaciones:** MIME type (image/jpeg, image/png, image/webp) + tamaño máximo (10 MB)
- **Por qué Cloudinary:** URLs públicas permanentes que Meta Graph API puede acceder directamente desde sus servidores

**Flujo de subida de foto de OT:**
```
Técnico → multipart/form-data → multer (recibe buffer en RAM)
→ cloudinary.uploader.upload_stream(buffer)
→ { url: "https://res.cloudinary.com/.../foto.jpg", public_id: "hidrofluid/abc123" }
→ Guarda url + publicId en tabla imagenes
```

**Estimación de uso para HIDROFLUID:**
~50 fotos/mes × ~0.5 créditos/foto = ~25 créditos → justo en el free tier

### 6.5 Brevo — Email transaccional de cotizaciones

- **Plan:** Free (300 emails/día)
- **API:** REST API v3 (`POST https://api.brevo.com/v3/smtp/email`)
- **Autenticación:** API Key en header `api-key`
- **Uso específico:** Envío de cotizaciones en PDF adjunto al email del cliente

**Formato del request:**
```json
{
  "sender": { "name": "Hidrofluid Service S.A.C.", "email": "noreply@hidrofluid.com" },
  "to": [{ "email": "cliente@empresa.com", "name": "Nombre Cliente" }],
  "subject": "Cotización COT-2026-001 — Hidrofluid Service S.A.C.",
  "htmlContent": "<html>...email con tabla de ítems y totales...</html>",
  "attachment": [{ "content": "base64_del_pdf", "name": "cotizacion-COT-2026-001.pdf" }]
}
```

**Error handling:** Envuelto en try/catch con `BadRequestException` si Brevo no responde (A-1 del plan de emergencia).

### 6.6 n8n — Automatizaciones de email

- **Deployment:** Docker local (`localhost:5678`) o n8n Cloud ($20/mes)
- **Comunicación:** Webhooks HTTP firmados con `AUTOMATION_WEBHOOK_SECRET`
- **Workflows activos:**

| Workflow | Evento backend | Trigger | Acción en n8n |
|----------|----------------|---------|---------------|
| Bienvenida cliente | `POST /webhook/cliente-creado` | `@OnEvent('cliente.creado')` | Email HTML de bienvenida con datos de contacto de Hidrofluid |
| OT completada | `POST /webhook/ot-completada` | `@OnEvent('ot.completada')` | Email resumen del servicio al email del cliente |

**Payload de cliente.creado:**
```json
{
  "evento": "cliente.creado",
  "fecha": "2026-07-07T12:00:00.000Z",
  "cliente": { "id": "...", "nombre": "...", "telefono": "...", "email": "...", "tipoCliente": "EMPRESA" }
}
```

**Resiliencia:** Los webhooks son fire-and-forget — si n8n no responde, el backend solo loguea un warning y continúa sin fallar el flujo principal.

### 6.7 Unsplash — Imágenes stock (fallback)

- **Uso:** Fallback nivel 4 en la cascada de generación de imágenes
- **Plan:** Free API (50 req/hora en demo, 5000 req/hora con registro gratuito)
- **Búsqueda curada** por tipo de servicio para garantizar imágenes relevantes

---

## 7. SEGURIDAD IMPLEMENTADA

### 7.1 Medidas de seguridad activas

| Medida | Implementación | Archivo | Protege contra |
|--------|---------------|---------|----------------|
| **Rate limiting** | `ThrottlerGuard` como `APP_GUARD` — 10 req/s global, 5 intentos/60s en login | `app.module.ts` | Fuerza bruta contra login |
| **Hashing de contraseñas** | `bcrypt` con 10 rondas de salt | `auth.service.ts` | Contraseñas reversibles si hay fuga de BD |
| **JWT stateless** | `passport-jwt` — payload: `{sub, email, rol}`, expiración 7 días | `auth.module.ts` | Autenticación sin sesiones en servidor |
| **Cabeceras HTTP** | `helmet()` — `X-Content-Type-Options`, `X-Frame-Options`, `CSP`, `HSTS` | `main.ts` | Clickjacking, MIME sniffing, XSS básico |
| **Cifrado AES-256-GCM** | `SecretCryptoService` — API keys Gemini, Cloudinary, Meta cifradas en BD | `agentes.service.ts` | Credenciales expuestas si se filtra la BD |
| **Guards declarativos** | `JwtAuthGuard` + `RolesGuard` en TODOS los controllers | Todos los controllers | Endpoints sin autenticación |
| **IDOR en OTs** | `tecnicoId === userId` verificado en service antes de cualquier mutación | `ordenes.service.ts` | Un técnico modificando OTs de otros |
| **Estados terminales** | COMPLETADA/CANCELADA rechaza cualquier PATCH — `BadRequestException 400` | `ordenes.service.ts` | Reabrir OTs cerradas |
| **Admin permanente** | `email !== 'admin@hidrofluid.com'` verificado en `UsersService.desactivar()` y `eliminar()` | `users.service.ts` | Lockout accidental del sistema |
| **Webhook firmado** | `crypto.timingSafeEqual(hmac, receivedHash)` en callbacks n8n | `automations.service.ts` | Inyección de eventos externos |
| **Validación de archivos** | MIME type + tamaño máximo antes de upload a Cloudinary | `ordenes.controller.ts` | Upload de ejecutables o archivos excesivos |
| **CORS configurado** | Lista blanca de orígenes: localhost:3000 + URL de producción | `main.ts` | Requests de orígenes no autorizados |

### 7.2 Bugs de seguridad encontrados y corregidos (auditoría Sprint 5)

| # | Bug | Estado antes | Corrección aplicada |
|---|-----|-------------|---------------------|
| 1 | `ThrottlerGuard` no aplicado globalmente | Configurado pero sin `APP_GUARD` — ningún límite funcionaba | Registrado como `APP_GUARD` en `app.module.ts` |
| 2 | IDOR en OTs | PATCH solo exigía estar autenticado — cualquier técnico modificaba OTs de otros | `tecnicoId === userId` en service |
| 3 | Race condition en numeración | `count()+create()` generaba duplicados bajo concurrencia | `pg_advisory_xact_lock` en transacción |
| 4 | Fallback hardcodeado en crypto | `SecretCryptoService` aceptaba clave vacía silenciosamente | Falla explícitamente si `AGENTS_ENCRYPTION_KEY` no está configurada |
| 5 | Webhook secreto opcional | Solo se exigía en `NODE_ENV=production` exacto | Ahora siempre se verifica si `AUTOMATION_WEBHOOK_SECRET` está definido |

---

## 8. SISTEMA DE CACHÉ (Redis)

### 8.1 Módulos con caché

| Módulo | Clave Redis | TTL | Cuándo se invalida |
|--------|------------|-----|-------------------|
| Dashboard | `dashboard:kpis:7` y `dashboard:kpis:30` | 20 s | Nunca (TTL natural — datos toleran 20s de stale) |
| Clientes | `clientes:lista:{activo}:{limite}` | 20 s | Crear, actualizar, desactivar cliente |
| Usuarios | `users:lista:{rol}:{activo}` | 60 s | Crear, actualizar, desactivar, reactivar usuario (incluye desde `auth/registro`) |
| Marketing | `marketing:lista:{estado}` | 25 s | Crear, aprobar, rechazar, publicar, eliminar contenido |

### 8.2 Método de invalidación

```typescript
// RedisCacheService.eliminar(...claves)
// Emite DEL key1 key2 key3 a Redis
await this.cache.eliminar(
  'users:lista:todos:todos',
  'users:lista:TECNICO:true',
  // etc.
);
```

**Por qué NO usar `guardar(null, 0)`:** Redis rechaza `SET key null EX 0` con `ERR invalid expire time in 'set' command`. El método `eliminar()` con DEL real es la única forma correcta.

---

## 9. SUITE DE PRUEBAS

### 9.1 Resumen

| Tipo | Cantidad | Herramientas | BD |
|------|----------|-------------|-----|
| Unitarias | **34** | Jest + jest-mock-extended | PrismaClient mockeado (sin BD real) |
| E2E (integración) | **103** | Jest + Supertest | `hidrofluid_test` (PostgreSQL separada, limpiada entre suites) |
| **Total** | **137+** | | |

### 9.2 Tests E2E (103 casos) — detalle por módulo

| Módulo | Cantidad | Casos destacados |
|--------|----------|-----------------|
| **Auth** | ~15 | Login válido, email inválido, password incorrecto, rate limiting 429 tras 5 intentos, Guard 401 sin token, Guard 403 rol insuficiente |
| **Usuarios** | ~12 | CRUD por rol, no desactivar admin principal, cambio de password con validación, error si email duplicado |
| **Clientes** | ~14 | CRUD completo, soft delete, filtro `?activo=false`, bug fix booleano `"false"` vs `false` |
| **Cotizaciones** | ~18 | IGV 18% solo con tarjeta, DOCX válido (firma ZIP/PK), transiciones de estado, moneda PEN/USD, eliminar solo en RECHAZADA |
| **OTs** | ~16 | RBAC fino por técnico, estados terminales (COMPLETADA/CANCELADA rechazan PATCH), `fechaFin` fijada por servidor |
| **Marketing** | ~12 | Aprobar → APROBADO, rechazar → eliminado, publicar (mock Meta), eliminar con cleanup Meta |
| **IA** | ~6 | Generación texto (mock Gemini), generación imagen (cascada), modos publicidad/trabajo |
| **Dashboard** | ~4 | KPIs correctos, cache Redis TTL, hit vs miss |
| **Agentes** | ~4 | Guardar cifrado, enmascarado correctamente, probar conexión |
| **Concurrencia** | ~2 | 2 OTs simultáneas → números sin duplicados |

### 9.3 Tests unitarios (34 casos)

| Archivo | Casos | Qué prueba |
|---------|-------|-----------|
| `secret-crypto.service.spec.ts` | 8 | Cifrado AES-256-GCM round-trip, clave vacía falla, dato corrupto falla |
| `agentes.service.spec.ts` | 10 | Guardar API key → CONECTADO, limpiar → NO_CONFIGURADO, Cloudinary requiere 3 campos |
| `cotizaciones.service.spec.ts` | 6 | IGV con tarjeta, sin IGV en efectivo, totales correctos, transiciones de estado |
| `dashboard.service.spec.ts` | 4 | Cache hit devuelve datos cacheados, cache miss llama a Prisma |
| `marketing.service.spec.ts` | 6 | Hashtags >25 lanza error, estado BORRADOR → APROBADO, normalización de datos |

---

## 10. FLUJO DE NEGOCIO PRINCIPAL (paso a paso)

### 10.1 Flujo completo: desde cliente nuevo hasta publicación en redes

```
PASO 1: Registrar cliente en CRM
├── GERENTE va a Clientes → + Nuevo cliente
├── Completa formulario (nombre/empresa, RUC opcional, teléfono, email)
├── Sistema guarda en BD + invalida caché Redis
└── Si n8n configurado → cliente.creado → email de bienvenida automático

PASO 2: Crear cotización
├── GERENTE va a Clientes → clic en cliente → botón cotización
├── Agrega ítems (concepto, cantidad, precio unitario)
├── Selecciona moneda (PEN/USD) y forma de pago
│   ├── tarjeta → IGV 18% aplicado automáticamente
│   └── efectivo/yape/plin/transferencia → sin IGV
├── Sistema genera numero COT-YYYY-NNN (con lock de concurrencia)
└── Cotización guardada en estado BORRADOR

PASO 3: Enviar cotización al cliente
├── GERENTE clic en "Enviar al cliente"
├── Estado cambia a ENVIADA
└── Sistema llama a Brevo API → email con PDF adjunto al cliente

PASO 4: Aprobar cotización y crear OT
├── GERENTE clic en "Aprobar"
├── Modal de aprobación: seleccionar técnico + datos adicionales
├── Sistema crea OT con numero OT-YYYY-NNN (lock de concurrencia)
├── Cotización pasa a CONVERTIDA_OT
└── OT creada en estado PENDIENTE

PASO 5: Técnico ejecuta la OT
├── TÉCNICO ve la OT en su panel (filtrada por su tecnicoId)
├── Clic en "Iniciar trabajo" → estado cambia a EN_PROCESO
├── Sube fotos desde su celular:
│   ├── ANTES: estado previo del equipo
│   ├── DURANTE: trabajo en proceso
│   └── DESPUÉS: equipo reparado (foto más importante para marketing)
├── Completa diagnóstico y trabajo realizado
└── Clic en "Completar OT" → estado pasa a COMPLETADA

PASO 6: Eventos automáticos al completar
├── Sistema fija fechaFin automáticamente (el técnico no puede modificarla)
├── Evento ot.completada → n8n → email notificación al cliente
└── MarketingModule.crearBorradorDesdeOT():
    ├── Gemini analiza foto DESPUÉS + datos del trabajo
    ├── Genera caption profesional + hashtags + título
    └── Crea registro en contenido_marketing (estado BORRADOR)

PASO 7: GERENTE revisa en Banco de Contenido
├── Ve el borrador generado automáticamente
├── Puede editar caption o hashtags si lo desea
├── Puede regenerar la imagen si la IA generó algo no apropiado
└── Opciones:
    ├── Aprobar → estado APROBADO (listo para publicar)
    └── Rechazar → registro eliminado permanentemente de BD + Meta

PASO 8: Publicar en redes sociales
├── GERENTE clic en "Publicar en redes"
├── Para Facebook:
│   └── POST /{pageId}/photos → postId + URL del post
├── Para Instagram:
│   ├── POST /{igUserId}/media (crear container)
│   ├── Poll status_code hasta FINISHED (~15-30 segundos)
│   └── POST /{igUserId}/media_publish → permalink
├── Promise.allSettled → ambas plataformas son independientes
│   ├── ≥1 éxito → contenido pasa a PUBLICADO
│   └── Ambas fallan → queda en APROBADO (reintentable)
└── Sistema registra postId + postUrl en publicaciones_red_social
```

---

## 11. TABLA DE COSTOS — ABSOLUTAMENTE TODAS LAS HERRAMIENTAS

### 11.1 Librerías y frameworks (todas gratuitas — open source)

| Herramienta | Tipo | Costo | Plan | Nota |
|-------------|------|-------|------|------|
| **Node.js 20** | Runtime | **$0** | MIT Open Source | Runtime gratuito para siempre |
| **NestJS 11** | Framework Backend | **$0** | MIT Open Source | Framework empresarial de código abierto |
| **TypeScript 5.7** | Lenguaje | **$0** | Apache 2.0 | Compilador gratuito |
| **Prisma ORM 5** | ORM | **$0** | Apache 2.0 | Open source, Prisma Data Platform (cloud) es opcional |
| **PostgreSQL 16** | Base de datos | **$0** | PostgreSQL License | Servidor gratuito — costo es solo el hosting |
| **Redis 7** | Cache | **$0** | BSD 3-Clause | Servidor gratuito — costo es solo el hosting |
| **Next.js 15** | Framework Frontend | **$0** | MIT | Desarrollado por Vercel, gratuito |
| **React 19** | Librería UI | **$0** | MIT | Desarrollado por Meta, gratuito |
| **Tailwind CSS 4** | Estilos | **$0** | MIT | Utility-first CSS framework |
| **Axios 1.7** | Cliente HTTP | **$0** | MIT | Cliente HTTP estándar |
| **bcrypt 5.1** | Hashing | **$0** | MIT | Hashing de contraseñas |
| **Passport.js** | Autenticación | **$0** | MIT | Framework de autenticación |
| **helmet 8.2** | Seguridad HTTP | **$0** | MIT | Cabeceras de seguridad |
| **class-validator** | Validación | **$0** | MIT | DTOs validados |
| **class-transformer** | Transformación | **$0** | MIT | Serialización de objetos |
| **@nestjs/throttler** | Rate limiting | **$0** | MIT | Protección contra fuerza bruta |
| **@nestjs/event-emitter** | Eventos | **$0** | MIT | Comunicación entre módulos |
| **@nestjs/jwt** | JWT | **$0** | MIT | Tokens de autenticación |
| **ioredis** | Cliente Redis | **$0** | MIT | Cliente Redis con comandos completos |
| **pizzip** | DOCX | **$0** | MIT | Generación de documentos Word |
| **multer** | Upload archivos | **$0** | MIT | Recepción de fotos |
| **sharp** | Procesamiento imagen | **$0** | Apache 2.0 | Composición de flyers |
| **dotenv** | Variables entorno | **$0** | BSD 2-Clause | Carga de configuración |
| **rxjs** | Streams reactivos | **$0** | Apache 2.0 | Requerido por NestJS |
| **@google/generative-ai** | SDK Gemini | **$0** | Apache 2.0 | El SDK es gratuito; la API tiene costos propios |
| **cloudinary SDK** | SDK Cloudinary | **$0** | MIT | El SDK es gratuito; el servicio tiene plan free |
| **next-auth** | Sesiones | **$0** | ISC | Gestión de sesiones en Next.js |
| **React Hook Form** | Formularios | **$0** | MIT | Formularios eficientes |
| **Zod** | Validación | **$0** | MIT | Schema validation |
| **Recharts** | Gráficos | **$0** | MIT | Charts del dashboard |
| **xlsx / SheetJS** | Excel export | **$0** | Apache 2.0 | Exportar reportes |
| **lucide-react** | Iconos | **$0** | ISC | Íconos SVG |
| **clsx** | CSS condicional | **$0** | MIT | Clases CSS dinámicas |
| **tailwind-merge** | CSS merge | **$0** | MIT | Merge de clases Tailwind |
| **Turborepo** | Monorepo | **$0** | MIT | Build orchestration |
| **Jest** | Testing | **$0** | MIT | Framework de pruebas |
| **Supertest** | HTTP testing | **$0** | MIT | Tests E2E |
| **jest-mock-extended** | Mocking | **$0** | MIT | Mocks type-safe |
| **ts-jest** | TS testing | **$0** | MIT | TypeScript en Jest |
| **ESLint** | Linting | **$0** | MIT | Análisis estático de código |
| **Prettier** | Formateo | **$0** | MIT | Formateo de código |

**Subtotal librerías open source: $0/mes**

---

### 11.2 Herramientas de desarrollo (IDEs y utilidades)

| Herramienta | Tipo | Costo | Plan usado | Alternativa gratuita |
|-------------|------|-------|-----------|---------------------|
| **VS Code** | IDE | **$0** | MIT — completamente gratis | — |
| **Git** | VCS | **$0** | GPL 2.0 | — |
| **GitHub** | Repositorio | **$0** | Free tier (repos públicos/privados gratis) | GitLab (free) |
| **Docker Desktop** | Contenedores | **$0** | Free para uso personal/educativo | Rancher Desktop |
| **Postman** | API testing | **$0** | Free tier (colecciones y tests básicos) | Insomnia, curl |
| **pgAdmin** | DB GUI | **$0** | MIT — completamente gratis | TablePlus (trial/$69 one-time) |
| **npm** | Package manager | **$0** | Artistic License 2.0 | yarn, pnpm |
| **Node Version Manager** | Runtime manager | **$0** | MIT | — |
| **Google Chrome** | Navegador | **$0** | Propietario — gratis | Firefox |
| **Git Bash** | Terminal Unix | **$0** | GPL 2.0 | PowerShell, zsh |

**Subtotal herramientas de desarrollo: $0/mes**

---

### 11.3 Servicios de IA y generación de contenido

| Servicio | Plan usado | Costo mensual | Límites relevantes | Costo si se supera |
|----------|-----------|---------------|-------------------|--------------------|
| **Google Gemini API** | Free Tier | **$0** | 15 req/min, 1M tokens/día, 1500 req/día | $0.075/1M tokens entrada (Flash); $0.30/1M tokens salida |
| **Pollinations.ai** | Gratuito (sin registro) | **$0** | Sin límite documentado para uso moderado | No hay plan de pago — siempre gratis |
| **Google AI Studio** | Free (desarrollo/testing) | **$0** | Solo para testing de prompts | No aplica en producción |

**Estimación de uso mensual para HIDROFLUID:**
- ~50 generaciones de contenido/mes
- ~5,000 tokens por generación (prompt + respuesta)
- Total: ~250,000 tokens/mes → muy por debajo de 1M tokens/día del free tier
- **Costo real: $0/mes**

Si el negocio cresce a 500 generaciones/mes: ~$1.25–2.50 USD/mes

---

### 11.4 Almacenamiento, CDN e imágenes

| Servicio | Plan usado | Costo mensual | Límites relevantes | Costo si se supera |
|----------|-----------|---------------|-------------------|--------------------|
| **Cloudinary** | Free Starter | **$0** | 25 créditos/mes, 25 GB storage, 25 GB bandwidth | Crecer plan: $89/mes por 225 créditos |
| **Unsplash** | Free API | **$0** | 50 req/hora (demo), 5000 req/hora (con registro gratuito) | Plus plan: $0 (no tienen plan pago) |

**Estimación para HIDROFLUID:**
- ~50 fotos de OT/mes × ~0.5 créditos/foto = 25 créditos → exactamente en el free tier
- ~20 imágenes IA generadas con Pollinations (no usan créditos de Cloudinary)
- **Costo real: $0/mes**

---

### 11.5 Redes sociales y comunicaciones

| Servicio | Plan usado | Costo mensual | Límites relevantes | Costo si se supera |
|----------|-----------|---------------|-------------------|--------------------|
| **Meta Graph API** (publicar en FB/IG) | Gratuito | **$0** | 25 posts/día por página | No hay costo por publicar en páginas propias |
| **Meta for Developers** (app) | Free | **$0** | Sin costo por crear app | — |
| **Brevo** (email transaccional) | Free | **$0** | 300 emails/día, 9,000/mes | Starter: $25/mes por 20,000 emails |
| **n8n** (automatizaciones) | Self-hosted Docker | **$0** | Solo costo del servidor donde corra | n8n Cloud: $20/mes por 2,500 ejecuciones |

**Estimación para HIDROFLUID:**
- ~5 emails de bienvenida/mes (clientes nuevos)
- ~15 emails de OT completada/mes
- ~20 emails de cotizaciones/mes
- Total: ~40 emails/mes → muy por debajo de 300/día
- **Costo real: $0/mes**

---

### 11.6 Hosting en producción

| Servicio | Plan | Costo mensual USD | Qué incluye | Notas |
|----------|------|------------------|-------------|-------|
| **Vercel** (frontend) | Hobby | **$0** | Deploys automáticos desde GitHub, CDN global, SSL, 100 GB bandwidth | Recomendado para producción de PyME |
| **Vercel** (frontend) | Pro | **$20** | Analytics avanzados, más bandwidth, soporte | Solo necesario si >100 GB/mes de tráfico |
| **Render** (backend API) | Individual | **$7** | 512 MB RAM, CPU compartida, 750 h/mes — NestJS API | Sleep después de inactividad en plan gratuito |
| **Render** (PostgreSQL) | Starter | **$7** | 1 GB storage, backups automáticos, sin sleep | Alternativa: Supabase free tier (500 MB) |
| **Render** (Redis) | Starter | **$10** | 512 MB memoria, sin sleep | Alternativa: Railway Redis ($5/mes) |
| **Dominio .com** | Registro anual | **$1.25** ($15/año) | `.com` en Namecheap o GoDaddy | Opcional — el sistema funciona sin dominio propio |

### 11.7 Resumen total de costos

| Escenario | Desglose | Costo mensual total |
|-----------|---------|---------------------|
| **Desarrollo local** (sin deploy) | Todo gratuito | **$0/mes** |
| **Producción mínima** | Vercel Hobby ($0) + Render API ($7) + Render PG ($7) + Redis ($10) | **$24/mes** |
| **Producción recomendada** | + Vercel Pro ($20) + dominio ($1.25) | **$45–55/mes** |
| **Con n8n Cloud** (en vez de self-hosted) | +$20/mes | **$65–75/mes** |
| **Si se supera Gemini free tier** | +$2–5/mes | **$47–80/mes** |
| **Si se supera Cloudinary free tier** | +$89/mes (raro para HIDROFLUID) | **$113–144/mes** |
| **Con Meta Ads activos** (presupuesto básico) | +$50–200/mes | **$95–255/mes** |

### 11.8 Comparativa con alternativas del mercado

| Alternativa | Costo mensual | Incluye | No incluye |
|-------------|-------------|---------|-----------|
| **Nuestro sistema** | $24–55 USD | CRM + OTs + Cotizaciones + Marketing IA + Publicación automática | — |
| **Salesforce Essentials** | $25 USD/usuario/mes → ~$75/mes (3 usuarios) | CRM básico | OTs, Marketing IA, Publicación |
| **HubSpot CRM + Marketing Starter** | $20–90 USD/mes | CRM + Email marketing | OTs, Publicación automática IG/FB |
| **Hootsuite (solo redes sociales)** | $99 USD/mes | Programar posts | CRM, OTs, Cotizaciones |
| **Salesforce + HubSpot + Hootsuite** | ~$200 USD/mes | Todo por separado | Integración entre ellos |
| **Sistema a medida en agencia** | $3,000–10,000 USD (único) | Personalizado | IA integrada, suele ser más rígido |

**Conclusión de valor:** El sistema tiene un costo operativo de **$24–55 USD/mes** con funcionalidades que en el mercado costarían **$200+ USD/mes** usando múltiples herramientas sin integración end-to-end.

---

## 12. MÉTRICAS DEL PROYECTO

| Métrica | Valor |
|---------|-------|
| **Duración del proyecto** | ~4 meses (Marzo–Julio 2026) |
| **Sprints completados** | 6 (Sprint 0 al 5 + Sprint transversal de calidad) |
| **Módulos NestJS** | 13 |
| **Tablas PostgreSQL** | 11 |
| **Enums PostgreSQL** | 9 |
| **Migraciones Prisma** | 9 |
| **Índices de BD** | 15 |
| **Endpoints REST** | ~47 rutas |
| **Tests automatizados totales** | 137+ |
| **Tests E2E** | 103 (Jest + Supertest + BD real) |
| **Tests unitarios** | 34 (jest-mock-extended — sin BD) |
| **Bugs de seguridad encontrados y corregidos** | 5 |
| **Bugs de lógica encontrados y corregidos** | 17 (revisión de emergencia Jul 2026) |
| **Librerías eliminadas (código muerto)** | 6 (bullmq, zustand, pdfkit, framer-motion, @nestjs/bullmq, HuggingFace) |
| **Librerías open source usadas** | 38+ |
| **Líneas de código aprox.** | ~15,000 (TypeScript backend + frontend) |
| **Publicaciones reales en Meta** | 2 (verificadas el 7-Jul-2026) |
| **Issues de revisión de emergencia resueltos** | 24 (de 17 categorizados + 7 adicionales) |
| **Variables de entorno configurables** | 17 |

---

## 13. DECISIONES TÉCNICAS CLAVE

### 13.1 Por qué Monolito Modular y no Microservicios
Para 2 desarrolladores en 4 meses, los microservicios requieren service discovery, mensajería distribuida (Kafka/RabbitMQ) y DevOps dedicado sin beneficio real. NestJS modular garantiza los mismos principios SOLID con un solo deploy y stack trace unificado para debugging.

### 13.2 Por qué Prisma ORM y no TypeORM o Sequelize
Prisma genera tipos TypeScript automáticamente desde el schema — se define una vez y sirve como tipo de TypeScript, validador de runtime y documentación viva del modelo de datos. TypeORM tiene bugs históricos documentados con relaciones complejas. Sequelize no genera tipos automáticamente, requiriendo mantener tipos duplicados.

### 13.3 Por qué Redis cache y no SSE o WebSockets para el dashboard
El caso de uso real (5–10 usuarios internos consultando KPIs) no necesita push del servidor. Cache con TTL corto (20s) resuelve el mismo problema con mucho menos complejidad operativa que mantener conexiones SSE o WebSocket abiertas indefinidamente en un servidor compartido.

### 13.4 Por qué publicación directa en Meta y no a través de n8n
n8n agrega una capa externa de fallo para algo crítico (publicar en redes). Si n8n está caído o un workflow tiene error, la publicación falla silenciosamente. La integración directa con Meta Graph API desde el backend es más robusta, más rápida y permite feedback inmediato de errores reales de Meta en el mismo request HTTP.

### 13.5 Por qué Pollinations.ai y no Midjourney / DALL-E / Stable Diffusion
Pollinations.ai es completamente gratuito, sin API key, sin registro, y genera imágenes de calidad suficiente para publicidad en redes sociales de una PyME industrial. La comparativa de costos: Midjourney ($10–$30/mes), DALL-E ($0.04–$0.08 por imagen), Stable Diffusion (requiere GPU para calidad equivalente). Para 20–50 imágenes/mes, Pollinations.ai ahorra $10–40 USD/mes sin diferencia perceptible de calidad para el caso de uso.

### 13.6 Por qué `Promise.allSettled` y no `Promise.all` para publicaciones en Meta
Si una plataforma falla con `Promise.all`, toda la operación falla y la publicación en la plataforma exitosa tampoco se registra. Con `Promise.allSettled`, Facebook puede tener éxito e Instagram fallar (o viceversa), y ambos resultados se registran independientemente en `publicaciones_red_social`.

### 13.7 Por qué `pg_advisory_xact_lock` y no `SELECT MAX(numero)`
`SELECT MAX()` bajo concurrencia: si dos requests llegan simultáneamente con la tabla vacía, ambos leerían `MAX=null` y generarían `COT-2026-001`, causando violación de UNIQUE. El advisory lock de PostgreSQL garantiza que solo un proceso a la vez puede generar el próximo número.

### 13.8 Por qué AES-256-GCM para API keys y no bcrypt
bcrypt es de una sola vía (solo sirve para verificar, no para recuperar el valor original). Las API keys necesitan recuperarse en texto plano para llamar a la API externa. AES-256-GCM es cifrado simétrico bidireccional — se cifra para guardar, se descifra para usar.

---

## 14. DESAFÍOS Y SOLUCIONES

| Desafío encontrado | Impacto | Solución implementada |
|--------------------|---------|----------------------|
| **Prisma DLL bloqueado en Windows** | `npx prisma generate` lanzaba EPERM si el backend estaba corriendo | Matar todos los procesos Node antes de ejecutar generate |
| **Race condition en numeración de OTs** | Duplicados de `OT-2026-001` bajo carga concurrente | `pg_advisory_xact_lock` dentro de transacción Prisma |
| **Redis `ERR invalid expire time`** | Invalida caché con `SET key null EX 0` causaba error | Reemplazar por `DEL key` nativo via ioredis |
| **Instagram: 2 pasos + polling** | El container de Instagram no está listo inmediatamente | Poll con intervalo hasta `status_code = FINISHED` |
| **Drift de migraciones** | Columnas añadidas sin migración en dev causaban error en CI | Creación de migraciones retroactivas (migraciones 4–6) |
| **HuggingFace tokens agotados** | La API gratuita de HF se agota con 2 generaciones | Descartado: cascada con Pollinations.ai como primario |
| **`any` implícito en TypeScript** | NestJS compilaba con warnings de tipado en CORS callback | Tipado explícito de parámetros del callback |
| **caché stale de usuarios** | Registro desde `auth/registro` no invalidaba caché | Inyección de `RedisCacheService` en `AuthService` |
| **Race condition en MetaCredenciales** | Dos requests concurrentes podían crear dos filas "default" | `prisma.configuracionMeta.upsert()` en lugar de findUnique + create |

---

## 15. ESTADO ACTUAL Y PRÓXIMOS PASOS

### Estado actual (Julio 2026)
✅ Sistema completo y funcional en entorno local  
✅ 137+ pruebas automatizadas pasando  
✅ Integración real con Meta Graph API verificada (2 posts publicados)  
✅ Seguridad auditada (5 vulnerabilidades encontradas y corregidas)  
✅ Revisión de emergencia completada (24 issues resueltos)  
✅ Documentación técnica completa  
⏳ Deploy en Render/Vercel (pendiente configuración de variables de entorno)

### Próximos pasos recomendados
1. **Deploy en Render** — API + PostgreSQL + Redis (~2 horas de configuración)
2. **Deploy en Vercel** — Frontend Next.js (~30 minutos)
3. **Módulo Equipos** — CRUD completo (modelo ya en BD, falta la UI)
4. **Paginación cursor-based** — en listados de clientes, OTs y cotizaciones
5. **Renovación automática de Page Access Token** — integrar con Meta OAuth flow
6. **Meta Ads Dashboard** — métricas de campañas via Graph API insights
7. **Módulo Reportes avanzados** — ingresos por técnico, eficiencia por tipo de servicio

---

## 16. VARIABLES DE ENTORNO COMPLETAS (`.env`)

```bash
# ─── BASE DE DATOS ────────────────────────────────────────────────────────
DATABASE_URL="postgresql://hidrofluid:password@localhost:5432/hidrofluid_dev"

# ─── AUTENTICACIÓN JWT ───────────────────────────────────────────────────
JWT_SECRET="clave-secreta-minimo-32-caracteres-cambiar-en-produccion"
JWT_EXPIRES_IN="7d"

# ─── REDIS (CACHÉ) ───────────────────────────────────────────────────────
REDIS_URL="redis://localhost:6379"

# ─── CIFRADO DE CREDENCIALES IA ──────────────────────────────────────────
AGENTS_ENCRYPTION_KEY="clave-aes256-de-minimo-32-bytes-cambiar"

# ─── GOOGLE GEMINI AI ────────────────────────────────────────────────────
GEMINI_API_KEY="AIzaSy..."   # Obtenida en aistudio.google.com

# ─── CLOUDINARY (ALMACENAMIENTO DE IMÁGENES) ─────────────────────────────
CLOUDINARY_CLOUD_NAME="nombre-del-cloud"
CLOUDINARY_API_KEY="123456789012345"
CLOUDINARY_API_SECRET="secreto-cloudinary"

# ─── META GRAPH API (FACEBOOK + INSTAGRAM) ───────────────────────────────
META_APP_ID="1234567890"
META_APP_SECRET="secreto-de-la-app-meta"
META_PAGE_ACCESS_TOKEN="EAABsbCS..."   # Expira ~60 días
META_PAGE_ID="123456789"
META_IG_USER_ID="987654321"

# ─── BREVO (EMAIL TRANSACCIONAL) ─────────────────────────────────────────
BREVO_API_KEY="xkeysib-..."
BREVO_FROM_EMAIL="noreply@hidrofluid.com"
BREVO_FROM_NAME="Hidrofluid Service S.A.C."

# ─── N8N (AUTOMATIZACIONES DE EMAIL) ─────────────────────────────────────
AUTOMATION_WEBHOOK_SECRET="secreto-para-validar-callbacks"
N8N_WEBHOOK_CLIENTE_CREADO="https://n8n.tu-dominio.com/webhook/cliente-creado"
N8N_WEBHOOK_OT_COMPLETADA="https://n8n.tu-dominio.com/webhook/ot-completada"

# ─── APLICACIÓN ──────────────────────────────────────────────────────────
PORT=3001
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"   # En producción: https://hidrofluid.vercel.app

# ─── OLLAMA (OPCIONAL — MODELO DE IA LOCAL) ──────────────────────────────
OLLAMA_BASE_URL="http://localhost:11434"   # Solo si se tiene Ollama instalado
```

---

*Gerardo David Perez Antonio & Santiago Agustín Salas Perez — TECSUP Lima 2026*  
*Proyecto de Tesis: Sistema de Gestión Empresarial con IA para HIDROFLUID SERVICE S.A.C.*  
*Documento v2.0 — Julio 2026 — Revisión de emergencia aplicada*
