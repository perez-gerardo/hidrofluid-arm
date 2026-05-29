# 🤖 GUÍA PARA AGENTES DE IA — HIDROFLUID SERVICE AI
> Leer este archivo ANTES de cualquier otro. Es el índice de todo.

## ¿Qué es este proyecto?
Sistema de gestión comercial y operativa para HIDROFLUID SERVICE S.A.C. (empresa industrial, Lima, Perú).
Tesis de grado — TECSUP 5to Ciclo. Equipo: Gerardo Perez (arquitecto) + Santiago Salas (frontend).

## Archivos que DEBES leer antes de trabajar

| Orden | Archivo | Qué contiene |
|-------|---------|-------------|
| 1 | `CONTEXTO_PROYECTO.md` (raíz) | Contexto de empresa, problema, stack completo |
| 2 | `docs/agents/01_ARQUITECTURA.md` | Decisiones de arquitectura y patrones |
| 3 | `docs/agents/02_BASE_DE_DATOS.md` | ERD, modelo de datos, reglas de negocio |
| 4 | `docs/agents/03_ESTANDARES_CODIGO.md` | Convenciones, estructura de módulos NestJS y Next.js |
| 5 | `docs/agents/04_TESTING.md` | Cómo escribir tests unitarios y E2E |
| 6 | `docs/agents/05_GUARDRAILS.md` | Lo que NUNCA debes hacer en este proyecto |

## Reglas universales para todos los agentes

1. **Nunca inventar reglas de negocio** — si tienes dudas, pregunta antes de asumir
2. **Prisma schema es la fuente de verdad** — `packages/database/schema.prisma` manda
3. **Un commit = una feature o fix** — mensajes en inglés, formato convencional
4. **No mezclar lógica de negocio en controladores** — va en Services
5. **Todo tipado** — `any` está prohibido en TypeScript
6. **Validar siempre con DTOs** — class-validator en NestJS, Zod en Next.js
