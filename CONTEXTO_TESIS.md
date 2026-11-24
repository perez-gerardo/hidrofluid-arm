# Contexto de la tesis y del sistema — Hidrofluid Service AI (ARM)

> Informe preparado el 24 de noviembre de 2026 a partir del repositorio (`main`, último commit `1f05050` + rama `gerardo/frontend-glass` `d06cc03`), la monografía V4 (PDF de 138 páginas, 2 nov 2026), la guía de sustentación, la documentación de `docs/`, las notas del proyecto y comprobaciones de solo lectura en producción.
> **Omitido a propósito:** contraseñas, tokens, claves, contenido de `.env`, nombres completos de personas y datos de clientes.
> **Estados:** [IMPLEMENTADO] existe en el código y funciona · [PARCIAL] existe pero incompleto o no operativo en producción · [PLANEADO] documentado como trabajo previsto · [IDEA] mencionado sin compromiso · "No encontrado" = no hay evidencia.

---

## 1. La tesis

**Tipo:** Proyecto de fin de carrera, carrera de Diseño y Desarrollo de Software, Departamento de Tecnología Digital, Instituto Superior Tecnológico TECSUP (Lima). Dos estudiantes, un asesor docente.

**Título (monografía V4):** *Implementación de un sistema web para la gestión de servicios y automatización de marketing para la empresa HIDROFLUID SERVICE S.A.C.*

**Nombre del sistema:** Hidrofluid Service AI, presentado como sistema **ARM (Agentic Relationship Management)**: agentes que proponen acciones y personas que las aprueban.

### Problema
La empresa (taller de mantenimiento, reparación y fabricación de equipos hidráulicos en Santa Anita, Lima) no tenía un proceso sistemático para captar y atender clientes. La monografía identifica cuatro problemas:

1. Captación dependiente de referidos, sin prospección ordenada.
2. Inversión publicitaria sin medición del retorno (los anuncios reportan clics, no ventas).
3. Consultas de WhatsApp atendidas a mano, sin registro del tiempo de respuesta ni seguimiento.
4. Contactos, cotizaciones y órdenes dispersos en hojas de cálculo y mensajería, sin control de estado ni calendario común.

### Objetivo general
Implementar un sistema web que integre prospección de clientes, campañas publicitarias, atención de consultas, cotizaciones y operación de servicios, con agentes de IA supervisados por el personal.

### Objetivos específicos (monografía)
1. Prospección geográfica con OpenStreetMap: negocios por rubro y distancia, puntaje explicable, importación sin duplicados.
2. Proceso comercial por etapas (prospecto → lead → calificado → cliente / perdido), con origen y tiempos de primer contacto.
3. Cotizaciones con validación RUC/DNI (SUNAT), factura o boleta, IGV según método de pago, PDF oficial y vista previa; conversión a órdenes de trabajo en calendario.
4. Integración con Meta (Marketing API y WhatsApp Cloud API) con consentimiento del contacto.
5. Agentes con Anthropic Claude que propongan respuestas, cotizaciones y cambios de etapa con aprobación humana; retorno real de la publicidad vía Conversions API.

### Hipótesis
**No encontrado.** La monografía no formula hipótesis ni indicadores con línea base y meta.

### Alcance
- **Incluido:** los módulos de la sección 3 marcados [IMPLEMENTADO].
- **Excluido explícitamente (monografía §1.3.2):** Google Ads / TikTok / LinkedIn Ads; publicación orgánica y generación de imágenes (retiradas en la reorientación); contabilidad, reportes financieros y exportación a hojas de cálculo; **gestión de equipos (modelo existe, sin interfaz)**; calculadora inversa de inversión publicitaria; emisión de comprobantes electrónicos SUNAT y cobros; edición de la landing desde el sistema; otras fuentes de prospección (Google Places).

