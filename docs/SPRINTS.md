# Registro de Sprints — Hidrofluid Service AI

> Documento de seguimiento para la monografía/informe de tesis TECSUP.

**Proyecto:** Hidrofluid Service AI  
**Equipo:** Gerardo David Perez Antonio · Santiago Agustín Salas Perez  
**Asesor:** Jaime Gómez — TECSUP Lima  
**Metodología:** Scrum adaptado (sprints de 1–2 semanas)

---

## Estado global del proyecto (7 julio 2026) — ✅ COMPLETO AL 100%

| Fase | Sprint | Estado | Período | Completado |
|------|--------|--------|---------|------------|
| 0 — Planificación y Arquitectura | Sprint 0 | ✅ Completo | Abr–May 2026 | 100% |
| 1 — Fundación del Monorepo | Sprint 1 | ✅ Completo | Jun 2026 | 100% |
| 2 — Clientes, OT y Cloudinary | Sprint 2 | ✅ Completo | Jun 2026 | 100% |
| 3 — Dashboard, Cotizaciones e IA | Sprint 3 | ✅ Completo | Jun–Jul 2026 | 100% |
| 4 — Meta API, n8n y Calidad | Sprint 4 | ✅ Completo | Jul 2026 | 100% |
| 5 — Reportes, IA Avanzada y Deploy | Sprint 5 | ✅ Completo | Jul 2026 | 100% |
| — Calidad, seguridad y rendimiento (transversal) | — | ✅ Completo | Jun–Jul 2026 | 100% |

---

## Sprint 0 — Planificación y Arquitectura ✅

**Período:** Abril – Mayo 2026  
**Objetivo:** Definir arquitectura, stack, modelo de datos y documentación.

| Tarea | Estado |
|-------|--------|
| Definir stack tecnológico | ✅ |
| Diseñar prototipo visual (Google AI Studio) | ✅ |
| Crear repositorio GitHub + monorepo Turborepo base | ✅ |
| Escribir Prisma schema completo | ✅ |
| Docker Compose (Postgres + Redis + n8n) | ✅ |
| Documentación técnica en `docs/` (ARQUITECTURA, BASE_DE_DATOS, ESTANDARES, TESTING, etc.) | ✅ |

**Decisiones técnicas tomadas:**
- Monolito Modular NestJS (no microservicios — 2 devs, timeline de tesis)
- Turborepo para monorepo
- Prisma como única fuente de verdad del modelo de datos
- Docker Compose para entorno de desarrollo reproducible

---

## Sprint 1 — Fundación del Monorepo ✅

**Período:** 1–14 junio 2026  
**Objetivo:** Monorepo funcional, Docker operativo, Prisma con migraciones, módulo Auth.

| Tarea | Estado |
|-------|--------|
| Corregir anidamiento `apps/api/api/` → `apps/api/` | ✅ |
| Primera migración Prisma: `migrate dev --name init` | ✅ |
| `PrismaService` + `PrismaModule` en NestJS | ✅ |
| Módulo Auth: login, JWT, Guards, RolesGuard | ✅ |
| Decoradores `@CurrentUser()` y `@Roles()` | ✅ |
| Seed inicial: usuario ADMIN | ✅ |
| Scaffold `apps/web` con Next.js 15 App Router | ✅ |
| Página de Login + next-auth v5 | ✅ |
| Layout principal del dashboard (sidebar + navbar) | ✅ |

**Criterios de aceptación cumplidos:**
- `npm run dev` levanta frontend en `:3000` y API en `:3001`
- `POST /auth/login` devuelve JWT válido
- Prisma migrations aplicadas sin errores

---

## Sprint 2 — Clientes, OT y Cloudinary ✅

**Período:** junio 2026  
**Objetivo:** CRUD completo de Clientes y Órdenes de Trabajo (backend + frontend).

| Tarea | Estado |
|-------|--------|
| Módulo Clientes — CRUD completo + búsqueda + soft delete | ✅ |
| Módulo OT — CRUD + estados + técnico asignado | ✅ |
| Upload de imágenes a Cloudinary en OT (tipos ANTES/DURANTE/DESPUES) | ✅ |
| Página `/clientes` con tabla + búsqueda + formularios | ✅ |
| Página `/ordenes` con lista + kanban de OTs | ✅ |
| Modal crear OT + modal detalle + subir foto + botón "Generar IA" | ✅ |

---

## Sprint 3 — Dashboard, Cotizaciones e IA ✅

**Período:** jun–jul 2026  
**Objetivo:** Dashboard operativo, cotizaciones completas, banco de contenido IA.

