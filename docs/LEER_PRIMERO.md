# GUÍA DE CONTEXTO — HIDROFLUID SERVICE AI
> Leer este archivo ANTES de cualquier otro. Es el índice de todo.

## ¿Qué es este proyecto?

Sistema de gestión empresarial integral para **HIDROFLUID SERVICE S.A.C.** (empresa de
servicios técnicos industriales, Lima, Perú). Proyecto de tesis — TECSUP 2026.

**Equipo:** Gerardo David Perez Antonio (arquitecto/backend) · Santiago Agustín Salas Perez (frontend)  
**Asesor:** Jaime Gómez — TECSUP Lima  
**Stack:** NestJS 11 + Next.js 15 en monorepo Turborepo · PostgreSQL · Redis · n8n · Meta Graph API

## Estado actual del sistema (julio 2026)

| Módulo | Estado |
|--------|--------|
| Auth JWT + Roles (ADMIN/GERENTE/TECNICO) | Completo |
| CRM Clientes | Completo |
| Cotizaciones (DOCX + PDF + email via Resend) | Completo |
| Órdenes de Trabajo (OT) | Completo |
| Gestión de Usuarios/Staff | Completo |
| Generación de contenido con IA (Gemini + Pollinations.ai) | Completo |
| Banco de Contenido Marketing | Completo |
| Publicación en Facebook + Instagram (Meta Graph API) | Completo |
| Automatizaciones n8n (emails cliente + OT) | Configurado en local |
| Dashboard KPIs + Reportes | Completo |
| Configuración de Agentes IA + Meta | Completo |
| Deploy en Railway/Vercel | Pendiente (Sprint 6) |

## Archivos de documentación

| Archivo | Qué contiene |
|---------|-------------|
| `CONTEXTO_PROYECTO.md` (raíz) | Contexto empresa, problema, stack completo |
| `docs/ARQUITECTURA.md` | Decisiones de arquitectura, flujos, roles, módulos |
| `docs/BASE_DE_DATOS.md` | Modelo de datos, reglas de negocio, tablas completas |
| `docs/ESTANDARES.md` | Convenciones, estructura de módulos, patrones reales |
| `docs/TESTING.md` | Suite de pruebas (137+ tests), comandos, convenciones |
| `docs/GUARDRAILS.md` | Lo que NUNCA debes hacer |
| `docs/LIBRERIAS.md` | Inventario de dependencias y decisiones técnicas |
| `docs/SPRINTS.md` | Historial de sprints y estado actual |

## Reglas universales

1. **Nunca inventar reglas de negocio** — si tienes dudas, preguntar antes de asumir
2. **Prisma schema es la fuente de verdad** — `packages/database/schema.prisma` manda
3. **Un commit = una feature o fix** — mensajes en inglés, formato convencional
4. **No mezclar lógica de negocio en controladores** — va en Services
5. **Todo tipado** — `any` está prohibido en TypeScript
6. **Validar siempre con DTOs** — class-validator en NestJS, Zod en Next.js
7. **Las credenciales sensibles van cifradas** — AES-256-GCM via `SecretCryptoService`, nunca en texto plano en BD
