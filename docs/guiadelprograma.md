# GUÍA COMPLETA DEL PROGRAMA — HIDROFLUID SERVICE AI
> Manual de usuario paso a paso para todos los roles del sistema  
> Sistema de Gestión Empresarial con IA para HIDROFLUID SERVICE S.A.C.  
> Versión: Julio 2026

---

## INTRODUCCIÓN

Este documento es la guía oficial de uso del sistema **Hidrofluid Service AI**. Explica paso a paso qué puede hacer cada usuario según su rol, cómo acceder a cada función y qué esperar del sistema en cada situación.

El sistema tiene **3 roles de usuario:**

| Rol | Quién lo usa | Acceso |
|-----|-------------|--------|
| **ADMIN** | Administrador del sistema (cuenta principal: `admin@hidrofluid.com`) | Acceso total a TODO |
| **GERENTE** | Jefe de operaciones / responsable de marketing | Todo excepto gestión de cuentas de usuario |
| **TECNICO** | Técnico de campo | Solo sus propias Órdenes de Trabajo |

---

## PARTE 1: ACCESO AL SISTEMA

### 1.1 Cómo iniciar sesión

1. Abrir el navegador web (Chrome, Edge o Firefox — recomendado Chrome)
2. Ingresar la URL del sistema: `http://localhost:3000` (local) o la URL de producción si ya fue desplegado
3. Aparecerá la pantalla de login con el logo de Hidrofluid
4. Ingresar **Email** y **Contraseña**
5. Hacer clic en **"Iniciar sesión"**

**Cuentas de acceso inicial (cambiar contraseñas al primer uso):**

| Email | Contraseña inicial | Rol |
|-------|--------------------|-----|
| `admin@hidrofluid.com` | La configurada al hacer seed | ADMIN |
| `gerente@hidrofluid.com` | La configurada al hacer seed | GERENTE |
| `tecnico@hidrofluid.com` | La configurada al hacer seed | TECNICO |

> **Importante:** La cuenta `admin@hidrofluid.com` es PERMANENTE y no puede eliminarse, desactivarse ni cambiarle el rol. Es la única garantía de acceso al sistema.

### 1.2 Pantalla de inicio (Dashboard)

Después de iniciar sesión, todos los roles llegan al **Dashboard** (excepto los técnicos que van directo a sus OTs). El Dashboard muestra:
- Total de clientes activos
- Total de órdenes de trabajo (por estado)
- Ingresos del período seleccionado
- Gráficos de actividad
- Órdenes recientes

### 1.3 Navegación por el menú lateral (Sidebar)

El menú lateral izquierdo tiene los siguientes módulos (según el rol):

| Módulo | ADMIN | GERENTE | TECNICO |
|--------|-------|---------|---------|
| Dashboard | ✅ | ✅ | ❌ |
| Clientes (CRM) | ✅ | ✅ | ❌ |
| Cotizaciones | ✅ | ✅ | ❌ |
| Órdenes de Trabajo | ✅ | ✅ | ✅ (solo las suyas) |
| Banco de Contenido | ✅ | ✅ | ❌ |
| Reportes | ✅ | ✅ | ❌ |
| Personal / Staff | ✅ | ❌ | ❌ |
| Automatizaciones | ✅ | ✅ | ❌ |
| Agentes IA | ✅ | ✅ | ❌ |

---

## PARTE 2: GUÍA DEL ADMINISTRADOR (ADMIN)

El ADMIN tiene acceso total al sistema. Es el único rol que puede gestionar las cuentas de usuario.

### 2.1 Gestión de Personal (Staff)

Módulo ubicado en: **Menú lateral → Personal**

#### Crear un usuario nuevo
1. Ir a **Personal** en el menú lateral
2. Hacer clic en el botón **"+ Nuevo usuario"** (esquina superior derecha)
3. Completar el formulario:
   - **Nombre** y **Apellido** (obligatorios)
   - **Email** (obligatorio, debe ser único — ya no puede repetirse)
   - **Contraseña** inicial (mínimo 8 caracteres, debe contener mayúsculas, minúsculas y números)
   - **Rol:** ADMIN, GERENTE o TECNICO
   - **Teléfono** (opcional)
4. Hacer clic en **"Crear usuario"**
5. El nuevo usuario puede iniciar sesión inmediatamente

> **Nota:** Si se crea otro usuario ADMIN, ese será un "administrador secundario". Solo `admin@hidrofluid.com` es el administrador principal permanente.

