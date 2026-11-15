# Auditoría integral — Hidrofluid Service AI (ARM)

**Fecha:** 15 de noviembre de 2026 · **Rama revisada:** `main` (`1f05050`, sin commits nuevos desde el 9 de noviembre) · **Landing:** `HidroFluid/landing-page-hidrofluid` (`fc7f93d`)

---

## 0. Resumen ejecutivo

**Veredicto:** el software está bien construido para ser un proyecto de tesis (backend ordenado, 163 pruebas unitarias que pasan, tipos limpios, buenas decisiones de seguridad de base). Pero **como servicio para Hidrofluid todavía no existe**: la web no está publicada, la API tarda 62 segundos en despertar, la landing no envía sus solicitudes al CRM y en producción no hay ni una orden de trabajo, actividad o conversación registrada.

| Dimensión | Nota (0–10) | En una línea |
|---|---|---|
| Arquitectura y estructura | **7,5** | Monorepo claro, módulos pequeños, sin CI |
| Base de datos | **7,0** | Modelo correcto; faltan equipos, pagos, auditoría y catálogo |
| Backend (calidad) | **7,5** | 163 pruebas, tipos limpios, servicios legibles |
| Frontend (calidad) | **6,0** | Sin pruebas, componentes de 600–750 líneas, caché propia |
| Seguridad | **6,0** | Buena base; fallan sesión, correo, CORS y dependencias |
| IA y agentes | **5,5** | Cuatro de cinco agentes son reglas fijas; Claude solo redacta |
| Despliegue y operación | **3,5** | Web sin publicar, API dormida, sin monitoreo ni CI |
| Landing page | **8,0** | Rápida, segura y con buen SEO; sin analítica ni conexión al CRM |
| Adopción real | **1,0** | 1 usuario, 0 órdenes, 0 actividades, 0 chats |
| **Producto como software** | **6,6** | |
| **Producto como servicio en operación** | **3,0** | |

### Los 10 hallazgos que más importan

1. **La web del sistema no está publicada.** `app.hidrofluidservice.com` no resuelve, Vercel responde 404 y `hidrofluid-web.onrender.com` no contesta. Solo existe la API.
2. **La API tarda 62,6 s en responder cuando está dormida** (medido hoy). Con WhatsApp y el formulario web conectados, eso significa mensajes y solicitudes que llegan tarde o se pierden.
3. **La landing no manda sus solicitudes al CRM.** En producción el formulario solo va a formsubmit.co: falta la variable `PUBLIC_CRM_API` y la política de seguridad de la landing bloquea ese dominio.
4. **Las cotizaciones salen desde un correo `@tecsup.edu.pe`**, no desde `hidrofluidservice.com`. El dominio de la empresa tiene DMARC en cuarentena y no tiene las firmas de Brevo, así que usar el dominio propio hoy también caería en spam.
5. **El IGV solo se cobra si el pago es con tarjeta** (`cotizaciones.service.ts:40`). Es una regla de negocio con riesgo tributario; hay que validarla con el contador.
6. **No hay bloqueo por intentos fallidos ni segundo factor**, y la sesión dura 7 días sin poder revocarse.
7. **`npm audit` reporta 11 vulnerabilidades en producción** (2 críticas, 8 altas), entre ellas Next.js. Todas tienen corrección disponible.
8. **Los "agentes" son reglas fijas** (`MODELO = 'reglas-v1'`); Claude solo redacta borradores de WhatsApp y califica intención. Tres tipos de acción del modelo de datos no se pueden ejecutar.
9. **El modelo `Equipo` existe en la base pero no tiene pantallas ni endpoints.** Para un taller de mantenimiento es la pieza central que falta.
10. **No hay CI, monitoreo, alertas ni respaldo probado.** Nadie se entera si la API se cae.

### Qué hacer esta semana (en orden)

1. Rotar la contraseña del administrador (quedó escrita en una conversación anterior).
2. Pasar la API a un plan que no duerma (Render Starter, unos US$ 7 al mes).
3. Publicar la web y conectar `app.hidrofluidservice.com`.
4. Conectar la landing al CRM (variable + política de seguridad).
5. Autenticar `hidrofluidservice.com` en Brevo y enviar desde `cotizaciones@hidrofluidservice.com`.
6. Actualizar dependencias (`npm audit fix`, Next.js primero).
7. Validar con el contador la regla del IGV.

---

## 1. Qué revisé y cómo

- **Código:** los 21 módulos de la API, el arranque, guardas, filtros, cifrado, el esquema de Prisma, las 16 migraciones, la estructura del frontend, autenticación web, cliente de API y tiempo real.
- **Ejecución:** pruebas unitarias de la API (20 suites, 163 pruebas, todas pasan), verificación de tipos de API y web (sin errores), lint de la web (sin errores), `npm audit`.
- **Producción (solo lectura):** salud de la API, cabeceras, prueba de CORS, DNS y registros de correo, HTML de la landing, conteos de la base en Neon.
- **Investigación:** precios de Render, Neon, Vercel, Cloudflare, Hetzner, WhatsApp, Kommo y Nubefact. Las fuentes están al final.

**Límites de esta auditoría**

- **UI/UX:** la evalué leyendo el código (tamaño de componentes, etiquetas, clases adaptables) y no con una prueba con usuarios reales ni recorriendo cada pantalla. Las notas de UX son por eso menos firmes que las técnicas.
- **Pruebas e2e:** no las corrí (144 casos); necesitan una base de pruebas local.
- **Precios:** casi todos vienen de sitios de terceros y varios se contradicen. Sirven para ordenar opciones, no para presupuestar al centavo.
- **Datos no verificados hoy:** los cupos gratuitos de Cloudflare R2, Access y Brevo, y las funciones de Odoo y Jobber, los cito de conocimiento general; conviene confirmarlos en cada página oficial.
- **Legal y tributario:** señalo riesgos, no doy asesoría. Lo de IGV, SUNAT y datos personales lo debe confirmar un contador o abogado.

---

## 2. Estado real en producción

| Pieza | Estado | Evidencia (15 nov) |
|---|---|---|
| API (Render, plan gratis) | Funciona, pero se duerme | 1.ª respuesta: **62,6 s**; 2.ª: 0,3 s |
| Web del sistema | **No publicada** | `app.` no resuelve · Vercel 404 · Render sin respuesta |
| Base de datos (Neon) | Funciona | PostgreSQL 18.7, 9,2 MB, 16 migraciones aplicadas |
| Landing (Cloudflare) | Funciona | 200, 0,67 s, 287 URLs en el sitemap |
| Landing → CRM | **Desconectado** | El formulario publicado no trae el destino del CRM |
| Correo de cotizaciones | **Dominio ajeno** | Remitente `@tecsup.edu.pe` |
| WhatsApp → API | En riesgo | El webhook apunta a una API que duerme |

**Datos reales en la base**

| Tabla | Filas | Lectura |
|---|---|---|
| Cotizaciones | 59 | 58 son historial importado (2023–2026) por S/ 116 568; 1 enviada por S/ 5 200 |
| Clientes | 9 | Todos importados. **Ninguno tiene teléfono ni correo**; 6 no tienen RUC ni DNI |
| Equipos | 5 | Cargados por importación; no hay pantalla para verlos |
| Usuarios | 1 | Solo el administrador |
| Órdenes, actividades, chats, propuestas, búsquedas | 0 | El sistema no se ha usado para operar |
| Consumo de Claude | 1 llamada | 742 tokens de entrada, 523 de salida |

