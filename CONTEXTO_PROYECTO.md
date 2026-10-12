# CONTEXTO DEL PROYECTO — Hidrofluid Service AI (sistema ARM)

> **Instrucciones para Claude:** este documento reemplaza la memoria de sesiones anteriores. Léelo completo antes de responder o tocar código. Lo generó Claude el **26 de septiembre de 2026** para que Santiago pudiera formatear su equipo sin perder el contexto. **Actualizado el 27 de septiembre de 2026**, después del formateo: título oficial, alcance sin Higgsfield ni TrendTrack, tiempo real, velocidad y correo con PDF.
>
> Si algo de este documento contradice el código, **manda el código**: verifícalo y actualiza este archivo.
>
> Las fuentes complementarias viven en el repositorio:
> - `CEREBRO TESIS/` (bóveda Obsidian).
> - `README.md`.
> - `CEREBRO TESIS/07 - PIVOT MVP/Plan Pivot MVP - ARM Hidrofluid.md` (plan completo con costos).

---

## 0. Resumen en 10 líneas

1. **Qué es:** tesis de grado de TECSUP Lima 2026 (Diseño y Desarrollo de Software) y, a la vez, producto real para **HIDROFLUID SERVICE S.A.C.** (RUC 20556463680, Santa Anita, Lima).
2. **Primera versión (mar–jul 2026):** un ERP con IA de contenido (Gemini, Cloudinary, n8n, Redis, ~21 tecnologías). El jurado hizo **una sola observación, verbal: demasiadas tecnologías**.
3. **Pivot (24–25 sep 2026):** el sistema pasó a ser un **ARM (Agentic Relationship Management)** con 3 pilares:
   - **Captar:** GeoScraper, Campañas, Meta Ads.
   - **Convertir:** Leads, WhatsApp, Clientes, Cotizaciones.
   - **Operar:** Órdenes y Calendario.
4. **Stack actual (~11 tecnologías, 3 familias de integración: Meta, Anthropic y OpenStreetMap):** Next.js 15 + NestJS 11 + Prisma + PostgreSQL 16 + OpenStreetMap + pdfmake + Brevo + Render. Tiempo real con SSE, sin librerías extra.
5. **Qué es real y qué es demo:**
   - **Real:** Clientes (embudo), GeoScraper, Cotizaciones (PDF con la plantilla oficial, vista previa y envío por correo con el PDF), Órdenes, Calendario, Usuarios y, desde el 10-oct, **Leads** y **Dashboard ARM**.
   - **Demo con datos simulados:** Agentes, Campañas, Meta Ads y WhatsApp. Se conectan en los sprints 3, 4, 5 y 7 (el S6 se descartó). Sus tablas ya existen (10-oct).
   - **Meta (10-oct):** la app "Hidrofluid Marketing AI" es válida, pero **no hay token de página** en ningún lado (el anterior era temporal). Falta generar uno.
6. **Principio del ARM:** los agentes de Claude **proponen** y el humano **aprueba**. Nunca ejecutan sin aprobación. ARM es el **enfoque**, no el nombre del sistema.
7. **Git:** se trabaja solo en `main`. **Claude NUNCA ejecuta `git push`**: Santiago lo hace él mismo. Nunca poner "Co-Authored-By: Claude".
8. **Monografía actualizada:** `docs/MONOGRAFIA/Monografia_HIDROFLUID_SERVICE_v2_ARM.docx`. El original está al lado, sin tocar. **Título oficial (no se puede cambiar):** "Implementación de un sistema web para la gestión de servicios y automatización de marketing para la empresa HIDROFLUID SERVICE S.A.C.".
   - **Alcance:** gestión de campañas y CRM. **No se generan imágenes ni videos**: Higgsfield, TrendTrack y el Estudio de creatividades (S6) se descartaron el 27-sep-2026.
9. **Diario y sprints** en `CEREBRO TESIS/08 - DIARIO` y `09 - SPRINTS`. Hay que escribir la entrada de cada día trabajado.
10. **Próximo paso:** Sprint 0, la presentación del 50% al asesor. Después vienen Meta Ads (S3) y WhatsApp (S4), que dependen de los trámites de Meta.

---

## 1. Personas

| Persona | Rol | Datos |
|---|---|---|
| **Santiago Agustín Salas Perez** | El usuario. Desarrollador principal, lideró el pivot | GitHub de trabajo **`santiago-sp`** (colaborador del repo). GitHub institucional `sant1ago-sl` (no tiene acceso al repo; las dos cuentas están guardadas en Windows y **no se borra ninguna**). Correo académico santiago.salas@tecsup.edu.pe; correo personal para pruebas **santiagoagustin004@gmail.com**. Git: `santiago-sp` <santiagotech.dev@gmail.com> |
| **Gerardo David Perez Antonio** | Coautor, dueño del repo | GitHub `perez-gerardo`. Repo privado: https://github.com/perez-gerardo/hidrofluid-service-ai |
| **Jaime Gómez** | Asesor, TECSUP | Hace de Product Owner en Scrum |
| **Francisco Huachaca** | Firma las cotizaciones de Hidrofluid | "Departamento de Ventas" |

**Hidrofluid:**
- Dirección: Av. Colectora Mz C Lt 01, Urb. Sucre, Santa Anita, Lima.
- Teléfonos: 946 897 942 / 971 537 667 (el pie de la cotización usa 944792027).
- Correo: hidrofluid@hotmail.com.
- Servicios: hidráulica y neumática, motores eléctricos, refrigeración y aire acondicionado, hidrolavadoras Kärcher, repuestos e insumos.

---

## 2. Estilo de trabajo de Santiago (cumplirlo siempre)

- **Idioma:** español. Responder breve y directo. Quiere velocidad y se molesta si algo queda a medias o si Claude "no recuerda".
- **Git:**
  - Solo rama `main`; no crear ramas.
  - **Claude NUNCA ejecuta `git push`.** Santiago sube él mismo para que GitHub no registre a Claude como colaborador. Claude hace el commit local (solo si se lo piden) y le da el comando `git push origin main`. Si el push es rechazado, Claude puede hacer `fetch` y `rebase`, pero **el push lo repite Santiago**. (El 27-sep Claude hizo un push por error; salió con la sesión de Santiago, así que Claude no quedó registrado.)
  - Agregar archivos **por ruta**, nunca con `git add -A`: hay cambios locales que no deben subirse.
  - "No lo subas a GitHub" = editar sin commit ni push.
  - **Nunca** agregar `Co-Authored-By: Claude` ni "Generated with Claude Code" en commits o PRs. El historial se limpió el 25 de septiembre con un push forzado.
  - Si dice "no hagas commit", no se hace commit.
- **Nunca commitear:**
  - API keys ni `.env` ("las APIs las guardo aparte");
  - `supabase.zip` (ya se borró);
  - `.claude/settings.local.json`;
  - archivos temporales de Word `~$*`.