#### Ver la lista de usuarios
- La pantalla de Personal muestra una tabla con todos los usuarios
- Se puede filtrar por **nombre** o **estado** (activos/inactivos)
- Cada fila muestra: nombre, email, rol, estado (activo/inactivo), fecha de creación

#### Editar un usuario
1. Hacer clic en el usuario a editar en la tabla
2. Se abre un panel lateral con los campos editables
3. Modificar los campos deseados
4. Hacer clic en **"Guardar cambios"**

> **Restricción:** No se puede cambiar el email ni el rol de `admin@hidrofluid.com`

#### Desactivar un usuario
1. En la tabla de Personal, hacer clic en el usuario
2. Cambiar el interruptor **"Activo"** a OFF
3. El usuario ya no podrá iniciar sesión (no se elimina, solo se desactiva)
4. Sus datos históricos (OTs, cotizaciones) se conservan intactos

#### Reactivar un usuario desactivado
1. En la tabla de Personal, activar el filtro **"Mostrar inactivos"**
2. Encontrar al usuario desactivado
3. Hacer clic en el botón **"Reactivar"**

#### Cambiar contraseña de un usuario
1. Hacer clic en el usuario en la tabla de Personal
2. Desplazarse hasta la sección **"Cambiar contraseña"**
3. Ingresar la nueva contraseña (mínimo 8 caracteres)
4. Hacer clic en **"Actualizar contraseña"**

> El usuario afectado deberá iniciar sesión con la nueva contraseña en su próximo acceso.

---

### 2.2 Configuración de Agentes IA (Credenciales)

Módulo ubicado en: **Menú lateral → Agentes IA**

Este módulo permite configurar las credenciales de los servicios externos de IA. **Las API keys se guardan cifradas (AES-256-GCM) — nunca se muestran completas en pantalla.**

#### Configurar Google Gemini AI
1. Ir a **Agentes IA**
2. Buscar la tarjeta **"Google Gemini"**
3. Hacer clic en **"Configurar"**
4. Ingresar:
   - **API Key de Gemini** (obtenida en `aistudio.google.com` → "Get API Key")
   - **Modelo** (recomendado: `gemini-2.0-flash`)
5. Hacer clic en **"Guardar"**
6. Hacer clic en **"Probar conexión"** — debe aparecer "✅ Conectado"

#### Configurar Cloudinary (almacenamiento de imágenes)
1. En **Agentes IA**, buscar la tarjeta **"Cloudinary"**
2. Hacer clic en **"Configurar"**
3. Ingresar los 3 datos de tu cuenta Cloudinary (en `cloudinary.com/console`):
   - **Cloud Name** (ej: `dxyz12345`)
   - **API Key** (número largo)
   - **API Secret**
4. Hacer clic en **"Guardar"** → **"Probar conexión"**

#### Configurar Meta (Facebook + Instagram)

> **Prerrequisito:** Se necesita una App en Meta for Developers y vincular la Página de Facebook + cuenta de Instagram Business.

1. En **Agentes IA**, desplazarse a la sección **"Redes Sociales"**
2. Buscar la tarjeta **"Meta (Facebook + Instagram)"**
3. Hacer clic en **"Configurar"**
4. Completar los 5 campos (todos obtenidos en `developers.facebook.com`):
   - **App ID** — ID de tu aplicación Meta
   - **App Secret** — Secreto de tu aplicación Meta
   - **Page Access Token** — Token de acceso de larga duración (~60 días) de tu Página de Facebook
   - **Page ID** — ID numérico de tu Página de Facebook
   - **Instagram Business Account ID** — ID de tu cuenta de Instagram Business vinculada a la Página
5. Hacer clic en **"Guardar"**
6. Hacer clic en **"Probar conexión"** — debe mostrar el nombre de tu Página y tu usuario de Instagram

> **Importante:** El Page Access Token expira cada ~60 días. El sistema muestra la fecha de expiración. Hay que renovarlo antes de que venza.

---

### 2.3 Módulo de Automatizaciones

Módulo ubicado en: **Menú lateral → Automatizaciones**

Muestra el estado de los 4 flujos automáticos del sistema:

| Flujo | Cuándo se dispara | Estado esperado |
|-------|-------------------|----------------|
| Email bienvenida cliente | Al crear un cliente nuevo en CRM | ✅ Activo (si n8n está configurado) |
| Notificación OT completada | Cuando una OT cambia a COMPLETADA | ✅ Activo (si n8n está configurado) |
| Contenido automático desde OT | Cuando una OT se completa | ✅ Activo (siempre) |
| Publicación en redes | Manual — al hacer clic en "Publicar" | ✅ Activo (si Meta está configurado) |