Dos lecturas de esto:

- **Volumen del negocio:** 59 cotizaciones digitalizadas en 38 meses son unas 19 al año. El sistema tiene 18 módulos para un flujo de 1 o 2 cotizaciones al mes. Conviene concentrarse en pocos módulos bien terminados.
- **La cartera importada no es contactable:** sin teléfonos ni correos, los agentes de seguimiento y reactivación no tienen a quién llamar. Completar esos 9 clientes es trabajo de una tarde y vale más que cualquier función nueva.

---

## 3. Estructura del proyecto y tecnologías

```
hidrofluid-saas-glass/            monorepo (npm workspaces + Turborepo)
├── apps/api                      NestJS 11 · 21 módulos · ~10 100 líneas · 163 pruebas
├── apps/web                      Next.js 15 · 16 pantallas · ~11 700 líneas · 0 pruebas
├── packages/database             Prisma 5 · esquema, 16 migraciones, importadores
├── docs/                         monografía, sustentación, despliegue, guías
├── CEREBRO TESIS/                notas de Obsidian (parte desactualizada)
├── scripts/                      demos y arranque (varios solo para Windows)
└── render.yaml                   infraestructura de la API
landing-page-hidrofluid/          repositorio aparte · Astro 7 · 288 páginas
```

**Lo que está bien**

- Separación clara: API, web y base como paquetes; cada módulo de la API es pequeño (el mayor, cotizaciones, tiene 592 líneas).
- El frontend está organizado por funcionalidad (`features/…`), no por tipo de archivo.
- `app.setup.ts` lo comparten producción y pruebas, así las pruebas ejercitan la misma configuración.
- Cero usos de `any` en la web y cero `dangerouslySetInnerHTML`.

**Lo que hay que ordenar**

- **Sin integración continua:** no existe `.github/workflows`. Nada verifica lint, tipos ni pruebas antes de unir a `main`.
- **Documentación contradictoria:** `render.yaml` y `DESPLIEGUE.md` dicen que la web va en Vercel; `main.ts` dice que "Vercel ya no se usa" y el código tiene fija la URL `hidrofluid-web.onrender.com`.
- **Restos de etapas anteriores:** `CEREBRO TESIS/` y `docs/archivo-v1/` describen módulos que ya no existen y repiten la contraseña de desarrollo; scripts `.ps1` de Windows en un equipo que trabaja en Mac.
- **Historial de autores partido:** un mismo autor aparece con tres nombres de git distintos. Unificarlo ayuda a la defensa de la tesis.
- **La landing vive en otro repositorio y otra organización**, con su propio catálogo de productos que el sistema no conoce.

### Tecnologías: qué usamos y qué conviene

| Capa | Hoy | Veredicto | Qué haría |
|---|---|---|---|
| Lenguaje | TypeScript 5 | Mantener | — |
| API | NestJS 11 | Mantener | Añadir `@nestjs/schedule` para tareas programadas |
| ORM | Prisma 5.22 | Mantener, **actualizar** | Hay versiones mayores nuevas; planificar la migración |
| Base | PostgreSQL 18 en Neon | Mantener | Activar conexión con *pooler* si se despliega sin servidor |
| Web | Next.js 15.5 + React 19 | Mantener, **actualizar ya** | `npm audit` marca Next como crítico |
| Sesión | next-auth 5 **beta** | Riesgo | Versión estable o sesión propia con cookie `httpOnly` |
| Datos en cliente | axios + caché propia (309 líneas) | Reemplazar | TanStack Query: menos código y menos errores |
| Formularios | react-hook-form + zod | Mantener | — |
| Estilos | Tailwind 4 | Mantener | Extraer componentes base (botón, modal, tabla, campo) |
| Gráficos | Recharts | Mantener | — |
| Mapas | Leaflet + OpenStreetMap | Mantener | Gratis y suficiente |
| PDF | pdfmake | Mantener | Quitar el generador DOCX: la web ya no lo usa |
| Correo | Brevo (plan gratis) | Mantener | Autenticar el dominio propio |
| IA | Claude por `fetch` directo | Mejorar | SDK oficial `@anthropic-ai/sdk`: reintentos y errores tipados |
| Tiempo real | SSE en memoria | Mantener | Suficiente con un solo servidor |
| Caché | `Map` en memoria | Mantener | Suficiente con un solo servidor |
| Pruebas | Jest (API) | Ampliar | Playwright para 5 flujos críticos de la web |
| Observabilidad | Ninguna | **Falta** | Sentry (errores) + monitor de disponibilidad |
| CI/CD | Ninguno | **Falta** | GitHub Actions: lint, tipos, pruebas, build |
| Archivos | Ninguno | **Falta** | Cloudflare R2 para fotos y evidencias |

---

## 4. Base de datos

**16 tablas.** Motor PostgreSQL 18.7, 56 índices, 9,2 MB.

**Fortalezas**

- Dinero en `Decimal(10,2)`, no en flotantes.
- Numeración correlativa con candado de PostgreSQL (`pg_advisory_xact_lock`): dos cotizaciones simultáneas no repiten número.
- Idempotencia donde importa: `waMessageId` único, `osmId` único, `(plataforma, externalId)` único.
- Secretos de Meta cifrados con AES-256-GCM.
- Comentarios en el esquema que explican el porqué de cada campo.

**Problemas y cambios propuestos**

| # | Problema | Dónde | Propuesta |
|---|---|---|---|
| 1 | Ítems de cotización en JSON | `schema.prisma:295` | Tabla `cotizacion_items` con referencia al catálogo. Hoy no se puede saber qué servicio se vende más |
| 2 | Sin catálogo de servicios ni precios | — | Tabla `servicios` / `productos`. La landing ya tiene 138 precios cargados |
| 3 | Técnicos de apoyo en texto libre | `schema.prisma:341` | Tabla intermedia orden–usuario |
| 4 | Una orden exige una cotización | `OrdenTrabajo.cotizacionId` obligatorio | Hacerlo opcional: garantías, trabajos internos y urgencias no pasan por cotización |
| 5 | Sin pagos ni saldos | — | Tabla `pagos` (adelanto, saldo, medio, comprobante) |
| 6 | Sin materiales ni horas por orden | Solo `costoEjecutado` | Tablas `orden_materiales` y `orden_horas`: de ahí sale el margen real |
| 7 | Sin evidencias | — | Tabla `adjuntos` (fotos antes y después, firma) apuntando a R2 |
| 8 | Sin bitácora | — | Tabla `auditoria` (quién, qué, cuándo, valor anterior) |
| 9 | Sin historial de estados | — | `cotizacion_eventos` y `orden_eventos`: hoy solo queda el estado final |
| 10 | Notas como texto que crece | `Cliente.notas` | Tabla `notas`. El marcador de leads duplicados se busca con `contains` sobre ese texto (`webhooks.service.ts:93`): lento y frágil |
| 11 | Clave de propuesta dentro de JSON | `AccionAgente.payload.clave` | Columna propia con índice único |
| 12 | Estados como texto libre | `Mensaje.estado`, `Campana.estado`, `Cotizacion.moneda`, `metodoPago` | Enumeraciones |
| 13 | 4 llaves foráneas sin índice | `equipos.clienteId`, `ordenes_trabajo.equipoId`, `busquedas_geo.creadoPorId`, `acciones_agente.revisadoPorId` | Añadir índices |
| 14 | Borrado físico de cotizaciones | `cotizaciones.service.ts:348` | Borrado lógico: los números correlativos no deberían desaparecer |
| 15 | Búsquedas con `contains` en 9 columnas | `clientes.service.ts` | Índice trigram (`pg_trgm`) cuando haya miles de registros |
| 16 | Resultados crudos guardados para siempre | `BusquedaGeo.resultados` | Política de limpieza a 90 días |
| 17 | Sin contratos de mantenimiento | — | Tabla `planes_mantenimiento` (equipo, frecuencia, próxima fecha) |

