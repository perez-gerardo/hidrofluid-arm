# Guía de conexiones: qué claves faltan y dónde se ponen

Todo el código de Meta, WhatsApp y Claude ya está hecho y probado con las APIs simuladas.
Lo único que falta son **las claves**. Se pegan en **Configuración → Conectar Meta y WhatsApp** (quedan cifradas en la base de datos) o, en Render, como variables de entorno.
Después de pegarlas, pulsa **Probar conexión**: la pantalla dice qué quedó conectado y qué no.

| # | Qué conecta | Qué necesitas | Dónde se pega | Qué se activa solo |
|---|---|---|---|---|
| 1 | **Anuncios (Meta Marketing API)** | Token del *usuario del sistema* (Business Manager → Usuarios del sistema → Generar token, permisos `ads_management`, `ads_read`, `business_management`) y el ID de la cuenta publicitaria | Configuración: «Token del usuario del sistema» y «ID de la cuenta publicitaria» | Campañas y métricas se sincronizan solas al abrir Campañas y con el botón «Sincronizar con Meta». Pausar/activar desde el sistema actúa también en Meta. «Publicar en Meta» crea la campaña local (pausada) en tu cuenta. El agente de Meta Ads pausa de verdad. |
| 2 | **WhatsApp Cloud API** | ID del número de teléfono y ID de la cuenta de WhatsApp Business (WABA). Mismo token del punto 1 con permisos `whatsapp_business_messaging` y `whatsapp_business_management` | Configuración: «ID del número de teléfono» y «ID de la cuenta de WhatsApp Business» | La bandeja envía de verdad (dentro de las 24 h), envía plantillas aprobadas fuera de la ventana y el agente de Atención empieza a proponer respuestas. |
| 3 | **Recibir leads y mensajes (webhook)** | Secreto de la app (Meta for Developers → tu app → Configuración → Básica) | Configuración: «Secreto de la app» | Los mensajes de WhatsApp llegan solos a la bandeja y se crean los contactos nuevos; los formularios de Meta crean leads con su campaña. |
| 4 | **Claude** | `ANTHROPIC_API_KEY` y créditos | Variable de entorno en Render (o `apps/api/.env`) | «✨ Sugerir respuesta» en WhatsApp, borradores en el agente de Atención y puntaje por intención de cada mensaje que llega. |
| 5 | **Conversions API** (opcional) | ID del dataset (píxel) | Variable `META_DATASET_ID` | Cada cotización aprobada de un contacto que llegó por un anuncio se reporta a Meta como venta. |

## Configurar el webhook en Meta (una sola vez, ya con el sistema en Render)
1. Meta for Developers → tu app → **Webhooks**.
2. Copia desde Configuración la **URL de devolución de llamada** y el **Token de verificación**.
3. Producto **Página** → suscríbete al campo `leadgen`. Producto **WhatsApp Business Account** → suscríbete al campo `messages`.
4. En el Administrador de WhatsApp, crea las **plantillas** que quieras usar (p. ej. «seguimiento de cotización») y espera su aprobación.

> En tu computador (`localhost`) Meta no puede enviar avisos; el webhook funciona cuando la API esté en Render. Todo lo demás se puede probar en local.

## Cómo comprobar que quedó bien
- **Configuración → Integraciones**: cada tarjeta pasa de «Por conectar» a «Conectado» con el detalle (nombre de la cuenta, número de WhatsApp, modelo de Claude).
- **Campañas → Sincronizar con Meta**: aparecen las campañas reales.
- **WhatsApp**: el chat muestra «Cloud API conectada».
- **Centro de Agentes**: la insignia dice «Claude conectado».

## Seguridad
- Las claves nunca se muestran completas (solo `EAAG••••xxxx`) y solo el **administrador** puede cambiarlas.
- Los webhooks se aceptan solo con la firma HMAC de Meta; sin firma válida responden 401.
- No pegues las claves en chats ni las subas a GitHub.