- **Simulaciones y pruebas:** **no enviar correos reales**, salvo que Santiago lo pida explícitamente. El 27-sep pidió enviar una prueba a santiagoagustin004@gmail.com (cliente de prueba, COT-2026-007).
- **Push a producción:** antes hay que respaldar la base de datos de Render (`pg_dump`) y confirmarlo.
- **"Apaga todo":** detener la API, la web, el contenedor `hidrofluid_db` y Docker Desktop, y hacer `wsl --shutdown`.
- **"Enciéndelo":** Docker Desktop y luego `.\start-demo.ps1`, que levanta el contenedor, compila y abre la API (`node dist/main`) y la web (`next start`, **modo producción**) en dos ventanas. Al final dar las credenciales. No usar `next dev` para demos: dentro de OneDrive cada página tarda 3 s o más.
- **Activos oficiales primero:** antes de diseñar documentos o pantallas de marca, buscar los activos reales de Hidrofluid. Ejemplo: la plantilla oficial de cotización. Diseñar algo "propio" cuando ya existía la plantilla fue un error que molestó.
- **Pedidos de "solo texto" o "solo explícame":** responder sin tocar archivos.
- **Pedidos de "nada de código" o "solo en el cerebro":** editar únicamente dentro de `CEREBRO TESIS/`.
- **Diario:** al cerrar un trabajo importante, escribir la entrada `CEREBRO TESIS/08 - DIARIO/AAAA-MM-DD.md` con la plantilla y marcar las tareas en `09 - SPRINTS`.
- ~~Higgsfield no se descarta~~ → **Higgsfield y TrendTrack DESCARTADOS (27-sep-2026).** Solo gestión de campañas y CRM; no proponer generar imágenes o videos ni herramientas para espiar anuncios de la competencia.
- **Título de la tesis fijo:** no proponer cambiarlo.
- **Imágenes de ejemplo o demo** se guardan en el repo (`docs/…`), no solo en carpetas temporales.
- **Honestidad:** reportar los fallos tal cual. Si algo es demo, decir que es demo.

---

## 3. Historia y decisiones de diseño (6 meses)

### Fase 1 — Monografía original (27 may – 9 jul 2026, 61 commits)
- **27–31 de mayo:** monorepo con Turborepo, esquema de Prisma, Docker en el puerto 5433, módulos Auth, Clientes, Cotizaciones y OT. Primer frontend (Santiago).
- **7–10 de junio:** paleta de colores oficial, Gemini, Cloudinary, Banco de Contenido, módulo Agentes (IA) con claves cifradas, cotizaciones que crean la OT al aprobarse, técnicos de apoyo, finanzas (margen, inversión, días de cierre).
- **6–9 de julio:** Meta Graph API (publicaciones), n8n, caché Redis, 133 pruebas, Brevo, Pollinations, deploy en Render.
  - Bugs resueltos en el deploy: plan free, devDependencies en el build, escuchar en `0.0.0.0`, seed del admin, CORS para `*.onrender.com`, uso de `__dirname` para los assets, y enviar DOCX porque Render no tiene LibreOffice.
- **Agosto:** presentación de la monografía. Observación verbal del jurado: demasiadas tecnologías. El tag local `v1-monografia` guarda esa versión.

### Fase 2 — Pivot ARM (24–25 sep 2026)
- **24 de septiembre:**
  - Bóveda Obsidian "CEREBRO TESIS".
  - Referencias de diseño: Keel (bandeja "Needs your call" = patrón ARM), Metrix (KPIs, "AI insight") y Kravio (SLA, Ctrl+K). Las capturas están en `CEREBRO TESIS/07 - PIVOT MVP/referencias/`.
  - Investigación de costos (§12 del Plan Pivot).
- **25 de septiembre**, en orden:
  1. Limpieza del stack.
  2. API de prospección, pipeline y calendario.
  3. Pantallas de GeoScraper, embudo y Calendario.
  4. "Cerca de mí" con GPS y radio de 3 km.
  5. Interfaz ARM completa con datos demo.
  6. ROI de anuncios calculado sobre un margen del 35%.
  7. Factura/boleta con validación de SUNAT y simulación.
  8. PDF con pdfmake y editor con vista previa.
  9. PDF con la plantilla oficial.
  10. Monografía v2.
  11. Orden del repositorio.

### Fase 3 — Después de formatear (27 sep 2026) · commit `f640b32`
1. Reinstalación: WSL2 (con reinicio), Docker, `.env` restaurados desde `respaldo/`, base local recreada.
2. **Tiempo real con SSE** en las 6 pantallas reales.
3. **Velocidad:** de 3 s o más a 10–70 ms por página (modo producción, `localhost` por IPv6 y caché bien invalidada).
4. **Correo de cotización con PDF** (antes Word) y logo con URL pública. Brevo: bloqueo de IP desactivado.
5. **Título oficial** en la monografía; se quitaron Higgsfield y el S6, y se regeneraron las figuras.
6. Cerebro (estado actual, sprints, diario) y `respaldo/` con copia de la base de datos.

### Decisiones clave (con su porqué)
| Decisión | Por qué | Descartado |
|---|---|---|
| Monolito modular NestJS | Somos 2 personas y hay un solo deploy; se mantiene la separación de módulos | Microservicios |
| Reducir de 21 a ~11 tecnologías | Respuesta directa al jurado; 3 familias de integración: Meta, Anthropic y OpenStreetMap | Mantener Gemini, Cloudinary, n8n y Redis |
| **Sin Higgsfield ni TrendTrack** (27-sep) | El alcance es gestión de campañas y CRM; no se generan imágenes ni videos | Estudio de creatividades |
| **Tiempo real con SSE** (27-sep) | Solo el servidor avisa; no hace falta ninguna librería; funciona detrás del proxy de Render con un latido cada 25 s | WebSockets / socket.io |
| **Correo con PDF adjunto** (27-sep) | El .docx se veía deformado en Gmail y en celulares | Word adjunto |
| Logo del correo por URL pública | Brevo no admite imágenes CID en correos transaccionales, y `localhost` nunca carga | Imagen incrustada |
| **Claude** como único proveedor de IA (planificado) | Calidad para agentes con herramientas y supervisión humana. Haiku 4.5 para clasificar, Sonnet 5 para redactar. ~USD 10–25/mes | Gemini (la "cuota gratis" dejó de ser el criterio) |
| OpenStreetMap (Overpass, con Nominatim de respaldo) + Leaflet | Gratis, licencia ODbL y legal | Scraping de Google Maps (viola sus términos). Google Places queda como alternativa futura |
| Caché en memoria (un Map con TTL) | Poco volumen; una tecnología menos | Redis |
| PDF con **pdfmake** en el servidor | Funciona en Render sin LibreOffice; permite vista previa en vivo | LibreOffice/Word (pesan ~400 MB). El DOCX sigue disponible |
| El PDF replica la **plantilla oficial** (`cotizacion_nuevo.docx`) | Es el documento real de la empresa | El diseño propio que hizo Claude primero ("feo") |
| Una sola tabla `clientes` para prospecto, lead y cliente (campo `etapa`) | Evita duplicados | Tablas separadas |
| IGV del 18% **solo con tarjeta** | Regla de negocio de Hidrofluid | IGV siempre |
| Factura exige RUC; boleta con DNI | Normativa SUNAT | — |
| Render como plataforma única (API + web + BD) | Menos proveedores | Vercel (no accede a repos privados de otra cuenta) y Railway (pagado) |
| Datos demo marcados con `DemoBadge` | Honestidad ante el asesor | Ocultar lo que falta |
| Humano en el bucle | Ningún agente ejecuta escrituras sin aprobación, y todo queda auditado | Automatización total |
| No escribir en frío por WhatsApp | Política de Meta (requiere opt-in). El primer contacto va por llamada o visita, o por un anuncio Click-to-WhatsApp segmentado a la zona del GeoScraper | Mensajes masivos |
| Brevo se mantiene opcional | Ya funcionaba | — |

