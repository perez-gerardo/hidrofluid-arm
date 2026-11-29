# Guía de estudio · Pre-sustentación HIDROFLUID SERVICE AI

## ⭐ Actualización para la sustentación final (30 de noviembre de 2026)

Lo que sigue en esta guía es de la pre-sustentación del 2 de noviembre. **Esto es lo que cambió y lo que hay que decir ahora.**

### Qué tiene el sistema hoy (y no tenía el 2 de noviembre)

| Módulo nuevo | Qué decir en una frase |
|---|---|
| **Barra lateral por secciones** | «El menú sigue el recorrido del negocio: Ventas, Marketing, Operación y Comunicación.» |
| **Cerebro** | «Un asistente con 11 consultas de solo lectura: Claude decide qué datos necesita (clientes, cotizaciones, trabajos, correos, web, campañas) y responde con cifras reales. Nunca modifica nada.» |
| **Página web** | «Desde el sistema se eligen los equipos destacados y el aviso de la web. El cambio se guarda como un commit en GitHub, GitHub Actions lo valida y Cloudflare lo publica en uno o dos minutos. Queda registrado quién cambió qué.» |
| **Correo (Zoho Mail)** | «Las bandejas corporativas dentro del CRM con OAuth 2.0. El correo enviado a un cliente queda en su historial.» |
| **Estudio de imágenes** | «Imágenes con IA (Higgsfield) para promociones. Se ve el costo antes de generar y el saldo estimado; el editor agrega titular, "COTIZA", WhatsApp y logo, y la imagen pasa a Facebook.» |
| **Facebook y anuncios** | «Publicar con foto desde la computadora, borrador redactado por IA y presupuesto de campaña que se cambia también en Meta.» |
| **Trabajos (tablero)** | «Por iniciar, en curso y terminados; se arrastra la tarjeta para cambiar el estado.» |
| **Leads y clientes con foto** | «Cada contacto se ve con su logo o con su ubicación en el mapa.» |
| **Versión móvil** | «Se usa en el celular sin desbordes y sin efectos pesados.» |
| **Integración continua** | «GitHub Actions revisa los tipos y corre las pruebas en cada cambio.» |

**WhatsApp:** está oculto del menú. El código y la bandeja funcionan, pero Meta bloquea el envío hasta que la empresa agregue un método de pago y verifique el negocio. Si preguntan: *«Está construido y probado; lo activamos cuando Meta habilite la cuenta. Preferimos no mostrar algo que hoy depende de un tercero»* (el asesor pidió mostrar solo lo que funciona).

### Números nuevos (reemplazan a los de la sección 7)

| Dato | Valor |
|---|---|
| Módulos del servidor | **24** |
| Tablas / migraciones | **20 / 18** |
| Pruebas unitarias | **183 en 23 suites** (29-nov), más 144 de extremo a extremo (2-nov) |
| Herramientas del Cerebro | **11**, todas de solo lectura |
| Commits | **129**, desde el 27 de mayo de 2026 |

### Preguntas nuevas probables

- **«¿Cómo decide el Cerebro qué consultar?»** Usa *tool use* de Claude (Haiku 5.5): el modelo recibe la lista de consultas permitidas, pide las que necesita, el servidor las ejecuta y le devuelve los datos. Las consultas son de solo lectura; los resultados se tratan como datos, no como instrucciones (un correo con texto malicioso no puede darle órdenes).
- **«¿Cómo publican la web desde el sistema sin entrar al servidor?»** Con la API de GitHub: el sistema escribe `vitrina.json` en el repositorio de la landing (commit con el nombre del usuario). Cloudflare despliega con cada cambio y GitHub Actions valida que los productos existan. El sistema muestra el avance leyendo los *checks* del commit.
- **«¿Cómo protegen las credenciales de Zoho, GitHub y Higgsfield?»** Se pegan una sola vez en el sistema y se guardan cifradas con AES-256-GCM. Nunca vuelven al navegador; solo se ven enmascaradas.
- **«¿Cómo controlan lo que se gasta en imágenes si Higgsfield no da el saldo?»** Antes de generar se pide el costo exacto a su endpoint de estimación. El sistema descuenta ese costo de las recargas registradas y avisa si no alcanza. Las fallidas no se cobran.
- **«¿Por qué Render para la web y no Vercel?»** El Blueprint (`render.yaml`) crea la web y la API juntas y genera solo el secreto de las sesiones: nadie copia claves a mano. Vercel sigue siendo opción si se necesita CDN.

