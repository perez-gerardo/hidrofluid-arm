# Informe Técnico de Librerías — HIDROFLUID SERVICE AI

> Sistema de gestión comercial y operativa para HIDROFLUID SERVICE S.A.C.  
> Proyecto de tesis — TECSUP 2026  
> Monorepo Turborepo: `apps/api` (NestJS) + `apps/web` (Next.js)

---

## 1. Infraestructura base

### Turborepo
**Por qué:** Permite gestionar el monorepo (API + Web) como un solo proyecto con cachés de build compartidas, scripts unificados (`npm run dev` levanta ambos), y TypeScript/ESLint configurados una sola vez en la raíz.  
**Por qué no nx/Lerna:** Turborepo es más simple, sin configuración XML ni plugins; su integración con Vercel es nativa. Lerna está principalmente orientado a publicación de paquetes npm, no a desarrollo de aplicaciones.  
**Por qué no un único repositorio sin monorepo:** La API (NestJS) y el frontend (Next.js) tienen dependencias radicalmente distintas. Sin Turborepo habría que abrir dos terminales, gestionar dos `package.json` manualmente y duplicar herramientas de linting/testing.

---

## 2. Backend — `apps/api`

### NestJS 11
**Por qué:** Framework Node.js con arquitectura modular basada en decoradores (muy similar a Spring Boot / Angular en concepto), que impone una estructura clara: módulos → controladores → servicios → repositorios. Hace que el código sea legible, testeable y fácil de ampliar sin volverse un "spaghetti". TypeScript nativo desde el día 1.  
**Por qué no Express.js:** Express no impone estructura; dos desarrolladores distintos escriben código incompatible. Para un proyecto académico con múltiples módulos (auth, clientes, cotizaciones, órdenes, marketing) se necesita arquitectura real, no solo un router.  
**Por qué no Fastify puro / Hono / Elysia:** Más rápidos en benchmarks pero sin el ecosistema de decoradores, DI (inyección de dependencias), guards y pipes que NestJS provee. La productividad en proyectos estructurados es mayor con NestJS.

### Prisma ORM 5
**Por qué:** ORM con type-safety total generado desde el schema. Cualquier consulta que no coincida con el schema falla en compile-time, no en runtime. Las migraciones son versionadas y reproducibles. El cliente generado autocompletado hace que escribir queries sea tan rápido como SQL pero sin errores de tipeo.  
**Por qué no TypeORM:** TypeORM tiene bugs históricos con relaciones complejas y su API de migraciones es menos confiable. La comunidad ha migrado masivamente a Prisma.  
**Por qué no Sequelize:** JavaScript puro, soporte TypeScript tardío y forzado. No genera tipos automáticamente.  
**Por qué no SQL puro (pg/better-sqlite3):** Más control, pero se pierde type-safety, autocompletado y las migraciones hay que escribirlas a mano.

### PostgreSQL (puerto 5433 vía Docker)
**Por qué:** Base de datos relacional robusta, de código abierto, con soporte nativo de JSON, transacciones ACID y full-text search. Escala bien desde proyectos pequeños hasta producción real.  
**Por qué no MySQL/MariaDB:** PostgreSQL tiene soporte más avanzado de tipos (UUID nativo, JSONB, arrays) y mejor integración con Prisma.  
**Por qué no SQLite:** Inadecuada para producción multi-usuario; no soporta concurrencia real.  
**Por qué no MongoDB:** El modelo de datos de HIDROFLUID es altamente relacional (Cliente → Cotización → OrdenTrabajo → Técnico). Un documento NoSQL complicaría queries que cruzan entidades.

### Redis (BullMQ)
**Por qué Redis:** Almacén en memoria ultra-rápido. Usado como broker de colas de trabajos (BullMQ) y potencialmente para sesiones/caché.  
**Por qué BullMQ sobre cron/setTimeout:** Las tareas asíncronas (envío de emails, generación de PDFs, llamadas a la Meta API) no deben bloquear el request HTTP. BullMQ pone el trabajo en cola y un worker separado lo ejecuta, con reintentos automáticos si falla.  
**Por qué no RabbitMQ/Kafka:** Sobredimensionado para este proyecto. Redis+BullMQ corre en el mismo servidor Docker y no requiere configuración adicional.

### `@nestjs/jwt` + `passport-jwt` + `bcrypt`
**Por qué JWT:** Stateless; no requiere almacenar sesiones en base de datos. El token contiene el `userId`, `rol` y `accessToken` firmados. Verificación en cada request sin round-trip a DB.  
**Por qué no sesiones con Redis:** Válido, pero agrega complejidad. Para una API B2B interna, JWT es suficiente.  
**Por qué bcrypt para contraseñas:** Algoritmo de hashing con salt adaptativo; aumentar el `cost factor` hace que los ataques de fuerza bruta sean más costosos con el tiempo. No se usa MD5/SHA porque son reversibles con rainbow tables.