---

## 4. Arquitectura y estructura del repositorio

```
hidrofluid-service-ai/
├── apps/
│   ├── api/                       NestJS 11 · puerto 3001 · prefijo /api/v1
│   │   ├── src/main.ts            helmet, CORS (FRONTEND_URL, *.vercel.app, *.onrender.com, localhost:3000),
│   │   │                          ValidationPipe (whitelist + forbidNonWhitelisted), /api/v1/health,
│   │   │                          escucha en 0.0.0.0 con NODE_ENV=production (Render) y en :: en local (IPv4+IPv6)
│   │   ├── src/app.module.ts      Throttler global 150 req/min + APP_GUARD, EventEmitter, Prisma, Cache, Crypto
│   │   ├── src/common/            guards (jwt, roles), decorators (@Roles, @CurrentUser), filters, interceptors,
│   │   │                          crypto (AES-256-GCM), documentos.ts (rucValido, dniValido)
│   │   ├── src/modules/
│   │   │   ├── auth/  users/  clientes/  prospeccion/  cotizaciones/  ordenes/
│   │   │   ├── actividades/ (incluye el calendario)  dashboard/  meta/  cache/  prisma/
│   │   │   ├── tiempo-real/  SSE: controller (GET /tiempo-real), interceptor global que publica cada
│   │   │   │                 escritura, service con la tabla AFECTADOS (qué recursos invalida cada ruta)
│   │   ├── src/seed.ts            crea el admin en producción (se ejecuta en el arranque de Render)
│   │   └── test/                  e2e (Jest + Supertest) contra la base hidrofluid_test (.env.test)
│   └── web/                       Next.js 15 App Router · React 19 · Tailwind 4 · NextAuth v5 · puerto 3000
│       ├── src/app/(auth)/login
│       ├── src/app/(dashboard)/   dashboard agentes prospeccion campanas meta-ads leads whatsapp clientes
│       │                          cotizaciones (+ /nueva) ordenes calendario configuracion staff
│       ├── src/features/<pantalla>/components/*View.tsx   (una vista por pantalla)
│       ├── src/components/arm/ui.tsx   StatCard, DemoBadge, LiveBadge, PageHeader, Panel, BarraScore, ToastProvider/useToast
│       ├── src/components/layout/      Sidebar (3 pilares), Header
│       ├── src/lib/api.ts              axios + JWT + desempaqueta .datos + cachedGet/clearApiCache +
│       │                               invalidarRecursos (espejo de AFECTADOS de la API)
│       ├── src/lib/tiempo-real.ts      cliente SSE con fetch (token en la cabecera), reconexión y hook useTiempoReal
│       ├── src/lib/mock/arm.ts         datos demo (campañas, leads, conversaciones, agentes, propuestas…)
│       ├── src/middleware.ts           rutas restringidas a ADMIN/GERENTE (el técnico solo ve /ordenes y /calendario)
│       └── src/types/domain.ts         tipos del frontend
├── packages/database/
│   ├── schema.prisma              fuente de verdad del modelo de datos
│   ├── migrations/                11 migraciones (ver §5)
│   └── prisma/seed.ts             seed de desarrollo
├── scripts/
│   ├── simulacion.mjs             carga 4 empresas + 2 personas y recorre el flujo completo (sin correos)
│   └── generar-cotizaciones.mjs   exporta todas las cotizaciones a docs/cotizaciones-generadas/*.pdf
├── docs/
│   ├── MONOGRAFIA/                original + v2_ARM.docx
│   ├── capturas-pivot/            capturas del sistema actual
│   ├── cotizaciones-generadas/    PDFs de ejemplo (COT-2026-001…009)
│   └── archivo-v1/                documentación de la v1 (desactualizada; LEEME.md lo explica)
├── CEREBRO TESIS/                 bóveda Obsidian (§11)
├── .claude/skills + .agents/skills  skills de Claude Code (.claude/skills apunta a .agents/skills: NO borrar .agents)
├── .codex-docx-render/            (ignorado por git) plantilla oficial de cotización extraída
├── docker-compose.yml             solo postgres:16-alpine, contenedor hidrofluid_db, puerto 5433
├── render.yaml                    API + BD en Render (plan free)
├── start-dev.ps1 / start-dev.sh   arranque en modo desarrollo (lento) en Windows / Mac
├── start-demo.ps1                 arranque en modo producción (rápido) para demos y grabaciones
├── respaldo/                      (ignorado por git) copia de los .env y de la base local; ver respaldo/LEEME.txt
├── CONTEXTO_PROYECTO.md           este archivo
└── README.md
```

**Diagrama lógico:**
```
Navegador → Web Next.js → API REST NestJS → Prisma → PostgreSQL
                                   ↘ OpenStreetMap (Overpass / Nominatim)
                                   ↘ Brevo (correo con el PDF)
API ──SSE /tiempo-real──→ Web (avisos de cambios)
Planificado: Meta Marketing API · WhatsApp Cloud API · Conversions API · Claude (agentes)
```

**Formato de respuesta de la API:**
- Éxito: `{ exito: true, datos, timestamp }` (ResponseInterceptor).
- Error: `{ statusCode, error, mensaje, timestamp, path }`. El texto va en **`mensaje`**, en español.

---

## 5. Base de datos (Prisma, 8 modelos)

**Enums:**
- `Rol`: ADMIN, GERENTE, TECNICO.
- `TipoCliente`: EMPRESA, PERSONA_NATURAL.
- `TipoComprobante`: FACTURA, BOLETA.
- `EstadoCotizacion`: BORRADOR, ENVIADA, APROBADA, RECHAZADA, VENCIDA, CONVERTIDA_OT.
- `EstadoOT`: PENDIENTE, EN_PROCESO, COMPLETADA, CANCELADA.
- `Prioridad`: BAJA, MEDIA, ALTA, URGENTE.
- `EtapaComercial`: PROSPECTO, LEAD, CALIFICADO, CLIENTE, PERDIDO.
- `OrigenContacto`: GEO, META_LEAD, WHATSAPP, REFERIDO, MANUAL.
- `TipoActividad`: LLAMADA, VISITA, SEGUIMIENTO, REUNION.
- `EstadoActividad`: PENDIENTE, HECHA, CANCELADA.
- `EstadoAgente`: CONECTADO, ERROR, NO_CONFIGURADO, INACTIVO.

**Modelos:**