**Respaldo:** Neon ofrece restauración a un punto del tiempo, pero la ventana del plan gratis es corta. Recomiendo un volcado semanal automático (`pg_dump`) hacia R2 y **probar una restauración al menos una vez**: un respaldo que nunca se restauró no cuenta.

---

## 5. Módulos: puntuación con gestión de servicios

### Cómo puntué

Usé el marco de **ITIL 4**, que define el valor de un servicio con dos preguntas:

- **Utilidad:** ¿hace lo que el negocio necesita?
- **Garantía:** ¿se puede confiar en que lo hará? (disponibilidad, capacidad, seguridad, continuidad)

A eso sumé dos criterios propios de una auditoría de software.

| Criterio | Peso | Pregunta |
|---|---|---|
| **V** — Valor para Hidrofluid | 30 % | ¿Resuelve un problema real de un taller de 1 a 5 personas? |
| **U** — Utilidad | 25 % | ¿Está completo? ¿Cubre el flujo de punta a punta? |
| **G** — Garantía | 25 % | ¿Es seguro, disponible y resistente a fallos? |
| **C** — Calidad técnica | 20 % | ¿Tiene pruebas? ¿Se puede mantener? |

### Tabla general

| # | Módulo | V | U | G | C | **Nota** | Uso real | Decisión |
|---|---|---|---|---|---|---|---|---|
| 1 | Cotizaciones | 10 | 8 | 6 | 8 | **8,1** | 59 (historial) | Mantener y pulir |
| 2 | Órdenes de trabajo | 10 | 6 | 7 | 7 | **7,7** | 0 | **Prioridad 1** |
| 3 | Clientes (CRM) | 9 | 7 | 7 | 7 | **7,6** | 9 | Mantener |
| 4 | WhatsApp | 9 | 8 | 6 | 7 | **7,6** | 0 | Mantener |
| 5 | Usuarios | 7 | 8 | 7 | 8 | **7,5** | 1 | Mantener |
| 6 | Dashboard | 8 | 7 | 7 | 7 | **7,3** | — | Mantener |
| 7 | Configuración e integraciones | 7 | 7 | 7 | 8 | **7,2** | — | Mantener |
| 8 | Formulario público (web → CRM) | 9 | 6 | 5 | 8 | **7,1** | Desconectado | **Conectar ya** |
| 9 | Autenticación | 9 | 6 | 5 | 7 | **6,9** | — | Reforzar |
| 10 | Calendario y actividades | 7 | 7 | 7 | 6 | **6,8** | 0 | Mantener |
| 11 | Leads (embudo) | 7 | 6 | 7 | 6 | **6,6** | 0 | Fusionar |
| 12 | Webhooks de Meta | 8 | 7 | 5 | 6 | **6,6** | — | Reforzar |
| 13 | Tiempo real y caché | 5 | 8 | 6 | 7 | **6,4** | — | Mantener |
| 14 | GeoScraper | 5 | 7 | 6 | 7 | **6,2** | 0 | Baja prioridad |
| 15 | Campañas y Meta Ads | 6 | 6 | 6 | 7 | **6,2** | 1 | Fusionar |
| 16 | Cartera | 7 | 6 | 6 | 5 | **6,1** | 9 | Fusionar |
| 17 | Centro de Agentes | 6 | 5 | 7 | 6 | **6,0** | 0 | Replantear |
| 18 | Asistente (chat) | 4 | 6 | 6 | 6 | **5,4** | 1 pregunta | Dejar en segundo plano |
| 19 | Mapa de obras | 5 | 6 | 5 | 5 | **5,3** | 0 | Fusionar |
| 20 | Visor de base de datos | 2 | 7 | 7 | 6 | **5,3** | — | **Quitar del menú** |
| — | **Equipos del cliente** | 10 | 0 | — | — | **Falta** | 5 filas sin pantalla | **Construir** |

**Promedio de los 20 módulos: 6,7.**

### Ficha por módulo

#### Cotizaciones — 8,1
- **Hace:** crea, edita, envía por correo y WhatsApp, aprueba, rechaza, renueva; PDF con la plantilla oficial; factura o boleta según RUC; vista previa en vivo.
- **Bien:** máquina de estados cuidada, numeración segura, 29 pruebas e2e y 3 suites unitarias, errores de Brevo traducidos.
- **Mejorar:**
  - IGV solo con tarjeta (`:40`): validar con el contador.
  - Transiciones sin condición atómica: dos aprobaciones simultáneas pasan las dos. Usar `updateMany where estado = ENVIADA`, como ya hace Agentes.
  - `listar` sin paginar y con una escritura dentro (marca vencidas en cada consulta, `:173`).
  - Plantilla HTML del correo (80 líneas) dentro del servicio; el cliente de Brevo está duplicado y aquí no tiene tiempo límite.
  - URL fija `hidrofluid-web.onrender.com` (`:87`) para el logo: esa web no existe.
- **Falta:** enlace público para que el cliente apruebe con un clic, registro de apertura, ítems desde un catálogo, descuentos, versiones de una misma cotización.

#### Órdenes de trabajo — 7,7
- **Hace:** nace de una cotización aprobada; técnico responsable, prioridad, diagnóstico, trabajo realizado, costo; el técnico solo ve y edita las suyas.
- **Bien:** reglas de permisos por campo bien pensadas; la fecha de cierre la pone el servidor (nadie maquilla el indicador de demora).
- **Mejorar:**
  - `GET /ordenes/mapa` geocodifica en serie dentro de la consulta (`:62`): hasta 100 llamadas de 1 s a OpenStreetMap antes de responder.
  - Sin paginación.
- **Falta (lo más valioso del sistema):** fotos antes y después, lista de verificación, firma del cliente, informe técnico en PDF, repuestos y horas, vista móvil para el técnico, aviso al asignar.
- **Uso real: cero.** Es el módulo que justifica el sistema y nadie lo ha estrenado.

#### Clientes — 7,6
- **Bien:** valida el dígito verificador del RUC, reactiva clientes desactivados en vez de duplicar, sincroniza WhatsApp al cambiar teléfono y vuelve a pedir consentimiento.
- **Mejorar:** sin detección de duplicados por nombre o teléfono; sin fusión de fichas; la marca "importado" se deduce con una expresión regular sobre las notas.
- **Falta:** varios contactos por empresa, consulta de RUC a SUNAT para autocompletar, historial de cambios.