---

### 2.4 Reportes

Módulo ubicado en: **Menú lateral → Reportes**

El ADMIN y GERENTE pueden ver todos los reportes del sistema.

#### Ver reporte de ingresos
1. Ir a **Reportes**
2. Seleccionar el **período** (última semana, mes, trimestre o rango personalizado)
3. El sistema muestra:
   - Total de ingresos del período (cotizaciones aprobadas)
   - Total de margen bruto
   - Gráfico de ingresos por mes
   - Top 5 clientes por facturación

#### Ver reporte de Órdenes de Trabajo
1. En la misma pantalla de Reportes
2. Ver la sección **"Órdenes de Trabajo"**:
   - OTs totales, completadas, en proceso, canceladas
   - Tiempo promedio de resolución
   - OTs por técnico

#### Exportar a Excel
1. En cualquier sección de Reportes
2. Hacer clic en el botón **"Exportar Excel"** (esquina superior derecha)
3. Se descarga automáticamente un archivo `.xlsx` con los datos del período seleccionado
4. El archivo contiene varias hojas: Resumen, Ingresos, OTs, Clientes

---

## PARTE 3: GUÍA DEL GERENTE (GERENTE)

El GERENTE tiene acceso a todo excepto la gestión de cuentas de usuario (no puede ver ni crear personal).

### 3.1 Módulo CRM — Gestión de Clientes

Módulo ubicado en: **Menú lateral → Clientes**

#### Ver todos los clientes
1. Ir a **Clientes** en el menú
2. Se muestra una tabla con todos los clientes activos
3. Se puede buscar por **nombre, RUC o email** usando el campo de búsqueda
4. Se puede filtrar por tipo: **Empresa** o **Persona Natural**

#### Registrar un cliente nuevo
1. Hacer clic en **"+ Nuevo cliente"**
2. Completar el formulario:

**Para EMPRESA:**
- Tipo de cliente: Empresa
- Razón social (obligatorio)
- RUC (obligatorio, 11 dígitos, único en el sistema)
- Contacto principal (nombre del representante)
- Teléfono (obligatorio)
- Email (opcional — si se ingresa, recibirá emails automáticos)
- Dirección (opcional)
- Notas internas (opcional)

**Para PERSONA NATURAL:**
- Tipo de cliente: Persona Natural
- Nombre completo (obligatorio)
- Teléfono (obligatorio)
- Email (opcional)
- Dirección (opcional)

3. Hacer clic en **"Guardar cliente"**
4. Si se configuró n8n, el cliente recibirá automáticamente un email de bienvenida

#### Editar datos de un cliente
1. Hacer clic en el nombre del cliente en la tabla
2. Se abre el panel de detalle del cliente
3. Hacer clic en **"Editar"**
4. Modificar los campos necesarios
5. Hacer clic en **"Guardar cambios"**

#### Ver historial de un cliente
Al hacer clic en un cliente, el panel muestra:
- Datos del cliente
- Lista de sus cotizaciones (con estados)
- Lista de sus Órdenes de Trabajo
- Lista de sus equipos registrados

#### Desactivar un cliente
> Se usa cuando un cliente ya no opera. Sus datos históricos se conservan.
1. Abrir el detalle del cliente
2. Hacer clic en **"Desactivar cliente"**
3. El cliente desaparece del listado principal (puede recuperarse con el filtro "Inactivos")

---

### 3.2 Módulo de Cotizaciones

Módulo ubicado en: **Menú lateral → Cotizaciones**

#### Crear una cotización nueva
1. Ir a **Cotizaciones**
2. Hacer clic en **"+ Nueva cotización"**
3. Completar el formulario:
   - **Cliente:** Buscar y seleccionar el cliente (debe estar registrado en CRM)
   - **Descripción:** Resumen del trabajo a cotizar
   - **Moneda:** PEN (Soles) o USD (Dólares)
   - **Válida hasta:** Fecha de vencimiento de la oferta
   - **Ítems:** Agregar líneas de detalle:
     - Concepto (descripción del servicio/producto)
     - Cantidad
     - Precio unitario
     - El sistema calcula subtotal automáticamente
   - **Notas:** Observaciones para el cliente (aparecen en el DOCX)