### Metodología
- **Gestión:** Scrum adaptado. Fase 1 (marzo–julio 2026): 6 sprints de 1–2 semanas, "base operativa". Fase 2 (septiembre–diciembre 2026): 7 sprints de 2 semanas tras una revisión que reorientó el proyecto a ARM. Product Owner declarado: el asesor académico (no la empresa).
- **Requerimientos:** documentos reales de la empresa (59 cotizaciones 2023–2026, 9 clientes), diagnóstico y revisión de soluciones similares. La monografía lista **11 requerimientos funcionales** (RF-AUT-01, RF-CLI-01/02, RF-GEO-01/02, RF-COT-01/02/03, RF-OT-01, RF-CAL-01, RF-ARM-01), **7 no funcionales** y **13 historias de usuario** (HU-01 a HU-14, falta HU-13).
- **Validación:** pruebas unitarias y de extremo a extremo; simulación de operación (4 empresas y 2 personas naturales); carga de datos reales. **Pruebas de aceptación con la empresa: [PLANEADO]** para la puesta en producción.

### Estado del documento
| Parte | Estado |
|---|---|
| Cap. I Diagnóstico (problema, objetivos, alcance) | Escrito |
| Cap. II Marco contextual (empresa, fundamentos, interesados, selección tecnológica, soluciones similares) | Escrito |
| Cap. III Propuesta (arquitectura, componentes, módulos, Scrum, Gantt) | Escrito |
| Cap. IV Desarrollo (requerimientos, análisis, diseño, sprints, verificación, despliegue) | Escrito; Sprint 7 "en curso" |
| Cap. V Producto final (manuales de usuario por rol y manual del sistema) | Escrito |
| Conclusiones, recomendaciones, referencias, anexos | **No encontrado como capítulo propio** en el índice |
| Pre-sustentación | Realizada (semana 12, inicios de noviembre 2026) |
| Entrega a la empresa y acta de conformidad | [PLANEADO] enero 2027 |
| Fecha de sustentación final | **No encontrada** |

**Requisitos conocidos de la evaluación:** exposición ≤ 10 min, demo ≤ 5 min, ~5 min de preguntas (20 min en total); mostrar objetivos, problema, alcance, requerimientos principales, Gantt, arquitectura y despliegue, conclusiones al final; tener a mano Ishikawa, diagrama ER, tabla de evaluación de herramientas, casos de uso y diagramas de procesos. Los evaluadores preguntan por tipo de arquitectura y patrones, por qué frontend y backend están separados, un requerimiento funcional y qué fue lo más difícil de diseñar.

**Inconsistencias del documento con el código o la realidad:**
- Dice que la web está publicada en Vercel desde el 2 nov 2026: **hoy Vercel responde 404** y el dominio `app.` no resuelve.
- Describe a la empresa con servicios "eléctricos y de refrigeración"; según la propia empresa (oct 2026) el foco es hidráulica, fabricación de equipos de taller y calibración de torquímetros.
- Afirma 149 pruebas unitarias; la ejecución del 15 nov dio 163.

---

## 2. Contexto y usuarios

**Cliente:** HIDROFLUID SERVICE S.A.C., pyme peruana con taller propio en Santa Anita (Lima), más de 10 años. Vende, mantiene, repara y fabrica equipos hidráulicos y de taller (gatas, prensas, elevadores, plumas, soportes de motor, hidrolavadoras) y calibra torquímetros. Atiende a empresas (talleres, transporte, industria, minería) y personas naturales. Tamaño del equipo: **no encontrado** (el sistema tiene 1 usuario real).

**Roles del sistema**
| Rol | Uso previsto |
|---|---|
| ADMIN | Todo, incluidos usuarios y credenciales de integraciones |
| GERENTE | Comercial y operación completa, sin administrar credenciales ni usuarios |
| TECNICO | Solo sus órdenes de trabajo y su calendario |

**Procesos de negocio cubiertos (de punta a punta)**
```
Captar:    GeoScraper / anuncios de Meta / formulario web / WhatsApp entrante
             → contacto con origen y puntaje
Convertir: embudo (prospecto → lead → calificado → cliente)
             → conversación de WhatsApp → cotización (PDF, correo o WhatsApp)
             → enviada → aprobada / rechazada / vencida / renovada
             → venta reportada a Meta (Conversions API)
Operar:    cotización aprobada → orden de trabajo (servicio o fabricación, técnico, prioridad)
             → diagnóstico → trabajo realizado → completada
             → calendario y mapa de obras → indicadores
Agentes:   reglas detectan situaciones (seguimiento, lead sin atender, reactivación,
             campaña ineficiente, chat sin responder) → propuesta → humano aprueba → se ejecuta
```