#### WhatsApp — 7,6
- **Bien:** respeta la ventana de 24 horas y el consentimiento, deduplica entregas repetidas, encola por número, envía PDF e imágenes, guarda estados de entrega.
- **Mejorar:**
  - Los archivos que **envía el cliente** no se descargan: solo queda el texto "[Imagen]". En un taller, la foto del equipo averiado es la información principal.
  - Los avisos de Meta se procesan en memoria después de responder 200 (`webhooks.controller.ts:44`): si el proceso se reinicia, se pierden.
  - Las instrucciones a Claude describen servicios "eléctricos y de aire acondicionado" (`whatsapp.service.ts:56` y `:61`, `agentes.service.ts:72`). Eso no coincide con lo que ofrece la landing.
- **Falta:** asignar conversaciones a un asesor, etiquetas, respuestas fuera de horario.

#### Usuarios — 7,5
- **Bien:** protege al último administrador, administrador principal, reactivación.
- **Falta:** invitación por correo, recuperación de contraseña, permisos más finos que tres roles.

#### Dashboard — 7,3
- **Bien:** indicadores comerciales y operativos con caché que se invalida sola.
- **Mejorar:** con cero órdenes, hoy muestra casi todo en cero. Necesita estados vacíos que guíen ("crea tu primera orden").
- **Falta:** margen por servicio, tiempo de respuesta a leads, exportar a Excel.

#### Configuración e integraciones — 7,2
- **Bien:** estado real de cada conexión, prueba de credenciales, secretos enmascarados, token de verificación propio.
- **Falta:** aviso antes de que venza el token de Meta (el campo `tokenExpiraAt` existe pero nada lo vigila).

#### Formulario público — 7,1
- **Bien:** campo trampa, límite de 5 envíos por minuto, no revela si detectó un robot, 62 líneas de pruebas.
- **Mejorar:** sin CAPTCHA; quien conozca el teléfono de un cliente puede añadir texto a su ficha; las notas crecen sin límite.
- **Estado: desconectado en producción.** Ver sección 9.

#### Autenticación — 6,9
- **Bien:** bcrypt, verificación de usuario activo en cada petición, mensajes que no revelan si el correo existe, límite propio en el login.
- **Mal:** sin bloqueo por intentos, sin segundo factor, sin recuperación de contraseña, sesión de 7 días sin revocación, cambiar la contraseña no cierra las demás sesiones.

#### Calendario y actividades — 6,8
- **Bien:** une actividades comerciales y órdenes; agendar con un prospecto lo convierte en lead.
- **Falta:** recordatorios (correo o WhatsApp), sincronización con Google Calendar, arrastrar para reprogramar.

#### Leads y Cartera — 6,6 y 6,1
Son dos vistas distintas de la misma tabla de clientes. Cartera carga todas las cotizaciones de todos los clientes sin paginar. **Fusionar con Clientes** en una sola pantalla "Contactos" con tres pestañas.

#### Webhooks de Meta — 6,6
- **Bien:** firma HMAC con comparación de tiempo constante; si falta el secreto, rechaza todo.
- **Mal:** sin tabla de eventos recibidos ni reintentos propios; depende de una API que duerme.

#### GeoScraper — 6,2
- **Bien:** técnicamente el más ingenioso; respeta los límites de OpenStreetMap y explica cada punto del puntaje.
- **Realidad:** OpenStreetMap en Lima tiene pocos negocios con teléfono, así que rinde poco. Y los correos en frío a esos negocios tienen exigencias legales (sección 12).
- **Alternativa a evaluar:** el padrón de contribuyentes de SUNAT como fuente de empresas por distrito.

#### Campañas y Meta Ads — 6,2
Dos pantallas para lo mismo. El enum `PlataformaAds` trae GOOGLE y TIKTOK sin usar. **Fusionar en "Publicidad".** Su mejor pieza es reportar la venta a Meta al aprobar una cotización (API de conversiones).

#### Centro de Agentes — 6,0
- **Bien:** el patrón "el agente propone, el humano aprueba" está bien implementado: reclamo atómico, ejecución única, razonamiento visible, registro de quién aprobó.
- **Lo que hay que decir con claridad:** el motor es `reglas-v1` (`agentes.service.ts:51`). Seguimiento, calificación, reactivación y Meta son consultas con umbrales fijos. Solo "atención" usa Claude, y solo para redactar.
- **Mal:**
  - Tres tipos de acción (`CREAR_COTIZACION`, `CAMBIAR_ETAPA`, `AJUSTAR_PRESUPUESTO`) terminan en "aún no se puede ejecutar" (`:252`).
  - No hay tarea programada: los agentes solo corren cuando alguien abre la pantalla.
  - `resumen` carga todas las propuestas de la historia en memoria.
- **Para la sustentación:** presentarlo como "motor de reglas con redacción asistida por IA y aprobación humana" es exacto y defendible. Llamarlo "agentes de IA" sin matiz es el punto más débil ante una pregunta de Farfán.

#### Asistente — 5,4
Responde preguntas con una foto del negocio que arma en cada consulta. Para encontrar clientes mencionados **carga todos los clientes** en cada pregunta. Con 9 clientes da igual; con 5 000 no. Valor bajo mientras no haya datos.

#### Mapa de obras — 5,3
Con cero órdenes y un taller que trabaja sobre todo en su local, aporta poco. **Convertirlo en una pestaña de Órdenes.**

#### Visor de base de datos — 5,3
Bien hecho (columnas elegidas a mano, sin secretos), pero es una herramienta de soporte, no una función del negocio. **Quitarlo del menú** y dejarlo solo para el administrador.

#### Equipos del cliente — falta
El modelo existe (`schema.prisma:268`) y hay 5 filas, pero ningún endpoint ni pantalla. En gestión de servicios esto es el **activo**: sin él no hay historial por máquina, ni garantía, ni mantenimiento preventivo. **Es la función nueva más importante.**

### Prácticas de ITIL 4 aplicadas al sistema

| Práctica | Estado | Qué falta |
|---|---|---|
| Gestión de la disponibilidad | 🔴 | API que duerme; web sin publicar; sin objetivo de disponibilidad |
| Monitoreo y gestión de eventos | 🔴 | Sin alertas, sin registro central de errores |
| Gestión de incidentes | 🔴 | Sin procedimiento: ¿quién atiende si se cae y en cuánto tiempo? |
| Gestión de la continuidad | 🟠 | Respaldo de Neon sin prueba de restauración |
| Habilitación de cambios | 🟠 | Ramas y commits ordenados, pero sin CI ni revisión obligatoria |
| Gestión de despliegues | 🟠 | API automática por Blueprint; web manual y sin hacer |
| Seguridad de la información | 🟠 | Buena base, huecos en sesión, correo y dependencias |
| Gestión de activos de TI | 🔴 | Sin inventario de equipos del cliente |
| Gestión del catálogo de servicios | 🔴 | El catálogo está en la landing, no en el sistema |
| Gestión de niveles de servicio | 🔴 | No hay tiempos de atención definidos ni medidos |
| Mesa de servicio | 🟠 | WhatsApp y formulario existen; sin número de caso ni seguimiento |
| Gestión de solicitudes | 🟢 | Cotización → orden es un flujo de solicitud bien modelado |
| Medición e informes | 🟡 | Dashboard sí; sin exportación ni informes periódicos |
| Gestión de relaciones | 🟡 | CRM y embudo sí; sin encuesta de satisfacción |
| Mejora continua | 🟡 | Hay diario de trabajo; sin registro de mejoras priorizado |
| Gestión del conocimiento | 🔴 | Sin base de soluciones técnicas ni manual de usuario |