### Demo de la sustentación final (solo lo que funciona)

1. Entrar como **gerente**. Inicio: indicadores y pendientes.
2. **Reclutamiento:** lavaderos de autos en 3 km de Santa Anita y enviar 2 al CRM.
3. **Leads:** verlos con su mapa y moverlos a «Lead».
4. **Cotizaciones:** cotización para un cliente real con vista previa del PDF.
5. **Trabajos:** aprobar, crear la orden, asignarla y verla en el tablero.
6. Entrar como **técnico:** solo ve sus trabajos; registrar el trabajo realizado.
7. **Cerebro:** «¿Qué debo atender hoy?» y mostrar qué consultó.
8. **Página web** y **Estudio de imágenes:** destacados, aviso y una promoción armada para Facebook (sin publicar).

**Antes de entrar:** abrir la API y la web un minuto antes (Render duerme tras 15 minutos), sesión iniciada y pestañas en el orden de la demo.

---

**Formato (indicaciones de la profesora Montoya):** máximo 10 min de PPT, máximo 5 min de demo y unos 5 min de preguntas. El tope son 20 min desde que entran hasta que salen. Jurado: **Farfán** (arquitectura) y **León** (requerimientos y pensamiento analítico). Ropa formal, llegar antes y probar el sistema.

---

## 0. Antes de entrar (checklist)

- [ ] **Despertar Render 10 min antes:** abrir `https://hidrofluid-api-lfs8.onrender.com/api/v1/health` (en el plan gratuito el primer acceso tarda cerca de 1 min).
- [ ] **La demo se hace en local** (API y web en la laptop, con la base de Neon). Si preguntan por producción: *"La base está en Neon y la API en Render; la web se publica en Vercel"*.
- [ ] **Drive actualizado:** monografía V4 (Word y PDF) y el PPT. El jurado puede abrirlos en el momento.
- [ ] Laptop cargada, sesión iniciada como admin y pestañas abiertas en el orden de la demo.
- [ ] El PPT en PDF como respaldo (en tu Mac no hay PowerPoint ni Keynote).

---

## 1. Reparto y tiempos (≈ 9 min 25 s)

| # | Lámina | Quién | Tiempo | Frase que hay que memorizar |
|---|---|---|---|---|
| 1 | Portada | Gerardo | 0:25 | "Sistema web con agentes de IA supervisados para HIDROFLUID." |
| 2 | Problemática | Gerardo | 0:50 | "Buen trabajo técnico, pero crece solo por referidos." |
| 3 | Objetivos | Gerardo | 0:50 | "Un objetivo por cada problema, más la calidad verificada." |
| 4 | Alcance | Gerardo | 0:45 | "18 módulos en 3 pilares, con la IA supervisada." |
| 5 | Propuesta ARM | Gerardo | 0:40 | "La IA propone, el personal aprueba." |
| 6 | Requerimientos | Santiago | 0:50 | "Cada requisito tiene un criterio de aceptación comprobable." |
| 7 | **Arquitectura del sistema** | Santiago | 0:50 | "Monolito modular de 21 módulos, con humano en el bucle." |
| 8 | **Arquitectura de despliegue** | Santiago | 0:50 | "Web en Vercel, API en Render y base en Neon." |
| 9 | Metodología y Gantt | Santiago | 0:45 | "Scrum en dos fases; hoy, 2 de noviembre, publicamos." |
| 10 | **Sprints** | Santiago | 1:00 | "Del sprint 1 (reducir tecnología) al 7 (despliegue)." |
| 11 | Resultados | Gerardo | 0:35 | "163 + 144 pruebas aprobadas, con datos reales." |
| 12 | Demostración | Ambos | 5:00 | Ver sección 3 (**en local**) |
| 13 | Conclusiones (al final, después de la demo) | Gerardo | 0:45 | "De referidos y chats a un proceso medible y supervisado." |
| 14 | Gracias · ¿Preguntas? | Ambos | — | Después siguen las láminas de respaldo |