**Hoy sin el sistema (según la monografía):** cotizaciones en documentos individuales en Google Drive, contactos en hojas de cálculo, WhatsApp en teléfonos personales, órdenes coordinadas por mensajes, captación por referidos.

**Mejora esperada (no cuantificada en el documento):** respuesta más rápida a consultas, seguimiento de cada oportunidad, medición del retorno de la publicidad, control del estado de cotizaciones y órdenes, programación del personal técnico.

**Uso real en producción (consulta del 15 nov 2026):** 1 usuario; 9 clientes importados (ninguno con teléfono ni correo); 59 cotizaciones (58 históricas); **0 órdenes, 0 actividades, 0 conversaciones, 0 propuestas de agentes, 0 búsquedas**; 1 campaña; 1 consulta al asistente.

---

## 3. El sistema

### Arquitectura
Cliente-servidor en tres capas, monorepo con npm workspaces + Turborepo.

```
[Navegador] ── Next.js (apps/web) ──HTTPS/JSON + SSE──▶ NestJS (apps/api) ──Prisma──▶ PostgreSQL (Neon)
                                                            │
                         Meta Graph / Marketing / WhatsApp Cloud / Conversions API
                         Anthropic Claude · Brevo (correo) · OpenStreetMap (Overpass, Nominatim)
                                                            ▲
[Landing Astro, repositorio aparte] ──POST /publico/solicitudes──┘   [Webhooks de Meta] ──firma HMAC──┘
```
- API REST con prefijo `/api/v1`, respuestas envueltas `{ exito, datos }`, eventos en tiempo real por SSE.
- La web obtiene un JWT al iniciar sesión (Auth.js con credenciales) y lo envía en cada petición.
- Un solo proceso de API: caché y bus de eventos en memoria.

### Stack (versiones instaladas)
| Capa | Tecnología |
|---|---|
| Lenguaje | TypeScript 5 · Node ≥ 20 |
| Backend | NestJS 11.1, Passport-JWT, class-validator, helmet, throttler, pdfmake 0.2, pizzip (DOCX) |
| ORM / BD | Prisma 5.22 · PostgreSQL 18.7 (Neon) · PostgreSQL 16 en Docker para local |
| Frontend | Next.js 15.5, React 19.2, Auth.js (next-auth 5.0 **beta**), Tailwind 4.3, axios 1.20, react-hook-form + zod, Recharts, Leaflet, @hello-pangea/dnd |
| IA | Claude Haiku 5.5 por `fetch` directo a la API de Anthropic |
| Integraciones | Meta Graph API v25.0, WhatsApp Cloud API, Brevo, OpenStreetMap |
| Pruebas | Jest, ts-jest, supertest, jest-mock-extended |
| Landing | Astro 7, sitemap, sharp (repositorio y despliegue aparte, Cloudflare) |