### Lo mismo, aplicado al negocio de Hidrofluid

Hidrofluid **es** una empresa de servicios, así que el marco también dice qué debería ayudarle a hacer el sistema:

| Concepto de servicio | En el taller | ¿Lo cubre el sistema? |
|---|---|---|
| Catálogo de servicios | Reparación de gatas, prensas, hidrolavadoras, fabricación, calibración | No: los ítems son texto libre |
| Solicitud de servicio | Llega por WhatsApp, web o teléfono | Sí |
| Nivel de servicio | "Respondo en 2 horas", "entrego en 5 días" | No se define ni se mide |
| Activo | La gata o prensa de cada cliente | No hay pantalla |
| Orden de trabajo | Diagnóstico, reparación, entrega | Sí, sin evidencias |
| Garantía | "Garantía por escrito", como promete la landing | No se registra |
| Mantenimiento preventivo | Revisión cada 6 meses | Solo una regla de aviso |
| Satisfacción | ¿Quedó conforme el cliente? | No |
| Conocimiento | Cómo se reparó esta falla la vez pasada | No |

---

## 6. Seguridad

### Lo que ya está bien hecho
- Cabeceras de seguridad (`helmet`), validación estricta de entradas, límite global de peticiones.
- Roles verificados en cada controlador **y** en el servicio para los casos por propietario.
- Contraseñas con bcrypt; el usuario desactivado pierde acceso al instante.
- Webhooks con firma HMAC y comparación de tiempo constante.
- Credenciales de Meta cifradas con AES-256-GCM; nunca se devuelven completas.
- Repositorio privado; sin secretos en el historial (busqué claves de Brevo, Neon y Anthropic).
- HTML escapado en los correos; la contraseña de producción ya no es la del repositorio.

### Hallazgos

**Severidad alta**

| # | Hallazgo | Evidencia | Corrección |
|---|---|---|---|
| A1 | Contraseña del administrador expuesta | Se escribió en una conversación anterior | Cambiarla hoy |
| A2 | Sin bloqueo por intentos ni segundo factor | `auth.service.ts:28`; 20 intentos por minuto por IP son 28 800 al día | Bloqueo progresivo por cuenta + segundo factor para ADMIN |
| A3 | Sesión de 7 días sin revocación | `auth.module.ts:18` | Token de 15–30 min con renovación, o versión de sesión en el usuario |
| A4 | Dependencias vulnerables | `npm audit`: 2 críticas (Next.js, tar), 8 altas (multer, body-parser, postcss, zod…) | `npm audit fix`; Next.js antes de publicar la web |
| A5 | Correo desde dominio ajeno y sin autenticar | Remitente `@tecsup.edu.pe`; sin registros de Brevo en `hidrofluidservice.com`; DMARC en cuarentena | Autenticar el dominio en Brevo (DKIM y SPF) |

**Severidad media**

| # | Hallazgo | Evidencia | Corrección |
|---|---|---|---|
| M1 | CORS acepta cualquier `*.onrender.com` con credenciales | `main.ts:31`; lo comprobé con un origen inventado | Lista exacta de orígenes |
| M2 | El token de la API queda accesible al JavaScript del navegador | `auth.ts:70` | Que la web hable con la API desde el servidor (cookie `httpOnly`) |
| M3 | Avisos de Meta sin persistencia | `webhooks.controller.ts:44` | Guardar el evento crudo antes de responder y procesarlo desde ahí |
| M4 | Formulario público sin CAPTCHA | `publico.controller.ts` | Cloudflare Turnstile (gratis) |
| M5 | Sin bitácora de auditoría | — | Registrar aprobaciones, borrados y cambios de rol |
| M6 | La web no envía cabeceras de seguridad | `next.config.ts:4` | Política de contenido y demás cabeceras |
| M7 | `next-auth` en versión beta | 5.0.0-beta.32 | Versión estable |
| M8 | Regla del IGV | `cotizaciones.service.ts:40` | Validar con el contador |

**Severidad baja**

- El alta del administrador corre en cada arranque (`render.yaml:22`); es idempotente, pero no debería estar en el comando de inicio.
- La clave de cifrado usa una sal fija y recurre a `JWT_SECRET` si falta la propia: rotar ese secreto rompería las credenciales guardadas.
- `Admin123!` aparece en 12 archivos de documentación (solo desarrollo, pero confunde).
- Listados sin paginar (cotizaciones, órdenes, conversaciones, cartera).
- El texto de los clientes de WhatsApp llega a Claude sin separar instrucciones de datos; un cliente podría inflar su propio puntaje. Impacto bajo.
- El flujo de tiempo real avisa a todos los roles (solo nombres de recursos, sin datos).

---

## 7. UI y UX

*(Evaluado desde el código; ver límites en la sección 1.)*

**Lo que funciona**

- Menú organizado por el recorrido del negocio: **Captar → Convertir → Operar**. Es una buena idea y es fácil de explicar.
- Buscador global, cierre de ventanas con Escape, avisos emergentes, tema claro y oscuro, colores de marca fijos.
- Los cambios de otro usuario aparecen solos, sin recargar.
- Vista previa del PDF mientras se escribe la cotización.

**Lo que hay que mejorar**

| # | Problema | Evidencia | Mejora |
|---|---|---|---|
| 1 | Demasiadas entradas en el menú | 13 pantallas + 3 de sistema para un equipo de 1 a 5 personas | Bajar a 8 o 9 (sección 11) |
| 2 | Tres pantallas para los contactos | Leads, Clientes, Cartera | Una sola con pestañas |
| 3 | Etiquetas sin asociar a su campo | 39 `<label>`, 0 `htmlFor`, 90 campos | Asociarlas: afecta a lectores de pantalla y al toque en móvil |
| 4 | Accesibilidad escasa | 44 atributos `aria` en 11 700 líneas | Revisar foco, contraste del efecto vidrio y navegación con teclado |
| 5 | Sin página de error ni de "no encontrado" | No existen `error.tsx` ni `not-found.tsx` | Añadirlas: hoy un fallo deja la pantalla en blanco |
| 6 | Estados de carga solo en 5 pantallas | 5 archivos `loading.tsx` de 16 | Esqueletos de carga en todas |
| 7 | Pantallas vacías sin guía | 0 órdenes, 0 chats | Estados vacíos con el siguiente paso |
| 8 | Pensado para escritorio | El técnico trabaja con el celular en el taller | Vista móvil de "mis órdenes": ver, fotografiar, cerrar |
| 9 | Componentes muy grandes | `QuotesView` 752 líneas, `WhatsAppView` 683, `WorkOrdersView` 620, `Header` 554 | Dividir y extraer componentes base |
| 10 | Sin biblioteca de componentes | Solo `Paginacion` en `components/ui` | Botón, modal, tabla, campo, insignia de estado |
| 11 | Nombres en inglés y español mezclados | `QuotesView`, `WorkOrdersView`, `CRMView` junto a `CarteraView` | Unificar |
| 12 | Efecto vidrio sobre foto de fondo | Legibilidad variable | Medir contraste; ofrecer fondo liso por defecto |
| 13 | Sin recorrido inicial | Un usuario nuevo no sabe por dónde empezar | Lista de primeros pasos en el Dashboard |