### `@nestjs/throttler`
**Por qué:** Rate limiting nativo en NestJS. Previene que un actor externo haga miles de requests por segundo (DoS básico o scraping). Se configura por rutas o globalmente.

### `class-validator` + `class-transformer`
**Por qué:** Validan el cuerpo de los requests HTTP en los DTOs (Data Transfer Objects). `class-validator` usa decoradores como `@IsEmail()`, `@IsNotEmpty()`, `@MinLength()`. `class-transformer` convierte el JSON plano a instancias de clase antes de validar.  
**Por qué no Zod en el backend:** Zod es excelente, pero el ecosistema NestJS (Pipes, DTOs, Swagger) está construido alrededor de `class-validator`. Mezclarlos agrega complejidad innecesaria.

### PizZip + plantilla DOCX XML
**Por qué:** Las cotizaciones se generan desde una plantilla Word (`.docx`) real usando búsqueda y reemplazo de marcadores XML. El resultado es un documento Word nativo que el cliente puede abrir y editar.  
**Por qué no pdf-lib / PDFKit:** Generar PDFs desde cero requiere programar el layout completo (posición de cada texto, tabla, logo). Con una plantilla Word el diseño lo controla el área comercial sin tocar código.  
**Por qué no LibreOffice/python-docx:** La empresa cliente trabaja exclusivamente en Windows con Microsoft Office; la conversión DOCX→PDF vía COM de Word garantiza fidelidad perfecta al formato corporativo. LibreOffice tiene diferencias de renderizado en tablas y fuentes.

### `@nestjs/event-emitter`
**Por qué:** Desacopla la lógica. Cuando se completa una OT, el servicio emite `'ot.completada'` y cualquier módulo que necesite reaccionar (marketing, notificaciones) escucha ese evento sin que el módulo de órdenes sepa quiénes son sus consumidores. Principio Open/Closed.

---

## 3. Frontend — `apps/web`

### Next.js 15 (App Router)
**Por qué:** Framework React con SSR/SSG/ISR, file-system routing, API routes, y soporte nativo de Server Components. El App Router permite layouts compartidos (sidebar + header) que persisten entre navegaciones sin re-renderizarse.  
**Por qué no Vite + React SPA:** Sin SSR, el SEO es inexistente y el tiempo hasta primer contenido es mayor. Las rutas no están controladas por el servidor.  
**Por qué no Remix:** Excelente alternativa, pero el ecosistema Next.js es más amplio, la documentación más extensa, y la integración con Vercel/Tailwind/NextAuth es out-of-the-box.  
**Por qué no Nuxt/SvelteKit:** El equipo de desarrollo trabaja en React. Cambiar el framework de UI implicaría reescribir todo.

### Tailwind CSS v4
**Por qué:** Utility-first CSS que elimina la necesidad de inventar nombres de clases y mantener archivos CSS separados por componente. La v4 usa el sistema `@theme` con custom properties CSS nativas (los tokens del design system se generan como utilidades de Tailwind automáticamente: `--color-brand-copper` genera `bg-brand-copper`, `text-brand-copper`, etc.).  
**Por qué no CSS Modules:** Más verboso, no tiene el sistema de design tokens integrado.  
**Por qué no styled-components/Emotion:** CSS-in-JS añade overhead de runtime y dificulta el server-side rendering.  
**Por qué no Bootstrap:** No permite el nivel de personalización del design system sin sobrescribir miles de variables.

### NextAuth v5 (Auth.js)
**Por qué:** Maneja todo el flujo de autenticación: sesiones JWT, callbacks de OAuth, CSRF, cookies seguras. Se integra nativamente con el App Router de Next.js.  
**Por qué no implementar auth manualmente:** Manejar CSRF, rotación de tokens, cookies HttpOnly, y el flujo OAuth correctamente desde cero es complejo y propenso a errores de seguridad. NextAuth lo hace en pocas líneas.  
**Por qué no Clerk/Auth0:** Servicios externos; requieren conectividad a internet y pago en producción. NextAuth es auto-hospedado.

### Zustand
**Por qué:** Gestión de estado global minimalista. Sin boilerplate (no hay actions/reducers como Redux). Perfecto para estado de UI compartido entre componentes (tema, usuario, notificaciones).  
**Por qué no Redux Toolkit:** Excesivo para este proyecto. Redux es ideal para aplicaciones con estado muy complejo o equipos grandes que necesitan estricto unidirectional data flow.  
**Por qué no Context API:** Causa re-renders innecesarios cuando el contexto cambia; Zustand usa selectores precisos.

### React Hook Form + Zod
**Por qué React Hook Form:** Formularios con mínimos re-renders (los inputs son "uncontrolled" por defecto). Integración nativa con validación.  
**Por qué Zod:** Inferencia de tipos TypeScript desde el schema de validación. Se define el schema una vez y se reutiliza como tipo TypeScript y como validador de runtime. Ejemplo: `z.object({ email: z.string().email() })` genera tanto la validación como el tipo `{ email: string }`.  
**Por qué no Formik + Yup:** Más re-renders, API más verbosa. La combinación RHF+Zod es el estándar actual del ecosistema React.

