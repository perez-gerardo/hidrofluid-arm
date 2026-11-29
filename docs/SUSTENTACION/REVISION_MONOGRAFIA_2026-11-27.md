# Revisión de la monografía — 27 de noviembre de 2026

Archivo revisado: `Monografia_HIDROFLUID_SERVICE.docx` (versión de Santiago, 27-nov, 16:50).
Comparada con la tesis de referencia **HistoriAR** y con los pendientes de la asesoría del 26-nov (`PENDIENTES_ASESORIA_2026-11-26.md`).

## 1. Lo que ya está bien

- **Estructura de los capítulos I a IV igual a HistoriAR:** 3.1 descripción, arquitectura, despliegue, procesos, metodología y Gantt; 4.1 requerimientos → 4.6 despliegue y entrega, con CUN, CUS, actividades, clases, componentes, secuencia, BPMN, ER y diccionario.
- **Tablas en formato APA:** 39 tablas con «Tabla N», título, «Fuente: Propia» y sin líneas verticales.
- **Figuras con «Figura N», título y *Nota.*** (19 figuras).
- **El capítulo III ya habla del proyecto, no de teoría**, y la mayor parte del texto está en prosa.

## 2. Lo que falta, por prioridad

### Prioridad 1 (lo que pidió el asesor y todavía no está)

| # | Qué | Dónde | Qué hacer |
|---|---|---|---|
| 1 | **Diagramas de procesos en Bizagi** | Figuras 3, 4 y 14 | Están en BPMN pero en blanco y negro, hechos con otra herramienta. En HistoriAR la Figura 5 es de Bizagi: piscina con carriles, eventos de inicio verde y fin rojo, compuertas amarillas, íconos en las tareas y página horizontal. Rehacerlos en Bizagi Modeler (solo funciona en Windows). Más abajo va el detalle de cada diagrama listo para dibujar. |
| 2 | **Arquitectura con logos** | Figuras 1 y 2 | Son cajas sin logos. El asesor pidió diagramas simples con los logos de las tecnologías, como HistoriAR. Logos: Next.js, NestJS, PostgreSQL/Neon, Render, Cloudflare, GitHub, Meta, Claude, OpenStreetMap, Brevo y Zoho Mail. |
| 3 | **Capturas viejas y borrosas** | Figuras 16 a 19 | Muestran el menú horizontal anterior, salen pixeladas y la Figura 16 tiene en la esquina la barra de una grabadora de pantalla. Reemplazarlas por las capturas nuevas de `docs/SUSTENTACION/capturas/` (1440×900 a doble resolución; ver la sección 3). |
| 4 | **Referencias y Anexos** | Al final | No existen. HistoriAR termina en 4.6, luego **Referencias** (APA) y **Anexos** con enlaces. Además casi no hay citas en el texto: solo 1 con formato (Autor, año). |
| 5 | **Evidencia de validación de la empresa** | 4.5.4 y 4.6.4 | El UAT y el acta figuran como pendientes. El asesor pidió un correo de Hidrofluid con fecha y opinión sobre el sistema. Conseguirlo y ponerlo como anexo (captura del correo). |
| 6 | **Capítulo V** | Cap. V | HistoriAR no tiene capítulo V. Pasar los manuales a Anexos (como sus Anexos 10, 11 y 12) y terminar en 4.6. |

### Prioridad 2 (contenido que ya no coincide con el sistema)

| Dónde | Dice | Corregir a |
|---|---|---|
| Portada | Octubre del 2026 | Noviembre del 2026 |
| Resumen, 1.1 y 2.1 (servicios) | «sistemas hidráulicos, **eléctricos, de refrigeración**» | Hidráulica, fabricación de equipos para taller, calibración de torquímetros y venta de equipos (sin eléctricos ni refrigeración, según la empresa) |
| Resumen, alcance, 4.3 (diseño UX) y cap. V | Menú «captar, convertir y operar» | Barra lateral: **Ventas** (Reclutamiento, Leads, Clientes, Cotizaciones), **Marketing** (Página web, Facebook y anuncios), **Operación** (Trabajos, Calendario), **Comunicación** (Correo), además de Inicio y Cerebro |
| CUS-16, Figuras 9 y 13 | Atención por WhatsApp como función activa | WhatsApp está oculto hasta que Meta apruebe el número. El asesor pidió mostrar solo lo que funciona: pasarlo a «Propuesta de evolución» y usar en su lugar el flujo de **formulario web → lead → correo** |
| Alcance, módulos (Tabla 21) y requerimientos | No aparecen los módulos nuevos | Agregar **Página web** (destacados y aviso, se publica con GitHub y Cloudflare), **Correo** (bandejas de Zoho), **Cerebro** (asistente con 11 consultas de solo lectura), **Facebook** (publicar con foto y redactar con IA) y el **tablero de Trabajos** |
| 4.3.6 «Diseño de datos» | dieciséis tablas | 18 tablas y 17 migraciones (se agregaron `integraciones` y `cambios_web`) |
| Tabla 38 (pruebas) | Resultados anteriores | 27-nov: **178 pruebas unitarias en 22 suites, todas exitosas**; además CI en GitHub Actions |
| 4.4.4 (control de versiones) | Sin figura | Agregar una captura del repositorio y de GitHub Actions (como las Figuras 31 y 32 de HistoriAR) |