### Módulos
| Módulo | Qué hace | Estado | Entidades |
|---|---|---|---|
| Autenticación | Login, perfil, cambio de contraseña, roles; límite de 20 intentos/min por IP | [IMPLEMENTADO] — sin bloqueo por intentos, sin 2FA, sin recuperación de contraseña | User |
| Usuarios (Staff) | CRUD de usuarios, reactivar, proteger al último admin | [IMPLEMENTADO] | User |
| Clientes (CRM) | Alta con validación RUC/DNI, etapas, origen, puntaje, desactivación lógica | [IMPLEMENTADO] | Cliente |
| Leads (embudo) | Tablero por etapas con arrastrar y soltar | [IMPLEMENTADO] | Cliente |
| Cartera | Clientes reales con totales cotizados y aprobados | [IMPLEMENTADO] | Cliente, Cotizacion, OrdenTrabajo |
| GeoScraper | Negocios por rubro y radio (OSM), mapa, puntaje, importación, historial | [IMPLEMENTADO] — 0 usos en producción | BusquedaGeo, Cliente |
| Correo de presentación | Envío masivo con plantilla desde el GeoScraper (Brevo) | [IMPLEMENTADO] | Cliente (notas) |
| Cotizaciones | Numeración segura, IGV, factura/boleta, PDF y DOCX, vista previa, envío por correo, estados, renovación | [IMPLEMENTADO] | Cotizacion, Cliente |
| Servicios frecuentes al cotizar | Lista de conceptos con precio base para agregar con un clic | [PARCIAL] — lista fija en el frontend, no catálogo en BD | — |
| Órdenes de trabajo | Desde cotización aprobada; técnico, prioridad, tipo (servicio/fabricación), lugar, diagnóstico, cierre | [IMPLEMENTADO] — sin fotos, firma ni materiales; 0 usos | OrdenTrabajo, Cotizacion, User, Equipo |
| Mapa de obras | Órdenes en curso geocodificadas y fabricaciones en taller | [IMPLEMENTADO] | OrdenTrabajo, Cliente |
| Calendario y actividades | Llamadas, visitas, seguimientos, reuniones + órdenes | [IMPLEMENTADO] | Actividad, OrdenTrabajo |
| Dashboard | Indicadores operativos y comerciales, panel ARM | [IMPLEMENTADO] | Varias |
| Campañas y Meta Ads | Alta, sincronización con Marketing API, métricas diarias, pausar, ROAS con ventas aprobadas | [IMPLEMENTADO] — 1 campaña en producción | Campana, MetricaDiaria, Cliente |
| Publicaciones en Facebook | Publicar en la página y listar publicaciones | [IMPLEMENTADO] | ConfiguracionMeta |
| WhatsApp | Bandeja, ventana de 24 h, plantillas, consentimiento, envío de PDF e imágenes, sugerencia con Claude | [IMPLEMENTADO] en código · [PARCIAL] en producción (número no confirmado en el servidor publicado; archivos entrantes no se descargan) | Conversacion, Mensaje, Cliente |
| Webhooks de Meta | Leads de formularios y mensajes de WhatsApp con firma HMAC | [IMPLEMENTADO] | Cliente, Mensaje |
| Conversions API | Reporta la venta a Meta al aprobar una cotización | [IMPLEMENTADO] — requiere dataset configurado | Cotizacion |
| Centro de Agentes | 5 agentes (seguimiento, calificación, reactivación, Meta, atención); bandeja de aprobación | [PARCIAL] — 4 son reglas fijas, 1 usa Claude para redactar; 3 tipos de acción no ejecutables; sin ejecución programada | AccionAgente |
| Calificación de intención | Claude puntúa la conversación (0–50) | [IMPLEMENTADO] | Cliente |
| Asistente | Chat de solo lectura con datos del sistema, historial por usuario | [IMPLEMENTADO] | ConversacionAsistente, MensajeAsistente |
| Consumo de Claude | Tokens, costo estimado, saldo de crédito | [IMPLEMENTADO] — precios por defecto desactualizados | UsoIA |
| Configuración / integraciones | Estado real de cada integración, credenciales de Meta cifradas | [IMPLEMENTADO] | ConfiguracionMeta |
| Visor de base de datos | Conteos y muestras paginadas de las tablas | [IMPLEMENTADO] | Varias |
| Búsqueda global y tiempo real | Buscador en la barra; refresco automático por SSE | [IMPLEMENTADO] | Varias |
| Formulario web → CRM | `POST /publico/solicitudes` crea lead con origen WEB | [IMPLEMENTADO] en la API · [PARCIAL] en producción (la landing publicada no lo envía) | Cliente |
| Equipos del cliente | Historial por equipo | [PARCIAL] — solo modelo de datos (5 filas), sin API ni pantalla | Equipo |
| Google Ads / TikTok Ads | — | [PLANEADO] fuera de alcance (enum existe) | Campana |
| Facturación electrónica SUNAT | — | [IDEA] fuera de alcance | — |
| Pagos y cobranzas | — | No encontrado | — |
| Calculadora inversa de inversión | — | [PLANEADO] en el diseño inicial, fuera de alcance | — |

### Modelo de datos (16 tablas)
```
User 1─* OrdenTrabajo (técnico)        Cliente 1─* Cotizacion 1─0..1 OrdenTrabajo
User 1─* Actividad (responsable)       Cliente 1─* OrdenTrabajo *─0..1 Equipo
User 1─* BusquedaGeo                   Cliente 1─* Equipo
User 1─* AccionAgente (revisor)        Cliente 1─* Actividad
User 1─* ConversacionAsistente 1─* MensajeAsistente
Cliente 1─0..1 Conversacion 1─* Mensaje
Cliente *─0..1 Campana 1─* MetricaDiaria
Cliente 1─* AccionAgente
ConfiguracionMeta (fila única)          UsoIA (registro de llamadas a Claude)
```
Enumeraciones principales: Rol, TipoCliente, TipoComprobante, EstadoCotizacion (BORRADOR → ENVIADA → APROBADA/RECHAZADA/VENCIDA → CONVERTIDA_OT), EstadoOT, Prioridad, EtapaComercial, OrigenContacto, TipoTrabajo, TipoAccion, EstadoAccion. Ítems de la cotización en JSON; dinero en `Decimal(10,2)`; 16 migraciones; 56 índices.