| Modelo (tabla) | Campos |
|---|---|
| **User** (`users`) | id, email (único), password (bcrypt, 10 rondas), nombre, apellido, telefono?, rol, activo |
| **Cliente** (`clientes`) | tipoCliente, nombre, razonSocial?, **ruc? (único)**, **dni? (único)**, contactoPrincipal?, telefono? (opcional para prospectos), email?, direccion?, notas?, activo |
| ↳ campos ARM de Cliente | **etapa** (por defecto CLIENTE), **origen** (por defecto MANUAL), rubro?, distrito?, lat/lng?, **osmId? (único, evita duplicados del GeoScraper)**, sitioWeb?, whatsapp?, whatsappOptIn, optInAt?, puntaje (0–100), puntajeRazones (JSON), primerContactoAt?, ultimaRespuestaAt? |
| **BusquedaGeo** (`busquedas_geo`) | ubicacion, rubro, lat, lng, radioMetros, proveedor ("OSM"), total, resultados (JSON), creadoPorId |
| **Actividad** (`actividades`) | tipo, titulo, clienteId?, responsableId, inicio, fin?, estado, notas? |
| **Equipo** (`equipos`) | Sin interfaz (trabajo futuro) |
| **Cotizacion** (`cotizaciones`) | numero (`COT-AAAA-NNN`, único), clienteId, descripcion, items (JSON `[{concepto, cantidad, precioUnit, subtotal}]`), subtotal, igv, total, estado, moneda (PEN o USD), metodoPago (tarjeta, efectivo, yape, plin o transferencia), **tipoComprobante**, validaHasta, notas? |
| **OrdenTrabajo** (`ordenes_trabajo`) | numero (`OT-AAAA-NNN`), cotizacionId (único, relación 1:1), clienteId, equipoId?, tecnicoId, estado, prioridad, problemaReportado, tecnicosApoyo?, diagnostico?, trabajoRealizado?, observaciones?, costoEjecutado?, fechaInicio, fechaFin? (la fija el servidor) |
| **ConfiguracionMeta** (`configuracion_meta`) | Fila única "default": appId, appSecretCifrado, pageAccessTokenCifrado, pageId, igBusinessAccountId, estado, tokenExpiraAt… |

**Migraciones (11):**
1. `20260531073318_init`
2. `…0609 agentes_ia`
3. `…0610 tecnicos_apoyo`
4. `…0611 plataforma_threads`
5. `…0612 cotizacion_moneda`
6. `…0613 contenido_plataforma_array`
7. `…0628 add_performance_indexes`
8. `…0629 meta_publicaciones`
9. `…0707 cotizacion_metodo_pago`
10. **`20260925000000_pivot_mvp_arm`**: borra las tablas imagenes, contenido_marketing, publicaciones_red_social y configuracion_agentes, y agrega los campos ARM.
11. **`20260926000000_comprobante_dni`**: agrega dni y tipo_comprobante, y convierte en BOLETA las cotizaciones de clientes sin RUC.

12. **`20261010000000_campanas_whatsapp_agentes`** (solo agrega): tablas `campanas`, `metricas_diarias`, `conversaciones`, `mensajes` y `acciones_agente`; enums PlataformaAds, DireccionMensaje, AutorMensaje, TipoAccion y EstadoAccion; `clientes.campanaOrigenId`; `cotizaciones.conversionEnviadaAt/conversionEventId`; y en `configuracion_meta`: adAccountId, wabaId, phoneNumberId, systemUserTokenCifrado y webhookVerifyToken. **13 modelos en total.** Aún sin endpoints ni pantallas. (Creatividad se descartó con Higgsfield.)

---

## 6. Endpoints (`/api/v1`, todos con JWT salvo login y health)

| Módulo | Endpoints | Roles |
|---|---|---|
| health | `GET /health` (Express directo) | público |
| auth | `POST /auth/login` (throttle 20/min) · `POST /auth/registro` (ADMIN) · `GET /auth/perfil` · `PATCH /auth/perfil` · `PATCH /auth/cambiar-password` | — |
| users | `GET /users` · `GET /users/tecnicos` · `GET /users/:id` (ADMIN, GERENTE) · `POST` · `PATCH /:id` · `PATCH /:id/password` · `PATCH /:id/reactivar` · `DELETE /:id` (solo ADMIN) | `admin@hidrofluid.com` no se puede modificar ni desactivar |
| clientes | `POST` · `GET ?buscar&tipo&etapa&pagina&limite≤1000` · `GET /pipeline` (conteo por etapa) · `GET /:id` · `PATCH /:id` · `PATCH /:id/etapa` · `DELETE /:id` (desactivación lógica) | ADMIN, GERENTE |
| prospeccion | `GET /rubros` (15 rubros, 6 industriales y 9 comerciales, con prioridad) · `POST /buscar` ({ubicacion} o {lat,lng}, radio por defecto 3 km, throttle 10/min) · `POST /importar` (desde la búsqueda guardada en el servidor) · `GET /busquedas` | ADMIN, GERENTE |
| cotizaciones | `POST /vista-previa` (PDF del borrador sin guardar) · `POST` · `GET` · `GET /:id` · `PATCH /:id` (solo en BORRADOR) · `PATCH /:id/enviar` · `/aprobar` · `/rechazar` · `/reabrir` · `POST /:id/enviar-email` (Brevo, adjunta el **PDF**; no cambia el estado; en la pantalla, "Enviar" marca ENVIADA y además manda el correo) · `DELETE /:id` (solo RECHAZADA) · `GET /:id/docx` · `GET /:id/pdf` (pdfmake) | ADMIN, GERENTE |
| ordenes | `POST` (ADMIN, GERENTE; solo desde una cotización APROBADA; la marca CONVERTIDA_OT) · `GET` (ADMIN, GERENTE) · `GET /mis-ordenes` · `GET /:id` · `PATCH /:id` | El técnico solo ve y edita las suyas; no cancela, no reasigna, no fija el costo; las OT COMPLETADA y CANCELADA son terminales |
| actividades | `GET /calendario?desde&hasta` (máximo 62 días; actividades + OT) · `POST /actividades` · `GET /actividades/cliente/:id` · `PATCH /actividades/:id` · `DELETE /actividades/:id` | Agendar con un PROSPECTO lo pasa a LEAD y marca `primerContactoAt` |
| dashboard | `GET /dashboard/kpis?dias=7` (caché en memoria) · `GET /dashboard/arm` (10-oct: contactos, conversión, primera respuesta, tasa de cierre, cotizado vs aprobado, fuentes, pendientes reales; `dashboard-arm.service.ts`) | ADMIN, GERENTE |
| meta | `GET /meta/credenciales` · `PATCH` · `POST /credenciales/probar` | ADMIN, GERENTE |
| tiempo-real | `GET /tiempo-real` (text/event-stream; eventos `cambio` con `{recursos, fecha}`; latido cada 25 s; sin throttle) | Cualquier usuario con JWT |

**Reglas de negocio:**
- **IGV:** `igv = metodoPago==='tarjeta' ? subtotal×0.18 : 0`.
- **Numeración:** correlativa con `pg_advisory_xact_lock(hashtext('cotizacion-AAAA'))` para que no haya duplicados cuando se crean dos a la vez.
- **RUC:** 11 dígitos. Empieza en 20 (empresa) o en 10 (persona natural con negocio). Dígito verificador módulo 11 con pesos [5,4,3,2,7,6,5,4,3,2]. Una EMPRESA no puede tener DNI.
- **DNI:** 8 dígitos.
- **Comprobante:** FACTURA sin RUC da error 400: "Para emitir factura el cliente debe tener RUC…".
- **Puntaje del GeoScraper:** reglas por rubro, distancia a la sede, tener teléfono o web y zona industrial (`prospeccion/puntaje.ts`).

---

## 7. Frontend: menú y estado real/demo

El sidebar está en `components/layout/Sidebar.tsx`:

| Sección | Pantalla | Ruta | Estado |
|---|---|---|---|
| — | Dashboard | `/dashboard` | REAL desde el 10-oct: parte ARM con `GET /dashboard/arm` + "Operación · datos reales" abajo |
| — | Centro de Agentes | `/agentes` | DEMO (Claude API) |
| **Captar** | GeoScraper | `/prospeccion` | REAL (OpenStreetMap, botón "Cerca de mí" con GPS, mapa Leaflet, importar al CRM) |
| Captar | Campañas | `/campanas` | DEMO (Meta Marketing API) |
| Captar | Meta Ads | `/meta-ads` | DEMO |
| **Convertir** | Leads | `/leads` | REAL desde el 10-oct: kanban (@hello-pangea/dnd) con las etapas del cliente; arrastrar guarda la etapa; panel con razones del puntaje e historial |
| Convertir | WhatsApp | `/whatsapp` | DEMO (WhatsApp Cloud API) |
| Convertir | Clientes | `/clientes` | REAL (tarjetas del embudo, etapas, DNI/RUC; el botón de cotizar lleva a `/cotizaciones/nueva?clienteId=`) |
| Convertir | Cotizaciones | `/cotizaciones` y `/cotizaciones/nueva` | REAL. El editor tiene 4 pasos (cliente y comprobante, servicio, ítems con catálogo de "servicios frecuentes", condiciones) y a la derecha la **vista previa del PDF en vivo** (POST `/vista-previa`, 600 ms de espera) con marca de agua BORRADOR |
| **Operar** | Órdenes de trabajo | `/ordenes` | REAL (todos los roles) |
| Operar | Calendario | `/calendario` | REAL (formato de 24 h; todos los roles) |
| **Sistema** | Configuración | `/configuracion` | DEMO |
| Sistema | Usuarios | `/staff` | REAL |

- **Diseño:** tema oscuro "premium", color de acento cobre y tokens `brand-copper`, `brand-verdigris`, `bg-main` y `text-primary`.
- **Arreglo del 25 de septiembre:** las opciones de los `<select>` usan los colores del tema (`globals.css`), y la lista de clientes del editor se abre por encima del paso 2.
- **Nombres pendientes de ordenar** (propuesta sin aprobar): `staff` → usuarios, `QuotesView` → `CotizacionesView`, `WorkOrdersView` → `OrdenesView`, `CRMView` → `ClientesView`. Estimado: 1 a 1,5 h.

---

## 8. Cotización en PDF (plantilla oficial)

- **Servicio:** `apps/api/src/modules/cotizaciones/pdf/cotizacion-pdf.service.ts`, con pdfmake 0.2.
  - El import es `import PdfPrinter = require('pdfmake')` porque el proyecto no tiene esModuleInterop.
  - Usa las fuentes Helvetica estándar.
- **Réplica de `docx/assets/cotizacion_nuevo.docx`:**
  - barra azul `#0D4C92` con el icono del brazo robótico (`pdf/assets/icono.jpg`);
  - "HIDROFLUID SERVICE SAC / VENTA Y MANTENIMIENTO DE EQUIPOS INDUSTRIALES / RUC";
  - "Señores: / CLIENTE / Presente." y un recuadro con "cot No 2026003", fecha y comprobante;
  - datos del cliente (RUC o DNI, teléfono, email, dirección, atención) y el saludo "Nos es grato…";
  - tabla azul (ITEM · DESCRIPCIÓN · cantidad · PRECIO unitario · PRECIO TOTAL);
  - recuadro "Precio (no) incluye IGV 18%", con el IGV referencial o el desglose, y "SON: … SOLES" (`numero-a-letras.ts`);
  - notas y condiciones, firma de FRANCISCO HUACHACA, y pie con dirección, correo y teléfono;
  - robot de fondo aclarado (`pdf/assets/fondo.jpg`).
- **Assets:** `nest-cli.json` los copia a `dist`. **Después de cambiar un asset o el servicio:** `npx nest build` y reiniciar la API.
- **DOCX:** `docx/cotizacion-docx.service.ts` sigue existiendo solo para `/docx` (botón "Descargar Word"). Desde el 27-sep **el correo adjunta el PDF**: `CotizacionesService` inyecta `CotizacionPdfService`.
- **Logo del correo:** `EMAIL_LOGO_URL` o, si falta, `FRONTEND_URL` (si es https) o `https://hidrofluid-web.onrender.com/hidrofluid-logo-v2.png`. Después de enviar se hace un `HEAD` al logo para despertar Render, que en el plan free tarda ~45 s en arrancar.

---

## 9. Scripts de encendido y apagado, y comandos

**Encender (Windows):**
1. Abrir Docker Desktop (requiere WSL2).
2. **Demo o grabación:** `.\start-demo.ps1`. Hace `docker compose up -d postgres`, `nest build` y `next build`, y abre dos ventanas: "API Hidrofluid :3001" (`node dist/main`) y "WEB Hidrofluid :3000" (`next start`). Tarda de 1 a 3 minutos; **no cerrar las ventanas**.
3. **Programar:** `.\start-dev.ps1` (`start:dev` + `next dev`, con recarga automática pero lento dentro de OneDrive).

**Encendido manual (como lo hace Claude):**
```bash
docker compose up -d postgres            # hidrofluid_db en el puerto 5433
cd apps/api && npx nest build && node dist/main     # API en :3001
cd apps/web && npx next build && npx next start --port 3000   # web en :3000 (rápida)
curl localhost:3001/api/v1/health        # {"status":"ok"}
```
Claude abre la API y la web con `Start-Process powershell -NoExit` para que sigan vivas después de la sesión. Medido el 27-sep: páginas de 10–70 ms con sesión iniciada, y la API arranca en ~3 s.

**Apagar:**
- Detener los procesos node de la API y la web.
- `docker compose stop`.
- Cerrar Docker Desktop.
- `wsl --shutdown`.

**Credenciales locales:** `admin@hidrofluid.com` / `Admin123!`. Las pruebas e2e usan `admin.e2e@hidrofluid.com` / `Test123!`.

**Base de datos local:** `postgresql://hidrofluid:hidrofluid_secret@localhost:5433/hidrofluid_dev`. La de pruebas es `hidrofluid_test`.

**Migraciones:**
- `prisma migrate dev` falla sin terminal interactiva. Se usa:
  ```bash
  npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel packages/database/schema.prisma --script > packages/database/migrations/<fecha>_<nombre>/migration.sql
  npx prisma migrate deploy --schema=packages/database/schema.prisma
  ```
- **Antes de `prisma generate`, detener la API**: bloquea el DLL y da EPERM.
- La base de pruebas también necesita `migrate deploy`, con el `DATABASE_URL` de `apps/api/.env.test`.

**Pruebas:**
- Unitarias: `cd apps/api && npx jest`. **40 de 40 aprobadas.**
- E2E: `npx jest --config ./test/jest-e2e.json --runInBand`. **63 de 71 aprobadas.**
- Los 8 fallos son de datos de prueba viejos, no bugs:
  - cotizaciones: esperan IGV siempre;
  - clientes: usan el RUC inválido `20100000001`;
  - users/auth: usan correos fijos que ya existen en la base de pruebas.
- Tarea pendiente: actualizar esos datos.

**Tipos:** `npx tsc --noEmit -p apps/api` y `-p apps/web` deben dar 0 errores. La web **no tiene ESLint configurado**.