### Prioridad 3 (forma)

- **Viñetas que quedan:** 62 párrafos con viñeta. Los objetivos específicos pueden quedar así (HistoriAR también los usa), pero pasar a prosa «Funcionalidades incluidas» (21), «Lo existente y el aporte» (16), «Servicios ofrecidos» (10), «Situación actual» (5) y «Fuera del alcance» (5).
- **4.1.1 Recopilación de información:** HistoriAR incluye fotos de campo (sus Figuras 13 y 14). Agregar 1 o 2 fotos de las visitas al taller de Santa Anita o de los equipos (carpeta «FOTOS DE EQUIPOS» del Drive).
- **4.3.3 Diseño de la experiencia de usuario:** no tiene figura. Usar la captura de la barra lateral o la del celular (`17-celular-trabajos.png`).
- **Al terminar:** actualizar el índice general, el de tablas y el de figuras, exportar a PDF y subirlo al Drive.

## 3. Capturas nuevas → figuras sugeridas

Carpeta: `docs/SUSTENTACION/capturas/`. Todas con datos de prueba en ejecución local.

| Archivo | Figura sugerida (título) | Nota sugerida |
|---|---|---|
| 01-inicio-de-sesion.png | Pantalla de inicio de sesión | Acceso con correo y contraseña; cada rol ve solo sus módulos. |
| 02-inicio.png | Panel de inicio del sistema | Indicadores comerciales y pendientes que requieren decisión. |
| 03-cerebro.png | Consulta al Cerebro del sistema | El asistente responde con datos del sistema y muestra qué consultó. |
| 04-reclutamiento.png | Reclutamiento de clientes en el mapa | Búsqueda de negocios en un radio de 3 km con datos de OpenStreetMap. |
| 05-leads.png | Tablero de leads por etapa | Cada oportunidad muestra su ubicación o su logo y su puntaje. |
| 06-clientes.png | Cartera de clientes | Clientes reales con su historial de cotizaciones y órdenes. |
| 07-cotizaciones.png | Listado de cotizaciones | Estados y montos de las cotizaciones. |
| 08-nueva-cotizacion.png | Editor de cotizaciones con vista previa | La vista previa es el PDF que recibe el cliente. |
| 09-pagina-web.png | Gestión de la página web | Destacados y aviso que se publican en hidrofluidservice.com. |
| 10-facebook-anuncios.png | Publicaciones y campañas de Facebook | Publicación con imagen y borrador redactado con IA. |
| 11-trabajos.png | Tablero de trabajos | Por iniciar, en curso y terminados, con prioridad y lugar. |
| 12-mapa-trabajos.png | Mapa de trabajos | Dónde se ejecuta cada servicio. |
| 13-calendario.png | Calendario de actividades | Llamadas, visitas y seguimientos. |
| 14-correo.png | Conexión del correo con Zoho Mail | Asistente de conexión de las bandejas corporativas. |
| 15-configuracion.png | Estado de las integraciones | Cada servicio externo con su estado real. |
| 16-vista-tecnico.png | Vista del técnico | El técnico solo ve sus trabajos y el calendario. |
| 17-celular-trabajos.png | Vista en el celular | Diseño adaptable para el personal en campo. |

## 4. Diagramas para Bizagi (listos para dibujar)

Configurar en Bizagi: una piscina «HIDROFLUID SERVICE S.A.C.», carriles horizontales y exportar como imagen (Archivo → Exportar → Imagen) en página horizontal.

**Diagrama A — Atención de un pedido sin el sistema (actual).** Carriles: Cliente, Gerencia, Técnico.
1. Cliente: inicio «Necesita un servicio» → tarea «Escribe por WhatsApp, llama o envía correo».
2. Gerencia: «Responde desde su celular» → «Arma la cotización en Word o Excel» → «Envía la cotización».
3. Compuerta exclusiva «¿El cliente acepta?». No → fin «Pedido perdido sin registro». Sí → Gerencia: «Coordina la fecha por mensajes».
4. Técnico: «Realiza el servicio» → «Avisa por mensaje que terminó».
5. Gerencia: «Archiva la cotización en carpetas» → fin.
6. Anotaciones: «No se registran las consultas ni los tiempos de respuesta», «La cotización vive en archivos sueltos».

