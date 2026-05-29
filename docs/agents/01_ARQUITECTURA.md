# 🏗️ ARQUITECTURA — HIDROFLUID SERVICE AI

## Patrón general: Monolito Modular
NestJS con separación por dominios. NO microservicios para esta tesis.
Cada módulo es autocontenido: tiene su controller, service, DTOs y puede extraerse a microservicio en el futuro.

## Stack definitivo

### Backend (apps/api)
- **NestJS 11** — framework principal
- **Prisma ORM** — acceso a DB, migraciones, tipos
- **PostgreSQL 16** — base de datos relacional
- **Redis 7** — cache de sesión + BullMQ queues
- **BullMQ** — jobs asíncronos (email, IA)
- **Passport.js + JWT** — autenticación
- **class-validator + class-transformer** — validación de DTOs
- **@nestjs/throttler** — rate limiting
- **SSE nativo** — stream para dashboard en tiempo real

### Frontend (apps/web)
- **Next.js 15 (App Router)** — framework, SSR para dashboard
- **TypeScript** — tipado
- **Tailwind CSS 4** — estilos
- **shadcn/ui** — componentes (no reinventar botones/inputs)
- **Zustand** — estado global
- **React Hook Form + Zod** — formularios y validación
- **next-auth v5** — sesión y JWT en el cliente
- **Axios** — cliente HTTP con interceptor JWT
- **Recharts** — gráficos del dashboard

### Infraestructura
- **Turborepo** — gestor de monorepo
- **Docker Compose** — PostgreSQL + Redis + n8n en local
- **Vercel** — deploy del frontend
- **Railway** — deploy del backend + db + redis + n8n

## Estructura de carpetas (regla para todos los agentes)

### NestJS — `apps/api/src/modules/<nombre>/`
```
clientes/
├── clientes.module.ts
├── clientes.controller.ts   ← Solo recibe HTTP, llama al service
├── clientes.service.ts      ← Toda la lógica de negocio va aquí
├── dto/
│   ├── create-cliente.dto.ts
│   ├── update-cliente.dto.ts
│   └── filter-cliente.dto.ts
└── clientes.service.spec.ts ← Tests unitarios del service
```

**Regla:** El controller NO tiene lógica. Solo valida DTOs y delega al service.

### Next.js — `apps/web/src/features/<nombre>/`
Arquitectura feature-based (no components/):
```
clientes/
├── components/
│   ├── ClienteTable.tsx
│   ├── ClienteForm.tsx
│   └── ClienteCard.tsx
├── hooks/
│   └── useClientes.ts      ← Lógica de fetch, estados de loading/error
├── services/
│   └── clientes.service.ts ← Calls a la API de NestJS
└── types/
    └── cliente.types.ts
```

## Flujo de comunicación entre capas

### Síncrono (HTTP REST)
```
Next.js → Axios (con JWT) → NestJS Controller → Service → Prisma → PostgreSQL
```

### Asíncrono (BullMQ)
```
NestJS Service → emailQueue.add(job) → Redis → Worker → Resend/Gemini API
(el usuario recibe respuesta inmediatamente, el worker procesa en background)
```

### Tiempo real (SSE)
```
Next.js EventSource → NestJS @Sse('/dashboard/stream') → Observable → datos cada 10s
```

### Automatización de negocio (n8n)
```
NestJS Service → HTTP Webhook → n8n Flow → Email secuencial / WhatsApp / Alertas
(los flujos de negocio son configurables sin tocar código)
```

## Flujo de negocio principal — CRÍTICO para todos los agentes

```
Cliente registrado en CRM
        ↓
Cotización generada (PDF con logo Hidrofluid)
Estados: BORRADOR → ENVIADA → APROBADA → RECHAZADA / VENCIDA
        ↓ (solo si APROBADA)
Botón "Convertir en OT" crea la Orden de Trabajo
        ↓
Técnico asignado ejecuta servicio
  → Sube fotos (ANTES / DURANTE / DESPUES / EVIDENCIA_GENERAL)
  → Agrega observaciones técnicas
  → Cambia estado: PENDIENTE → EN_PROCESO → COMPLETADA
        ↓ (al marcar COMPLETADA — eventos asíncronos)
BullMQ dispara:
  → Email al cliente (Resend)
  → Borrador de contenido IA (Gemini)
n8n dispara:
  → Flujo de seguimiento 24h / 72h
        ↓
Admin/Gerente ve el borrador en Banco de Contenido
  → Edita caption si quiere
  → Aprueba
  → Botón "Publicar" → Meta Graph API → FB/IG
```

## Roles y permisos exactos

| Módulo | ADMIN | GERENTE | TECNICO |
|--------|-------|---------|---------|
| Usuarios | CRUD | ❌ | ❌ |
| Clientes | CRUD | Ver+Editar | ❌ |
| Equipos de cliente | CRUD | Ver | ❌ |
| Cotizaciones | CRUD + PDF | Ver | ❌ |
| OTs | CRUD | Ver todas | Solo asignadas |
| Subir fotos a OT | ✅ | ✅ | ✅ |
| Cambiar estado OT | ✅ | ✅ | Solo las suyas |
| Dashboard KPIs | ✅ | ✅ | ❌ |
| Generador IA | ✅ | Aprobar | ❌ |
| Banco de Contenido | CRUD | Aprobar/Rechazar | ❌ |
| Publicar en RRSS | ✅ | ✅ | ❌ |
| Reportes | ✅ | ✅ | ❌ |
| Configuración | ✅ | ❌ | ❌ |

## Preguntas abiertas (responder antes de implementar esos módulos)

- [ ] ¿Una empresa cliente puede tener varios contactos? (gerente, técnico de compras, etc.)
- [ ] ¿OT tiene costo real ejecutado además del cotizado?
- [ ] ¿WhatsApp será automático o solo sugerencias de mensaje?
- [ ] ¿Quién aprueba contenido IA antes de publicar: solo Admin o también Gerente?
