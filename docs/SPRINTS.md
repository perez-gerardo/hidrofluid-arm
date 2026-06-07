# Registro de Sprints — Hidrofluid Service AI

> Documento de seguimiento de sprints para la monografía/informe de tesis TECSUP.
> Actualizar al iniciar y cerrar cada sprint.

**Proyecto:** Hidrofluid Service AI
**Equipo:** Gerardo David Perez Antonio · Santiago Agustín Salas Perez
**Asesor:** Jaime Gómez — TECSUP Lima
**Metodología:** Scrum adaptado (sprints de 1–2 semanas)

---

## Estado global del backlog

| Fase | Sprint | Estado | Período | % completado |
|------|--------|--------|---------|--------------|
| 0 — Planificación | 0 | ✅ Completo | Abr–May 2026 | 100% |
| 1 — Fundación | 1 | ✅ Completo | Jun 2026 | 100% |
| 1 — Fundación | 2 | 🔄 En progreso | Jun 2026 | 75% |
| 2 — Núcleo operativo | 3 | 🔄 En progreso | Jul 2026 | 20% |
| 2 — Núcleo operativo | 4 | ⏳ Pendiente | Jul 2026 | 0% |
| 3 — IA + Marketing | 5 | ⏳ Pendiente | Ago 2026 | 0% |
| 3 — IA + Marketing | 6 | ⏳ Pendiente | Ago 2026 | 0% |
| 4 — Deploy + Pulido | 7 | ⏳ Pendiente | Sep 2026 | 0% |

---

## Sprint 0 — Planificación y Arquitectura ✅

**Período:** Abril – Mayo 2026
**Objetivo:** Definir arquitectura, stack, modelo de datos y documentación para agentes IA.

### Tareas completadas

| Tarea | Responsable | Commit |
|-------|-------------|--------|
| Definir stack tecnológico v2.0 | Gerardo | — |
| Diseñar prototipo visual en Google AI Studio | Gerardo | — |
| Crear prototipo React+Vite (referencia visual) | Santiago | — |
| Crear repo GitHub + monorepo base | Gerardo | b8599e6 |
| Escribir Prisma schema completo (7 modelos) | Gerardo | b8599e6 |
| Docker Compose (Postgres + Redis + n8n) | Gerardo | b8599e6 |
| Documentación para agentes IA (docs/agents/ 00–05) | Gerardo | 80f99e7 |
| Crear .cursor/rules/ (contexto automático Cursor) | Gerardo | — |

### Artefactos producidos
- `CONTEXTO_PROYECTO.md` — documento maestro del sistema
- `docs/agents/00–05` — contexto estructurado para agentes IA
- `packages/database/schema.prisma` — modelo de datos completo
- `docker-compose.yml` — infraestructura local
- `.cursor/rules/*.mdc` — reglas persistentes para Cursor AI

### Decisiones técnicas tomadas
- **Monolito Modular NestJS** sobre microservicios (2 devs, timeline de tesis)
- **SSE** sobre WebSockets para el dashboard (unidireccional, más simple)
- **Turborepo** para monorepo (escalabilidad futura)
- **Prisma** como única fuente de verdad del modelo de datos
- **BullMQ + n8n** conviven: BullMQ para jobs del sistema, n8n para flujos de negocio visuales

### Lecciones aprendidas
- El scaffold de NestJS quedó anidado en `apps/api/api/` → corregido en Sprint 1

---

## Sprint 1 — Fundación del Monorepo ✅

**Período estimado:** 1–14 junio 2026
**Objetivo:** Monorepo Turborepo funcional, Docker operativo, Prisma con migraciones, módulo Auth.

### Backlog del sprint

| # | Tarea | Tipo | Responsable | Estado | Puntos |
|---|-------|------|-------------|--------|--------|
| 1.1 | Corregir anidamiento `apps/api/api/` → `apps/api/` | Fix | Gerardo | ✅ | 2 |
| 1.2 | Crear `apps/api/package.json` con deps correctas | Config | Gerardo | ✅ | 1 |
| 1.3 | Crear `packages/database/package.json` con scripts Prisma | Config | Gerardo | ✅ | 1 |
| 1.4 | Verificar `docker-compose up -d` levanta Postgres + Redis + n8n | Infra | Gerardo | ✅ | 1 |
| 1.5 | Primera migración Prisma: `migrate dev --name init` | DB | Gerardo | ✅ | 2 |
| 1.6 | Crear `PrismaService` + `PrismaModule` en NestJS | Backend | Gerardo | ✅ | 2 |
| 1.7 | Módulo Auth: register, login, JWT, Guards, RolesGuard | Backend | Gerardo | ✅ | 5 |
| 1.8 | Decoradores `@CurrentUser()` y `@Roles()` | Backend | Gerardo | ✅ | 2 |
| 1.9 | Seed inicial: usuario ADMIN | Backend | Gerardo | ✅ | 1 |
| 1.10 | Scaffold `apps/web` con Next.js 15 App Router | Frontend | Santiago | ✅ | 3 |
| 1.11 | Instalar shadcn/ui + Tailwind 4 en apps/web | Frontend | Santiago | ✅ | 2 |
| 1.12 | Página de Login (`/login`) con next-auth 5 | Frontend | Santiago | ✅ | 3 |
| 1.13 | Layout principal del dashboard (sidebar + navbar) | Frontend | Santiago | ✅ | 4 |
| 1.14 | Verificar `npm run dev` levanta web (3000) + api (3001) | QA | Ambos | ✅ | 1 |

**Total puntos:** 30 / 30

### Criterios de aceptación del sprint
- [x] `npm run dev` desde root levanta frontend en `:3000` y API en `:3001`
- [x] `POST /auth/login` devuelve JWT válido
- [x] `GET /auth/perfil` protegido con `JwtAuthGuard` funciona
- [x] Página de login en Next.js redirige al dashboard tras autenticar
- [x] Prisma migrations aplicadas sin errores