4. El sistema calcula automáticamente:
   - Subtotal (suma de ítems)
   - IGV (18% del subtotal)
   - Total (subtotal + IGV)
5. Hacer clic en **"Crear cotización"**
6. Se genera automáticamente el número `COT-2026-001` (correlativo único)

#### Transiciones de estado de una cotización

```
BORRADOR → ENVIADA → APROBADA → CONVERTIDA_OT
                  ↘ RECHAZADA
         ↓
       VENCIDA (automático si pasa la fecha sin respuesta)
```

Para avanzar el estado:
1. Abrir la cotización desde la tabla
2. Usar los botones de acción según el estado actual:
   - En BORRADOR: **"Enviar cotización"** → cambia a ENVIADA
   - En ENVIADA: **"Marcar como aprobada"** o **"Rechazar"**
   - En APROBADA: **"Convertir en Orden de Trabajo"** → crea automáticamente la OT

> **Restricción:** No se puede saltar estados. Una cotización no puede pasar de BORRADOR a APROBADA sin pasar por ENVIADA.

#### Descargar cotización en Word (DOCX)
1. Abrir cualquier cotización (en cualquier estado)
2. Hacer clic en **"Descargar DOCX"**
3. Se descarga un archivo Word editable con el formato oficial de HIDROFLUID
4. El DOCX contiene: logo, datos de la empresa, datos del cliente, tabla de ítems, totales, notas

#### Enviar cotización al cliente por email
1. Abrir la cotización
2. Hacer clic en **"Enviar por email"**
3. Se envía automáticamente al email del cliente (si tiene email registrado)
4. El email incluye la cotización en PDF adjunto

> **Nota:** El botón de email aparece en color gris (deshabilitado) si el cliente no tiene email registrado. Ir a Clientes → editar el cliente → agregar email.

#### Ver/filtrar cotizaciones
- Filtrar por estado: BORRADOR, ENVIADA, APROBADA, RECHAZADA, VENCIDA, CONVERTIDA_OT
- Filtrar por cliente
- Filtrar por fecha
- Buscar por número de cotización (ej: COT-2026-001)

---

### 3.3 Banco de Contenido Marketing

Módulo ubicado en: **Menú lateral → Banco de Contenido**

Este es el módulo de marketing del sistema. Permite gestionar el contenido generado automáticamente por la IA a partir de las Órdenes de Trabajo completadas, y publicarlo en Facebook e Instagram.

#### 3.3.1 Pestañas del Banco de Contenido

El módulo tiene 3 pestañas:
1. **PUBLICACIONES** — Contenido en flujo (BORRADOR, APROBADO, PUBLICADO)
2. **IMÁGENES** — Banco de imágenes generadas o subidas
3. **GENERAR** — Crear contenido manualmente (sin necesidad de OT)

#### 3.3.2 Pestaña PUBLICACIONES

Muestra el contenido en distintas columnas o con filtros por estado:

**Ver publicaciones por estado:**
- **BORRADOR:** Contenido creado automáticamente por la IA al completarse una OT, o creado manualmente. Aún no revisado.
- **APROBADO:** El gerente revisó y aprobó el contenido. Listo para publicar.
- **PUBLICADO:** Ya fue publicado en Facebook y/o Instagram.

**Ver detalle de una publicación:**
1. Hacer clic en cualquier tarjeta de contenido
2. Se abre el modal de detalle con:
   - Imagen generada por la IA
   - Caption (texto para redes)
   - Hashtags sugeridos
   - Plataformas seleccionadas (Facebook, Instagram)
   - Estado actual
   - Si está PUBLICADO: link al post real en la red social

**Aprobar una publicación:**
1. Abrir el detalle de un BORRADOR
2. Revisar el contenido (imagen + caption + hashtags)
3. Si todo está bien: hacer clic en **"Aprobar"**
4. El contenido pasa a estado APROBADO y queda listo para publicar

**Rechazar una publicación:**
1. Abrir el detalle de un BORRADOR
2. Si el contenido no sirve: hacer clic en **"Rechazar"**
3. **El contenido se elimina permanentemente** del sistema (no queda en estado "rechazado")
4. También se elimina de Facebook/Instagram si ya estaba publicado

> **Atención:** Rechazar es una acción irreversible. El contenido desaparece completamente.