### Roles, permisos y autenticación
- JWT firmado (7 días), validado en cada petición contra la base (usuario activo).
- `RolesGuard` por controlador; el técnico solo ve y edita sus órdenes (control en el servicio) y no puede cancelar, reasignar ni fijar costos.
- El frontend repite el mapa de permisos en el *middleware* para redirigir.
- Contraseñas con bcrypt. Sin 2FA, sin bloqueo por intentos, sin revocación de sesión.

---

## 4. Aspectos operativos

### Ambientes y despliegue
| Ambiente | Estado |
|---|---|
| Local | Docker Compose con PostgreSQL 16; web :3000, API :3001; datos de demostración por scripts |
| Pruebas | Base local `hidrofluid_test` para las pruebas e2e |
| Desarrollo / staging compartido | **No encontrado** |
| Producción — BD | Neon (us-east-2), plan gratuito |
| Producción — API | Render, plan gratuito (`render.yaml`); duerme tras 15 min: **67 s** para la primera respuesta (24 nov) |
| Producción — Web | **No publicada** (Vercel 404, `app.hidrofluidservice.com` no resuelve) |
| Landing | Cloudflare, despliegue automático al hacer push a `main` de su repositorio |

Al arrancar, la API ejecuta `prisma migrate deploy` y el alta del administrador.

### Gestión de cambios
- Git en GitHub (repositorio privado). Ramas: `main` y `gerardo/frontend-glass`; las ramas de funcionalidades ya se borraron.
- 6 *pull requests* históricos (5 unidos, 1 cerrado); el trabajo reciente se sube directo a la rama. `main` **sin protección**; sin revisión obligatoria.
- Sin etiquetas ni versionado (`0.1.0` en los paquetes). Mensajes de commit descriptivos en español.
- **Sin integración continua** (no existe `.github/workflows`).

### Registro, monitoreo y alertas
- Logger de NestJS en 12 servicios; un filtro global registra los errores 5xx con traza. Los logs solo quedan en la consola de Render.
- Ruta `/api/v1/health` (la usa Render).
- **No encontrado:** monitoreo externo, alertas, agregador de errores (Sentry o similar), métricas de rendimiento.

### Incidentes
**No encontrado** ningún procedimiento, responsable ni tiempo de atención definido. La pantalla de Configuración muestra el estado de cada integración, lo único parecido a un diagnóstico.

### Copias de seguridad y recuperación
Neon ofrece restauración a un punto del tiempo (ventana corta en el plan gratuito). La monografía **recomienda** respaldos con `pg_dump`; **no encontré** que estén automatizados ni que se haya probado una restauración. Los datos históricos se pueden recargar con los guiones de importación.

### Seguridad
- **Credenciales:** variables de entorno (fuera de git); las de Meta, cifradas con AES-256-GCM en la base. Sin secretos en el historial de git (verificado). En conversaciones de trabajo se expusieron claves que deben rotarse.
- **Accesos:** roles y límites de peticiones; CORS acepta cualquier subdominio `*.onrender.com` con credenciales.
- **Protecciones:** helmet, validación estricta de entradas, firma HMAC en webhooks, campo trampa y límite en el formulario público.
- **Dependencias:** `npm audit` (15 nov) reporta 11 vulnerabilidades en producción: 2 críticas, 8 altas.
- **Auditoría (bitácora):** no existe. Solo las propuestas de agentes registran quién las revisó.

### Pruebas
| Tipo | Cantidad | Estado |
|---|---|---|
| Unitarias (API) | 163 en 20 suites | Pasan todas (ejecutadas el 15 nov) |
| Extremo a extremo (API) | 144 casos en 11 archivos | No ejecutadas en esta revisión (requieren BD de pruebas) |
| Frontend | 0 | — |
| Aceptación de usuario | 0 | [PLANEADO] |
| Carga, seguridad (pentest) | No encontrado | — |
| Cobertura | **No medida** (existe el comando `test:cov`) | — |
| Tipos y lint | Sin errores en API ni web | — |

