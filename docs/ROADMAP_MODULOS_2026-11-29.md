# Módulos que vale la pena agregar (ranking del 29-nov-2026)

Criterios, de 1 a 10:

- **Impacto:** cuánto le sirve a Hidrofluid.
- **Esfuerzo:** días de trabajo. Se convierte en facilidad: medio día = 10, 1 día = 9, 1,5 días = 8, 2 días = 7, 2 a 3 días = 6, 3 días = 5.
- **Tesis:** cuánto suma para la sustentación y la monografía.

El puntaje final pondera impacto ×0,5, facilidad ×0,3 y tesis ×0,2.

Se compararon los módulos de GoHighLevel (Conversations, Calendars, Opportunities, Payments, Automation, Reputation, Reporting, AI Agents) con lo que piden los pequeños negocios de servicio técnico en las guías de software de gestión de servicios de campo (FSM): fotos, firmas, portal del cliente y mantenimiento recurrente.

| # | Módulo | Qué hace | Por qué suma | Impacto | Esfuerzo | Tesis | **Puntaje** |
|---|---|---|---|---|---|---|---|
| 1 | **Evidencias y conformidad en el trabajo** | Fotos antes y después desde el celular, firma del cliente en pantalla e informe técnico PDF al cerrar la orden | Es lo que más piden los sistemas FSM. Es la prueba de que se hizo el trabajo y genera el «acta de conformidad» que pidió el asesor | 9 | 1,5 días | 10 | **8,9** |
| 2 | **Equipos del cliente y mantenimiento preventivo** | Ficha de cada equipo (el modelo `Equipo` ya existe sin pantalla) y recordatorio automático de calibración de torquímetros y de mantenimiento cada N meses | Convierte trabajos sueltos en ventas recurrentes. La calibración de torquímetros es periódica por norma | 9 | 1,5 días | 8 | **8,5** |
| 3 | **Facturación electrónica SUNAT** | La cotización aprobada se emite como factura o boleta electrónica mediante un operador autorizado (p. ej. Nubefact, desde ~S/ 70 al mes) | Es obligatoria en Perú y cierra el ciclo cotizar → trabajar → cobrar | 10 | 2–3 días | 8 | **8,4** |
| 4 | **Automatizaciones (flujos)** | «Si una cotización no tiene respuesta en 3 días → correo de seguimiento», «si se termina la orden → encuesta y pedido de reseña». n8n ya está en el Docker del proyecto | Equivale a *Workflows* de GoHighLevel. Ahorra el seguimiento manual, que hoy no se hace | 8 | 2 días | 9 | **7,9** |
| 5 | **Portal del cliente** | Enlace público «sigue tu equipo»: estado de la orden, fotos y cotización con botón «Aprobar» | Reduce llamadas y la aprobación queda registrada con fecha | 8 | 2 días | 8 | **7,7** |
| 6 | **Monitoreo y analítica** (Sentry + Umami) | Errores del sistema en tiempo real y visitas de la landing sin cookies | Operación profesional (enfoque ITIL) y medir de qué páginas vienen los leads | 6 | 0,5 días | 8 | **7,6** |
| 7 | **App del técnico instalable (PWA)** | El sistema se instala como app en el celular, con la vista de trabajos y la cámara para las evidencias | El técnico trabaja en planta; complementa el punto 1 | 7 | 1 día | 7 | **7,6** |
| 8 | **Bandeja unificada** | Correo de Zoho, WhatsApp y mensajes de Facebook/Instagram en una sola lista por cliente (como *Conversations*) | Alto valor, pero depende de que Meta apruebe el número y el negocio | 9 | 3 días | 7 | **7,4** |
| 9 | **Reseñas de Google** | Tras cerrar la orden se envía el enlace para dejar una reseña | Mejora el posicionamiento local en Santa Anita y Lima Este | 6 | 0,5 días | 5 | **7,0** |
| 10 | **Enlaces de pago** (Mercado Pago, Izipay o Yape) | Botón de pago en la cotización o el adelanto | Cobro más rápido, pero suma trámites y comisiones | 7 | 2 días | 5 | **6,6** |
| 11 | **Agenda pública de visitas** | El cliente elige día y hora para la visita técnica (como *Calendars*) | Útil, pero hoy las visitas se coordinan por teléfono | 5 | 1,5 días | 5 | **5,9** |
| 12 | **Inventario de repuestos** | Stock, precios de compra y alertas | Ayuda, pero el foco del negocio es el servicio | 5 | 3 días | 5 | **5,0** |

## Qué no agregar (por ahora)

- **Membresías y cursos (*Memberships*):** no aplica al negocio.
- **Constructor de páginas (*Sites/Funnels*):** ya existe la landing en Astro y el módulo Página web.
- **Agente de voz o chatbot autónomo 24/7:** el riesgo de responder mal a un cliente es alto. El Cerebro y las propuestas con aprobación humana son la versión segura.

## Qué quitar o esconder del sistema actual

| Elemento | Decisión | Motivo |
|---|---|---|
| WhatsApp | Oculto hasta que Meta apruebe el pago y el negocio (el código queda) | El envío está bloqueado por Meta; el asesor pidió mostrar solo lo que funciona |
| Base de datos (visor de tablas) | Solo para el administrador, al fondo del menú | Útil para la tesis, no para el trabajo diario |
| Centro de agentes | Pestaña dentro del Cerebro | Es la misma idea: propuestas que una persona aprueba |
| Meta Ads, Cartera, Mapa de obras | Pestañas dentro de su módulo | Menos entradas en el menú, mismo contenido |

## Orden sugerido después de la sustentación

1. Evidencias y conformidad (1) + PWA del técnico (7): una semana.
2. Equipos y mantenimiento preventivo (2) + automatizaciones con n8n (4).
3. Facturación electrónica (3) cuando la empresa elija su operador.