Tú abres y cierras (≈ 5 min); Santiago lleva la parte técnica (≈ 4 min 15 s). El guion de cada lámina, con el tiempo y quién habla, está en las **notas del orador del PPT**.

---

## 2. Guion para decir (corto y natural)

**1 · Portada (Gerardo).** "Buenos días. Somos Gerardo Pérez y Santiago Salas, de Diseño y Desarrollo de Software. Presentamos HIDROFLUID SERVICE AI: un sistema web para la gestión de servicios y la automatización de marketing con agentes de inteligencia artificial, aplicado a HIDROFLUID SERVICE S.A.C., empresa de Santa Anita que da mantenimiento y reparación de equipos hidráulicos e industriales."

**2 · Problemática (Gerardo).** "En el diagnóstico encontramos una empresa con buen trabajo técnico, pero que crece solo por recomendación. Tiene cuatro problemas. Uno: no sabe qué negocios de su zona usan los equipos que atiende. Dos: si invierte en publicidad, Meta le reporta clics, no ventas. Tres: WhatsApp se atiende a mano y tarde, y se pierden clientes. Cuatro: contactos, cotizaciones y órdenes están en Excel y en chats, sin estado y sin validar el comprobante."

**3 · Objetivos (Gerardo).** "El objetivo general es implementar un sistema que integre todo el ciclo comercial y operativo con agentes de IA supervisados. Cada objetivo específico ataca un problema: prospección geográfica con OpenStreetMap; un proceso comercial único con etapas y tiempos; cotizaciones validadas según SUNAT, con su PDF y su orden de trabajo; la integración con Meta para medir campañas y atender WhatsApp; y agentes que proponen mientras el humano aprueba."

**4 · Alcance (Gerardo).** "Son 18 módulos en tres pilares. Captar: prospección, campañas y solicitudes de la página web. Convertir: clientes, WhatsApp, cotizaciones y cartera. Operar: órdenes, calendario y mapa de obras. Encima, la IA supervisada y el sistema." *(Ya no está en la lámina; si preguntan qué queda fuera: Google Ads y otras plataformas, contabilidad y la emisión electrónica ante SUNAT.)*

**5 · Propuesta ARM (Gerardo).** "Lo llamamos ARM, Agentic Relationship Management. Los agentes trabajan con los datos reales, pero ninguna acción se ejecuta sin aprobación humana, y el retorno de la publicidad se mide en soles cobrados. Ahora Santiago presenta cómo lo construimos."

**6 · Requerimientos (Santiago).** "Cada requerimiento tiene un criterio de aceptación: el RUC se valida con el dígito verificador de SUNAT; no se emite factura sin RUC; el IGV depende del medio de pago; una orden solo nace de una cotización aprobada; y ninguna acción de un agente se ejecuta sin aprobación."

**7 · Arquitectura del sistema (Santiago).** "Esta es la arquitectura lógica. Los usuarios entran a una aplicación web en Next.js, organizada en los pilares captar, convertir, operar y supervisar. Todo pasa por una API REST con tokens JWT que incluyen el rol, hacia un servidor NestJS: un monolito modular de 21 módulos. Los agentes y el asistente solo proponen; el humano aprueba. Abajo, PostgreSQL con Prisma y los servicios externos: OpenStreetMap, Brevo, Meta y Claude."

**8 · Arquitectura de despliegue (Santiago).** "En despliegue: la web va en Vercel; la API en Render, que al iniciar aplica las migraciones; y la base PostgreSQL en Neon. El código está en GitHub como monorepo. La seguridad usa JWT con rol, cifrado AES-256-GCM de credenciales y webhooks verificados por firma. La base y la API ya están en producción; para la demo usamos el entorno local con la misma base."