**Publicar en redes sociales:**
1. Abrir el detalle de un contenido APROBADO
2. Hacer clic en **"Publicar en redes"**
3. El sistema publica automáticamente en las plataformas seleccionadas (Facebook y/o Instagram)
4. **Este proceso puede tardar 20-30 segundos** (especialmente Instagram que tiene un proceso de 2 pasos)
5. Si todo sale bien: el estado cambia a PUBLICADO y aparecen los links al post real
6. Si una plataforma falla pero la otra no: el post se marca como exitoso en la que funcionó
7. Si todas las plataformas fallan: el contenido queda en APROBADO (se puede intentar de nuevo)

**Eliminar una publicación permanentemente:**
1. Abrir el detalle de cualquier publicación (en cualquier estado)
2. Hacer clic en el botón **"Eliminar"** (ícono de papelera)
3. El sistema pide confirmación: "¿Estás seguro? Esta acción no se puede deshacer."
4. Si el contenido ya estaba publicado en Meta: se elimina también el post de Facebook/Instagram
5. El registro se borra permanentemente de la base de datos

**Editar el caption antes de aprobar:**
1. Abrir el detalle de un BORRADOR
2. Hacer clic en **"Editar"**
3. Modificar el texto del caption o los hashtags
4. Hacer clic en **"Guardar"**
5. Luego hacer clic en **"Aprobar"**

#### 3.3.3 Generar contenido manualmente (pestaña GENERAR)

Si se quiere crear contenido de marketing sin que provenga de una OT:

1. Ir a la pestaña **"GENERAR"**
2. Completar el formulario:
   - **Tipo de servicio** (ej: "Mantenimiento de hidrolavadora Karcher", "Reparación de motor eléctrico")
   - **Detalles adicionales** (opcional): detalles específicos que quieres que aparezcan
   - **Plataformas**: seleccionar FACEBOOK y/o INSTAGRAM
   - **Tono**: Profesional, Cercano, Técnico (afecta el estilo del texto)
   - **Modo de imagen**:
     - **Trabajo** (predeterminado): foto documental y realista del servicio
     - **Publicidad**: imagen comercial limpia y profesional para anuncios
   - **Formato**:
     - **Simple** (predeterminado): solo la imagen IA
     - **Flyer**: imagen IA combinada con plantilla con el logo y colores de la empresa
3. Hacer clic en **"Generar con IA"**
4. El sistema genera en ~10-30 segundos:
   - Un caption profesional con la información del servicio
   - Hashtags relevantes (hasta 25)
   - Una imagen generada por IA (Pollinations.ai → Gemini → Unsplash → SVG si todo falla)
5. Revisar el resultado, editar si es necesario
6. Hacer clic en **"Guardar como borrador"**
7. El contenido aparece en la pestaña PUBLICACIONES en estado BORRADOR

#### 3.3.4 Generar contenido desde una OT existente (modal rápido)

1. Ir a **Órdenes de Trabajo**
2. Buscar la OT completada
3. Hacer clic en el botón **"Generar IA"** dentro del detalle de la OT
4. El sistema genera automáticamente:
   - Caption usando la foto real de la OT (DESPUÉS del trabajo) + datos del servicio
   - Hashtags relevantes al tipo de servicio
5. Se crea un BORRADOR en el Banco de Contenido listo para revisar

---

## PARTE 4: GUÍA DEL TÉCNICO (TECNICO)

El técnico solo tiene acceso a las Órdenes de Trabajo. Solo puede ver y trabajar en las OTs que le están asignadas.

### 4.1 Ver mis Órdenes de Trabajo

1. Al iniciar sesión, el técnico ve directamente sus órdenes de trabajo asignadas
2. También puede ir a **Menú lateral → Órdenes de Trabajo**
3. La vista muestra SOLO las OTs asignadas a ese técnico (el sistema filtra automáticamente)
4. Se puede filtrar por estado: PENDIENTE, EN PROCESO, COMPLETADA, CANCELADA

### 4.2 Ver el detalle de una OT

1. Hacer clic en cualquier OT de la lista
2. Se abre el panel de detalle con:
   - Número de OT (ej: OT-2026-001)
   - Datos del cliente y equipo
   - Problema reportado (descripción de lo que necesita el cliente)
   - Estado actual
   - Fecha de inicio
   - Técnicos de apoyo (si los hay)
   - Fotos de evidencia ya subidas
   - Diagnóstico y trabajo realizado (si ya se completaron)

### 4.3 Iniciar trabajo en una OT (cambiar a EN PROCESO)