### Documentación
- **Técnica:** `README.md`, `docs/DESPLIEGUE.md`, `docs/GUIA_CONEXIONES.md`, `docs/CONTEXTO_PROYECTO.md`, `docs/INSTRUCCIONES_PARA_EL_EQUIPO.md`, comentarios abundantes en el código, `docs/AUDITORIA/` (auditoría del 15 nov). Material antiguo en `docs/archivo-v1/` y `CEREBRO TESIS/`, parcialmente desactualizado.
- **De usuario:** manuales por rol en el Cap. V de la monografía. **No encontrado** un manual separado ni ayuda dentro del sistema.
- **Tesis:** monografía V4 (DOCX y PDF), PPT de sustentación, guía de estudio.
- **No hay** `CLAUDE.md` ni `AGENTS.md` en el repositorio.

### Medición
**Ya implementado en el Dashboard:** servicios, ingresos, inversión, margen, días de cierre, contactos nuevos, conversión, tiempo de primera respuesta, gasto/clics/leads/CPL/ROAS por campaña, tasa de aprobación de propuestas, consumo de IA.

**Podría salir de datos ya guardados:** tiempo de ciclo cotización → aprobación (solo con `updatedAt`, no hay historial de estados), tasa de aprobación de cotizaciones, órdenes por técnico, demora media por tipo de trabajo, leads por origen, ventas atribuidas a campañas, tiempo desde el primer mensaje hasta la cotización.

**No medible hoy:** cumplimiento de niveles de servicio (no hay objetivos definidos), satisfacción del cliente, disponibilidad del sistema, costo real por orden (no hay materiales ni horas).

---

## 5. Diagnóstico honesto

### Bien resuelto
- Arquitectura clara y modular; servicios pequeños y legibles; cero `any` en la web; tipos y lint limpios.
- Reglas de negocio cuidadas: numeración con candado de PostgreSQL, máquina de estados de cotizaciones, fecha de cierre fijada por el servidor, permisos del técnico por campo, validación de RUC con dígito verificador.
- Integraciones serias: webhooks con firma, idempotencia por identificador, ventana de 24 h y consentimiento de WhatsApp.
- Patrón "el agente propone, la persona aprueba" con reclamo atómico (no se ejecuta dos veces).
- 307 pruebas automatizadas en la API.
- Landing rápida, segura y con buen SEO (288 páginas, 0,67 s).

### Deuda técnica y funciones a medias
- Web no publicada; API que duerme 67 s; landing desconectada del CRM; correo de cotizaciones enviado desde un dominio que no es de la empresa.
- Agentes mayoritariamente basados en reglas; 3 acciones declaradas no ejecutables; sin tarea programada.
- Modelo `Equipo` sin funcionalidad; ítems de cotización en JSON sin catálogo; técnicos de apoyo en texto libre.
- Sin evidencias (fotos, firma) en las órdenes; sin vista móvil para el técnico.
- Sin bitácora de auditoría ni historial de estados.
- Frontend sin pruebas; componentes de 600–750 líneas; caché propia en el cliente.
- Instrucciones de Claude que describen servicios que la empresa no ofrece.
- Dependencias vulnerables y `next-auth` en beta.

### Riesgos
- **Adopción:** el sistema no se ha usado para operar (0 órdenes); la aceptación de usuario está pendiente para enero 2027.
- **Alcance:** 18+ módulos para un flujo de ~19 cotizaciones al año; muchos módulos poco profundos en vez de pocos completos.
- **Tiempo:** quedan semanas hasta la entrega; dos personas.
- **Técnico:** API gratuita que duerme (pérdida de webhooks); sin respaldo probado; sin monitoreo.
- **Tributario:** IGV aplicado solo con pago con tarjeta (requiere validación contable).
- **Legal:** datos personales (Ley 29733) y correos comerciales no solicitados (Ley 28493) desde el GeoScraper.
- **Credibilidad:** el documento afirma cosas que hoy no son ciertas (web publicada en Vercel).

