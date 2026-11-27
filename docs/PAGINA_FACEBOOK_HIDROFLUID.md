# Página oficial de Facebook — Hidrofluid Service

Estado al 27 de noviembre de 2026: la página está creada y personalizada. Este documento resume cómo quedó y qué falta para conectarla al sistema.

## 1. Cómo quedó la página
- **Nombre:** Hidrofluid Service (Facebook no aceptó el nombre en mayúsculas).
- **Categoría:** Herramientas/equipos.
- **Bio:** servicios de la empresa con los dos números (llamadas y WhatsApp).
- **Llamadas:** 939 681 960.
- **WhatsApp Business:** 971 537 667, conectado a la página y usado como botón principal («Enviar mensaje de WhatsApp»).
- **Dirección:** no se publica (la empresa pidió no mostrarla).
- **Foto de perfil:** logo de Hidrofluid. **Portada:** banner de equipos (`docs/REDES/banner-facebook.jpg`).
- **Publicaciones:** dos posts con botón de WhatsApp (`docs/REDES/publicacion-1-reparacion.jpg` y `publicacion-2-fabricacion.jpg`). Las publicaciones automáticas de foto de perfil y portada están ocultas del feed.

Importante: para que una foto no aparezca en el feed se usa «Ocultar en la página». «Mover a la papelera» borra la foto de perfil o de portada.

## 2. Identificadores (no son secretos)
- **ID de la página (Meta Business):** 1488539571011625
- **Cuenta publicitaria:** 1120871184267920

## 3. Conectar la página al sistema ARM
1. En developers.facebook.com crear una app tipo Business con permisos de páginas y anuncios.
2. Generar un token de larga duración de la página (o un token de usuario del sistema del Business Manager, que no vence).
3. En el sistema: Configuración → Conectar Meta y WhatsApp. Pegar el ID de la página, el token y la cuenta publicitaria. Se guardan cifrados (AES-256-GCM).
4. Con eso funcionan en «Facebook y anuncios»: publicar en la página (con foto subida desde la computadora o borrador redactado con IA), sincronizar campañas y cambiar su presupuesto.

## 4. Archivos de trabajo
- `docs/REDES/banner2.html` y `docs/REDES/scene2.png`: composición y escena base del banner (para rehacerlo con otros textos).