1. Abrir el detalle de una OT en estado PENDIENTE
2. Hacer clic en **"Iniciar trabajo"** o **"Cambiar a En Proceso"**
3. El estado cambia a **EN PROCESO**
4. La fecha de inicio queda registrada automáticamente

### 4.4 Subir fotos de evidencia

Esta es una de las funciones más importantes — las fotos que sube el técnico son las que usa la IA para generar el contenido de marketing.

1. Abrir el detalle de la OT
2. En la sección de fotos, hacer clic en **"Subir foto"**
3. Seleccionar el **tipo de foto**:
   - **ANTES**: Estado del equipo antes de la intervención
   - **DURANTE**: El técnico trabajando / proceso de reparación
   - **DESPUÉS**: Estado del equipo una vez reparado (la más importante para marketing)
   - **EVIDENCIA GENERAL**: Otras fotos relevantes del servicio
4. Seleccionar la foto desde el dispositivo (se acepta JPG, PNG, WEBP — máximo 10 MB)
5. Hacer clic en **"Subir"**
6. La foto se guarda en Cloudinary y aparece en la galería de la OT

> **Buena práctica:** Siempre subir al menos una foto DESPUÉS con buena iluminación — el sistema la usará para generar el contenido de marketing automáticamente.

### 4.5 Completar el diagnóstico y trabajo realizado

1. Abrir el detalle de la OT en estado EN PROCESO
2. Completar los campos de texto:
   - **Diagnóstico:** Descripción técnica del problema encontrado
   - **Trabajo realizado:** Descripción detallada de lo que se hizo
   - **Observaciones:** Notas adicionales o recomendaciones para el cliente
3. Hacer clic en **"Guardar"** (se puede guardar múltiples veces sin cerrar la OT)

### 4.6 Completar una OT (marcar como terminada)

Una vez que el trabajo está finalizado y se han subido las fotos:

1. Abrir el detalle de la OT
2. Verificar que estén completados:
   - Diagnóstico
   - Trabajo realizado
   - Al menos una foto DESPUÉS
3. Hacer clic en **"Completar OT"** o **"Marcar como completada"**
4. El sistema cambia el estado a **COMPLETADA** y registra la fecha/hora automáticamente
5. **Lo que ocurre automáticamente al completar:**
   - Se envía un email de notificación al cliente (si n8n está configurado)
   - Se crea automáticamente un borrador de contenido de marketing en el Banco de Contenido
   - El Gerente/Admin podrá revisar y publicar ese contenido en redes

> **Atención:** Una OT completada es un estado TERMINAL. No se puede volver a EN PROCESO ni PENDIENTE. Si hay un error, el ADMIN o GERENTE debe intervenir.

### 4.7 Lo que el técnico NO puede hacer

Las siguientes acciones están bloqueadas para el rol TECNICO:

| Acción bloqueada | Quién puede hacerlo |
|-----------------|-------------------|
| Cancelar una OT | ADMIN o GERENTE |
| Reasignar una OT a otro técnico | ADMIN o GERENTE |
| Fijar el costo ejecutado de la OT | ADMIN o GERENTE |
| Ver OTs de otros técnicos | Solo el técnico dueño de la OT |
| Acceder a Clientes, Cotizaciones, Reportes | ADMIN o GERENTE |
| Gestionar usuarios o credenciales | Solo ADMIN |

---

## PARTE 5: MÓDULO DE ÓRDENES DE TRABAJO (ADMIN Y GERENTE)

El ADMIN y GERENTE tienen acceso completo a TODAS las Órdenes de Trabajo, no solo las propias.

### 5.1 Ver todas las OTs

1. Ir a **Órdenes de Trabajo** en el menú
2. La vista muestra TODAS las OTs del sistema
3. Se puede ver en dos modos:
   - **Vista lista:** Tabla con filtros
   - **Vista kanban:** Columnas por estado (útil para seguimiento visual)

### 5.2 Crear una OT directamente (sin cotización)

> Normalmente las OTs se crean desde una cotización aprobada. Pero ADMIN/GERENTE pueden crearlas directamente en casos de urgencia.

1. Hacer clic en **"+ Nueva OT"**
2. Completar:
   - **Cliente:** Buscar y seleccionar (obligatorio)
   - **Técnico asignado:** Seleccionar el técnico responsable
   - **Técnicos de apoyo:** Opcional — nombres de técnicos adicionales (campo de texto libre)
   - **Prioridad:** BAJA, MEDIA, ALTA, URGENTE
   - **Problema reportado:** Descripción del problema del cliente
   - **Equipo:** Seleccionar el equipo del cliente (si está registrado)
   - **Dirección del servicio:** Dónde se realizará el trabajo (campo de texto)
