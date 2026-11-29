# Despliegue

## Despliegue del 29 de noviembre de 2026 (orden exacto)

1. **Respaldo de Neon** (obligatorio antes de migrar): `./scripts/respaldar-neon.sh`. Deja el volcado en `~/Documents/Hidrofluid-respaldos` (fuera del repositorio porque tiene datos reales).
2. **Subir a main:** `git push origin gerardo/frontend-glass:main`. Render vuelve a desplegar la API y, al arrancar, aplica 3 migraciones aditivas (`integraciones_web_correo`, `estudio_imagenes` y la columna `fotoUrl`): solo crean tablas y una columna, no borran ni cambian datos.
3. **Web en Render:** el `render.yaml` ahora incluye el servicio `hidrofluid-web` (Next.js). Si el Blueprint está conectado, Render lo crea solo; si no, en Render: **New → Blueprint →** este repositorio. El secreto de las sesiones (`NEXTAUTH_SECRET`) lo genera Render.
4. **API → URL de la web:** en Render, servicio `hidrofluid-api` → Environment → `FRONTEND_URL` = la URL de la web (por ejemplo `https://hidrofluid-web.onrender.com`). La usan el regreso de Zoho y los enlaces de los correos. El CORS ya acepta cualquier `*.onrender.com`.
5. **Conexiones en producción** (se pegan en el sistema, quedan cifradas):
   - Página web → token de GitHub del repositorio de la landing.
   - Correo → app de Zoho con la URL de retorno `https://hidrofluid-api-lfs8.onrender.com/api/v1/correo/oauth/callback`.
   - Estudio de imágenes → clave de API de Higgsfield (saldo prepagado, mínimo US$ 5).
6. **Antes de una demo:** abrir la API (`/api/v1/health`) y la web un minuto antes: el plan gratis las duerme tras 15 minutos sin uso.

# Despliegue de Hidrofluid Service AI

Arquitectura en producción (todo con plan gratuito):

| Pieza | Servicio | Región | Notas |
|---|---|---|---|
| Base de datos PostgreSQL 16 | **Neon** | AWS US East 2 (Ohio) | Sin caducidad; respaldos automáticos (restauración a un punto del tiempo) |
| API NestJS | **Render** (`render.yaml`) | Ohio | Se duerme tras 15 min sin uso; el primer acceso tarda ~50 s |
| Web Next.js | **Vercel** | Global (CDN) | Se publica sola en cada push a `main` |
| Dominio | `app.hidrofluidservice.com` | — | CNAME hacia Vercel |

## 1. Base de datos en Neon

1. Entrar a https://neon.tech con GitHub → **New project** → nombre `hidrofluid`, PostgreSQL 16, región **AWS US East 2 (Ohio)**.
2. Copiar la cadena de conexión (**Connection string**, con `?sslmode=require`). Es secreta: va solo en Render y en el `.env` local, nunca en el chat ni en git.
3. Crear las tablas y cargar los datos reales (desde la raíz del repo, con la cadena en `DATABASE_URL`):
   ```bash
   DATABASE_URL="<cadena de Neon>" npx prisma migrate deploy --schema=packages/database/schema.prisma
   DATABASE_URL="<cadena de Neon>" node packages/database/prisma/importar-drive.cjs --aplicar
   DATABASE_URL="<cadena de Neon>" node packages/database/prisma/importar-fuentes.cjs --aplicar
   ```
   No correr `scripts/demo-obras.mjs` en producción: son datos de demostración.

## 2. API en Render

1. https://render.com con GitHub → **New → Blueprint** → elegir el repositorio. Render lee `render.yaml` y crea `hidrofluid-api`.
2. El formulario del Blueprint pide solo dos valores:
   - `DATABASE_URL`: la cadena de Neon (conexión directa, con `?sslmode=require`).
   - `FRONTEND_URL`: la URL de la web en Vercel (paso 3), ej. `https://hidrofluid-service-ai.vercel.app`.
   Después, en **Environment → Add from .env**, se pega el resto (`apps/api/.env.produccion`):
   - `ADMIN_PASSWORD`: contraseña inicial del administrador (si falta, el arranque genera una y la muestra en los logs).
   - `ANTHROPIC_API_KEY` (y opcionalmente `ANTHROPIC_CREDITO_USD`, `ANTHROPIC_CREDITO_FECHA`).
   - `BREVO_API_KEY`, `BREVO_FROM_EMAIL`. En Brevo hay que autorizar la IP de Render o desactivar el bloqueo por IP.
   - Meta y WhatsApp: se cargan en **Configuración → Conectar Meta y WhatsApp** dentro del sistema.
3. Al terminar, la API responde en `https://hidrofluid-api-lfs8.onrender.com/api/v1/health`.
4. En Meta, el webhook pasa a ser `https://hidrofluid-api-lfs8.onrender.com/api/v1/webhooks/meta` (ya no hace falta el túnel).

## 3. Web en Vercel

1. https://vercel.com con GitHub → **Add New → Project** → el repositorio → **Root Directory: `apps/web`** (Next.js se detecta solo).
2. Variables de entorno:
   - `NEXT_PUBLIC_API_URL` y `API_URL`: `https://hidrofluid-api-lfs8.onrender.com`
   - `NEXTAUTH_URL`: la URL pública de la web
   - `NEXTAUTH_SECRET` y `AUTH_SECRET`: un valor aleatorio largo (el mismo en ambas)
3. **Deploy**. Después, en **Settings → Domains**, agregar `app.hidrofluidservice.com` y crear en el DNS del dominio el registro CNAME `app → cname.vercel-dns.com`.

## 4. Landing → CRM

En el hosting de la landing definir `PUBLIC_CRM_API=https://hidrofluid-api-lfs8.onrender.com` y volver a publicarla: desde ese momento el formulario de cotización también crea el lead en el CRM con origen «Página web». En la CSP de la landing (`connect-src`) hay que agregar ese mismo dominio.

## 5. Comprobación

- `GET /api/v1/health` → `{"status":"ok"}`
- Entrar a la web con el administrador y revisar **Configuración → Integraciones**: PostgreSQL, OpenStreetMap, Brevo y Claude en «Conectado».
- **Sistema → Base de datos**: debe mostrar los clientes y cotizaciones importados.
