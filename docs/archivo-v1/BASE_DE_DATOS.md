# BASE DE DATOS — HIDROFLUID SERVICE AI
> Fuente de verdad: `packages/database/schema.prisma`
> Este documento explica el PORQUÉ de cada decisión de modelado.

## Reglas de negocio críticas

1. **No existe OT sin cotización aprobada previa** — validado en `OrdenesService.crear()`
2. **Una cotización pasa a OT con el botón "Convertir en OT"** — cambia a CONVERTIDA_OT, crea la OT
3. **Un cliente puede ser empresa o persona natural** — campo `tipoCliente`
4. **Los equipos tienen historial** — entidad `Equipo` separada ligada a `Cliente`
5. **Las fotos tienen tipo** — ANTES / DURANTE / DESPUES / EVIDENCIA_GENERAL
6. **El contenido de marketing requiere aprobación humana** antes de publicar en redes
7. **La publicación en Meta es por plataforma** — una fila en `PublicacionRedSocial` por cada red social, con su propio estado/postId

## Diagrama de relaciones principales

```
User (técnico/admin/gerente)
│
└── OrdenTrabajo (tecnicoId)
        ├── Imagen  (fotos evidencia)
        └── ContenidoMarketing
                └── PublicacionRedSocial (una por plataforma)

Cliente
├── Cotizacion
│       └── OrdenTrabajo (1:1 — la OT originada)
├── Equipo
│       └── OrdenTrabajo (el equipo que se reparó)
└── OrdenTrabajo (clienteId — acceso directo)

ConfiguracionAgente (GEMINI | CLOUDINARY | OLLAMA)
ConfiguracionMeta   (singleton — credenciales Facebook/Instagram)
```

## Enums

```
Rol:              ADMIN | GERENTE | TECNICO
TipoCliente:      EMPRESA | PERSONA_NATURAL
EstadoCotizacion: BORRADOR | ENVIADA | APROBADA | RECHAZADA | VENCIDA | CONVERTIDA_OT
EstadoOT:         PENDIENTE | EN_PROCESO | COMPLETADA | CANCELADA
Prioridad:        BAJA | MEDIA | ALTA | URGENTE
TipoImagen:       ANTES | DURANTE | DESPUES | EVIDENCIA_GENERAL
Plataforma:       FACEBOOK | INSTAGRAM
EstadoContenido:  BORRADOR | APROBADO | PUBLICADO
TipoProveedorIa:  GEMINI | CLOUDINARY | OLLAMA
EstadoAgente:     CONECTADO | ERROR | NO_CONFIGURADO | INACTIVO
```

> `ContenidoMarketing.plataforma` es **`Plataforma[]`** (array) — un contenido puede publicarse
> en varias redes simultáneamente.

## Tablas y campos

### `users`
```
id, email (único), password (bcrypt hash), nombre, apellido, telefono?,
rol (ADMIN|GERENTE|TECNICO), activo, createdAt, updatedAt
→ ordenes_trabajo como tecnicoId
```

### `clientes`
```
id, tipoCliente, nombre, razonSocial?, ruc? (único), contactoPrincipal?,
telefono, email?, direccion?, notas?, activo, createdAt, updatedAt
→ cotizaciones, equipos, ordenes_trabajo
```
- EMPRESA → razonSocial + ruc + contactoPrincipal relevantes
- PERSONA_NATURAL → nombre personal es suficiente

### `equipos`
```
id, clienteId (FK), nombre, marca?, modelo?, serie?, descripcion?, activo
→ ordenes_trabajo (historial de reparaciones)
```
Ejemplo: Cliente "Taller ABC" → Equipo "Karcher K5 #003"

### `cotizaciones`
```
id, numero (COT-YYYY-NNN, único), clienteId (FK), descripcion,
items (JSON: [{concepto, cantidad, precioUnit, subtotal}]),
subtotal, igv (18% del subtotal), total,
moneda ("PEN" | "USD", default "PEN"),
estado, validaHasta, notas?, createdAt, updatedAt
→ ordenes_trabajo (si fue aprobada: relación 1:1)
```

### `ordenes_trabajo`
```
id, numero (OT-YYYY-NNN, único), cotizacionId (FK único), clienteId (FK),
equipoId? (FK), tecnicoId (FK → users),
estado, prioridad,
problemaReportado, tecnicosApoyo? (texto libre),
diagnostico?, trabajoRealizado?, observaciones?,
costoEjecutado? (puede diferir del total cotizado),
fechaInicio, fechaFin?, createdAt, updatedAt
→ imagenes, contenido_marketing
```

### `imagenes`
```
id, ordenId (FK, cascade delete), url (Cloudinary pública),
publicId (Cloudinary — para delete/transform), tipo, nombre?, createdAt
```

### `contenido_marketing`
```
id, ordenId? (FK — opcional, puede crearse manualmente),
titulo, texto (caption generado por Gemini), hashtags (String[]),
imagenUrl?, plataforma (Plataforma[]), estado,
publicadoAt?, postId? (legacy), postUrl? (legacy),
createdAt, updatedAt
→ publicaciones_red_social
```
> `postId`/`postUrl` son campos legacy. La fuente de verdad de publicaciones es `publicaciones_red_social`.

### `publicaciones_red_social` *(tabla agregada jul 2026)*
```
id, contenidoId (FK, cascade delete), plataforma (FACEBOOK|INSTAGRAM),
estado (NO_CONFIGURADO=pendiente | CONECTADO=publicado | ERROR),
postId? (ID devuelto por Graph API), postUrl? (permalink público),
ultimoError?, intentos (Int), publicadoAt?, createdAt, updatedAt
```
**Restricción:** `@@unique([contenidoId, plataforma])` — una fila por red social por contenido.