### Parece sobrar o estar fuera de foco
- Visor de base de datos (herramienta técnica, no de negocio).
- Tres vistas para la misma tabla de clientes (Leads, Clientes, Cartera) y dos para publicidad (Campañas, Meta Ads).
- Mapa de obras (taller que trabaja sobre todo en su local; 0 órdenes).
- Asistente de chat y panel de consumo de IA (poco valor con datos casi vacíos).
- Correo masivo desde el GeoScraper (riesgo legal, bajo rendimiento de OSM en Lima).

### Falta para ser defendible ante un jurado
1. Sistema publicado y accesible durante la sustentación (web + API siempre activa).
2. Uso real con datos de la empresa: al menos algunas órdenes, cotizaciones y leads registrados.
3. Indicadores con línea base y resultado (antes/después), o al menos una hipótesis medible.
4. Pruebas de aceptación firmadas por la empresa (o evidencia de una sesión de validación).
5. Coherencia entre documento y sistema (despliegue, descripción de la empresa, cifras de pruebas).
6. Explicación honesta de los agentes: "motor de reglas con redacción asistida por IA y aprobación humana".
7. Capítulo de conclusiones y recomendaciones, y referencias bibliográficas (no encontrados en el índice).

---

## 6. Preguntas abiertas (para que respondas tú)

1. ¿Cuál es la fecha de la sustentación final y la fecha límite de entrega del documento?
2. ¿La rúbrica o el asesor exigen hipótesis, indicadores con línea base o un capítulo de conclusiones?
3. ¿Cuántas personas trabajan en Hidrofluid y quiénes usarían el sistema (nombres de rol, no personales)?
4. ¿Cuántas cotizaciones, órdenes y consultas de WhatsApp manejan realmente al mes?
5. ¿El dueño ha usado el sistema? ¿Qué opinó? ¿Firmará el acta?
6. ¿La empresa paga o pagará el hosting (≈ US$ 7/mes para la API) y la cuenta de Claude?
7. ¿El número de WhatsApp Business está conectado al servidor publicado o solo a la app del teléfono?
8. ¿El contador confirmó la regla del IGV solo con tarjeta?
9. ¿Quién mantendrá el sistema después de la entrega?
10. ¿Qué tiempos de atención quiere comprometer la empresa (respuesta a un lead, entrega de una reparación)?
11. ¿El enfoque ITIL debe entrar al documento (capítulo, marco teórico) o es solo una guía para mejorar el sistema?
12. ¿Qué parte del trabajo corresponde a cada estudiante para la defensa individual?
13. ¿Se mantiene "ARM / agentes" como eje del título, o se puede reorientar hacia "gestión de servicios técnicos"?

---

## Resumen en 10 líneas

1. Tesis de TECSUP (Diseño y Desarrollo de Software): sistema web de gestión de servicios y automatización de marketing para HIDROFLUID SERVICE S.A.C., taller hidráulico pyme en Lima.
2. Problema: captación por referidos, WhatsApp manual sin seguimiento, publicidad sin medir retorno, cotizaciones y órdenes dispersas.
3. Enfoque "ARM": captar → convertir → operar, con agentes que proponen y personas que aprueban.
4. Stack: NestJS 11 + Prisma + PostgreSQL (Neon) en la API, Next.js 15 en la web, Claude Haiku 5.5, Meta (Ads, WhatsApp, Conversions), Brevo, OpenStreetMap.
5. Implementado: CRM con embudo, GeoScraper, cotizaciones (RUC/IGV/PDF), órdenes de trabajo, calendario, dashboard, campañas, bandeja de WhatsApp, centro de agentes, asistente.
6. Parcial: agentes (4 de 5 son reglas), equipos del cliente (solo modelo), WhatsApp y formulario web desconectados en producción.
7. Producción: API en Render gratis (67 s en despertar), base en Neon; la web NO está publicada.
8. Calidad: 163 pruebas unitarias y 144 e2e en la API, 0 en el frontend; sin CI, monitoreo, respaldo probado ni bitácora.
9. Uso real: 1 usuario, 9 clientes y 59 cotizaciones importadas, 0 órdenes; aceptación de usuario prevista para enero 2027.
10. Busco consejo ITIL sobre qué módulos agregar, quitar o ajustar y cómo enfocar la tesis como gestión de servicios.