**Otros scripts:**
- `node scripts/simulacion.mjs`: aborta si ya existe "Lavandería Industrial Santa Rosa".
- `node scripts/generar-cotizaciones.mjs`: requiere la API encendida.

**Navegador:** `playwright-cli -s=<sesión> open|goto|snapshot|click|fill|screenshot`. Las capturas van a `docs/capturas-pivot/`. Los archivos locales se sirven con `python -m http.server`, porque `file://` sale en blanco.

**Variables de entorno** (los valores reales están en archivos locales que **no están en git**):
- **`apps/api/.env`:** DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN, AGENTS_ENCRYPTION_KEY, META_APP_ID, META_APP_SECRET, BREVO_API_KEY, BREVO_FROM_EMAIL, BREVO_FROM_NAME, OSM_CONTACT_EMAIL, PORT=3001, NODE_ENV, FRONTEND_URL y, opcional, **EMAIL_LOGO_URL** (nueva).
- **`apps/web/.env.local`:** NEXT_PUBLIC_API_URL, API_URL, NEXTAUTH_URL, NEXTAUTH_SECRET, AUTH_SECRET.
- **`apps/api/.env.test`:** apunta a `hidrofluid_test`, puerto 3099.

---

## 10. Datos de la simulación (base local)

La base local se **recreó el 27-sep** después de formatear, así que la numeración empieza en 001:

| Cotización | Cliente | Comprobante | Total | Resultado |
|---|---|---|---|---|
| COT-2026-001 | Lavandería Industrial Santa Rosa S.A.C. | Factura | S/ 1 817.20 (tarjeta) | OT-2026-001 completada |
| COT-2026-002 | Transportes Huancas | Factura | US$ 480 | OT-2026-002 pendiente |
| COT-2026-003 | Clínica Dental Sonrisa Norte | Factura | S/ 650 | Enviada |
| COT-2026-004 | Panificadora El Trigal | Factura | S/ 1 200 | Rechazada |
| COT-2026-005 | Renzo Paredes Vilca (RUC 10462187357, DNI 46218735) | Factura | S/ 395 | OT-2026-003 en proceso |
| COT-2026-006 | María Elena Chávez Rojas (DNI 41736925) | Boleta | S/ 630 | OT-2026-004 completada |
| COT-2026-007 | Santiago Agustín (cliente de prueba, DNI 72481536, santiagoagustin004@gmail.com) | Boleta | S/ 325 | Borrador; se envió por correo de verdad como prueba |

Técnico creado por la simulación: `tecnico@hidrofluid.com` / `Tecnico123!` (Carlos Quispe Huamán).

**Si la base queda vacía:** restaurar `respaldo/base-de-datos/hidrofluid_dev.sql` (instrucciones en `respaldo/LEEME.txt`) o recrearla con las migraciones, `node dist/seed` y `node scripts/simulacion.mjs` (esta vía no crea la COT-2026-007).

---

## 11. CEREBRO TESIS (bóveda Obsidian)

- `00 - CONTEXTO/`:
  - **`Estado Actual (Pivot ARM).md`**: la fuente de verdad; leerla primero.
  - `HOME.md`: índice, con aviso de que las notas 01 a 06 son de la v1.
  - `Prompt para Claude.md`: prompt corto actualizado.
- `01` a `06`: **desactualizadas (v1)**. Pendiente actualizarlas.
- `07 - PIVOT MVP/Plan Pivot MVP - ARM Hidrofluid.md`: diagnóstico, referencias, arquitectura de datos, hoja de ruta de Meta, WhatsApp y Claude, costos (§12) y decisiones pendientes (§11).
- `08 - DIARIO/`: índice, plantilla, historia (mayo a septiembre), `2026-09-24.md`, `2026-09-25.md` y `2026-09-27.md`.
- `04 - DEPLOY Y CONFIGURACION/Variables de Entorno.md`: tiene una sección "Vigente" al inicio; lo demás es de la v1.
- `09 - SPRINTS/`: `00 - Tablero de Sprints.md`, notas S0 a S10 y `Backlog y deuda tecnica.md`.

---

## 12. Plan de sprints (fechas tentativas)

| Sprint | Fechas | Estado | Contenido |
|---|---|---|---|
| S1 Limpieza del stack | 24–25 sep | ✅ | Se quitaron Gemini, Cloudinary, Redis, n8n, sharp, multer y xlsx, y los módulos ia, marketing, agentes, automations y reportes |
| S2 Prospección, embudo y calendario | 25 sep | ⏳ ~80% | Falta: Leads real (hoy mock), timeline por cliente y SLA de respuesta |
| **S0** Presentación al asesor (50%) | 28 sep – 2 oct | ⏳ | Guion de demo de 10 min por los 3 pilares, tabla 21→12 tecnologías, preguntar la fecha de sustentación |
| S3 Meta Ads | 5–16 oct | ⬜ | Tablas Campana y MetricaDiaria, sincronización diaria de los últimos 7 días (GitHub Actions llamando a un endpoint interno porque Render free se duerme), calculadora de embudo inverso |
| S4 WhatsApp + Lead Ads | 19–30 oct | ⬜ | Tablas Conversacion y Mensaje, webhook con firma e idempotencia, ventana de 24 h, opt-in, Click-to-WhatsApp |
| S5 Agentes Claude | 2–13 nov | ⬜ | Tabla AccionAgente, tool use (lectura directa, escritura como propuesta), bandeja "Requiere tu decisión", puntaje híbrido |
| ~~S6 Creatividades Higgsfield~~ | — | ⛔ Descartado 27-sep | Fuera de alcance: no se generan imágenes ni videos |
| S7 ROAS real | **16–27 nov** (adelantado) | ⬜ | Conversions API al aprobar una cotización, reporte mensual, mediciones antes/después. **En la monografía es el "Sprint 6"** |
| S8 Documento de tesis | 30 nov – 23 dic | ⬜ | |
| S9 Producción y entrega | 4–15 ene 2027 | ⬜ | Plan de pago de Render, respaldos, capacitación, acta de entrega |
| S10 Sustentación | según TECSUP | ⬜ | |

**Métricas de la tesis:**
- tiempo de primera respuesta;
- % de leads que llegan a cotización;
- tasa de cierre;
- CPL (costo por lead);
- **ROAS real** (soles cobrados ÷ soles invertidos);
- tiempo para elaborar una cotización;
- % de propuestas del agente aprobadas sin editar.

**Costos estimados de software:** USD 25–75 al mes, más la pauta.
- Claude: USD 10–25.
- WhatsApp: ~USD 0.07 por mensaje de marketing (USD 0–30 al mes). Desde el 1-oct-2026 Meta cobra también los mensajes de servicio.
- Render de pago: ~USD 14–20.
- Brevo y OpenStreetMap: gratis.

**Presupuesto total estimado para octubre 2026 – enero 2027** (pauta + software):
- Mínimo: ≈ S/ 900 (S/ 10 diarios de pauta durante 2 meses).
- Recomendado: ≈ S/ 2 500.
- Máximo: ≈ S/ 5 550.

**Cronograma:** el desarrollo termina el ~27 de noviembre, el documento el ~23 de diciembre, la entrega a Hidrofluid es del 4 al 15 de enero y la sustentación según TECSUP (probablemente enero de 2027).