3. Hacer clic en **"Crear OT"**
4. Se genera automáticamente el número `OT-2026-001`

### 5.3 Cambiar estado de una OT

ADMIN/GERENTE pueden manejar todos los estados:
- PENDIENTE → EN PROCESO → COMPLETADA
- Cualquier estado → CANCELADA (acción irreversible, requiere confirmación)

Para cancelar:
1. Abrir el detalle de la OT
2. Hacer clic en **"Cancelar OT"**
3. Confirmar la acción (se pide confirmación porque no se puede deshacer)

### 5.4 Asignar costo ejecutado

El costo real del trabajo puede diferir del costo cotizado. Para registrarlo:
1. Abrir el detalle de la OT (debe estar en EN PROCESO o COMPLETADA)
2. En el campo **"Costo ejecutado"**: ingresar el monto real gastado (en la moneda de la cotización)
3. Hacer clic en **"Guardar"**
4. Este valor aparece en los reportes de margen y rentabilidad del Dashboard

### 5.5 Reasignar una OT a otro técnico

1. Abrir el detalle de la OT
2. En el campo **"Técnico asignado"**: seleccionar el nuevo técnico
3. Hacer clic en **"Guardar"**

---

## PARTE 6: FLUJOS COMPLETOS DE TRABAJO

### Flujo 1: Cliente nuevo → Cotización → OT → Publicación en redes

Este es el flujo principal del sistema, de extremo a extremo:

```
GERENTE registra cliente nuevo
    ↓
GERENTE crea cotización → la envía al cliente → el cliente la aprueba
    ↓
GERENTE convierte la cotización en Orden de Trabajo
    ↓
TÉCNICO recibe la OT en su panel
    ↓
TÉCNICO cambia a EN PROCESO → trabaja → sube fotos ANTES/DURANTE/DESPUÉS
    ↓
TÉCNICO completa la OT
    ↓ (automático)
Sistema envía email de notificación al cliente
Sistema crea BORRADOR de marketing con la foto del técnico
    ↓
GERENTE revisa el borrador en Banco de Contenido
    ↓ (decide)
Aprueba → Publica en Facebook e Instagram
    ↑ (si rechaza)
El borrador se elimina permanentemente
```

### Flujo 2: Marketing manual sin OT

Cuando se quiere publicar contenido de marketing sin que provenga de un trabajo:

```
GERENTE va a Banco de Contenido → pestaña GENERAR
    ↓
Describe el servicio y configura opciones (tono, modo, formato)
    ↓
La IA genera caption + imagen automáticamente
    ↓
Guarda como BORRADOR
    ↓
Edita si es necesario → Aprueba → Publica
```

### Flujo 3: Cotización urgente sin OT previa

```
Cliente llama reportando emergencia
    ↓
GERENTE va a Órdenes de Trabajo → crea OT directamente
    ↓
Asigna técnico con prioridad URGENTE
    ↓
TÉCNICO atiende → completa el ciclo normal
```

---

## PARTE 7: PREGUNTAS FRECUENTES

### ¿Qué pasa si la imagen de IA no es buena?

El sistema tiene 4 niveles de fallback automáticos. Si la imagen generada no convence:
1. Abrir el detalle del borrador en Banco de Contenido
2. Hacer clic en **"Regenerar imagen"**
3. El sistema genera una nueva imagen con un seed diferente (siempre diferente al anterior)
4. Repetir hasta obtener una imagen satisfactoria

### ¿Puedo editar el caption que generó la IA?

Sí. En cualquier BORRADOR:
1. Abrir el detalle
2. Hacer clic en **"Editar"**
3. Modificar el texto del caption libremente
4. Los hashtags también son editables
5. Guardar y luego Aprobar

### ¿Qué pasa si Instagram falla pero Facebook funciona?

El sistema usa `Promise.allSettled` — las plataformas son independientes. Si Facebook tiene éxito, el contenido pasa a PUBLICADO con el link de Facebook. El estado de Instagram mostrará "Error" con el mensaje real de Meta. Se puede intentar publicar de nuevo (solo reintentará las plataformas fallidas).

### ¿Cuántas publicaciones puedo hacer por día?

