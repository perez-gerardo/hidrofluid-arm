# 🚧 GUARDRAILS — LO QUE NUNCA DEBES HACER

> Este archivo define límites para cualquier agente que trabaje en este proyecto.
> Violar estas reglas genera deuda técnica inmediata y rompe la arquitectura.

---

## ❌ NUNCA — Base de datos

- **No usar `prisma.$queryRaw` sin justificación documentada** — usar el query builder de Prisma
- **No modificar `schema.prisma` sin crear la migración** — siempre `prisma migrate dev`
- **No eliminar campos del schema sin migración de datos** — consultar primero
- **No hardcodear IDs en el código** — vienen del cliente o de la DB
- **No borrar físicamente registros de Cliente/OT** — usar `activo: false` (soft delete)

## ❌ NUNCA — Seguridad

- **No guardar contraseñas en texto plano** — bcrypt siempre, mínimo 10 rondas
- **No exponer el JWT_SECRET en código** — solo en .env, nunca commitear .env
- **No confiar en el rol que viene del body/query** — el rol viene del JWT, no del request
- **No saltarse los Guards** — todo endpoint que no sea /auth/login necesita JwtAuthGuard
- **No hacer `@IsOptional()` en campos críticos** — validar que lleguen los datos necesarios
- **No devolver el campo `password` en ningún response** — usar `@Exclude()` o select explícito

## ❌ NUNCA — Reglas de negocio

- **No crear OT sin cotización en estado APROBADA** — lanzar `BadRequestException`
- **No permitir que un técnico cambie el estado a CANCELADA** — solo ADMIN puede cancelar
- **No publicar contenido en redes sin que esté en estado APROBADO** — verificar en el service
- **No llamar a Meta Graph API directamente desde el controller** — va en el service o worker
- **No permitir que un técnico vea OTs de otros técnicos** — filtrar siempre por `tecnicoId`

## ❌ NUNCA — Arquitectura

- **No poner lógica de negocio en el Controller** — el controller solo valida DTO y delega
- **No usar `any` en TypeScript** — el CI fallará
- **No importar módulos de NestJS de forma circular** — refactorizar a shared service
- **No acceder directamente a Prisma desde el Controller** — siempre a través del Service
- **No crear archivos fuera de la estructura definida** — respetar feature-based en frontend y módulos en backend
- **No instalar librerías sin consenso** — proponer primero, luego instalar

## ❌ NUNCA — Commits y Git

- **No commitear archivos .env** — verificar el .gitignore antes
- **No commitear `node_modules/`** — verificar el .gitignore antes
- **No pushear directamente a `main`** — siempre PR desde una rama feature
- **No usar mensajes de commit genéricos** como "fix", "update", "changes" — usar Conventional Commits

## ✅ SIEMPRE hacer esto

- **Preguntar antes de cambiar el schema de Prisma** — tiene impacto en toda la aplicación
- **Incluir manejo de errores** — try/catch o use `@nestjs/common` exceptions
- **Documentar decisiones no obvias** con comentarios inline
- **Agregar retry policy en todos los BullMQ jobs** — `attempts: 3, backoff: exponential`
- **Limpiar event sources y timers** en `useEffect` de React — prevenir memory leaks
- **Testear el happy path y al menos un error path** por cada función de service

## 🔒 Checklist antes de hacer PR

- [ ] ¿El código compila sin errores de TypeScript?
- [ ] ¿Los tests unitarios pasan?
- [ ] ¿El .env no está committeado?
- [ ] ¿Los Guards están aplicados en los nuevos endpoints?
- [ ] ¿Los DTOs tienen validaciones?
- [ ] ¿Se respeta la estructura de carpetas?
- [ ] ¿El response tiene el formato estándar `{ data, meta }` o `{ error, code }`?