**Trámites que bloquean S3 y S4:**
- Business Manager de Meta.
- **Verificación del negocio**, que puede tardar hasta 2 semanas.
- Cuenta publicitaria con pago y pauta activa.
- Número de WhatsApp.

**Decisiones pendientes del negocio:**
- ¿Tienen presupuesto de pauta?
- ¿Qué número de WhatsApp se usará?
- ¿La cotización se envía por Brevo, por WhatsApp o por ambos?
- ¿Se mantiene el rol GERENTE?

---

## 13. Monografía

- **Original:** `docs/MONOGRAFIA/Monografia_HIDROFLUID_SERVICE .docx` (con un espacio antes de `.docx`). **No tocar.**
- **v2:** `Monografia_HIDROFLUID_SERVICE_v2_ARM.docx`, editada con python-docx el 25 de septiembre. Tiene 102 páginas.
  - **Título oficial (restaurado el 27-sep; NO se puede cambiar):** "Implementación de un sistema web para la gestión de servicios y automatización de marketing para la empresa HIDROFLUID SERVICE S.A.C.". El título ARM que se había puesto se quitó de la portada.
  - **27-sep:** se quitaron Higgsfield (marco teórico, alcance, historia de usuario, bibliografía), el sprint de creatividades (el de ROAS pasa a "Sprint 6") y los conteos (**11 tecnologías, 3 familias, USD 25–75 al mes**). Se regeneraron con HTML y Chrome la figura de arquitectura (image16) y el Gantt (image17). Hay respaldos de la versión anterior en la carpeta temporal de la sesión.
  - ⚠️ **Pendiente:** el **objetivo general** y otros 5 párrafos todavía dicen "sistema … asistida por agentes (ARM)"; hay que alinearlos con el título oficial.
  - Reescrito: resumen, introducción, capítulos I a V, conclusiones, recomendaciones, bibliografía y anexos. Incluye el diagrama de arquitectura y el Gantt nuevos, y 13 capturas.
  - Los pendientes se marcan como "planificado".
  - Se corrigieron las fichas de interesados (Tabla 3 = Gerencia, Tabla 4 = Personal técnico) y el doble TOTAL de la tabla del ORM.
- **Pendiente en Word:**
  - actualizar la tabla de contenidos y los números de página de los índices;
  - las leyendas "9Tabla" y "11Tabla" ya venían mal en el original;
  - abrir la v2 en Word y revisarla: los cambios del 27-sep se hicieron con python-docx y se verificó que abre, pero no se vio renderizada.
- Para editar con python-docx en una PC nueva: `python -m pip install python-docx`. Las figuras se hacen en HTML y se exportan con `chrome --headless=new --screenshot --force-device-scale-factor=2 --window-size=800,ALTO`.

---

## 14. Estado de Git, GitHub y producción (27 sep 2026)

- **Repositorio:** `origin` = `https://github.com/perez-gerardo/hidrofluid-service-ai.git`. En la máquina de Santiago se configuró la URL con el usuario **`https://santiago-sp@github.com/perez-gerardo/hidrofluid-service-ai.git`**, porque Windows ofrecía la cuenta `sant1ago-sl`, que da "Repository not found".
- **Después de formatear (27-sep):**
  - `git config --global user.name "santiago-sp"` y `user.email "santiagotech.dev@gmail.com"`.
  - El login a GitHub es con **Git Credential Manager** (ventana "Sign in with your browser" en el primer push); no hace falta llave SSH.
- **Últimos commits (todos subidos; `main` = `origin/main`):**
  - `f640b32`: tiempo real con SSE, velocidad, correo con PDF, monografía (título oficial, sin Higgsfield) y cerebro.
  - `adc6bd7`: este archivo (subido el 26-sep antes de formatear).
  - `cbcbc66`: ordenar la estructura.
  - `c45ba77`: skills, gitignore y monografía corregida.
- **Cambios locales sin commit:** esta actualización de `CONTEXTO_PROYECTO.md` del 27-sep (Santiago pidió no subirla todavía).
- **Brevo:** el bloqueo de IPs desconocidas está **desactivado para las claves API** (27-sep). Antes bloqueaba cada red nueva y, probablemente desde julio, también a Render (IP de Amazon 74.220.48.29).
- **Historial:** reescrito el 25 de septiembre con `filter-branch` + push forzado para quitar "Co-Authored-By: Claude". Se borraron las ramas remotas `santiago`, `cursor/*` y `feat/sprint-2-frontend`; en el remoto solo queda `main`. **Gerardo** tiene que ejecutar `git fetch origin --prune && git reset --hard origin/main`.
- **Producción en Render:**
  - API: https://hidrofluid-api.onrender.com/api/v1
  - Web: https://hidrofluid-web.onrender.com
  - Plan free: se duerme a los 15 min y la base de datos gratis vence.
  - Ya corre la versión del pivot. La migración **borró en producción las 4 tablas retiradas sin respaldo**, porque el `pg_dump` falló. Clientes, cotizaciones, OT y usuarios siguen intactos.
  - El arranque de Render ejecuta `prisma migrate deploy`, luego `node apps/api/dist/seed` y luego `node apps/api/dist/main`.
- **Cuentas:**
  - Render: `santiagotechdev`.
  - Meta App ID: 1564223828691491.
  - Brevo: correo académico de Santiago.

---

## 15. Deuda técnica y pendientes (priorizados)

1. **S0:** preparar la demo para el asesor.
2. **Monografía:** ~~alinear el objetivo general~~ ✅ 10-oct; falta revisar la v2 en Word.
3. **Trámites de Meta ya:** acceso de administrador a las redes de Hidrofluid, **token nuevo** (usuario del sistema) y **verificación del negocio** (camino crítico). ~~Tablas nuevas~~ ✅ 10-oct.
3b. **Siguiente paso sin trámites:** agentes con Claude (solo necesita la clave de API).
4. **Render:** comprobar si la base de datos gratuita venció.
5. **Actualizar los datos de las 8 pruebas e2e** a las reglas nuevas.
4. ~~**Leads real**~~ ✅ 10-oct (kanban, historial por cliente y primera respuesta en el Dashboard ARM).
5. **Trámites de Meta:** Business Manager, verificación, número de WhatsApp.
6. **Marca "BORRADOR" de la vista previa.** Recomendación (pendiente de decisión): que "Descargar" guarde primero y baje el PDF definitivo.
7. **Renombrar carpetas y vistas** según el menú (propuesta en §7).
8. ~~Email de cotización con DOCX~~ ✅ ya adjunta el PDF (27-sep). Pendiente opcional: que enviar el correo marque ENVIADA, y subir el logo a la galería de Brevo (`EMAIL_LOGO_URL`) para no depender de Render.
9. **Detalles de código:**
   - el comentario de `dashboard.service` todavía dice "Redis";
   - la web no tiene ESLint;
   - la página `/configuracion` es demo;
   - el módulo Equipos no tiene interfaz.
10. **Actualizar las notas 01 a 06** del cerebro.
11. **Respaldo periódico** de la base de datos de Render y **plan de pago** antes de la operación real.