---

## Sprint 2 — Módulos Clientes y OT 🔄

**Período estimado:** 15–30 junio 2026
**Objetivo:** CRUD completo de Clientes y Órdenes de Trabajo (backend + frontend).

### Backlog del sprint (preliminar)

| # | Tarea | Tipo | Responsable | Estado |
|---|-------|------|-------------|--------|
| 2.1 | Módulo Clientes — CRUD completo (NestJS) | Backend | Gerardo | ✅ |
| 2.2 | Módulo OT — CRUD + estados + técnico asignado | Backend | Gerardo | ✅ |
| 2.3 | Upload de imágenes a Cloudinary en OT | Backend | Gerardo | ⏳ |
| 2.4 | Página `/clientes` con tabla + búsqueda + paginación | Frontend | Santiago | ✅ |
| 2.5 | Formulario crear/editar cliente (React Hook Form + Zod) | Frontend | Santiago | ✅ |
| 2.6 | Página `/ordenes` con lista de OTs por estado | Frontend | Santiago | ✅ |
| 2.7 | Formulario crear OT + asignar técnico + subir foto | Frontend | Santiago | ✅ |
| 2.8 | Worker email: confirmación de servicio (BullMQ + Resend) | Backend | Gerardo | ⏳ |

---

## Sprint 3 — Dashboard + KPIs 🔄

**Período estimado:** 1–14 julio 2026
**Objetivo:** Dashboard operativo con KPIs en tiempo real via SSE.

### Backlog del sprint (preliminar)

| # | Tarea | Tipo | Estado |
|---|-------|------|--------|
| 3.1 | Endpoint SSE `/dashboard/eventos` con KPIs calculados | Backend | ⏳ |
| 3.2 | Módulo Dashboard con servicio de métricas | Backend | ⏳ |
| 3.3 | Página `/dashboard` con tarjetas KPI + Recharts | Frontend | ⏳ |
| 3.4 | Conexión SSE en el cliente (EventSource) | Frontend | ⏳ |
| 3.5 | Módulo Cotizaciones — CRUD + cálculo IGV + PDF | Backend | ✅ |

---

## Sprint 4 — Módulo IA + Marketing ⏳

**Período estimado:** 15–31 julio 2026
**Objetivo:** Generador de contenido IA con Gemini + flujo de aprobación.

### Backlog del sprint (preliminar)

| # | Tarea | Tipo |
|---|-------|------|
| 4.1 | Módulo IA: integración Gemini 1.5-flash | Backend |
| 4.2 | Worker IA: generar caption + hashtags desde foto OT | Backend |
| 4.3 | Módulo Social: publicar en FB/IG via Meta Graph API | Backend |
| 4.4 | Página `/contenido/generar` — carga foto + vista previa IA | Frontend |
| 4.5 | Flujo de aprobación: Gerente aprueba → publica | Frontend |
| 4.6 | Banco de contenido publicado | Frontend |

---

## Sprint 5 — Meta Ads + n8n + Reportes ⏳

**Período estimado:** 1–21 agosto 2026
**Objetivo:** Métricas de campañas Meta Ads, automatizaciones n8n, módulo reportes.

### Backlog del sprint (preliminar)

| # | Tarea | Tipo |
|---|-------|------|
| 5.1 | Métricas Meta Ads en dashboard (reach, impressions, ROI) | Backend |
| 5.2 | Flujos n8n: seguimiento post-servicio, recordatorios | Infra |
| 5.3 | Módulo Reportes: exportar PDF/Excel | Backend |
| 5.4 | Página `/reportes` con Recharts avanzado | Frontend |

---

## Sprint 6 — Deploy + Estabilización ⏳

**Período estimado:** 22 agosto – 15 septiembre 2026
**Objetivo:** MVP desplegado y funcional en Vercel + Railway.

### Backlog del sprint (preliminar)

| # | Tarea | Tipo |
|---|-------|------|
| 6.1 | Configurar Railway: API + PostgreSQL + Redis + n8n | DevOps |
| 6.2 | Configurar Vercel: frontend Next.js | DevOps |
| 6.3 | GitHub Actions CI/CD: lint + type-check + test en PRs | DevOps |
| 6.4 | Variables de entorno en producción | DevOps |
| 6.5 | Datos de demo para presentación de tesis | QA |
| 6.6 | Tests de integración para el flujo WOW | QA |
| 6.7 | Revisión final de seguridad (rate limiting, CORS, helmet) | QA |

---

## Métricas del proyecto

| Métrica | Valor |
|---------|-------|
| Sprints totales | 7 (incluye Sprint 0) |
| Sprint 0 (planificación) | ✅ Completado |
| Sprint 1 (fundación) | ✅ Completado |
| Sprint 2 (clientes + OT) | 🔄 75% — faltan Cloudinary y email worker |
| Sprint 3 (dashboard + KPIs) | 🔄 20% — solo Cotizaciones CRUD+PDF |
| Sprints de desarrollo restantes | 4 (Sprints 4–7) |
| Duración estimada total | ~4 meses (Jun–Sep 2026) |
| Entrega objetivo | Septiembre 2026 |

---

## Glosario

| Término | Descripción |
|---------|-------------|
| OT | Orden de Trabajo |
| KPI | Key Performance Indicator (indicador de rendimiento) |
| SSE | Server-Sent Events (push unidireccional servidor → cliente) |
| IGV | Impuesto General a las Ventas (18% Perú) |
| Meta Graph API | API de Facebook/Instagram para publicar y obtener métricas |

---

*Gerardo David Perez Antonio & Santiago Agustín Salas Perez — TECSUP 2026*
