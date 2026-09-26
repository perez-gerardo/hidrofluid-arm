# GUARDRAILS — LO QUE NUNCA DEBES HACER

> Define límites para cualquier desarrollador o agente que trabaje en este proyecto.
> Violar estas reglas genera deuda técnica inmediata y rompe la arquitectura.

---

## NUNCA — Base de datos

- **No usar `prisma.$queryRaw` sin justificación documentada** — usar el query builder de Prisma
- **No modificar `schema.prisma` sin crear la migración** — siempre `prisma migrate dev`
- **No eliminar campos del schema sin migración de datos** — consultar primero
- **No hardcodear IDs en el código** — vienen del cliente o de la DB
- **No borrar físicamente registros de Cliente/OT** — usar `activo: false` (soft delete)

## NUNCA — Seguridad

- **No guardar contraseñas en texto plano** — bcrypt siempre, mínimo 10 rondas
- **No exponer el JWT_SECRET en código** — solo en .env, nunca commitear .env
- **No confiar en el rol que viene del body/query** — el rol viene del JWT, no del request
- **No saltarse los Guards** — todo endpoint que no sea /auth/login necesita JwtAuthGuard
- **No hacer `@IsOptional()` en campos críticos** — validar que lleguen los datos necesarios
- **No devolver el campo `password` en ningún response** — usar `@Exclude()` o select explícito
- **No eliminar, desactivar ni cambiar el email/rol de `admin@hidrofluid.com`** — es el administrador principal permanente del sistema. El service lo rechaza explícitamente con 400. Esta cuenta no tiene flujo de recuperación si se pierde.

## NUNCA — Reglas de negocio

- **No crear OT sin cotización en estado APROBADA** — lanzar `BadRequestException`
- **No permitir que un técnico cambie el estado de una OT a CANCELADA, la reasigne a otro técnico,
  ni fije `costoEjecutado`** — eso es exclusivo de ADMIN/GERENTE
- **No permitir reabrir una OT en estado COMPLETADA o CANCELADA** — son estados terminales
- **No dejar que el campo `estado` viaje sin validar en un PATCH genérico** — usar endpoints
  dedicados (`enviar()`/`aprobar()`/`rechazar()`) que validen la transición de origen, o
  descartar explícitamente `estado` del DTO genérico
- **No publicar contenido en redes sin que esté en estado APROBADO** — verificar en el service
- **No permitir que un técnico vea OTs de otros técnicos** — filtrar siempre por `tecnicoId`
- **No usar THREADS como plataforma** — solo FACEBOOK e INSTAGRAM. El enum Plataforma puede tener THREADS en la DB por migración legacy, pero ningún formulario ni endpoint del sistema lo acepta

## NUNCA — Arquitectura

- **No poner lógica de negocio en el Controller** — el controller solo valida DTO y delega
- **No usar `any` en TypeScript** — el CI fallará
- **No importar módulos de NestJS de forma circular** — refactorizar a shared service
- **No acceder directamente a Prisma desde el Controller** — siempre a través del Service
- **No crear archivos fuera de la estructura definida** — respetar feature-based en frontend y módulos en backend
- **No instalar librerías sin consenso** — proponer primero, luego instalar

## NUNCA — Commits y Git

- **No commitear archivos .env** — verificar el .gitignore antes
- **No commitear `node_modules/`** — verificar el .gitignore antes
- **No pushear directamente a `main`** — siempre PR desde una rama feature
- **No usar mensajes de commit genéricos** como "fix", "update", "changes" — usar Conventional Commits

## SIEMPRE hacer esto

- **Preguntar antes de cambiar el schema de Prisma** — tiene impacto en toda la aplicación
- **Incluir manejo de errores** — try/catch o use `@nestjs/common` exceptions
- **Limpiar timers e intervalos** en `useEffect` de React — prevenir memory leaks
- **Testear el happy path y al menos un error path** por cada función de service
- **Si un endpoint rechaza algo basándose en "el campo viene en el body", revisar qué envía
  realmente el formulario antes de asumir que el bloqueo es seguro** — comparar contra el valor
  actual, no solo contra `undefined`.
- **No instalar BullMQ ni reintroducir SSE sin un caso de uso concreto** — ambos se evaluaron y se
  removieron de este proyecto por no tener ningún consumidor real
- **No invalidar cache con `cache.guardar(key, null, 0)`** — Redis rechaza `SET EX=0`. Usar siempre `cache.eliminar(...claves)` que emite `DEL`
- **No reinstalar HuggingFace como generador de imágenes** — token gratuito agotado; cascada actual es Pollinations → Gemini → Unsplash → SVG y funciona sin API keys de pago

## Checklist antes de hacer PR

- [ ] ¿El código compila sin errores de TypeScript?
- [ ] ¿Los tests unitarios pasan?
- [ ] ¿El .env no está committeado?
- [ ] ¿Los Guards están aplicados en los nuevos endpoints?
- [ ] ¿Los DTOs tienen validaciones?
- [ ] ¿Se respeta la estructura de carpetas?
- [ ] ¿El response tiene el formato estándar — éxito `{ exito, datos, timestamp }` (vía
      `ResponseInterceptor`), error `{ statusCode, error, mensaje, timestamp, path }` (vía
      `HttpExceptionFilter`, sin campo `exito`)?