**Nota de UX: 6,5.** La navegación y los detalles están cuidados; el problema es de **cantidad** (demasiado para el tamaño del negocio) y de **contexto de uso** (falta el móvil del técnico).

---

## 8. Inteligencia artificial

| Uso | Dónde | Modelo | Estado |
|---|---|---|---|
| Borrador de respuesta de WhatsApp | `whatsapp.service.ts`, `agentes.service.ts` | Haiku 5.5 | Funciona |
| Calificación de intención (0–50) | `whatsapp.service.ts` | Haiku 5.5 | Funciona; lee JSON "a mano" |
| Asistente del sistema | `asistente.service.ts` | Haiku 5.5 | Funciona; 1 uso |
| Agentes de seguimiento, calificación, reactivación y Meta | `agentes.service.ts` | **Reglas, no IA** | — |

**Hallazgos**

1. **El panel de consumo calcula con precios 10 veces mayores.** Usa por defecto US$ 1 y US$ 5 por millón de tokens (`consumo-ia.service.ts:28-29`), que eran los de Haiku 4.5. Haiku 5.5 cuesta **US$ 0,10 y US$ 0,50**. Salvo que las variables estén puestas en Render, el costo y el saldo mostrados están inflados.
2. **Riesgo de respuestas cortadas.** Haiku 5.5 razona antes de responder por defecto, y ese razonamiento cuenta dentro de `max_tokens`. Con límites de 200 a 250 tokens, la respuesta visible puede llegar vacía o incompleta. Hay que probarlo; la corrección es bajar el esfuerzo (`effort: "low"`) y subir el límite.
3. **JSON sin garantía.** La intención se extrae buscando la primera llave en el texto. La API ofrece salidas estructuradas con esquema, que eliminan ese caso.
4. **Sin caché de instrucciones.** El asistente reenvía todo en cada pregunta. Con los precios de Haiku no vale la pena optimizar todavía.
5. **Sin tope de gasto.** Hay límite de 20 mensajes por minuto, pero no un máximo diario.
6. **Llamadas por `fetch` directo.** Existe SDK oficial para TypeScript, con reintentos y errores tipados.
7. **Instrucciones con un negocio equivocado** (ver módulo WhatsApp).
8. **Sin evaluación.** No hay un conjunto de conversaciones de prueba para saber si un cambio de instrucciones mejora o empeora.

**Costo real:** una pregunta al asistente gastó 742 tokens de entrada y 523 de salida, unos **US$ 0,0003**. Mil preguntas al mes cuestan unos 35 centavos de dólar. El costo de la IA no es un problema para este negocio.

**Dónde sí aportaría la IA en un taller**

- **Leer la foto del equipo averiado** que manda el cliente y proponer el tipo de servicio.
- **Redactar el informe técnico** a partir de las notas sueltas del técnico.
- **Proponer la cotización** a partir de la conversación y el catálogo, para que el asesor solo revise.
- **Resumir el historial de un equipo** antes de una visita.

Para esas cuatro haría falta uso de herramientas y entrada de imágenes; hoy ninguna está construida.

---

## 9. Landing page

**Nota: 8,0.** Es la pieza más terminada del proyecto.

| Aspecto | Resultado |
|---|---|
| Velocidad | HTML de 11,5 KB comprimido; 0,67 s; HTTP/2; 53,9 KB de CSS y 9,2 KB de JavaScript |
| Imágenes | 46 con carga diferida y varios tamaños; formato WebP |
| SEO | Título, descripción y canónica correctos; un solo `<h1>`; `es-PE`; 287 URLs en el sitemap; datos estructurados; `llms.txt` |
| Seguridad | Política de contenido estricta, HSTS con *preload*, sin scripts de terceros |
| Conversión | 21 enlaces a WhatsApp y 5 de llamada en la portada |
| Catálogo | 288 páginas generadas, 138 productos con precio |

**Problemas**

| # | Problema | Impacto | Corrección |
|---|---|---|---|
| 1 | **No envía solicitudes al CRM** | Cada lead de la web se pierde para el sistema | Definir `PUBLIC_CRM_API` y añadir el dominio de la API a `connect-src` en `public/_headers:3` |
| 2 | **Sin analítica** | No se sabe cuánta gente entra ni de dónde | Cloudflare Web Analytics (gratis, sin cookies) |
| 3 | **Sin píxel de Meta** | Con anuncios activos, Meta no puede optimizar ni medir | Píxel + API de conversiones. Exige ampliar la política de contenido y un aviso de cookies |
| 4 | Formulario depende de formsubmit.co | Un tercero gratuito recibe datos de clientes | Enviar solo a la API propia, que ya reenvía por correo |
| 5 | Sin CAPTCHA | Spam en el formulario | Cloudflare Turnstile |
| 6 | Teléfonos distintos entre landing y Facebook | La landing muestra 946 897 942 como segundo número; la Página usa 939 681 960 | Unificar |
| 7 | Seis imágenes JPG de 290 a 413 KB | Peso innecesario | Pasarlas por el optimizador |
| 8 | Sin perfil de Google Business enlazado | Para un taller local es el canal de mayor intención | Crear o reclamar la ficha y pedir reseñas |
| 9 | Catálogo duplicado | Los precios viven solo en la landing | Que el sistema sea la fuente y la landing lo lea al construirse |
| 10 | Sin página de casos ni testimonios | Las fotos reales están guardadas sin usar | Galería de trabajos |

---

## 10. Despliegue: opciones, planes y precios

### Cómo debería quedar

```
                 Cloudflare (DNS, CDN, protección)
                              │
    ┌─────────────────────────┼─────────────────────────┐
    ▼                         ▼                         ▼
hidrofluidservice.com   app.hidrofluidservice.com   api.hidrofluidservice.com
Landing (Astro)         Web (Next.js)               API (NestJS, siempre activa)
                                                         │
                                          ┌──────────────┼──────────────┐
                                          ▼              ▼              ▼
                                   Neon (PostgreSQL)  R2 (fotos)   Brevo · Meta · Claude
```

Usar `api.hidrofluidservice.com` en vez de `hidrofluid-api-lfs8.onrender.com` permite cambiar de proveedor sin tocar la landing, Meta ni la web.

### Cuatro planes

| | **A. Gratis** | **B. Mínimo serio** ✅ | **C. Un servidor propio** | **D. Profesional** |
|---|---|---|---|---|
| Landing | Cloudflare | Cloudflare | Cloudflare | Cloudflare |
| Web | Cloudflare Workers | Cloudflare Workers | En el servidor | Vercel Pro |
| API | Render gratis + despertador | **Render Starter** | En el servidor | Render Standard |
| Base | Neon gratis | Neon gratis | PostgreSQL en el servidor | Neon de pago |
| Archivos | R2 gratis | R2 gratis | R2 gratis | R2 |
| **Costo mensual** | **US$ 0** | **≈ US$ 7** | **≈ € 5–7** | **≈ US$ 35–50** |
| API siempre activa | No del todo | Sí | Sí | Sí |
| Trabajo de mantenimiento | Bajo | Bajo | **Alto** | Bajo |
| Para quién | Demo de tesis | **Hidrofluid hoy** | Quien sepa administrar Linux | Varias empresas cliente |