**9 · Metodología y Gantt (Santiago).** "Trabajamos con Scrum en dos fases: de marzo a julio, la base operativa; en agosto, la revisión que nos llevó a reorientar el proyecto hacia ARM; y desde setiembre, siete sprints. Los hitos: 24 de setiembre, la reorientación; 25 de octubre, Meta conectada; hoy, la publicación. La entrega es en enero."

**10 · Sprints (Santiago).** "Sprint 1: reducimos la tecnología de 21 a 11. Sprint 2: prospección con OpenStreetMap, embudo, calendario y PDF oficial. Sprint 3: Meta Ads con retorno real. Sprint 4: WhatsApp y Lead Ads con webhook verificado. Sprints 5 y 6: los cinco agentes con aprobación, la Conversions API y la carga de datos reales. Sprint 7, en curso: el despliegue."

**11 · Resultados (Gerardo).** "163 pruebas unitarias y 144 de extremo a extremo, todas aprobadas. Validamos con documentos reales: 59 cotizaciones y 9 clientes. Son 18 módulos y 16 tablas. Ahora lo vemos funcionando."

**13 · Conclusiones (Gerardo, después de la demo).** "La empresa pasa a tener un solo proceso, de captar a operar; la IA aporta con control humano; y los documentos son confiables gracias a las reglas SUNAT. Recomendamos la cuenta comercial de Meta, un presupuesto de prueba, un plan de pago con respaldos y, a futuro, Google Places y Google Ads. De referidos y chats dispersos a un proceso comercial medible y supervisado. Muchas gracias."

---

## 3. Demo (máximo 5 min)

| Tiempo | Pantalla | Qué mostrar |
|---|---|---|
| 0:00–0:40 | **GeoScraper** | Buscar un rubro cerca de la sede, ver el puntaje e importar un prospecto |
| 0:40–1:20 | **Leads** | El prospecto en el embudo; un lead con origen «Página web» |
| 1:20–2:00 | **WhatsApp** (Santiago) | La conversación y la sugerencia de respuesta de la IA |
| 2:00–3:10 | **Cotización** | RUC validado, factura o boleta, IGV y vista previa del PDF en vivo |
| 3:10–3:50 | **Orden y Mapa de obras** | Aprobar, crear la orden y verla en el mapa |
| 3:50–4:40 | **Centro de agentes** | Aprobar o rechazar una propuesta; panel de consumo de Claude |
| 4:40–5:00 | **Asistente** | Preguntar: "¿Cuánto hemos cotizado este año?" |

**Plan B:** si algo falla en vivo, decir *"este flujo está cubierto por las pruebas de extremo a extremo"* y pasar a la siguiente pantalla. No depurar delante del jurado.

---

## 4. Preguntas del profesor Farfán (arquitectura)

### "¿Qué tipo de arquitectura usaste?"
> "Usamos un **monolito modular** con **arquitectura en capas** y estilo **cliente-servidor**. Hay tres capas: presentación (Next.js), lógica de negocio (API REST en NestJS) y datos (PostgreSQL con Prisma). Es un solo servidor desplegable, pero dividido en **21 módulos por dominio**: clientes, cotizaciones, órdenes, agentes, WhatsApp, etc. Cada módulo tiene su controlador, su servicio y sus DTO, y solo se comunican mediante servicios exportados."

### "¿Por qué monolito y no microservicios?"
> "Por el tamaño del equipo, que somos dos, y por el dominio: una cotización aprobada genera una orden de trabajo, y eso debe ocurrir en **una sola transacción** sobre una sola base. Con microservicios necesitaríamos transacciones distribuidas, varias bases y más infraestructura, sin beneficio real para una pyme. Al ser **modular**, si un módulo crece (por ejemplo WhatsApp o los agentes) se puede extraer como servicio más adelante sin rehacer el resto."

