# Informe Técnico de Librerías — HIDROFLUID SERVICE AI

> Sistema de gestión empresarial con IA para HIDROFLUID SERVICE S.A.C.  
> Proyecto de tesis — TECSUP 2026  
> Monorepo Turborepo: `apps/api` (NestJS 11) + `apps/web` (Next.js 15)  
> Última actualización: julio 2026

---

## 1. Infraestructura base

### Turborepo
**Qué hace:** Gestiona el monorepo (API + Web) como un solo proyecto con cachés de build compartidas y scripts unificados (`npm run dev` levanta ambos).  
**Por qué sobre nx/Lerna:** Más simple, sin configuración XML ni plugins. Lerna está orientado a publicación de paquetes npm, no al desarrollo de aplicaciones. Integración nativa con Vercel.

---

## 2. Backend — `apps/api`

### NestJS 11
**Qué hace:** Framework Node.js con arquitectura modular basada en decoradores. Impone una estructura clara: módulos → controladores → servicios.  
**Por qué sobre Express:** Express no impone estructura. Para un proyecto con 10+ módulos (auth, clientes, cotizaciones, órdenes, marketing, meta, IA, agentes, dashboard, automatizaciones) se necesita arquitectura real, no solo un router.

### Prisma ORM 5
**Qué hace:** ORM con type-safety total generado desde el schema. Las migraciones son versionadas y reproducibles. Cualquier consulta que no coincida con el schema falla en compile-time.  
**Por qué sobre TypeORM/Sequelize:** TypeORM tiene bugs históricos con relaciones complejas. Sequelize tiene soporte TypeScript forzado y no genera tipos automáticamente. La comunidad migró masivamente a Prisma.

### PostgreSQL 16 (puerto 5433 vía Docker)
**Qué hace:** Base de datos relacional principal.  
**Por qué:** Soporte nativo de UUID, JSONB, arrays, transacciones ACID, `pg_advisory_xact_lock` (usado para numeración sin duplicados bajo concurrencia).  
**Por qué no MongoDB:** El modelo de HIDROFLUID es altamente relacional (Cliente → Cotización → OT → Técnico → Imágenes). NoSQL complicaría queries que cruzan entidades.

### Redis 7 (`ioredis`)
**Qué hace:** Cache persistente de KPIs del dashboard (TTL ~20s). Sobrevive a un reinicio del proceso.  
**Por qué no `Map` en memoria:** Se reinicia con cada deploy/restart del proceso Node, perdiendo el beneficio justo cuando más se necesita.  
**Nota:** BullMQ se instaló y se retiró. Nunca tuvo un processor real — la IA es síncrona, los webhooks a n8n son fire-and-forget. Se eliminó como dependencia inerte.

### `@nestjs/jwt` + `passport-jwt` + `bcrypt`
**Por qué JWT:** Stateless — no requiere almacenar sesiones en base de datos. El token contiene `userId`, `email` y `rol` firmados.  
**Por qué bcrypt:** Hashing con salt adaptativo. No se usa MD5/SHA porque son reversibles con rainbow tables.

### `@nestjs/throttler`
**Qué hace:** Rate limiting global registrado como `APP_GUARD`.  
**Hallazgo auditoría:** Estaba configurado pero nunca aplicado (faltaba `APP_GUARD`). Sin ese registro ni el límite de `/auth/login` funcionaba. Corregido.

### `helmet`
**Qué hace:** Setea cabeceras HTTP de seguridad (`X-Content-Type-Options`, `X-Frame-Options`, etc.) con una línea. Defensa en profundidad contra clickjacking y MIME sniffing.

### `class-validator` + `class-transformer`
**Qué hacen:** Validan el cuerpo de los requests en los DTOs con decoradores (`@IsEmail()`, `@IsNotEmpty()`, `@MinLength()`).  
**Por qué no Zod en el backend:** El ecosistema NestJS (Pipes, DTOs, Swagger) está construido alrededor de `class-validator`. Mezclarlos agrega complejidad innecesaria.

### PizZip (generación DOCX)
**Qué hace:** Genera cotizaciones en Word (`.docx`) desde una plantilla real usando búsqueda y reemplazo de marcadores XML. El resultado es un documento Word nativo editable.  
**Por qué no PDFKit:** Generar PDFs desde cero requiere programar el layout completo. Con plantilla Word el diseño lo controla el área comercial sin tocar código.  
**Nota:** `pdfkit` se instaló y se eliminó — `CotizacionPdfService` era código muerto, ningún controller lo exponía. El export PDF se logra convirtiendo el DOCX a PDF.

### `@nestjs/event-emitter`
**Qué hace:** Desacopla la lógica entre módulos. Cuando se completa una OT, el servicio emite `'ot.completada'` y cualquier módulo que necesite reaccionar escucha ese evento sin que OrdenesModule sepa quiénes son sus consumidores.

---

## 3. Frontend — `apps/web`

### Next.js 15 (App Router)
**Qué hace:** Framework React con SSR, file-system routing y layouts persistentes (sidebar + header sin re-renderizarse entre navegaciones).  
**Por qué no Vite + React SPA:** Sin SSR, el tiempo hasta primer contenido es mayor y no hay control de rutas en el servidor. **Por qué no Remix:** El ecosistema Next.js es más amplio y la integración con Vercel/Tailwind/NextAuth es out-of-the-box.

### Tailwind CSS v4
**Qué hace:** Utility-first CSS con sistema `@theme` — los tokens del design system generan utilidades automáticamente (`--color-brand-copper` → `bg-brand-copper`, `text-brand-copper`).  
**Por qué no styled-components/Emotion:** CSS-in-JS añade overhead de runtime y complica el SSR.