**Recomiendo el plan B.** El único gasto necesario es la API siempre activa: sin ella WhatsApp y el formulario web no son fiables. Son unos **S/ 26 al mes**.

**Notas sobre cada pieza**

- **Render:** el plan gratis duerme a los 15 minutos; Starter cuesta alrededor de US$ 7 y no duerme, con 512 MB de memoria.
- **Vercel:** su plan gratuito es solo para uso personal no comercial. Un sistema para una empresa necesita el plan Pro (unos US$ 20 por usuario) o ir a otro proveedor. Por eso propongo Cloudflare para la web.
- **Cloudflare Workers:** gratis hasta 100 000 peticiones al día; el plan de pago cuesta US$ 5. Next.js se despliega con el adaptador OpenNext. **No lo he probado con este proyecto**: `next-auth` y el *middleware* pueden pedir ajustes. Si da problemas, la alternativa es un segundo servicio en Render (otros US$ 7).
- **Neon:** el plan gratis da 1 GB por proyecto según su documentación; la base pesa 9 MB. Sobra por años.
- **Hetzner (plan C):** subió precios dos veces en 2026 y sus planes más baratos aparecen sin disponibilidad. Además exige administrar el servidor, las actualizaciones y los respaldos. No lo recomiendo para este equipo.

### Lo que Cloudflare ofrece gratis y conviene usar

| Servicio | Para qué |
|---|---|
| **Turnstile** | CAPTCHA invisible en el formulario de la landing |
| **Web Analytics** | Visitas de la landing sin cookies |
| **R2** | Fotos de órdenes y respaldos (10 GB gratis, sin cobro por descarga) |
| **Access (Zero Trust)** | Una puerta de acceso extra delante de `app.` (hasta 50 usuarios) |
| **Reglas de límite de peticiones** | Proteger `/auth/login` y `/publico` antes de llegar a la API |
| **Workers con programación** | Ejecutar los agentes cada hora y el respaldo semanal |
| **Email Routing** | Recibir `cotizaciones@` y reenviarlo |

### Costo mensual total estimado para Hidrofluid

| Concepto | Costo |
|---|---|
| API siempre activa (Render Starter) | ≈ US$ 7 |
| Web, landing, DNS, archivos (Cloudflare) | US$ 0 |
| Base de datos (Neon) | US$ 0 |
| Correo transaccional (Brevo, 300 al día) | US$ 0 |
| Claude (Haiku 5.5) | < US$ 1 |
| WhatsApp (plantillas de marketing) | ≈ US$ 0,07 por mensaje; respuestas dentro de las 24 h, según volumen |
| Facturación electrónica (si se integra) | S/ 29 a 70 |
| Dominio | ≈ US$ 1 (prorrateado) |
| **Total sin publicidad** | **≈ S/ 60 a 130 al mes** |

Las tarifas de WhatsApp cambiaron en octubre o noviembre de 2026 y las fuentes no coinciden; hay que confirmarlas en la página de Meta.

### Operación mínima que falta

1. **CI** en GitHub Actions: lint, tipos, pruebas y build en cada *pull request*.
2. **Monitor de disponibilidad** con aviso por correo o WhatsApp.
3. **Registro de errores** (Sentry tiene plan gratuito).
4. **Respaldo semanal** a R2 y una restauración de prueba.
5. **Entorno de pruebas:** una rama de Neon y un servicio aparte, para no probar en producción.
6. **Migraciones fuera del arranque:** hoy `migrate deploy` y el alta del administrador corren al iniciar el servidor.
7. **Procedimiento de incidentes:** una página con qué revisar, en qué orden y a quién avisar.

---

## 11. Qué quitar, qué fusionar y qué falta

### Quitar o esconder

| Qué | Por qué |
|---|---|
| Visor de base de datos (del menú) | Herramienta de soporte; no es del negocio |
| Generador DOCX (`cotizaciones/docx`, `pizzip`) | La web solo descarga PDF |
| Acciones no ejecutables (`CREAR_COTIZACION`, `CAMBIAR_ETAPA`, `AJUSTAR_PRESUPUESTO`) | Prometen algo que no existe; implementarlas o quitarlas |
| `PlataformaAds.GOOGLE` y `TIKTOK` | Sin uso |
| Caché persistente en `api.ts` | Ningún llamador la activa |
| Scripts `.ps1` | El equipo trabaja en Mac |
| `CEREBRO TESIS/` y `docs/archivo-v1/` | Desactualizados; archivar fuera del repositorio |

### Fusionar

| De | A |
|---|---|
| Leads + Clientes + Cartera | **Contactos** (pestañas: Embudo, Todos, Cartera) |
| Campañas + Meta Ads | **Publicidad** |
| Mapa de obras | Pestaña dentro de **Órdenes** |
| Centro de Agentes + Asistente | **Asistente**: bandeja de pendientes y chat en un mismo lugar |

**Menú resultante (9 entradas):** Inicio · Contactos · WhatsApp · Cotizaciones · Órdenes · Equipos · Calendario · Publicidad · Asistente.

### Qué falta implementar, por prioridad

**Imprescindible para que el taller lo use**

1. **Equipos del cliente:** ficha, historial de servicios, garantía, etiqueta con código QR.
2. **Evidencias en la orden:** fotos antes y después, lista de verificación, firma, informe en PDF.
3. **Vista móvil del técnico** (aplicación web instalable).
4. **Catálogo de servicios y productos** con precios, usado al cotizar.
5. **Recuperación de contraseña, bloqueo por intentos y segundo factor.**

**Importante**

6. **Enlace público de cotización** con aprobación en un clic.
7. **Pagos:** adelantos, saldos y estado de cuenta por cliente.
8. **Costos por orden** (repuestos y horas) y margen real.
9. **Mantenimiento preventivo programado** con recordatorios automáticos.
10. **Recepción de fotos por WhatsApp.**
11. **Tareas programadas** para agentes, vencimientos y sincronización.
12. **Bitácora de auditoría.**
13. **Avisos** al asignar una orden o al llegar un lead.

**Deseable**

14. Facturación electrónica (Nubefact u otro proveedor autorizado).
15. Encuesta de satisfacción al cerrar la orden.
16. Inventario básico de repuestos.
17. Exportación a Excel e informe mensual automático.
18. Consulta de RUC para autocompletar clientes.
19. Base de conocimiento de reparaciones.

### Sobre llamarlo "SaaS"

El sistema es de **una sola empresa**: no hay separación de datos por organización, planes ni cobro. Convertirlo en un producto para varios talleres implica añadir `organizacionId` a todas las tablas, aislar los datos, y construir registro, facturación y soporte. Es un proyecto distinto. Para la tesis conviene describirlo como "sistema a medida con arquitectura preparada para evolucionar a SaaS".

---

## 12. Cumplimiento en Perú (para validar con un profesional)