### "¿Qué patrones usaste?"
Menciona 4 o 5 y da un ejemplo concreto de cada uno:
- **Inyección de dependencias e inversión de control:** NestJS inyecta los servicios (por ejemplo, `AgentesService` recibe `ClaudeService` y `WhatsappService`), lo que permite simularlos en las pruebas unitarias.
- **Controlador–servicio (capa de servicio):** los controladores solo reciben y validan la petición; las reglas de negocio viven en los servicios.
- **DTO con validación:** cada entrada se valida antes de llegar a la lógica (RUC, montos, fechas).
- **Guards / cadena de responsabilidad para la seguridad:** `JwtAuthGuard` verifica el token y `RolesGuard` el rol; además hay un límite de peticiones global (Throttler).
- **Repositorio / Data Mapper con Prisma:** consultas tipadas y migraciones versionadas (16).
- **Adaptador (Gateway) para servicios externos:** `MetaGraphService`, `ClaudeService` y Brevo encapsulan cada API externa. Si cambia el proveedor, cambia solo el adaptador.
- **Observador / publicación-suscripción:** el módulo de tiempo real emite eventos (SSE) y las pantallas se actualizan solas cuando entra un mensaje o un lead.
- **Máquina de estados:** cotización (BORRADOR → ENVIADA → APROBADA → CONVERTIDA_OT), orden (PENDIENTE → EN_PROCESO → COMPLETADA) y propuesta del agente (PROPUESTA → APROBADA/EDITADA/RECHAZADA → EJECUTADA/FALLIDA).
- **Human-in-the-loop (parecido a Command):** el agente no ejecuta; guarda la acción como "propuesta" y se ejecuta solo cuando un usuario la aprueba.
- **Frontend:** App Router de Next.js, componentes por *feature*, *providers* (React Context) para el tema y la sesión.

### "¿Por qué el frontend y el backend están en servicios distintos y no en uno solo?" ⭐
> "Por tres razones técnicas y una de costo.
> 1. **Necesidades de ejecución distintas.** La web es Next.js y Vercel está optimizado para eso: CDN, renderizado del lado del servidor y despliegue automático con cada push. La API necesita un **proceso que siga corriendo**: mantiene conexiones abiertas de tiempo real (SSE), recibe los **webhooks de Meta** a cualquier hora, ejecuta los agentes y genera PDF. Las funciones *serverless* de Vercel tienen límite de tiempo y no mantienen conexiones, por eso la API va en Render.
> 2. **Una API, varios clientes.** La misma API no solo atiende a la web: recibe el formulario de la **página de la empresa** y los webhooks de **Meta y WhatsApp**. Tenerla separada la hace independiente de la interfaz.
> 3. **Separación de responsabilidades, seguridad y escalado.** Las claves (Meta, Claude, cifrado) viven solo en el backend; el frontend nunca las ve. Además, cada parte escala y se despliega por separado: un error en la web no tumba la API.
> 4. **Costo.** Los tres tienen plan gratuito para la etapa de pruebas.
>
> **¿La contrapartida?** Hay que configurar CORS y tres proveedores, y en el plan gratuito Render se duerme tras 15 minutos. Por eso recomendamos el plan de pago para operar. Inicialmente evaluamos todo en Render (fue lo que ganó en la tabla de evaluación), pero al publicar ajustamos."

### "¿Y por qué la base de datos en Neon y no en Render?"
> "La base gratuita de Render **vence a los 90 días**; la de Neon no vence, tiene conexión cifrada y **restauración a un punto del tiempo**. Es PostgreSQL estándar, así que migrar no cambia el código: solo la cadena de conexión."

### Otras que puede hacer Farfán
- **¿Cómo se comunican front y back?** Por HTTPS con una API REST (`/api/v1`) en JSON, con un token JWT que incluye el rol, y por SSE para tiempo real.
- **¿Cómo se despliega?** Hay un Blueprint de Render (`render.yaml`) en el repositorio. Al iniciar, la API aplica `prisma migrate deploy` y crea el administrador inicial. Vercel despliega solo con cada push a `main`. Las variables secretas se registran en los paneles, no en el código.
- **¿Cómo escala?** La web, en la CDN de Vercel. La API, verticalmente o con más instancias (la numeración ya usa bloqueos de PostgreSQL, así que dos instancias no generan números duplicados). La base escala en Neon.
- **¿Qué pasa si se cae Render?** La web carga, pero no hay datos. Los mensajes de Meta se reintentan, y el webhook es **idempotente** (no duplica un mensaje que llega dos veces).

