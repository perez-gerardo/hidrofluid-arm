# Instrucciones para el equipo — estado al 2 de noviembre de 2026

Documento para Santiago (y para quien continúe el módulo de WhatsApp). Resume qué cambió, cómo ponerse al día y qué falta.

## 1. Ponerse al día

```bash
git checkout main && git pull origin main
npm install
npx prisma migrate deploy --schema=packages/database/schema.prisma   # aplica 3 migraciones nuevas
npx prisma generate --schema=packages/database/schema.prisma
```

Migraciones nuevas (todas aditivas, no borran datos):

| Migración | Qué agrega |
|---|---|
| `20261102000000_origen_web` | origen de contacto `WEB` (solicitudes de la página) |
| `20261102010000_ordenes_tipo_y_lugar` | en las OT: tipo (servicio o fabricación), dirección del servicio y coordenadas |
| `20261103000000_uso_ia_y_asistente` | tablas `uso_ia` (consumo de Claude) y del historial del asistente |

## 2. Qué hay de nuevo

- **Diseño**: navegación horizontal con menús por pilar (Captar, Convertir, Operar), estilo de vidrio líquido, paleta fija de la marca (azul, celeste, turquesa) y panel de apariencia (modo, transparencia y fondo). No hay selector de color.
- **Asistente del sistema** (botón «Pregunta al sistema»): chat de solo lectura con Claude y datos reales del CRM; el historial se guarda por usuario (`/asistente`).
- **Consumo de Claude** (al final de Agentes): tokens, costo estimado y saldo (`/ia/consumo`). Cada llamada a Claude se registra en `uso_ia`; las nuevas llamadas deben pasar `origen` a `ClaudeService.generar`.
- **Mapa de obras** (Operar): servicios en curso por cliente y equipos en fabricación; las OT ahora tienen tipo y lugar.
- **Cartera** (Convertir): clientes reales con su historial; **Base de datos** (menú de la cuenta): tablas y registros en solo lectura.
- **Formulario de la página web → CRM**: `POST /api/v1/publico/solicitudes` crea un lead con origen `WEB` (límite de 5 por minuto, campo trampa, CORS para `hidrofluidservice.com`).
- **GeoScraper**: botón «Continuar al CRM» y correo de presentación con plantilla (Brevo).

## 3. Producción (ya publicada)

| Pieza | Dónde | Notas |
|---|---|---|
| Base de datos | **Neon** (`hidrofluid`, AWS us-east-2) | Conexión directa con `?sslmode=require` (sin `channel_binding`) |
| API | **Render** `https://hidrofluid-api-lfs8.onrender.com` | Plan gratis: se duerme a los 15 min (primer acceso ~50 s). Cada despliegue corre `prisma migrate deploy` y el seed |
| Web | **Vercel** (raíz `apps/web`) | Variables en `apps/web/.env.produccion` del equipo de Gerardo (no está en git) |

Datos reales en Neon: 9 clientes y 59 cotizaciones del Drive. Las órdenes de demostración (`scripts/demo-obras.mjs`) solo existen en la base local.

Variables de la API en Render (valores solo por canal privado, nunca en git ni en el chat): `DATABASE_URL`, `FRONTEND_URL`, `JWT_SECRET`, `AGENTS_ENCRYPTION_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_CREDITO_USD`, `ANTHROPIC_CREDITO_FECHA`, `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, `SITIO_WEB_URLS`, `ADMIN_PASSWORD` y las de Meta. La guía completa está en `docs/DESPLIEGUE.md`.

## 4. WhatsApp en producción (lo que sigue para el equipo)

Santiago tiene el número y la API, así que le toca conectarlo en la API publicada:

1. En el sistema publicado, entrar como administrador → **Configuración → Conectar Meta y WhatsApp** y cargar ID de la app, secreto, token del usuario del sistema, ID de la cuenta publicitaria, ID del número y ID de la cuenta de WhatsApp. Las credenciales se guardan cifradas con `AGENTS_ENCRYPTION_KEY`: como la base de Neon es otra, **hay que cargarlas de nuevo**.
2. En el panel de la app de Meta → WhatsApp → Configuración → **Webhook**: URL `https://hidrofluid-api-lfs8.onrender.com/api/v1/webhooks/meta` y el token de verificación que muestra Configuración. Con esto ya no hace falta el túnel `trycloudflare` ni `scripts/proxy-webhook.mjs`.
3. Una app de Meta tiene **una sola URL de webhook**: al registrar la de producción se desconecta la del túnel local. Avisarse antes de cambiarla.
4. Probar con un celular verificado: escribir al número de prueba y ver el mensaje en `/whatsapp` del sistema publicado.

## 5. Seguridad pendiente

- Rotar el **token del usuario del sistema de Meta** (se pegó en una conversación) y las demás claves que pasaron por chat: la de Anthropic y la contraseña de la base de Neon (Neon → Connect → Reset password; luego actualizar `DATABASE_URL` en Render).
- Cambiar la contraseña del administrador si se compartió.
- No subir `.env`, `.env.produccion` ni capturas con claves: ya están en `.gitignore`.

## 6. Reglas de trabajo (siguen igual)

Solo se trabaja en `main`; `git add` por ruta; commits sin coautores; el `push` lo ejecuta la persona; antes de subir a producción, probar con `npm run build`, `npx tsc --noEmit` y `npx jest`.