**Diagrama B — Atención de un pedido con el sistema (propuesto).** Carriles: Cliente, Sistema ARM, Gerencia, Técnico.
1. Cliente: inicio → «Envía su solicitud por el formulario web o por correo».
2. Sistema: «Registra el lead con su origen» → «Muestra el lead en el tablero».
3. Gerencia: «Revisa el lead» → «Elabora la cotización».
4. Sistema: «Genera el PDF y lo envía por correo».
5. Compuerta «¿El cliente acepta?». No → Sistema: «Registra el rechazo y programa un seguimiento» → fin. Sí → Gerencia: «Aprueba y crea la orden de trabajo».
6. Técnico: «Ejecuta y registra el trabajo» (diagnóstico y trabajo realizado).
7. Sistema: «Actualiza la cartera y los indicadores» → fin.

**Diagrama C — Captar clientes y promocionar (marketing).** Carriles: Gerencia, Sistema ARM, Servicios externos.
1. Gerencia: inicio «Inicio de campaña» → «Busca empresas por zona».
2. Sistema: «Consulta OpenStreetMap y califica a cada negocio».
3. Gerencia: «Elige los prospectos» → Sistema: «Los registra en el CRM».
4. Gerencia: «Prepara la promoción» → compuerta paralela:
   - «Publica en Facebook» → Servicios externos: «Meta publica la imagen».
   - «Destaca equipos en la página web» → Servicios externos: «GitHub y Cloudflare publican la web».
5. Compuerta paralela de unión → fin «Promoción publicada».

## 5. Anexos sugeridos (con enlaces, como HistoriAR)

1. Diagramas BPM en Bizagi (enlace a la carpeta del Drive).
2. Diagrama de Gantt.
3. Repositorio de GitHub del sistema.
4. Video de demostración del flujo completo.
5. Endpoints de la API por módulo.
6. Requerimientos funcionales y no funcionales.
7. Modelo de base de datos (ER).
8. Manual de usuario por rol (lo que hoy es el capítulo V).
9. Manual del sistema.
10. Página web: https://hidrofluidservice.com
11. Correo de validación de la empresa (captura con fecha).
12. Carpeta del Drive del proyecto.

## 6. Referencias para empezar (APA 7, revisar fechas de consulta)

- Anthropic. (2026). *Claude API documentation*. https://platform.claude.com/docs
- Bizagi. (2026). *Bizagi Modeler*. https://www.bizagi.com
- Cloudflare. (2026). *Workers Builds*. https://developers.cloudflare.com/workers/ci-cd/builds/
- GitHub. (2026). *GitHub Actions documentation*. https://docs.github.com/actions
- Meta. (2026). *Graph API*. https://developers.facebook.com/docs/graph-api
- NestJS. (2026). *Documentation*. https://docs.nestjs.com
- Object Management Group. (2011). *Business Process Model and Notation (BPMN), Version 2.0*. https://www.omg.org/spec/BPMN/2.0
- OpenStreetMap contributors. (2026). *OpenStreetMap*. https://www.openstreetmap.org
- PostgreSQL Global Development Group. (2026). *PostgreSQL documentation*. https://www.postgresql.org/docs/
- Prisma. (2026). *Prisma ORM documentation*. https://www.prisma.io/docs
- Schwaber, K., y Sutherland, J. (2020). *La Guía de Scrum*. https://scrumguides.org
- Vercel. (2026). *Next.js documentation*. https://nextjs.org/docs
- Zoho Corporation. (2026). *Zoho Mail API*. https://www.zoho.com/mail/help/api/

## 7. Guion de demo para la asesoría (solo lo que funciona)

1. Entrar como **gerente**. Inicio: indicadores y pendientes.
2. **Reclutamiento:** buscar lavaderos de autos en 3 km de Santa Anita y enviar 2 al CRM.
3. **Leads:** verlos con su mapa y moverlos a «Lead».
4. **Cotizaciones:** crear una cotización para un cliente real y mostrar el PDF.
5. **Trabajos:** aprobarla, crear la orden y asignarla a Carlos (técnico). Mostrar el tablero.
6. Entrar como **técnico**: solo ve sus trabajos; registrar el trabajo realizado.
7. **Cerebro:** preguntar «¿Qué debo atender hoy?».
8. **Página web:** mostrar destacados y aviso; la web real está en hidrofluidservice.com.