### NextAuth v5 (Auth.js)
**Qué hace:** Maneja sesiones JWT, callbacks, CSRF, cookies seguras. Integración nativa con el App Router.  
**Por qué no Clerk/Auth0:** Servicios externos con costo en producción. NextAuth es auto-hospedado.

### React Hook Form + Zod
**Por qué RHF:** Formularios con mínimos re-renders (inputs "uncontrolled" por defecto).  
**Por qué Zod:** Inferencia de tipos TypeScript desde el schema de validación — se define una vez y sirve como tipo y como validador de runtime.

### Axios
**Qué hace:** Cliente HTTP con interceptor que: añade JWT a cada request, desenvuelve la estructura `{ datos: [...] }` de la API, llama a `signOut()` en 401.  
**Por qué no fetch nativo:** No tiene interceptores. Replicar esa lógica en cada llamada sería código duplicado.

### Recharts
**Qué hace:** Gráficos SVG + D3 para React. `ResponsiveContainer` hace los gráficos responsive sin configuración.  
**Por qué no Chart.js:** Imperativo (canvas), no declarativo. La integración con React requiere wrappers.

### xlsx (SheetJS)
**Qué hace:** Genera archivos `.xlsx` con fórmulas, formatos y múltiples hojas **directamente en el navegador** (sin round-trip al servidor).  
**Por qué no CSV:** La empresa trabaja en Excel — CSV no mantiene formato ni fórmulas.  
**Por qué no en el backend:** Los datos ya están en el cliente para los gráficos. Generar el Excel ahí es instantáneo.

### lucide-react
**Qué hace:** Iconos SVG como componentes React, tree-shakeable. `clsx` + `tailwind-merge` combinados en `cn()` construyen strings de clases CSS de forma condicional y resuelven conflictos de utilidades Tailwind.

---

## 4. Infraestructura de desarrollo

| Herramienta | Uso |
|-------------|-----|
| TypeScript 5 | Tipado estático — los tipos de dominio se definen una vez y se verifican en compile-time |
| ESLint + Prettier | Detección de errores de lógica + formateo automático. Configurados en raíz del monorepo |
| Docker Compose | PostgreSQL + Redis + n8n en contenedores aislados. `docker compose up -d` levanta todo |
| Jest + Supertest | 137+ pruebas automatizadas (103 E2E + 34 unitarias). Ver `docs/TESTING.md` |

---

## 5. Servicios externos — estado actual (julio 2026)

| Servicio | Uso real | Estado |
|----------|---------|--------|
| **Google Gemini API** | Generación de texto (captions, hashtags, descripción de posts) | ✅ Implementado — `IaModule`, cascada de fallback si falla |
| **Pollinations.ai (flux-realism)** | Generador de imágenes primario — sin API key, gratis, `flux-realism` para modo `trabajo`, `flux` para `publicidad`. Seed aleatorio garantiza variedad. | ✅ Implementado — 1° en cascada. `enhance=true` mejora el prompt automáticamente |
| **Unsplash (curado por categoría)** | Fallback 3° en cascada de imágenes — imagen stock relevante al tipo de servicio (hidráulica, mantenimiento, etc.) si Gemini Imagen falla | ✅ Implementado — sin API key, búsqueda curada por keyword del servicio |
| **SVG offline** | Fallback final en cascada — imagen generada localmente con el nombre de la empresa, colores de marca y descripción del servicio. Sin dependencias externas. | ✅ Implementado — garantiza que siempre hay imagen aunque todo lo externo falle |
| **Cloudinary** | Almacenamiento de imágenes (fotos de OT, imágenes generadas por IA) | ✅ Implementado — validación de tipo MIME y tamaño antes de subir |
| **Meta Graph API (Facebook + Instagram)** | Publicación directa de contenido aprobado en redes sociales | ✅ Implementado — módulo `MetaModule`, flujo 2-pasos para Instagram, `Promise.allSettled` por plataforma |
| **n8n (self-hosted, Docker local)** | Envío de email de bienvenida al crear cliente + notificación al completar OT | ✅ En local — 2 workflows activos (necesitan credenciales SMTP para enviar emails) |
| **Resend** | Email transaccional alternativo | ⚠️ Variables de entorno reservadas, sin implementar — n8n cubre los emails actuales |
| **Railway** | Deploy backend + PostgreSQL + Redis + n8n | ⏳ Pendiente — Sprint 6 |
| **Vercel** | Deploy frontend Next.js | ⏳ Pendiente — Sprint 6 |

---

## 6. Librerías eliminadas (y por qué)

| Librería | Por qué se eliminó |
|----------|-------------------|
| `bullmq` + `@nestjs/bullmq` | Nunca tuvo un worker real. La IA es síncrona; los webhooks son fire-and-forget. Dependencia inerta eliminada. |
| `zustand` | Cero stores creados. Estado global = `useSession()`; estado de UI = `useState`. |
| `pdfkit` + `@types/pdfkit` | `CotizacionPdfService` era código muerto — ningún controller lo llamaba. El export real de cotizaciones es DOCX. |
| `framer-motion` | Reemplazado por transiciones CSS simples (ancho del sidebar al colapsar). Sin ningún import en código. |
| **Hugging Face (FLUX.1-schnell / FLUX.1-dev)** | Token de acceso gratuito agotado con 2 generaciones; FLUX.1-dev requiere créditos de pago. Reemplazado por Pollinations.ai (gratis, sin API key) como primario en la cascada. Removido completamente — sin imports ni env vars. |
