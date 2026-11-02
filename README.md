# Hidrofluid Service AI — Sistema ARM

Tesis de grado TECSUP 2026 · Diseño y Desarrollo de Software.

Sistema de gestión de relaciones con clientes asistida por agentes (ARM) para **HIDROFLUID SERVICE S.A.C.**, organizado en tres pilares:

| Pilar | Qué incluye |
|---|---|
| **Captar** | GeoScraper (negocios cercanos con OpenStreetMap), Campañas, Meta Ads |
| **Convertir** | Leads, WhatsApp (bandeja tipo WhatsApp Web), Clientes (gestión comercial), Cotizaciones (PDF con plantilla oficial, factura o boleta) |
| **Operar** | Órdenes de trabajo, Calendario |
| **Sistema** | Centro de Agentes, Configuración (conexiones), Usuarios |

Todo trabaja con la base de datos real. Meta, WhatsApp Cloud y Claude están programados; se activan al pegar sus claves en **Configuración → Conectar Meta y WhatsApp** (ver [docs/GUIA_CONEXIONES.md](docs/GUIA_CONEXIONES.md)). Sin claves, el sistema funciona con reglas y registro manual.

**Estado de las conexiones (noviembre 2026)**

| Conexión | Estado |
|---|---|
| Meta Ads (cuenta publicitaria de pruebas) | Conectada: publica y sincroniza campañas |
| Página de Facebook e Instagram | Conectadas |
| WhatsApp Cloud API | Conectada con el **número de prueba de Meta**: envía y recibe mensajes y archivos. Pendiente el número real de la empresa |
| Claude (sugerencias y agentes) | Conectado (`claude-haiku-5-5`): sugiere respuestas, redacta propuestas y puntúa mensajes |

### WhatsApp: qué hace la bandeja

- Recibe los mensajes del cliente por webhook y crea el contacto si no existe.
- Responde con texto libre dentro de la ventana de 24 h y con plantillas aprobadas fuera de ella.
- Envía **PDF e imágenes** (clip) y el **PDF de una cotización** del cliente (botón del documento).
- Chat nuevo con **saludo de bienvenida** por plantilla (`WHATSAPP_PLANTILLA_BIENVENIDA`, por defecto `bienvenida_hidrofluid`, idioma `es`), solo si el cliente aceptó recibir mensajes.
- Mensajes predeterminados, cambio de nombre del cliente y borrado de chats.
- Los errores de la Cloud API salen en español con lo que hay que hacer.

> Con el número de prueba de Meta solo se puede escribir a **5 celulares verificados** (Meta for Developers → WhatsApp → Configuración de la API → Para). Para escribir a cualquier cliente hace falta registrar un número real, verificar el negocio y publicar la app.

---

## Estructura

```
hidrofluid-service-ai/
├── apps/
│   ├── api/                Backend NestJS 11 (puerto 3001)
│   │   ├── src/modules/    auth · users · clientes · prospeccion · cotizaciones · ordenes · actividades
│   │   │                   dashboard · campanas · whatsapp · agentes · meta · webhooks · ai · integraciones
│   │   │                   tiempo-real (SSE) · cache · prisma
│   │   └── test/           pruebas e2e (supertest)
│   └── web/                Frontend Next.js 15 (puerto 3000)
│       └── src/features/   una carpeta por pantalla del menú
├── packages/database/      Esquema de Prisma y migraciones
├── scripts/                arranque (start-demo, start-dev) y utilidades (simulacion, generar-cotizaciones)
├── docs/                   documentación, monografía y capturas (ver docs/README.md)
├── CEREBRO TESIS/          Bóveda Obsidian: estado actual, plan, diario y sprints
├── docker-compose.yml      PostgreSQL 16 para desarrollo
├── render.yaml             Despliegue en Render
└── turbo.json              Monorepo (workspaces apps/* y packages/*)
```

---

## Arranque local

1. Encender **Docker Desktop**.
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Copiar las variables de entorno y completarlas. Las claves nunca se suben al repositorio.
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```
4. Aplicar las migraciones:
   ```bash
   npx prisma migrate deploy --schema=packages/database/schema.prisma
   ```
5. Levantar todo:

   | Para… | Windows | Mac |
   |---|---|---|
   | Demo o grabación (rápido) | `npm run demo` | — |
   | Programar (recarga automática, más lento) | `npm run dev:win` | `./scripts/start-dev.sh` |

| | |
|---|---|
| Web | http://localhost:3000 |
| API | http://localhost:3001/api/v1 |
| Usuario | `admin@hidrofluid.com` / `Admin123!` (solo en desarrollo) |
| Apagar todo | `npm run stop` |

### Credenciales

Los archivos `apps/api/.env` y `apps/web/.env.local` **no están en GitHub**. Cada integrante los crea desde los `.env.example` y recibe los valores por un canal privado. Los datos de Meta (token del usuario del sistema, ID del número y de la cuenta de WhatsApp) se guardan cifrados en la base de datos desde **Configuración**, no en el `.env`.

### Recibir mensajes de WhatsApp en local

Meta no puede llamar a `localhost`. Para probar el webhook en tu PC:

1. `node scripts/proxy-webhook.mjs` (deja pasar solo `/api/v1/webhooks/meta`; todo lo demás responde 404).
2. `cloudflared tunnel --url http://localhost:3002` y copia la dirección `https://….trycloudflare.com`.
3. En Meta for Developers → WhatsApp → Configuración, pega `https://….trycloudflare.com/api/v1/webhooks/meta` y el token de verificación que muestra **Configuración** del sistema, y suscribe el campo `messages`.

La dirección cambia cada vez que se reinicia el túnel. En producción se usa la URL de Render.

### Si algo no arranca

- **El login dice "Email o contraseña incorrectos" aunque sean correctos:** casi siempre Docker Desktop está apagado, la base no responde y la API se cae. Encender Docker y volver a ejecutar `npm run demo`.
- **La web no inicia con `EINVAL … readlink … .next`:** OneDrive dañó la carpeta de compilación. Borrar `apps/web/.next` y compilar de nuevo.

---

## Comandos útiles

```bash
npm run simulacion      # carga 4 empresas y 2 personas con su flujo completo
node scripts/simulacion-campanas.mjs   # campaña local con métricas, contactos atribuidos y retorno por sol invertido
npm run cotizaciones    # exporta todas las cotizaciones en PDF a docs/cotizaciones-generadas

cd apps/api && npx jest                                          # pruebas unitarias
cd apps/api && npx jest --config ./test/jest-e2e.json --runInBand   # pruebas e2e (necesitan la BD hidrofluid_test)
cd apps/api && npm run lint        # y lo mismo en apps/web
```

---

## Stack

Next.js 15 · React 19 · Tailwind 4 · Leaflet · Recharts · NestJS 11 · Prisma · PostgreSQL 16 · pdfmake · OpenStreetMap · Brevo · Meta Marketing API · WhatsApp Cloud API · Anthropic Claude · Render.

## Equipo

| Rol | Persona |
|---|---|
| Desarrollo | Gerardo David Perez Antonio · Santiago Agustín Salas Perez |
| Asesor | Jaime Gómez — TECSUP Lima |
