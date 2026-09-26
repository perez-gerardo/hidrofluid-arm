# GUÍA DEL PROGRAMA — HIDROFLUID SERVICE AI
> Manual de Usuario y Técnico — Versión 2.0  
> Sistema de Gestión Empresarial con Inteligencia Artificial  
> TECSUP Lima 2026 — Proyecto de Tesis

---

## TABLA DE CONTENIDOS

1. [Acceso al Sistema](#1-acceso-al-sistema)
2. [Panel Principal (Dashboard)](#2-panel-principal-dashboard)
3. [Gestión de Clientes (CRM)](#3-gestión-de-clientes-crm)
4. [Cotizaciones](#4-cotizaciones)
5. [Órdenes de Trabajo](#5-órdenes-de-trabajo)
6. [Banco de Contenido de Marketing](#6-banco-de-contenido-de-marketing)
7. [Generador IA Libre](#7-generador-ia-libre)
8. [Publicación en Redes Sociales (Meta)](#8-publicación-en-redes-sociales-meta)
9. [Reportes y Exportación Excel](#9-reportes-y-exportación-excel)
10. [Gestión de Personal (Staff)](#10-gestión-de-personal-staff)
11. [Automatizaciones (n8n)](#11-automatizaciones-n8n)
12. [Configuración de Agentes IA](#12-configuración-de-agentes-ia)
13. [Flujo Completo de Negocio (paso a paso)](#13-flujo-completo-de-negocio-paso-a-paso)
14. [Roles y Permisos](#14-roles-y-permisos)
15. [Preguntas Frecuentes](#15-preguntas-frecuentes)

---

## 1. ACCESO AL SISTEMA

### 1.1 Requisitos para el usuario

No se necesita instalar ningún programa. Solo necesitas:
- Un navegador web moderno (Chrome, Firefox, Edge, Safari)
- Conexión a internet (o conexión a la red local si el servidor está en la empresa)
- Credenciales (email + contraseña) entregadas por el administrador

### 1.2 Pantalla de login

**URL de acceso:** `http://localhost:3000` (desarrollo) o `https://hidrofluid.vercel.app` (producción)

**Pasos para ingresar:**
1. Abrir el navegador e ir a la URL del sistema
2. En el campo **Correo electrónico**, escribir el email de trabajo asignado (ej: `gerente@hidrofluid.com`)
3. En el campo **Contraseña**, escribir la contraseña segura
4. Hacer clic en el botón **Ingresar al sistema**
5. Si los datos son correctos, el sistema redirige automáticamente al Dashboard
6. Si hay error, aparece un mensaje en rojo indicando el problema

**Notas de seguridad:**
- Después de 5 intentos fallidos consecutivos, el sistema bloquea el acceso por 60 segundos
- La sesión dura 7 días — no necesitas iniciar sesión todos los días
- Para salir, hacer clic en el ícono de usuario (arriba a la derecha) → **Cerrar sesión**

### 1.3 Cambiar contraseña

1. Hacer clic en el ícono de usuario (Header, arriba a la derecha)
2. Ir a **Mi Perfil**
3. En la sección **Cambiar contraseña**, ingresar:
   - Contraseña actual
   - Nueva contraseña (mínimo 6 caracteres)
   - Confirmar nueva contraseña
4. Hacer clic en **Guardar cambios**

---

## 2. PANEL PRINCIPAL (DASHBOARD)

### 2.1 Qué muestra el Dashboard

El Dashboard es la primera pantalla que ves al ingresar. Muestra un resumen en tiempo real del estado del negocio.

**KPIs principales (4 tarjetas superiores):**
| Indicador | Qué mide |
|-----------|----------|
| **Órdenes del día** | Cuántas OTs están activas hoy (PENDIENTE + EN_PROCESO) |
| **Ingresos mensuales** | Total en soles de OTs COMPLETADAS este mes |
| **Clientes activos** | Total de clientes activos en el sistema |
| **Servicios pendientes** | OTs en estado PENDIENTE esperando ser iniciadas |

**KPIs financieros (3 tarjetas secundarias):**
| Indicador | Qué mide |
|-----------|----------|
| **Margen de ganancia (mes)** | Total cotizado − inversión en trabajos completados |
| **Inversión en trabajos (mes)** | Suma de costos ejecutados en OTs completadas este mes |
| **Días promedio de cierre** | Promedio de días entre `fechaInicio` y `fechaFin` de OTs completadas |

**Gráficos:**
- **Rendimiento de Ingresos** — Gráfico de área mostrando ingresos por día en los últimos 7 o 30 días
- **Servicios por Día** — Gráfico de barras con cantidad de servicios ejecutados por día

### 2.2 Cambiar rango temporal

En el gráfico de Ingresos, el menú desplegable (arriba a la derecha del gráfico) permite elegir:
- **Últimos 7 días** — vista semanal de rendimiento
- **Último mes** — vista mensual de tendencia

### 2.3 Frecuencia de actualización

- Los KPIs del dashboard se almacenan en **caché Redis por 20 segundos**
- Refrescar la página dentro de esos 20 segundos devuelve datos cacheados (respuesta instantánea)
- Pasados 20 segundos, los datos se recalculan consultando la base de datos

---

## 3. GESTIÓN DE CLIENTES (CRM)

### 3.1 Ver lista de clientes

1. En el menú lateral, hacer clic en **Clientes**
2. Se muestra la lista de todos los clientes activos
3. Controles disponibles:
   - **Buscador** — filtrar por nombre, RUC o empresa en tiempo real
   - **Activos / Todos** — cambiar entre ver solo activos o incluir inactivos
4. Cada fila muestra: nombre, tipo, RUC (si aplica), teléfono, email, estado

### 3.2 Agregar un nuevo cliente

1. Hacer clic en el botón **+ Nuevo Cliente** (azul, arriba a la derecha)
2. Aparece el panel de registro con los campos:
   - **Tipo de cliente** ← Seleccionar: Empresa o Persona Natural
   - **Nombre / Razón social** ← Nombre completo o razón social de la empresa
   - **RUC** ← Solo para EMPRESA — 11 dígitos (opcional pero recomendado)
   - **Persona de contacto** ← Nombre del representante o encargado
   - **Teléfono** ← Obligatorio — número de contacto principal
   - **Email** ← Para recibir cotizaciones (opcional)
   - **Dirección** ← Dirección completa (opcional)
   - **Notas internas** ← Comentarios que solo ve el equipo interno (no el cliente)
3. Hacer clic en **Guardar cliente**
4. El sistema guarda y envía automáticamente un **email de bienvenida** (si n8n está configurado)
5. El cliente aparece inmediatamente en la lista

**¿Qué pasa si el RUC ya existe?** El sistema muestra un error indicando que ya existe un cliente con ese RUC. Se debe verificar si no fue registrado antes con otro nombre.

### 3.3 Ver detalle de un cliente

1. Hacer clic en el nombre del cliente en la lista
2. Se abre el panel de detalle con:
   - **Información general** — todos los datos registrados
   - **Equipos** — listado de maquinaria o equipos del cliente en el sistema
   - **Historial de cotizaciones** — todas las cotizaciones con sus estados
   - **Historial de OTs** — todas las órdenes de trabajo del cliente

### 3.4 Editar datos de un cliente

1. En el panel de detalle, hacer clic en el ícono de edición (lápiz)
2. Modificar los campos que necesitas cambiar
3. Hacer clic en **Guardar cambios**

### 3.5 Desactivar un cliente

Los clientes no se borran — se desactivan para preservar el historial.

1. En la lista de clientes, hacer clic en los tres puntos (**⋮**) de la fila del cliente
2. Seleccionar **Desactivar**
3. Confirmar la acción
4. El cliente desaparece de la vista de activos pero sigue existiendo en "Todos"
5. Para reactivarlo: cambiar el filtro a "Todos", buscar el cliente, y usar **Reactivar**

### 3.6 Crear cotización directamente desde el cliente

En el panel de detalle del cliente, hacer clic en **+ Nueva cotización** — esto abre el formulario de cotización con el cliente ya seleccionado.

---

## 4. COTIZACIONES

### 4.1 Estados de una cotización

```
BORRADOR → ENVIADA → APROBADA → CONVERTIDA_OT
                   ↘ RECHAZADA
         ↘ VENCIDA (si supera la fecha validaHasta sin respuesta)
```

| Estado | Color | Significado |
|--------|-------|-------------|
| **BORRADOR** | Gris | En preparación — el cliente no la ha visto |
| **ENVIADA** | Amarillo | Enviada al cliente — esperando respuesta |
| **APROBADA** | Verde | Cliente aceptó — lista para convertir en OT |
| **CONVERTIDA_OT** | Azul | Ya se creó la Orden de Trabajo |
| **RECHAZADA** | Rojo | Cliente rechazó — puede eliminarse |
| **VENCIDA** | Naranja | Pasó la fecha de validez sin respuesta |

### 4.2 Crear una cotización

1. Ir a **Cotizaciones** → **+ Nueva Cotización**
2. Seleccionar el **cliente** del desplegable (buscar por nombre o empresa)
3. Completar los datos:
   - **Descripción** — breve descripción del trabajo a cotizar
   - **Válida hasta** — fecha límite de validez (ej: 30 días después de hoy)
   - **Moneda** — PEN (Soles) o USD (Dólares)
   - **Método de pago** — tarjeta, efectivo, Yape, Plin o transferencia
   - **Notas** — comentarios especiales para el cliente (aparecen en el documento)
4. **Agregar ítems:** Hacer clic en **+ Ítem** para cada línea de servicio:
   - Concepto (ej: "Diagnóstico de motor eléctrico")
   - Cantidad (ej: 1)
   - Precio unitario en la moneda seleccionada
   - El subtotal se calcula automáticamente
5. **IGV:** Se aplica automáticamente el 18% **solo si el método de pago es tarjeta**
6. El **total final** se calcula en tiempo real al ingresar los ítems
7. Hacer clic en **Guardar cotización**
8. Se genera el número correlativo: `COT-2026-001`

### 4.3 Enviar cotización al cliente por email

1. En la lista de cotizaciones, hacer clic en la cotización (estado BORRADOR)
2. Hacer clic en el botón **Enviar al cliente**
3. El sistema:
   - Cambia el estado a **ENVIADA**
   - Genera el documento Word (.docx) con todos los datos y ítems
   - Convierte a PDF en memoria
   - Envía el email vía Brevo con el PDF adjunto al email del cliente
4. El cliente recibe un email profesional con el asunto: `Cotización COT-2026-001 — Hidrofluid Service S.A.C.`

### 4.4 Ver y descargar el PDF de una cotización

1. Abrir la cotización
2. Hacer clic en el botón **Descargar PDF** o **Ver documento**
3. El documento incluye:
   - Logo y datos de Hidrofluid
   - Número de cotización y fecha
   - Datos del cliente
   - Tabla de ítems con subtotales
   - IGV (si aplica)
   - Total final en la moneda seleccionada
   - Notas especiales
   - Fecha de validez

### 4.5 Aprobar una cotización y crear la OT

1. Hacer clic en la cotización (estado ENVIADA o BORRADOR)
2. Hacer clic en **Aprobar**
3. Completar el modal de aprobación:
   - Seleccionar el **técnico responsable** de la OT
   - Definir la **fecha de inicio** del servicio
   - Seleccionar el **equipo del cliente** (opcional, si está registrado en el sistema)
   - Indicar la **prioridad** (BAJA, MEDIA, ALTA, URGENTE)
   - Completar el **problema reportado** por el cliente
4. Hacer clic en **Confirmar y crear Orden de Trabajo**
5. El sistema:
   - Cambia la cotización a **CONVERTIDA_OT**
   - Crea la Orden de Trabajo `OT-2026-001`
   - El técnico seleccionado ya puede verla en su panel

### 4.6 Rechazar una cotización

1. Hacer clic en la cotización
2. Hacer clic en **Rechazar**
3. Confirmar la acción
4. Estado cambia a **RECHAZADA** — puede eliminarse permanentemente si ya no se necesita

### 4.7 Filtros y búsqueda de cotizaciones

En la lista de cotizaciones, los controles de filtro permiten:
- **Por estado**: Todas / BORRADOR / ENVIADA / APROBADA / CONVERTIDA_OT / RECHAZADA / VENCIDAS
- **Por texto**: Buscar por número, nombre de cliente o descripción
- **KPIs visibles**: Contador de cotizaciones por estado (tarjetas de color al tope)

---

## 5. ÓRDENES DE TRABAJO

### 5.1 Estados de una OT

```
PENDIENTE → EN_PROCESO → COMPLETADA (estado terminal)
          ↘ CANCELADA (estado terminal — solo ADMIN/GERENTE)
```

| Estado | Color | Significado |
|--------|-------|-------------|
| **PENDIENTE** | Gris/Azul | OT creada — el técnico aún no ha iniciado |
| **EN_PROCESO** | Amarillo | El técnico está trabajando activamente |
| **COMPLETADA** | Verde | Trabajo finalizado — genera contenido de marketing |
| **CANCELADA** | Rojo | Trabajo cancelado — no puede reabrirse |

### 5.2 Vistas disponibles

La pantalla de OTs tiene dos vistas con el mismo contenido:
- **Vista Kanban** — columnas por estado, como un tablero Agile
- **Vista Lista** — filas con detalles completos

Cambiar entre ellas con los botones de vista (arriba a la derecha).

### 5.3 El técnico trabaja en la OT

**Solo el técnico asignado puede modificar la OT (seguridad RBAC).**

**PASO 1 — Iniciar la OT:**
1. El técnico va a **Órdenes de Trabajo**
2. Ve solo las OTs asignadas a él (filtro automático)
3. Hace clic en la OT PENDIENTE
4. Clic en **Iniciar trabajo** → estado cambia a **EN_PROCESO**

**PASO 2 — Subir fotos de evidencia:**
1. Dentro de la OT, sección **Imágenes**
2. Clic en **+ Subir foto** (desde el celular o computadora)
3. Seleccionar el tipo de foto:
   - **ANTES** — estado inicial del equipo (antes de tocarlo)
   - **DURANTE** — proceso de reparación en ejecución
   - **DESPUÉS** — equipo reparado y listo ← **Foto más importante para marketing**
   - **EVIDENCIA GENERAL** — cualquier otra foto relevante
4. Las fotos se suben directamente a **Cloudinary** (CDN global)
5. Máximo 10 MB por foto, formatos: JPG, PNG, WEBP

**PASO 3 — Completar el diagnóstico:**
1. Llenar el campo **Diagnóstico** — qué encontró el técnico al revisar
2. Llenar **Trabajo realizado** — descripción detallada de lo que se hizo
3. Llenar **Costo ejecutado** — costo real de materiales y labor
4. Agregar **Observaciones** y **Técnicos de apoyo** (si hubo colaboradores)

**PASO 4 — Completar la OT:**
1. Clic en **Completar orden de trabajo**
2. El sistema automáticamente:
   - Fija `fechaFin` (el técnico no puede modificarla)
   - Cambia el estado a **COMPLETADA**
   - Emite el evento `ot.completada` → n8n envía email al cliente
   - **Gemini AI analiza el trabajo y genera contenido de marketing automáticamente**

### 5.4 Cancelar una OT (solo ADMIN / GERENTE)

1. Abrir la OT
2. Clic en **Cancelar orden**
3. Confirmar la acción
4. Estado cambia a **CANCELADA** — es un estado terminal, no puede revertirse

### 5.5 Filtros en OTs

- **Por estado**: TODAS / PENDIENTE / EN_PROCESO / COMPLETADA / CANCELADA
- **Por técnico**: filtrar OTs de un técnico específico (solo GERENTE/ADMIN)
- **Vista Kanban**: la columna CANCELADA se oculta cuando el filtro es "TODAS" para reducir ruido visual

---

## 6. BANCO DE CONTENIDO DE MARKETING

### 6.1 Qué es el Banco de Contenido

El **Banco de Contenido** almacena todo el material generado por la IA listo para publicar en redes sociales. El contenido se origina de dos formas:
1. **Automático** — Gemini analiza la foto y datos de una OT completada
2. **Manual** — El gerente o admin genera contenido libre desde el Generador IA

### 6.2 Ver el banco de contenido

1. Ir a **Contenido** en el menú lateral
2. Se muestra la lista con filtros:
   - **Por estado**: Todos / BORRADOR / APROBADO / PUBLICADO
   - Cada tarjeta muestra: título, preview de texto, imagen, plataformas destino, estado

### 6.3 Flujo de aprobación

```
BORRADOR → (Gerente revisa) → APROBADO → (Gerente publica) → PUBLICADO
                           ↘ Rechazado → (eliminado de BD)
```

### 6.4 Revisar y editar un borrador

1. Hacer clic en la tarjeta de contenido (estado BORRADOR)
2. Se abre el panel de detalle:
   - **Título** — editable
   - **Caption** — texto del post, editable
   - **Hashtags** — lista de hasta 25 hashtags
   - **Imagen** — imagen generada por IA o foto de la OT
3. Si la imagen no es adecuada, hacer clic en **Regenerar imagen**
4. Si el texto necesita cambios, editar directamente
5. Seleccionar las **plataformas destino**: Facebook, Instagram, o ambas
6. Dos opciones:
   - **Aprobar** → pasa a estado APROBADO (listo para publicar cuando el gerente decida)
   - **Rechazar** → el contenido se elimina permanentemente de la base de datos

### 6.5 Eliminar contenido publicado

Si un post ya fue publicado en Meta y se quiere eliminar:
1. Abrir el contenido (estado PUBLICADO)
2. Clic en **Eliminar post**
3. El sistema llama a Meta Graph API para borrar el post en Facebook e Instagram
4. El registro se elimina del banco de contenido

---

## 7. GENERADOR IA LIBRE

### 7.1 Para qué sirve

El **Generador IA Libre** permite crear contenido de marketing para cualquier tema sin necesidad de tener una OT. Útil para:
- Publicar sobre servicios que no están en el sistema
- Crear contenido de temporada (Navidad, Día del padre, etc.)
- Publicitar promociones especiales
- Contenido educativo sobre los servicios de Hidrofluid

### 7.2 Crear contenido libre

1. Ir a **IA** en el menú lateral → **Generador Libre**
2. Completar el formulario:
   - **Descripción del contenido** — Describir qué se quiere publicar (ej: "Servicio de mantenimiento preventivo de motores eléctricos trifásicos en industrias de Lima")
   - **Plataformas** — Seleccionar Facebook y/o Instagram
3. Hacer clic en **Generar**
4. El sistema ejecuta en paralelo:
   - Gemini genera el caption y hashtags
   - La cascada de imágenes genera 3 variantes visuales
5. Resultado:
   - Caption profesional listo para copiar
   - 3 variantes de imagen para elegir
   - El usuario selecciona la imagen preferida
6. Hacer clic en **Guardar en banco** → el contenido queda en BORRADOR en el Banco de Contenido

### 7.3 Regenerar si el resultado no es satisfactorio

- Si el texto no convence: clic en **Regenerar caption**
- Si la imagen no convence: clic en **Regenerar imágenes**
- Cada regeneración llama a la IA nuevamente con el mismo prompt

---

## 8. PUBLICACIÓN EN REDES SOCIALES (META)

### 8.1 Configurar credenciales de Meta (primera vez)

**Solo ADMIN puede hacer esto.**

Antes de publicar, el administrador debe configurar la conexión con Facebook e Instagram:

1. Ir a **Configuración → Redes Sociales** (en el menú, sección de administración)
2. Completar los campos:
   - **App ID** — ID de la app en Meta for Developers
   - **App Secret** — Secreto de la app
   - **Page Access Token** — Token de acceso de la Página (expira ~60 días)
   - **Page ID** — ID numérico de la Página de Facebook
   - **Instagram Business Account ID** — ID de la cuenta Instagram Business
3. Hacer clic en **Probar conexión**
4. Si la conexión es exitosa, el estado cambia a **CONECTADO** ✅
5. Si falla, aparece el error real de Meta (ej: "token inválido" o "permiso insuficiente")

**¿Dónde obtener el Page Access Token?**
1. Ir a developers.facebook.com
2. Crear o seleccionar la app de Hidrofluid
3. Ir a Graph API Explorer
4. Seleccionar la app y la página de Hidrofluid
5. Generar el token con permisos: `pages_manage_posts`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`
6. Extender a token de larga duración (~60 días)

### 8.2 Publicar un contenido aprobado

1. Ir al **Banco de Contenido**
2. Abrir cualquier contenido en estado **APROBADO**
3. Verificar que el texto, imagen y plataformas destino sean correctos
4. Hacer clic en **Publicar ahora**
5. El sistema procesa en paralelo:
   - **Facebook** → sube la imagen → POST a Meta Graph API → obtiene postId
   - **Instagram** → crea container → poll hasta FINISHED → publica → obtiene permalink
   - Si uno falla y el otro tiene éxito, se registra el resultado de cada uno por separado
6. Resultado mostrado:
   - ✅ **Publicado en Facebook** — con enlace directo al post
   - ✅ **Publicado en Instagram** — con enlace directo al post
   - ❌ Si alguno falló, se muestra el error real de Meta

### 8.3 Estado de publicaciones

Cada contenido publicado registra en la BD:
- `postId` — ID del post en la red social
- `postUrl` — URL pública para ver el post
- `publicadoAt` — fecha y hora exacta de publicación
- `intentos` — cuántas veces se intentó publicar

---

## 9. REPORTES Y EXPORTACIÓN EXCEL

### 9.1 Panel de Reportes

Ir a **Reportes** en el menú lateral. El panel tiene tres secciones:

#### Sección 1 — Resumen del período
- **Ingresos del período** — Total de OTs completadas en el rango de fechas seleccionado
- **Servicios completados** — Cantidad de OTs finalizadas
- **Clientes atendidos** — Clientes únicos con OTs completadas
- **Gráfico de ingresos reales** — Basado en `fechaFin` de OTs completadas (no en cotizaciones creadas)

#### Sección 2 — Cotizaciones
- Tabla con todos los estados: BORRADOR, ENVIADA, APROBADA, RECHAZADA, VENCIDA, CONVERTIDA_OT
- **Tasa de conversión** — Porcentaje de cotizaciones que se convirtieron en OT

#### Sección 3 — Rendimiento por técnico
- Ranking de técnicos por OTs completadas
- Ingresos generados por cada técnico

### 9.2 Filtrar por período

En la parte superior, el selector de fechas permite elegir:
- **Desde** — fecha de inicio del período
- **Hasta** — fecha de fin del período
- Los gráficos y tablas se actualizan automáticamente

### 9.3 Exportar a Excel

1. Hacer clic en el botón **Exportar a Excel** (verde, con ícono de descarga)
2. El botón muestra un spinner mientras se procesa
3. Se descarga un archivo `.xlsx` con:
   - **Hoja 1 — Ingresos:** por día del período seleccionado
   - **Hoja 2 — Cotizaciones:** listado completo con estados, totales y clientes
   - **Hoja 3 — OTs:** listado con técnico, equipo, fechas, costo ejecutado y total cotizado
   - **Hoja 4 — Técnicos:** ranking de rendimiento

El archivo usa la librería **SheetJS (xlsx)** y se genera directamente en el navegador sin necesidad de conexión al servidor.

---

## 10. GESTIÓN DE PERSONAL (STAFF)

### 10.1 Ver el equipo

Ir a **Staff** en el menú lateral. Se muestra la lista de todos los usuarios del sistema.

Solo **ADMIN** puede acceder a esta sección completa.

### 10.2 Agregar un nuevo miembro del equipo

1. Clic en **+ Nuevo miembro**
2. Completar:
   - **Email** — será el username de acceso
   - **Nombre y apellido**
   - **Teléfono** (opcional)
   - **Contraseña temporal** — el usuario debe cambiarla al ingresar
   - **Rol** — TECNICO, GERENTE o ADMIN secundario
3. Clic en **Crear usuario**
4. El nuevo usuario puede ingresar de inmediato

### 10.3 Roles del sistema

| Rol | Descripción | Acceso |
|-----|-------------|--------|
| **ADMIN** | Administrador del sistema | Acceso total — configuración, staff, todo |
| **GERENTE** | Gerente operativo | Dashboard, Clientes, Cotizaciones, OTs, Reportes, Contenido, Publicación |
| **TECNICO** | Técnico de campo | Solo sus propias OTs — puede subir fotos y actualizar estado |

### 10.4 Cambiar el rol de un usuario

1. En la lista de staff, clic en los tres puntos (**⋮**) del usuario
2. Seleccionar **Cambiar rol**
3. Elegir el nuevo rol y confirmar

### 10.5 Desactivar o reactivar un usuario

- **Desactivar** — El usuario ya no puede iniciar sesión pero su historial se conserva
- **Reactivar** — Permite que el usuario vuelva a iniciar sesión

**Nota:** El usuario `admin@hidrofluid.com` **nunca puede desactivarse ni eliminarse** — es la cuenta principal permanente del sistema.

---

## 11. AUTOMATIZACIONES (N8N)

### 11.1 Qué son las automatizaciones

Las automatizaciones envían emails automáticos cuando ocurren eventos en el sistema, usando **n8n** (plataforma de workflows sin código).

### 11.2 Flujos disponibles

| Flujo | Evento | Acción automática |
|-------|--------|-------------------|
| **Bienvenida al cliente** | Se registra un nuevo cliente en el CRM | n8n envía un email de bienvenida con datos de contacto de Hidrofluid |
| **OT completada** | Una OT pasa a estado COMPLETADA | n8n envía un email al cliente con el resumen del trabajo realizado |

### 11.3 Ver estado de automatizaciones

Ir a **Automatizaciones** en el menú lateral. Se muestra:
- **Flujo activo/inactivo** — si el webhook de n8n está respondiendo
- **Última ejecución** — fecha y resultado del último evento procesado

### 11.4 Requisitos para que funcionen

1. n8n debe estar corriendo (Docker local o n8n Cloud)
2. Las variables `N8N_WEBHOOK_CLIENTE_CREADO` y `N8N_WEBHOOK_OT_COMPLETADA` deben estar configuradas en el `.env`
3. Los workflows en n8n deben estar activados

---

## 12. CONFIGURACIÓN DE AGENTES IA

### 12.1 Qué son los agentes IA

Los **Agentes IA** son las conexiones con servicios externos de inteligencia artificial. Desde este panel, el administrador configura y gestiona las credenciales de:
- **Google Gemini** — Para generar captions, hashtags y textos
- **Cloudinary** — Para almacenar y servir imágenes

### 12.2 Configurar Google Gemini

1. Ir a **Configuración → Agentes IA**
2. Hacer clic en la tarjeta de **Google Gemini**
3. Completar:
   - **API Key** — Obtenida en aistudio.google.com
   - **Modelo** — `gemini-2.0-flash` (recomendado y preseleccionado)
4. Clic en **Guardar configuración**
5. Clic en **Probar conexión** — el sistema hace una llamada de prueba a Gemini
6. Estado cambia a **CONECTADO** ✅

**Dónde obtener la API Key de Gemini:**
1. Ir a aistudio.google.com
2. Iniciar sesión con cuenta Google
3. Hacer clic en **Get API Key**
4. Crear una nueva API Key o copiar la existente

### 12.3 Configurar Cloudinary

1. En la tarjeta de **Cloudinary**, completar:
   - **Cloud Name** — nombre de tu cloud (ej: `my-cloud`)
   - **API Key** — key de la cuenta Cloudinary
   - **API Secret** — secreto de la cuenta
2. Clic en **Guardar** → **Probar conexión**

**Dónde obtener las credenciales de Cloudinary:**
1. Ir a cloudinary.com
2. Crear cuenta gratuita
3. En el Dashboard, ver: Cloud Name, API Key, API Secret

### 12.4 Seguridad de credenciales

Todas las API Keys y secretos se almacenan **cifrados con AES-256-GCM** en la base de datos. En el panel de configuración, las credenciales guardadas se muestran enmascaradas (`•••••••••`). Nunca se muestran en texto plano después de guardarse.

### 12.5 Métricas de uso de IA

En la tarjeta de Gemini, se muestran contadores de uso:
- **Tokens de entrada** — total de tokens enviados a Gemini
- **Tokens de salida** — total de tokens recibidos de Gemini
- **Total de solicitudes** — número de llamadas realizadas

---

## 13. FLUJO COMPLETO DE NEGOCIO (PASO A PASO)

Este es el flujo más importante — describe cómo una solicitud de un cliente se convierte en trabajo, en ingreso y en contenido de marketing.

### ESCENARIO: Cliente llama pidiendo reparar una hidrolavadora Karcher

---

**[PASO 1] GERENTE registra al nuevo cliente**
```
Menú: Clientes → + Nuevo Cliente
  Tipo: EMPRESA
  Nombre: Lavandería Industrial SAC
  RUC: 20123456789
  Teléfono: 987654321
  Email: pedidos@lavanderia.com
  → Guardar
✅ Cliente registrado. Email de bienvenida enviado automáticamente (si n8n configurado).
```

---

**[PASO 2] GERENTE crea la cotización**
```
Menú: Cotizaciones → + Nueva Cotización
  Cliente: Lavandería Industrial SAC
  Descripción: Reparación de hidrolavadora Karcher K5
  Válida hasta: 30 días
  Moneda: PEN | Método de pago: efectivo (sin IGV)
  
  Ítem 1: Diagnóstico técnico — 1 und × S/ 80.00 = S/ 80.00
  Ítem 2: Reparación de bomba — 1 und × S/ 250.00 = S/ 250.00
  Ítem 3: Repuestos: O-rings y sellos — 1 set × S/ 45.00 = S/ 45.00
  
  Total: S/ 375.00 (sin IGV porque es efectivo)
  → Guardar (número asignado: COT-2026-045)
```

---

**[PASO 3] GERENTE envía la cotización al cliente**
```
Cotizaciones → COT-2026-045 → "Enviar al cliente"
✅ Estado: ENVIADA
✅ Email enviado a: pedidos@lavanderia.com
   Adjunto: cotizacion-COT-2026-045.pdf (generado automáticamente)
```

---

**[PASO 4] GERENTE recibe respuesta positiva y aprueba**
```
El cliente responde: "Listo, adelante"

Cotizaciones → COT-2026-045 → "Aprobar"
  Técnico asignado: Juan Pérez
  Fecha de inicio: hoy
  Prioridad: ALTA
  Problema reportado: "Máquina no genera presión"
  → Confirmar y crear OT

✅ Cotización: CONVERTIDA_OT
✅ OT creada: OT-2026-031 (asignada a Juan Pérez)
```

---

**[PASO 5] TÉCNICO Juan Pérez inicia la OT**
```
Juan abre el sistema desde su celular:
Órdenes de Trabajo → OT-2026-031 → "Iniciar trabajo"
✅ Estado: EN_PROCESO
```

---

**[PASO 6] TÉCNICO sube fotos del trabajo**
```
OT-2026-031 → "Subir foto"
  Foto 1 — ANTES: la máquina con la bomba dañada
  Foto 2 — DURANTE: desmontaje de la bomba
  Foto 3 — DESPUÉS: máquina funcionando y presurizada
✅ 3 fotos subidas a Cloudinary (CDN global)
```

---

**[PASO 7] TÉCNICO completa el diagnóstico y la OT**
```
  Diagnóstico: "Bomba de agua con sello mecánico roto. Filtro de entrada obstruido."
  Trabajo realizado: "Reemplazo de sello mecánico y O-rings. Limpieza de filtro. Calibración de presión a 130 bar."
  Costo ejecutado: S/ 45.00 (solo repuestos)
  → "Completar orden de trabajo"

✅ Estado: COMPLETADA
✅ fechaFin registrada automáticamente: 2026-07-07 15:30:00
✅ n8n → Email al cliente: "Su equipo está listo, puede pasar a recogerlo"
✅ Gemini AI analiza el trabajo → genera contenido de marketing (BORRADOR automático)
```

---

**[PASO 8] GERENTE revisa el contenido generado**
```
Menú: Contenido → (nuevo borrador aparece automáticamente)
  
Título generado: "Hidrolavadora Karcher K5 restaurada al 100%"
Caption generado: "Otro equipo industrial que vuelve a funcionar a plena potencia.
Reemplazo de sello mecánico, limpieza de filtro y calibración a 130 bar.
Llámanos al 946 897 942 para tu servicio."
Hashtags: #Karcher #Hidrolavadora #MantenimientoIndustrial #Lima #Hidrofluid
Imagen: foto DESPUÉS de la OT (seleccionada automáticamente)

GERENTE revisa → "Aprobar"
✅ Estado: APROBADO
```

---

**[PASO 9] GERENTE publica en redes sociales**
```
Contenido → Post Karcher → "Publicar ahora"
  Plataformas: Facebook + Instagram

✅ Publicado en Facebook: https://www.facebook.com/.../posts/...
✅ Publicado en Instagram: https://www.instagram.com/p/.../
✅ Estado del contenido: PUBLICADO
```

---

**[PASO 10] GERENTE revisa los reportes**
```
Menú: Reportes → Período: Julio 2026

Ingresos del mes: S/ 375.00 (de OT-2026-031 completada)
Servicios completados: 1
Gráfico: pico el día 7 de julio (fecha de finalización)
→ Exportar Excel → archivo .xlsx descargado
```

---

## 14. ROLES Y PERMISOS

### Tabla completa de permisos por sección

| Sección / Acción | ADMIN | GERENTE | TECNICO |
|-----------------|-------|---------|---------|
| **Dashboard** — Ver KPIs | ✅ | ✅ | ✅ |
| **Clientes** — Ver lista | ✅ | ✅ | ❌ |
| **Clientes** — Crear / Editar | ✅ | ✅ | ❌ |
| **Clientes** — Desactivar / Reactivar | ✅ | ✅ | ❌ |
| **Cotizaciones** — Ver todas | ✅ | ✅ | ❌ |
| **Cotizaciones** — Crear / Enviar / Aprobar | ✅ | ✅ | ❌ |
| **Cotizaciones** — Rechazar / Eliminar | ✅ | ✅ | ❌ |
| **OTs** — Ver todas las OTs | ✅ | ✅ | Solo propias |
| **OTs** — Iniciar / Completar | ✅ | ✅ | Solo propias |
| **OTs** — Subir fotos | ✅ | ✅ | Solo propias |
| **OTs** — Cancelar | ✅ | ✅ | ❌ |
| **Contenido** — Ver banco | ✅ | ✅ | ❌ |
| **Contenido** — Aprobar / Rechazar | ✅ | ✅ | ❌ |
| **Contenido** — Publicar en Meta | ✅ | ✅ | ❌ |
| **IA** — Generador libre | ✅ | ✅ | ❌ |
| **Reportes** — Ver | ✅ | ✅ | ❌ |
| **Reportes** — Exportar Excel | ✅ | ✅ | ❌ |
| **Staff** — Ver equipo | ✅ | ✅ | ❌ |
| **Staff** — Crear / Editar / Desactivar | ✅ | ❌ | ❌ |
| **Automatizaciones** — Ver estado | ✅ | ✅ | ❌ |
| **Agentes IA** — Configurar | ✅ | ❌ | ❌ |
| **Meta Credenciales** — Configurar | ✅ | ❌ | ❌ |

---

## 15. PREGUNTAS FRECUENTES

### ¿Qué hago si el email de la cotización no llega al cliente?

1. Verificar que el email del cliente esté correctamente registrado en el CRM
2. Pedir al cliente que revise la carpeta de **SPAM / Correo no deseado**
3. Ir a **Configuración → Agentes** y verificar que Brevo tenga estado **CONECTADO**
4. Si el error persiste, contactar al administrador para revisar la configuración de Brevo

### ¿Por qué la imagen generada por IA no es la foto del trabajo?

La cascada de imágenes prioriza las fotos reales de la OT. Si la OT tiene una foto tipo DESPUÉS o EVIDENCIA_GENERAL, se usa automáticamente. Si la OT no tiene fotos subidas, la IA genera una imagen con Pollinations.ai. La solución es que el técnico siempre suba al menos una foto tipo DESPUÉS.

### ¿Se puede cambiar el estado de una OT completada?

No. COMPLETADA y CANCELADA son estados terminales — no se pueden revertir. Esto garantiza la integridad del historial y las fechas de facturación. Si se completó por error, la única solución es crear una nueva OT.

### ¿Qué pasa si publico en Meta y la red social falla?

El sistema registra el éxito e indica el fallo de cada plataforma por separado. Si Facebook falla pero Instagram tiene éxito, el sistema guarda el éxito de Instagram y muestra el error de Facebook. El contenido queda en estado APROBADO y puede reintentarse manualmente.

### ¿Cuántos usuarios puede tener el sistema?

No hay un límite técnico definido. El rendimiento depende del plan de hosting. Con el plan de Render Individual (~$7/mes), soporta aproximadamente 20 usuarios concurrentes sin problemas.

### ¿El número de cotización o de OT puede tener duplicados?

No. El sistema usa un mecanismo de bloqueo de base de datos (`pg_advisory_xact_lock`) que garantiza numeración única incluso si dos usuarios crean OTs o cotizaciones al mismo tiempo.

### ¿Las fotos de las OTs ocupan espacio en el servidor?

No. Las fotos se suben directamente a **Cloudinary** (servicio externo). El servidor de Hidrofluid solo guarda la URL de la imagen.

### ¿Qué pasa si la API de Gemini no responde?

El sistema muestra un mensaje de error específico por componente ("No se pudo generar el caption" o "No se pudieron generar las imágenes"). No falla silenciosamente — el usuario siempre sabe qué parte no funcionó y puede intentar regenerar.

### ¿Puedo usar el sistema desde el celular?

Sí. El frontend es responsivo y funciona en dispositivos móviles. Los técnicos suben fotos directamente desde el celular.

### ¿Cada cuánto tiempo vence el Page Access Token de Meta?

Aproximadamente cada 60 días. El administrador debe renovarlo en Meta for Developers y actualizar el campo en **Configuración → Redes Sociales**.

---

## GLOSARIO

| Término | Significado |
|---------|-------------|
| **CRM** | Customer Relationship Management — gestión de clientes |
| **OT** | Orden de Trabajo |
| **COT** | Cotización (prefijo del número correlativo) |
| **BORRADOR** | Documento en preparación, no enviado |
| **IGV** | Impuesto General a las Ventas — 18% en Perú |
| **Cloudinary** | Servicio en la nube para almacenar y servir imágenes (CDN) |
| **Gemini** | Modelo de IA de Google para generar texto e imágenes |
| **Brevo** | Servicio de email transaccional (antes Sendinblue) |
| **n8n** | Plataforma de automatización de workflows sin código |
| **Meta Graph API** | API oficial de Meta para publicar en Facebook e Instagram |
| **RBAC** | Role-Based Access Control — control de acceso por rol |
| **KPI** | Key Performance Indicator — indicador clave de rendimiento |
| **JWT** | JSON Web Token — token de autenticación stateless |
| **Redis** | Base de datos en memoria para caché de alta velocidad |
| **AES-256-GCM** | Algoritmo de cifrado simétrico para proteger API keys |
| **Soft delete** | Desactivar un registro en lugar de borrarlo (preserva historial) |
| **Monorepo** | Un solo repositorio que contiene múltiples proyectos |
| **Pollinations.ai** | Servicio gratuito de generación de imágenes con IA |
| **Cascada de imágenes** | Sistema de 5 niveles que garantiza siempre una imagen disponible |
| **Bearer token** | Formato del JWT en el header HTTP: `Authorization: Bearer <token>` |

---

*Gerardo David Perez Antonio & Santiago Agustín Salas Perez — TECSUP Lima 2026*  
*Proyecto de Tesis: Sistema de Gestión Empresarial con IA para HIDROFLUID SERVICE S.A.C.*  
*Guía del Programa v2.0 — Julio 2026*