Pollinations.ai (imágenes IA) no tiene límites documentados. Meta Graph API permite hasta 25 posts por día por página (límite de Facebook). Para uso normal de HIDROFLUID (1-3 posts/día), no hay problema.

### ¿Qué pasa si el Page Access Token de Meta vence?

El token vence cada ~60 días. El sistema muestra la fecha de expiración en la tarjeta de Meta en Agentes IA. Cuando venza:
1. Ir a developers.facebook.com → generar nuevo Page Access Token de larga duración
2. Ir a Agentes IA → Meta → Configurar → actualizar el token
3. Hacer clic en "Probar conexión" para verificar

### ¿Puedo eliminar un post ya publicado en Facebook/Instagram desde el sistema?

Sí. En el detalle del contenido PUBLICADO:
1. Hacer clic en el ícono de papelera (Eliminar)
2. Confirmar la acción
3. El sistema elimina el post de Meta (Facebook e Instagram) y borra el registro del sistema

### ¿Qué pasa si elimino un cliente que tiene OTs activas?

El sistema usa "soft delete" — el cliente se desactiva (activo = false) pero no se borra físicamente. Sus OTs, cotizaciones e historial se conservan intactos. El cliente simplemente no aparece en los listados normales (se puede recuperar con el filtro de inactivos).

### ¿Cuántos usuarios puedo crear?

No hay límite técnico. Se pueden crear tantos usuarios ADMIN, GERENTE y TECNICO como se necesite. Solo hay una restricción: no se puede eliminar ni desactivar `admin@hidrofluid.com`.

### ¿Cómo cambio mi propia contraseña?

1. Hacer clic en el avatar/nombre de usuario en la esquina superior derecha
2. Seleccionar **"Mi perfil"** o **"Cambiar contraseña"**
3. Ingresar la contraseña actual y la nueva
4. Hacer clic en **"Actualizar"**

### ¿Puedo usar el sistema desde el celular?

Sí, el diseño es responsive. Sin embargo, para subir fotos de OT se recomienda usar el celular del técnico directamente — se puede abrir el sistema en el navegador del celular, ir a la OT y subir las fotos recién tomadas.

### ¿Dónde se guardan las fotos?

Todas las fotos se guardan en **Cloudinary**, un servicio de almacenamiento en la nube. Las fotos son accesibles desde cualquier dispositivo mientras haya conexión a internet. Las URLs de Cloudinary son permanentes.

---

## PARTE 8: ACCESOS RÁPIDOS POR TAREA

| Tarea | Menú | Rol |
|-------|------|-----|
| Crear cliente nuevo | Clientes → + Nuevo cliente | ADMIN, GERENTE |
| Ver cliente y su historial | Clientes → clic en cliente | ADMIN, GERENTE |
| Crear cotización | Cotizaciones → + Nueva cotización | ADMIN, GERENTE |
| Descargar cotización DOCX | Cotizaciones → abrir → Descargar DOCX | ADMIN, GERENTE |
| Convertir cotización en OT | Cotizaciones → aprobar → Convertir en OT | ADMIN, GERENTE |
| Ver todas las OTs | Órdenes de Trabajo → lista o kanban | ADMIN, GERENTE |
| Ver MIS OTs | Órdenes de Trabajo (automático para TECNICO) | TECNICO |
| Subir foto a una OT | OT → detalle → Subir foto | Todos (solo su propia OT) |
| Completar una OT | OT → detalle → Completar | Todos (solo su propia OT) |
| Revisar borradores de marketing | Banco de Contenido → PUBLICACIONES | ADMIN, GERENTE |
| Aprobar contenido | Banco → BORRADOR → Aprobar | ADMIN, GERENTE |
| Publicar en Facebook/Instagram | Banco → APROBADO → Publicar | ADMIN, GERENTE |
| Crear contenido de marketing | Banco de Contenido → GENERAR | ADMIN, GERENTE |
| Ver KPIs y métricas | Dashboard | ADMIN, GERENTE |
| Exportar reporte Excel | Reportes → Exportar Excel | ADMIN, GERENTE |
| Crear usuario nuevo | Personal → + Nuevo usuario | Solo ADMIN |
| Configurar credenciales IA | Agentes IA → Configurar | ADMIN, GERENTE |
| Cambiar mi contraseña | Avatar superior derecho → Cambiar contraseña | Todos |

---

*Hidrofluid Service AI — Guía del Programa v1.0 — Julio 2026*  
*Para soporte técnico: Santiago Agustín Salas Perez / Gerardo David Perez Antonio*