| Tema | Situación | Qué revisar |
|---|---|---|
| **IGV** | El sistema lo aplica solo al pagar con tarjeta | Confirmar con el contador cómo deben mostrarse los precios y el impuesto |
| **Comprobantes electrónicos** | El sistema genera cotizaciones, no facturas | Si se quiere emitir desde aquí, hace falta un proveedor autorizado por SUNAT |
| **Datos personales (Ley 29733)** | Se guardan nombres, teléfonos, correos y conversaciones | Política de privacidad, consentimiento y registro del banco de datos |
| **Correo comercial no solicitado (Ley 28493)** | El GeoScraper envía presentaciones a correos públicos | Requisitos de identificación del remitente, rotulado del asunto y baja |
| **WhatsApp Business** | El sistema ya exige consentimiento y ventana de 24 h | Mantenerlo; no enviar plantillas a quien no aceptó |
| **Imágenes generadas con IA** | Banner y publicaciones de Facebook | Etiquetarlas como contenido de IA, sobre todo en anuncios pagados |

---

## 13. Comparación con productos del mercado

| | **Hidrofluid ARM** | **Kommo** | **Odoo** | **Jobber o similar** |
|---|---|---|---|---|
| Qué es | Sistema a medida | CRM centrado en WhatsApp | Suite de gestión modular | Gestión de servicios en campo |
| CRM y embudo | Sí | Sí, muy maduro | Sí | Básico |
| WhatsApp | Sí | Sí, su punto fuerte | Con módulos | Limitado |
| Cotización con formato peruano | **Sí** | No | Con localización | No |
| Órdenes de trabajo | Sí, sin evidencias | No | Sí | **Sí, muy completo** |
| Equipos del cliente | No (falta) | No | Sí | Sí |
| Aplicación móvil del técnico | No | Sí (ventas) | Sí | **Sí** |
| Facturación SUNAT | No | No | Con módulo | No |
| Costo | ≈ US$ 7 al mes + mantenimiento propio | ≈ US$ 15–25 por usuario | No verificado | No verificado |

**Lectura:** para solo CRM y WhatsApp, Kommo con dos usuarios costaría US$ 30 a 50 al mes y funciona desde el primer día. Lo que ningún producto barato da es **cotización peruana + orden de trabajo + historial del equipo en un mismo flujo**. Ahí está la razón de ser del sistema propio, y por eso Equipos y Evidencias son las piezas que hay que terminar.

---

## 14. Hoja de ruta

### Semana 1 — Que funcione de verdad
- [ ] Cambiar la contraseña del administrador.
- [ ] API en plan siempre activo y dominio `api.hidrofluidservice.com`.
- [ ] Publicar la web en `app.hidrofluidservice.com`.
- [ ] Conectar la landing al CRM y añadir Turnstile.
- [ ] Autenticar el dominio en Brevo; remitente `cotizaciones@hidrofluidservice.com`.
- [ ] `npm audit fix` y actualizar Next.js.
- [ ] Corregir CORS, precios de Claude e instrucciones del negocio.
- [ ] Completar teléfono y correo de los 9 clientes.
- [ ] Monitor de disponibilidad.

### Mes 1 — Que el taller lo adopte
- [ ] CI en GitHub Actions.
- [ ] Bloqueo por intentos, recuperación de contraseña, sesión corta con renovación.
- [ ] Módulo de Equipos.
- [ ] Evidencias en la orden (fotos a R2, firma, informe PDF).
- [ ] Vista móvil del técnico.
- [ ] Fusionar menús (de 16 a 9 entradas).
- [ ] Crear usuarios reales y registrar las primeras 5 órdenes con el dueño al lado.
- [ ] Analítica en la landing y píxel de Meta.

### Trimestre — Que dé valor medible
- [ ] Catálogo de servicios e ítems estructurados.
- [ ] Enlace público de cotización.
- [ ] Pagos y costos por orden.
- [ ] Tareas programadas y mantenimiento preventivo.
- [ ] Bitácora de auditoría.
- [ ] Recepción de fotos por WhatsApp y propuesta de servicio con IA.
- [ ] Pruebas de extremo a extremo de 5 flujos.
- [ ] Respaldo probado y procedimiento de incidentes.

### Indicadores para saber si va bien
| Indicador | Hoy | Meta a 3 meses |
|---|---|---|
| Usuarios activos por semana | 0 | 3 |
| Órdenes registradas | 0 | Todas las del taller |
| Leads de la web en el CRM | 0 % | 100 % |
| Tiempo de primera respuesta a un lead | Sin medir | Menos de 2 horas |
| Disponibilidad de la API | Sin medir | 99,5 % |
| Clientes con teléfono o correo | 0 de 9 | Todos |

---

## 15. Correcciones a cosas que dije antes

- **Bloqueo por intentos fallidos:** el 9 de noviembre advertí que "5 intentos fallidos bloquean la cuenta 15 minutos". Es **falso**: ese bloqueo no existe en el código. Lo que hay es un límite de 20 intentos por minuto por dirección IP.
- **Identificador de la Página de Facebook:** el número que di como ID (`61596192249627`) es el de la URL del perfil. En las URL de anuncios la Página aparece como `1488539571011625`. Hay que confirmar cuál pide cada API al conectar el sistema.
- **Web en Vercel:** en la sustentación se presenta como desplegada. Hoy **no está publicada en ningún sitio**; conviene decir "despliegue preparado" o publicarla antes.

---

## 16. Fuentes

**Infraestructura**
- [Render — planes de cómputo](https://render.com/docs/compute-plans.md) · [Render — precios](https://render.com/pricing.md)
- [Neon — límites del plan gratuito](https://neon.com/faqs/free-plan-limits-and-quotas) · [Neon — precios 2026 (Activepieces)](https://www.activepieces.com/blog/neon-pricing-2026-plans-free-tier-limits-and-costs)
- [Vercel — política de uso justo](https://vercel.com/docs/limits/fair-use-guidelines) · [Vercel — plan Pro](https://vercel.com/docs/plans/pro-plan)
- [Cloudflare Workers — precios](https://developers.cloudflare.com/workers/about/pricing) · [Límites del plan gratuito (Temps)](https://temps.sh/blog/cloudflare-pages-free-tier-limits-2026)
- [Hetzner — ajuste de precios](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) · [Disponibilidad de planes (Bitdoze)](https://www.bitdoze.com/hetzner-cloud-cost-optimized-plans/)

**Mensajería y publicidad**
- [Meta — precios de WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp/pricing) · [Tarifas por país (Zernio)](https://zernio.com/whatsapp-api-pricing) · [Cambios de octubre 2026 (Gupshup)](https://partner-docs.gupshup.io/changelog/october-2026)

**Productos comparables y facturación**
- [Kommo — precios (Capterra)](https://www.capterra.com/p/120048/Kommo/pricing/) · [Kommo — reseña 2026 (SetSmart)](https://setsmart.io/blog/kommo-review)
- [Facturación electrónica en Perú — proveedores (KOM)](https://kom.pe/facturacion-electronica-woocommerce-proveedores/) · [Nubefact — noticias tributarias](https://blog.nubefact.com/noticias-tributarias)

**Modelos de Claude:** tabla de modelos y precios de la documentación de la API de Anthropic (consultada el 3 de noviembre de 2026).