**Por qué esta tabla:** `postId`/`postUrl` únicos en `ContenidoMarketing` no permiten que
Facebook tenga éxito e Instagram falle en el mismo contenido. Una fila por plataforma sí.

### `configuracion_agentes`
```
id, tipo (TipoProveedorIa, único), nombre, modelo, apiKeyCifrada?,
apiSecretCifrada?, cloudName?, baseUrl?, activo,
tokensEntrada, tokensSalida, solicitudes,
estado (EstadoAgente), ultimoError?, ultimaPruebaAt?, createdAt, updatedAt
```
Cifrado con AES-256-GCM (`SecretCryptoService`). Un registro por proveedor: GEMINI, CLOUDINARY, OLLAMA.

### `configuracion_meta` *(tabla agregada jul 2026)*
```
id ("default" — singleton), appId?, appSecretCifrado?,
pageAccessTokenCifrado?, pageId?, igBusinessAccountId?,
pageNombreCache?, igUsernameCache?,
estado (EstadoAgente), ultimoError?, ultimaPruebaAt?,
tokenExpiraAt? (Page Access Token expira ~60 días), createdAt, updatedAt
```
**Por qué separado de `ConfiguracionAgente`:** Meta es un canal de distribución con 5 campos
interdependientes (appId, appSecret, pageAccessToken, pageId, igBusinessAccountId). No es un
"proveedor de IA" intercambiable — forzarlo en `ConfiguracionAgente` habría requerido un
`tipo` enum nuevo y manejar los 5 campos como campos genéricos opcionales, perdiendo claridad.

## Transiciones de estado válidas

### Cotización
```
BORRADOR → ENVIADA → APROBADA → CONVERTIDA_OT
                  ↘ RECHAZADA
         → VENCIDA (si pasa fecha sin respuesta)
```
**Regla:** Solo los métodos específicos del service (`enviar()`, `aprobar()`, `rechazar()`)
cambian el estado. El `PATCH` genérico en BORRADOR descarta cualquier `estado` del body — evita
saltar de BORRADOR a APROBADA sin pasar por ENVIADA (bug encontrado y corregido en auditoría).

### OT
```
PENDIENTE → EN_PROCESO → COMPLETADA
          ↘ CANCELADA
```
- Solo ADMIN/GERENTE pueden cancelar
- COMPLETADA y CANCELADA son **estados terminales** — PATCH rechaza con 400 cualquier intento de cambio
- `fechaFin` la fija siempre el servidor al completar (nunca el valor del cliente)
- TECNICO no puede fijar `costoEjecutado` ni reasignar `tecnicoId`

### ContenidoMarketing
```
BORRADOR → APROBADO → PUBLICADO
         ↘ (rechazar = eliminar permanentemente — no crea registro RECHAZADO)
```
- `PUBLICADO` = al menos una plataforma tuvo éxito
- El detalle fino (éxito/error por plataforma) vive en `publicaciones_red_social`
- **Rechazar borra físicamente** el contenido y sus publicaciones en Meta (best-effort) — no deja huérfanos en estado RECHAZADO
- **Eliminar** (`DELETE /marketing/:id`) hace lo mismo que rechazar: borra de BD y llama Meta Graph API para eliminar posts ya publicados

## Numeración automática (sin duplicados bajo concurrencia)

- Cotizaciones: `COT-YYYY-NNN` (ej: COT-2026-001)
- OTs: `OT-YYYY-NNN` (ej: OT-2026-001)

Lógica: `pg_advisory_xact_lock` dentro de `$transaction`. Un simple `count()+create()` NO basta
bajo Postgres READ COMMITTED — dos creaciones en paralelo pueden leer el mismo `count()` antes
de hacer commit, generando número duplicado (confirmado con test E2E de concurrencia real).

## Índices implementados (`20260628000000_add_performance_indexes`)

```
clientes:          activo
cotizaciones:      clienteId, estado, createdAt
ordenes_trabajo:   clienteId, tecnicoId, estado, createdAt
contenido_marketing: estado, ordenId
```
Agregados tras detectar ~2s por navegación en listados — los filtros hacían table scan completo.

## Estado real de módulos (julio 2026)

| Tabla | Controller/Service | Notas |
|-------|-------------------|-------|
| `users` | ✅ `UsersModule` | CRUD + cambiar password + reactivar, protección último-admin |
| `clientes` | ✅ `ClientesModule` | Soft delete con `activo: false` |
| `equipos` | ❌ Sin controller | Modelo en schema, falta módulo CRUD (sprint pendiente) |
| `cotizaciones` | ✅ `CotizacionesModule` | CRUD + transiciones + DOCX + PDF |
| `ordenes_trabajo` | ✅ `OrdenesModule` | CRUD + upload foto + mis-ordenes |
| `imagenes` | ✅ dentro de OrdenesModule | Almacenadas en Cloudinary |
| `contenido_marketing` | ✅ `MarketingModule` | CRUD + aprobar/rechazar/publicar |
| `publicaciones_red_social` | ✅ via `MetaPublicacionService` | Upsert por plataforma en cada intento |
| `configuracion_agentes` | ✅ `AgentesModule` | Credenciales cifradas AES-256-GCM |
| `configuracion_meta` | ✅ `MetaModule` (`meta.controller.ts`) | GET/PATCH credenciales + probar conexión |