### Axios
**Por qué:** Cliente HTTP con interceptores. El interceptor de respuesta en `api.ts` maneja automáticamente los 401 (llama a `signOut`) y desenvuelve la estructura `{ datos: [...] }` del API. También añade el JWT token en cada request.  
**Por qué no fetch nativo:** `fetch` no tiene interceptores ni cancelación automática. Replicar la lógica del interceptor en cada llamada sería código repetido.

### Recharts
**Por qué:** Biblioteca de gráficos construida sobre SVG + D3, diseñada específicamente para React (componentes declarativos). `ResponsiveContainer` hace que los gráficos sean responsive sin configuración.  
**Por qué no Chart.js:** Imperativo (canvas), no declarativo. La integración con React requiere wrappers (`react-chartjs-2`) y el approach de mutación de opciones no es idiomático en React.  
**Por qué no Nivo:** Más features pero bundle más grande y mayor complejidad de configuración.  
**Por qué no Victory:** Menos mantenido actualmente; Recharts tiene mayor actividad de comunidad.

### xlsx (SheetJS)
**Por qué:** Genera archivos `.xlsx` reales (no CSV) directamente en el cliente (navegador) sin necesitar un servidor. Permite definir fórmulas Excel (`{ f: 'SUM(E2:E10)' }`), anchos de columna, múltiples hojas, y formatos numéricos.  
**Por qué no exportar CSV:** El cliente (empresa) trabaja en Excel; CSV no mantiene formato, anchos de columna, ni fórmulas.  
**Por qué no exceljs:** No tiene bundle para navegador; está orientado a Node.js. SheetJS tiene soporte explícito para browser.  
**Por qué no generar el Excel en el backend:** Evita un round-trip de red. Los datos ya están en el cliente (cargados para los gráficos), generar el Excel en el mismo cliente es instantáneo.

### lucide-react
**Por qué:** Iconos SVG como componentes React. Todos los iconos tienen tamaño, color y clase CSS configurables via props. Árbol-shakeable (solo se importa lo que se usa).  
**Por qué no Font Awesome:** Fuente de íconos (no SVG), más difícil de animar/colorear programáticamente. El bundle es más grande.  
**Por qué no heroicons:** Buena alternativa, pero Lucide tiene mayor catálogo y actualizaciones más frecuentes.

### clsx + tailwind-merge
**Por qué:** `clsx` permite construir strings de clases CSS de forma condicional (`cn('base', isActive && 'active')`). `tailwind-merge` resuelve conflictos de utilidades Tailwind (si aplicas `p-4` y `p-2` juntos, tailwind-merge mantiene solo la última). Combinados en la función `cn()`.  
**Por qué no template literals de JavaScript:** `\`${base} ${condition ? 'active' : ''}\`` no resuelve conflictos de Tailwind; tailwind-merge sí.

### motion (Framer Motion)
**Por qué:** Animaciones declarativas en React. Actualmente **en uso reducido** (el sidebar animate de ancho fue reemplazado por transición CSS para reducir peso). Todavía está en el proyecto pero el uso es mínimo.  
**Nota:** Candidato a eliminar en Fase 2 si no se agregan animaciones significativas; su peso en bundle no se justifica para transiciones simples que CSS puede manejar.

---

## 4. Infraestructura de desarrollo

### TypeScript 5
**Por qué:** Tipado estático que captura errores antes de correr el código. Los DTOs del backend y los tipos del frontend (`OrdenTrabajo`, `Cliente`, `Cotizacion`) se definen una vez y son verificados en compile-time.

### ESLint + Prettier
**Por qué:** ESLint detecta errores de lógica y patrones incorrectos. Prettier formatea automáticamente. Configurados en la raíz del monorepo para consistencia entre `api/` y `web/`.

### Docker Compose
**Por qué:** PostgreSQL y Redis corren en contenedores aislados. Cualquier desarrollador levanta el entorno con `docker compose up -d` sin instalar nada a nivel de sistema. Reproducible en cualquier máquina.

---

## 5. Servicios externos planificados (Fase 2)

| Servicio | Uso | Estado |
|---|---|---|
| Google Gemini API | Generación de texto para publicaciones de marketing | Backend listo (`/api/v1/ia`) |
| Meta Graph API | Publicación en Facebook/Instagram | Módulo marketing creado, pendiente credenciales |
| n8n (self-hosted) | Orquestador de automatizaciones (webhooks) | Diseñado, pendiente servidor |
| Cloudinary | Almacenamiento de imágenes (fotos de OTs, evidencias) | Referenciado en contexto, pendiente implementación |

---

*Generado el 09-06-2026 — HIDROFLUID SERVICE AI v1.0-beta*