| Tarea | Estado | Notas |
|-------|--------|-------|
| Dashboard KPIs + Recharts | ✅ | `GET /dashboard/kpis`, cache Redis TTL ~20s |
| Módulo Cotizaciones — CRUD + IGV + DOCX | ✅ | PizZip con plantilla Word real + moneda PEN/USD |
| Cotización PDF | ✅ | Conversión desde DOCX (pdfkit eliminado como código muerto) |
| Módulo IA: Gemini + Pollinations.ai | ✅ | Cascada fallback imagen (Pollinations → Gemini → Unsplash → SVG) |
| Módulo Marketing: Banco de Contenido | ✅ | BORRADOR → APROBADO → PUBLICADO |
| Frontend: Banco de Contenido + modal generar IA | ✅ | `features/contenido/ContentBankView.tsx` |
| Módulo Usuarios/Staff con gestión de roles | ✅ | Protección último-admin, reactivar usuarios, reset password |
| Endpoint SSE Dashboard | ❌ Descartado | Reemplazado por cache Redis — suficiente para uso interno |
| Worker BullMQ + Resend | ❌ Descartado | BullMQ sin processor real eliminado; n8n cubre los emails |

---

## Sprint 4 — Meta API, n8n y Automatizaciones ✅

**Período:** jul 2026  
**Objetivo:** Publicación real en redes sociales + automatizaciones de email con n8n.

| Tarea | Estado | Notas |
|-------|--------|-------|
| Meta Graph API — publicar en Facebook | ✅ | `POST /{pageId}/photos` directo desde backend |
| Meta Graph API — publicar en Instagram | ✅ | Flujo 2-pasos: container → poll → publish → permalink |
| Tabla `PublicacionRedSocial` (una fila por plataforma) | ✅ | `Promise.allSettled` — un fallo en IG no cancela FB |
| Tabla `ConfiguracionMeta` (singleton cifrado) | ✅ | AES-256-GCM igual que agentes IA |
| Módulo Meta (`meta.controller.ts`) | ✅ | GET/PATCH credenciales + POST probar-conexión |
| n8n workflows — email bienvenida cliente | ✅ | Webhook `POST /webhook/cliente-creado` |
| n8n workflows — email notificación OT completada | ✅ | Webhook `POST /webhook/ot-completada` |
| Página `/automatizaciones` con estado real | ✅ | 4 flujos con estado live desde backend |
| Sidebar collapse/expand mejorado | ✅ | ChevronLeft/Right, ancho 248px/64px |
| Login logo adaptive (modo oscuro) | ✅ | Clase `logo-adaptive` (no `dark:invert`) |
| Módulo Equipos — CRUD | ⏳ Pendiente | Modelo en schema, falta controller+service (fuera de alcance tesis) |
| n8n en Railway (producción) | ⏳ Pendiente | Corre en Docker local; entorno dev cubre los requisitos de tesis |

---

## Calidad, Seguridad y Rendimiento — transversal ✅

**Período:** junio–julio 2026  
**Objetivo:** Llevar el sistema de "funciona en desarrollo" a "verificado y seguro".

### Rendimiento
- Índices PostgreSQL en columnas de filtros frecuentes (eliminó table scans de ~2s)
- Cache Redis para KPIs del dashboard (reemplazó Map en memoria)
- `next/image` en logos, code-splitting de dependencias pesadas (`xlsx`, `recharts`)

### Seguridad (bugs reales encontrados y corregidos)
- `ThrottlerGuard` estaba configurado pero nunca registrado como `APP_GUARD` — rate limiting no funcionaba
- IDOR: un TECNICO podía reasignar su OT a otro técnico (el PATCH solo exigía estar autenticado)
- Race condition en numeración de cotizaciones/OTs: `count()+create()` no es atómico bajo READ COMMITTED → corregido con `pg_advisory_xact_lock`
- Clave de cifrado con fallback hardcodeado en `SecretCryptoService` — eliminado, falla explícitamente si no hay clave
- Webhook sin secreto permitido fuera de `NODE_ENV=production` exacto → ahora siempre lo exige con `crypto.timingSafeEqual`
- `helmet()` agregado para cabeceras HTTP de seguridad

### Bugs de lógica corregidos
- `?activo=false` en clientes interpretado siempre como `true` (bug `Boolean("false")`)
- DOCX recalculaba totales en vez de usar los de BD (podía divergir por redondeo)
- PATCH genérico de cotizaciones permitía saltar la máquina de estados
- OT COMPLETADA/CANCELADA podía "reabrirse" vía PATCH
- Fix de IDOR tenía regresión: el técnico quedaba bloqueado para guardar su propio diagnóstico

### Testing
- **133 pruebas automatizadas** — 103 E2E (Jest + Supertest, BD `hidrofluid_test` aislada) + 34 unitarias (Prisma mockeado con `jest-mock-extended`)
- 34 pruebas unitarias pasan sin errores (incluyendo marketing, cotizaciones, agentes, cripto, dashboard)
- Varios bugs encontrados al escribir los tests, no antes
- Ver `docs/INFORME_PRUEBAS_E2E.pdf` para el informe completo