---

## 5. Preguntas del profesor León (requerimientos y pensamiento analítico)

### "Dame un requerimiento funcional"
Responde con esta estructura: **ID → qué hace → criterio de aceptación → cómo se verifica**.
> "El **RF-COT-02, selección del comprobante**. El sistema debe impedir que se emita una factura a un cliente sin RUC y proponer boleta cuando corresponde. **Criterio de aceptación:** si el cliente tiene RUC 20 se permite factura; si tiene DNI o no tiene RUC, solo boleta. Además el RUC se valida con el **dígito verificador** de SUNAT (módulo 11), así que un RUC mal digitado se rechaza. **Se verifica** con pruebas unitarias del validador y con pruebas de extremo a extremo que intentan emitir una factura a un cliente sin RUC y esperan un error."

Segundo ejemplo, por si pide otro:
> "El **RF-ARM-01, aprobación humana**: ninguna acción de escritura propuesta por un agente se ejecuta sin aprobación. Se verifica porque las propuestas se guardan con estado PROPUESTA y solo pasan a EJECUTADA después de que un usuario las aprueba."

### "En base a tu pensamiento analítico, ¿qué parte te costó más diseñar y por qué?" ⭐
Usa el formato **situación → por qué fue difícil → cómo lo resolví → resultado**:

> "**Lo que más nos costó fue el flujo de los agentes con humano en el bucle.**
>
> **Por qué fue difícil:** había que equilibrar dos cosas que se oponen, **automatizar** sin perder el **control**. Analizándolo, encontramos cuatro riesgos:
> 1. **Duplicados:** si el agente corre dos veces (dos pestañas abiertas, por ejemplo), proponía lo mismo dos veces.
> 2. **Doble ejecución:** si dos personas aprueban la misma propuesta al mismo tiempo, se enviaría dos veces el mismo WhatsApp.
> 3. **Datos que cambian:** entre que el agente propone pausar un anuncio y alguien aprueba, la campaña puede haber cambiado.
> 4. **La IA no es determinista:** puede redactar mal o recibir texto malicioso de un cliente.
>
> **Cómo lo resolvimos:**
> - Una **máquina de estados**: PROPUESTA → APROBADA/EDITADA/RECHAZADA → EJECUTADA o FALLIDA.
> - **Idempotencia**: cada propuesta tiene una clave; no se repite la misma en 7 días, y dos ejecuciones simultáneas comparten el mismo proceso.
> - **Reclamo atómico**: la aprobación solo procede si la propuesta sigue en PROPUESTA (una sola operación en la base); el segundo clic recibe "esta propuesta ya fue atendida".
> - **Revalidar al ejecutar**: antes de pausar un anuncio se comprueba que siga activo; si falla, queda FALLIDA con el motivo.
> - **La IA solo redacta; las reglas deciden.** El usuario puede editar el borrador antes de enviarlo, y queda registrado si el mensaje lo escribió el humano o el agente.
>
> **Resultado:** cumplimos el RF-ARM-01, con pruebas automatizadas que lo verifican."

**Alternativa más técnica** (si pregunta por algo de base de datos):
> "La **numeración correlativa de las cotizaciones**: si dos usuarios guardan al mismo tiempo, ambos podían obtener el mismo número. Lo resolvimos con un **bloqueo consultivo de PostgreSQL dentro de la transacción** (`pg_advisory_xact_lock`): el segundo espera a que termine el primero."