**Trampas conocidas:**
- Overpass suele responder 504; el sistema usa Nominatim de respaldo (máximo 1 consulta por segundo, User-Agent obligatorio).
- OpenStreetMap tiene pocos teléfonos en Lima.
- `file://` sale en blanco con playwright-cli.
- Los heredocs de bash con `\n` dentro de Python se rompen: conviene escribir archivos `.py`.
- La terminal cmd de Windows no tiene `wc`.
- Si Word tiene abierto el .docx, python-docx no puede guardar (PermissionError).
- **`localhost` en Windows** resuelve primero a `::1`. Si un servidor solo escucha en IPv4, cada conexión pierde ~200 ms (por eso la API escucha en `::` en local).
- **`next dev` dentro de OneDrive** es muy lento (3 s o más por página); para demos, `start-demo.ps1`.
- **Brevo "unrecognised IP address":** Brevo → Seguridad → IP autorizadas.
- **PowerShell 5.1:** `>` escribe en UTF-16; para volcados usar `pg_dump -f` dentro del contenedor y `docker cp`. Los mensajes de commit con tildes van mejor por Git Bash con heredoc (`git commit -F -`).

---

## 16. Checklist ANTES de formatear

Estas cosas **no están en GitHub** y se pierden si no las respaldas:

- [ ] `apps/api/.env` — **claves de API** (Brevo, Meta, JWT_SECRET, AGENTS_ENCRYPTION_KEY). Guárdalo aparte.
- [ ] `apps/web/.env.local` — secretos de NextAuth.
- [ ] `apps/api/.env.test`.
- [ ] `.codex-docx-render/` — plantilla oficial extraída. Opcional: la plantilla ya está en `apps/api/src/modules/cotizaciones/docx/assets/` y sus imágenes en `pdf/assets/`.
- [ ] **Subir** `cbcbc66` (`git push origin main`) y comprobar con `git status` que no quede nada sin commit.
- [ ] Memoria de Claude Code: `C:\Users\santi\.claude\projects\c--Users-santi-OneDrive-Desktop-hidrofluid-service-ai\memory\`. Este documento ya la resume.
- [ ] Carpeta **`respaldo/`** actualizada: los `.env` y `base-de-datos/hidrofluid_dev.sql`. Para volver a volcar la base:
  ```powershell
  docker exec hidrofluid_db pg_dump -U hidrofluid -d hidrofluid_dev --clean --if-exists --no-owner -f /tmp/hidrofluid_dev.sql
  docker cp hidrofluid_db:/tmp/hidrofluid_dev.sql respaldo\base-de-datos\hidrofluid_dev.sql
  ```
  Copiar `respaldo/` también a un USB o a Drive. Está en OneDrive, pero **no está en GitHub**.

## 17. Reinstalar después de formatear

1. Instalar Node.js 20 o superior, Git, Docker Desktop, Python 3 (para scripts de documentos; después `python -m pip install python-docx`), VS Code con Claude Code, y `npm i -g @playwright/cli`.
   - **WSL2** (Docker lo necesita): `wsl --install --no-distribution` como administrador, y **reiniciar**. La virtualización ya está activa en la BIOS de la laptop (Ryzen 7 7735HS).
   - Git: `git config --global user.name "santiago-sp"` y `git config --global user.email "santiagotech.dev@gmail.com"`.
2. Clonar el repositorio:
   ```bash
   git clone https://santiago-sp@github.com/perez-gerardo/hidrofluid-service-ai.git
   ```
3. Restaurar `apps/api/.env`, `apps/web/.env.local`, `apps/api/.env.test` y `packages/database/.env` desde `respaldo/` (ver `respaldo/LEEME.txt`, que también explica cómo restaurar la base de datos).
4. Instalar dependencias:
   ```bash
   npm install
   ```
5. Levantar la base y aplicar migraciones:
   ```bash
   docker compose up -d postgres
   npx prisma migrate deploy --schema=packages/database/schema.prisma
   npx prisma generate --schema=packages/database/schema.prisma
   ```
6. Crear el admin: `cd apps/api && npx ts-node -r tsconfig-paths/register ../../packages/database/prisma/seed.ts`. También se puede hacer con el build: `npx nest build && node dist/seed`.
7. Ejecutar `.\start-demo.ps1` (rápido) o `.\start-dev.ps1` (para programar). Para tener datos: restaurar el volcado de `respaldo/` o ejecutar `node scripts/simulacion.mjs`.
8. En el chat nuevo de Claude, adjuntar este archivo y decir: "lee CONTEXTO_PROYECTO.md y CEREBRO TESIS/00 - CONTEXTO/Estado Actual (Pivot ARM).md".

## Auditoría de código (2026-10-10)
- Nuevos endpoints: `PATCH /api/v1/cotizaciones/:id/renovar`, `GET /api/v1/integraciones` (estado real de Postgres, OSM, Brevo, Meta, WhatsApp, Claude).
- Numeración COT/OT con `siguienteNumero` (`common/numeracion.ts`, lock advisory); IGV se recalcula al editar; VENCIDA se asigna de forma perezosa.
- Eliminado código muerto: EventEmitter, Cloudinary, Redis/webhook de automatización en `.env.test`.
- Para correr e2e hay que crear la BD `hidrofluid_test` y aplicar migraciones (`DATABASE_URL` de `.env.test`).
- Producción: definir `ADMIN_PASSWORD` y `TZ=America/Lima`; el seed ya no trae contraseña fija.
- Lint: `npm run lint` en api y web. Pruebas: 99 unitarias + 97 e2e en verde.

## Módulos demo → datos reales (2026-10-11)
- Ya no queda ningún dato ficticio en el frontend (se borró `lib/mock/arm.ts`).
- Endpoints nuevos (todos ADMIN/GERENTE): `/campanas` (CRUD, `/metricas`, `/rendimiento`, `/:id/metricas`), `/whatsapp/conversaciones` (bandeja, abrir, registrar mensajes), `/agentes` (`ejecutar`, `propuestas`, `resumen`, `propuestas/:id/aprobar|rechazar`).
- Agentes = reglas de negocio (`reglas-v1`); WhatsApp = registro + enlace `wa.me`; Campañas = carga manual de métricas hasta conectar Meta.
- Tests: 99 unitarios + 118 e2e.

## Integraciones listas para claves (2026-10-11, parte 2)
- Ver `GUIA_CONEXIONES.md`: qué clave activa qué y dónde se pega (Configuración → Conectar Meta y WhatsApp, o variables de Render).
- Código nuevo: `modules/ai` (Claude), `modules/webhooks` (receptor de Meta), `modules/meta/meta-marketing.service.ts` y `meta-conversiones.service.ts`, `modules/campanas/campanas-sync.service.ts`, `modules/whatsapp/whatsapp-cloud.service.ts`.
- Endpoints nuevos: `POST /campanas/sincronizar`, `POST /campanas/:id/publicar`, `GET /whatsapp/conversaciones/estado|plantillas`, `POST /whatsapp/conversaciones/:id/plantilla|sugerencia`, `GET|POST /webhooks/meta` (público, firmado).
- Variables nuevas (todas opcionales): `META_SYSTEM_USER_TOKEN`, `META_AD_ACCOUNT_ID`, `META_PHONE_NUMBER_ID`, `META_WABA_ID`, `META_DATASET_ID`, `META_WEBHOOK_VERIFY_TOKEN`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`.
- La API arranca con `rawBody: true` (necesario para validar la firma de los webhooks).
- Tests: 121 unitarios + 135 e2e.