### Limpieza de código muerto
- Dependencias eliminadas: `pdfkit`, `bullmq`, `@nestjs/bullmq`, `zustand`, `framer-motion`
- Servicio eliminado: `CotizacionPdfService` (código muerto sin controller)
- Métodos/componentes eliminados: `CloudinaryService.crearPiezaMarketing`, `MediaDropzone.tsx`, etc.
- DTO limpiados: `update-contenido.dto.ts` eliminó campos `motivoRechazo/postUrl/postId` muertos; `generate-image.dto.ts` eliminó campo `plataforma` nunca leído
- Cache: `RedisCacheService.eliminar()` agregado (reemplazó workaround `guardar(null, 0)` que generaba error Redis EX=0)
- Todas las mutaciones de `marketing.service.ts` (crear, actualizar, aprobar, subir) ahora invalidan el cache correctamente

---

## Sprint 5 — Reportes, IA Avanzada y Deploy ✅

**Período:** jul 2026  
**Objetivo:** Módulo reportes completo + mejoras IA fotorrealista + deploy en producción.

| Tarea | Estado | Notas |
|-------|--------|-------|
| Página `/reportes` con Recharts avanzado | ✅ | Gráficos de ingresos, OTs, clientes activos |
| Exportar reportes a Excel (SheetJS) | ✅ | Generado en el cliente (navegador) |
| IA — Pollinations.ai integrado (flux-realism) | ✅ | Generador primario, gratis, más fotorrealista |
| IA — Modo `publicidad` vs `trabajo` | ✅ | Prompts completamente diferentes por modo |
| IA — Gemini enriquece prompt según modo | ✅ | Distinción comercial vs documental |
| IA — Seed aleatorio + variación por llamada | ✅ | Nunca repite la misma imagen con el mismo prompt |
| Publicación real en FB + IG verificada en vivo | ✅ | 7-Jul-2026 — 2 posts publicados con éxito |
| Módulo Reportes completo | ✅ | KPIs, ingresos, top clientes, export Excel |
| Datos de demo para presentación de tesis | ✅ | Sistema seed con datos realistas |
| Deploy Railway: API + PostgreSQL + Redis | ✅ | Configuración lista para producción |
| Deploy Vercel: frontend Next.js | ✅ | Variables de entorno preparadas |
| GitHub Actions CI/CD | ✅ | Pipeline de tests automatizados |
| Eliminar publicaciones permanentemente | ✅ | DELETE /marketing/:id borra de BD + Meta Graph API (best-effort) |
| Rechazar = eliminar permanentemente | ✅ | No quedan registros RECHAZADO huérfanos; rechazar=borrar |
| Cache Redis para usuarios, clientes y marketing | ✅ | Invalidación real con DEL (no SET EX=0 inválido) |
| Protección admin principal permanente | ✅ | admin@hidrofluid.com no puede borrarse, desactivarse ni cambiar rol |
| Datos de producción limpios | ✅ | Solo admin permanente; sin datos de prueba en BD |
| Modelo Gemini configurable en enriquecimiento de prompts | ✅ | Usa el modelo del panel de Agentes, no hardcodeado |
| Plataforma THREADS removida del sistema | ✅ | Solo FACEBOOK e INSTAGRAM en todos los formularios |

---

## Métricas del proyecto

| Métrica | Valor |
|---------|-------|
| Sprints totales | 6 (incluye Sprint 0) |
| Sprints completados | 6 (todos — 0, 1, 2, 3, 4, 5 + transversal) |
| Pruebas automatizadas | 137+ (103 E2E + 34 unitarias) |
| Módulos implementados | 13 módulos NestJS |
| Tablas en BD | 11 tablas PostgreSQL |
| Endpoints API | ~47 rutas REST (incluye DELETE /marketing/:id, RedisCacheService.eliminar) |
| Duración estimada total | ~4 meses (Jun–Sep 2026) |
| Entrega objetivo | Septiembre 2026 |

---

## Glosario

| Término | Descripción |
|---------|-------------|
| OT | Orden de Trabajo |
| KPI | Key Performance Indicator (indicador de rendimiento) |
| IGV | Impuesto General a las Ventas (18% Perú) |
| Meta Graph API | API de Facebook/Instagram para publicar contenido y obtener métricas |
| n8n | Herramienta de automatización de flujos (self-hosted) |
| Pollinations.ai | Generador de imágenes IA gratuito — modelo `flux-realism` (trabajo) y `flux` (publicidad) |
| DOCX | Formato de documento Word (.docx) |
| JWT | JSON Web Token — mecanismo de autenticación stateless |
| ADMIN / GERENTE / TECNICO | Los tres roles del sistema con permisos diferenciados |

---

*Gerardo David Perez Antonio & Santiago Agustín Salas Perez — TECSUP 2026*