### Otras que puede hacer León
- **¿Diferencia entre RF y RNF?** El RF dice *qué* hace el sistema (por ejemplo, validar el RUC); el RNF dice *cómo de bien* lo hace (seguridad, rendimiento, compatibilidad). Ejemplo de RNF: RNF-02, credenciales cifradas con AES-256-GCM.
- **¿Cómo levantaste los requerimientos?** Con entrevistas a la gerencia y al personal técnico (fichas de interesados), la revisión de sus documentos reales (cotizaciones y Excel) y el diagnóstico con el Ishikawa. De ahí salieron las historias de usuario del backlog.
- **¿Cómo priorizaste?** Por el impacto en el problema central (captar y convertir): prioridad Alta para prospección, embudo, cotizaciones, Meta y agentes; Media para el calendario.
- **¿Cómo sabes que el sistema cumple?** Cada RF tiene criterio de aceptación y pruebas: 163 unitarias y 144 de extremo a extremo, más la validación con 59 cotizaciones reales.

---

## 6. Otras preguntas probables (cualquiera de los dos)

- **¿Por qué cambiaron el proyecto?** La revisión de la primera versión mostró que el problema real no era publicar contenido, sino **captar y convertir clientes**. Reorientamos hacia ARM y redujimos la tecnología de 21 a 11.
- **¿En qué se diferencia de un CRM o de HighLevel?** Un CRM registra; nuestro sistema además **prospecta en el mapa, cotiza con reglas SUNAT y ejecuta el servicio** (órdenes, mapa de obras), con IA supervisada. HighLevel es genérico para agencias, en inglés, cobra de US$ 97 a 497 al mes y no tiene SUNAT ni órdenes de trabajo.
- **¿Por qué Claude y no OpenAI o Gemini?** En la tabla ponderada obtuvo 174 contra 161 y 150, por su uso de herramientas, su seguimiento de instrucciones y sus controles de seguridad.
- **¿Por qué OpenStreetMap y no Google Places?** Por costo cero y uso legal de datos abiertos (165 contra 156). Google Places queda como segundo proveedor futuro.
- **¿Y si la IA se equivoca o "alucina"?** El asistente es de solo lectura y responde únicamente con los datos que le entrega el sistema; los agentes solo proponen. Además, el texto de los clientes se trata como dato, no como orden (protección contra inyección de instrucciones).
- **¿Cómo protegen los datos?** Contraseñas con bcrypt, JWT con rol (7 días), roles por operación, AES-256-GCM para las credenciales, HTTPS, límite de peticiones, webhooks verificados por firma y registro del consentimiento del contacto en WhatsApp (Ley 29733).
- **¿Cuánto cuesta operarlo?** Entre US$ 25 y 75 al mes por todo el sistema, frente a los cobros por usuario de los CRM. El consumo de Claude se controla en un panel (precio de referencia: US$ 1 por millón de tokens de entrada y US$ 5 de salida).
- **¿Cómo miden el retorno real?** Cuando una cotización se aprueba, la venta se envía a Meta con la **Conversions API**. Así el retorno se calcula con soles cobrados, no con clics.
- **¿Qué falta?** El número de WhatsApp de la empresa en el servidor publicado, la cuenta comercial verificada de Meta, la primera campaña real, los manuales y el acta de conformidad (enero de 2027).
- **¿Qué aprendieron?** Que diseñar para el usuario real (una pyme, en español, con reglas SUNAT) vale más que sumar tecnología, y que la IA sirve cuando tiene límites claros.

---

## 7. Números para tener en la mente

| Dato | Valor |
|---|---|
| Módulos funcionales / módulos del servidor | **18 / 21** |
| Tablas y migraciones | **16 / 16** |
| Pruebas | **163 unitarias + 144 extremo a extremo** (Jest + Supertest) |
| Datos reales cargados | **59 cotizaciones, 9 clientes** (ago 2023 – oct 2026) |
| Tecnologías | **de 21 a 11** |
| Agentes | **5** (calificación, seguimiento, reactivación, atención de WhatsApp y Meta Ads) |
| Roles | **3** (administrador, gerente, técnico) |
| Prospección | **radio de 3 km, 15 rubros** |
| Repositorio | primer commit el **27 de mayo de 2026**, más de **110 commits** |
| Producción | API `hidrofluid-api-lfs8.onrender.com` (Render, Ohio) · base en Neon (AWS us-east-2) · web en Vercel |
| Hitos | 24 sep (reorientación) · 25 oct (Meta verificada) · **2 nov (publicación)** · ene 2027 (entrega) |
