# 🗄️ BASE DE DATOS — HIDROFLUID SERVICE AI
> Fuente de verdad: `packages/database/schema.prisma`
> Este documento explica el PORQUÉ de cada decisión de modelado.

## Reglas de negocio críticas (memorizarlas)

1. **No existe OT sin cotización aprobada previa** — el sistema debe impedirlo a nivel de lógica
2. **Una cotización pasa a OT con el botón "Convertir en OT"** — crea la OT y cambia cotización a CONVERTIDA_OT
3. **Un cliente puede ser empresa o persona natural** — campo `tipoCliente`
4. **Los equipos tienen historial** — entidad `Equipo` separada ligada a `Cliente`
5. **Las fotos tienen tipo** — ANTES / DURANTE / DESPUES / EVIDENCIA_GENERAL
6. **El contenido de marketing requiere aprobación humana** antes de publicar en redes

## ERD simplificado (relaciones principales)

```
User (técnico/admin/gerente)
│
├── OrdenTrabajo (como tecnicoId)
│
Cliente (empresa o persona)
│
├── Cotizacion
│       └── OrdenTrabajo
│               ├── Imagen (fotos del trabajo)
│               └── ContenidoMarketing
│
└── Equipo
        └── OrdenTrabajo (el equipo que se reparó)
```

## Enums

```
TipoCliente:      EMPRESA | PERSONA_NATURAL
EstadoCotizacion: BORRADOR | ENVIADA | APROBADA | RECHAZADA | VENCIDA | CONVERTIDA_OT
EstadoOT:         PENDIENTE | EN_PROCESO | COMPLETADA | CANCELADA
Prioridad:        BAJA | MEDIA | ALTA | URGENTE
TipoImagen:       ANTES | DURANTE | DESPUES | EVIDENCIA_GENERAL
Plataforma:       FACEBOOK | INSTAGRAM | AMBOS
EstadoContenido:  BORRADOR | APROBADO | PUBLICADO | RECHAZADO
Rol:              ADMIN | GERENTE | TECNICO
```

## Entidades y campos

### User
```
id, email, password (hashed), nombre, apellido, telefono?, rol, activo
→ OTs como técnico asignado
```

### Cliente
```
id, tipoCliente, nombre, empresa?, razonSocial?, ruc?, 
contactoPrincipal?, telefono, email?, direccion?, notas?, activo
→ Cotizaciones, Equipos
```
**Nota:** Si es EMPRESA → razonSocial + ruc + contactoPrincipal relevantes.
Si es PERSONA_NATURAL → nombre personal es suficiente.

### Equipo
```
id, clienteId, nombre, marca?, modelo?, serie?, descripcion?, activo
→ OTs (historial de reparaciones de este equipo)
```
**Ejemplo:** Cliente: "Taller ABC" → Equipo: "Karcher K5 #003"

### Cotizacion
```
id, numero (COT-2025-001), clienteId, descripcion, items (JSON),
subtotal, igv (18%), total, estado, validaHasta, notas?
→ OrdenTrabajo (si fue aprobada y convertida)
```
**Items JSON:** `[{ concepto: string, cantidad: number, precioUnit: number, subtotal: number }]`

### OrdenTrabajo
```
id, numero (OT-2025-001), cotizacionId, clienteId, equipoId?,
tecnicoId, estado, prioridad,
problemaReportado, diagnostico?, trabajoRealizado?, observaciones?,
costoEjecutado? (puede diferir del cotizado),
fechaInicio, fechaFin?, createdAt
→ Imagenes, ContenidoMarketing
```
**Nota:** `equipoId` es opcional porque no toda OT es sobre un equipo registrado.

### Imagen
```
id, ordenId, url (Cloudinary), publicId (Cloudinary), tipo, nombre?
```

### ContenidoMarketing
```
id, ordenId?, titulo, texto (caption Gemini), hashtags (String[]),
imagenUrl?, plataforma, estado,
publicadoAt?, postId? (Meta Graph), postUrl?
```

## Transiciones de estado válidas

### Cotización
```
BORRADOR → ENVIADA → APROBADA → CONVERTIDA_OT
                  ↘ RECHAZADA
         → VENCIDA (si pasa fecha sin respuesta)
```

### OT
```
PENDIENTE → EN_PROCESO → COMPLETADA
          ↘ CANCELADA
```
**Regla:** Solo el Admin puede cancelar. El Técnico solo puede ir de EN_PROCESO a COMPLETADA en sus OTs.

## Contadores de número automático
- Cotizaciones: `COT-YYYY-NNN` (ej: COT-2025-001)
- OTs: `OT-YYYY-NNN` (ej: OT-2025-001)
- Lógica en el service, NO en Prisma — usar transacciones para evitar duplicados

## Índices recomendados
```
Cliente: email, ruc (únicos opcionales)
OrdenTrabajo: numero (único), clienteId, tecnicoId, estado
Cotizacion: numero (único), clienteId, estado
```
