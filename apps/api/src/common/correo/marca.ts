/**
 * Piezas de marca de los correos de Hidrofluid: logo, firma del área de ventas y envoltorio con banner.
 * Las usan el correo de la cotización, el de presentación a prospectos y los que salen desde la pantalla Correo.
 * Van en tablas y estilos en línea porque Gmail y Outlook ignoran casi todo lo demás.
 */
const WEB_PUBLICA = 'https://hidrofluid-web.onrender.com';
export const CORREO_EMPRESA = 'hidrofluidservice@hidrofluidservice.com';

export const escaparHtml = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const enlace = (href: string, texto: string) => `<a href="${href}" style="color:#1565c0;text-decoration:none;">${texto}</a>`;

/**
 * URL del logo para el correo. Tiene que ser pública: Gmail/Outlook descargan la imagen desde sus
 * servidores, así que "localhost" nunca carga. Brevo no admite imágenes incrustadas (CID) en correos
 * transaccionales. EMAIL_LOGO_URL permite apuntar a un hosting permanente (p. ej. la galería de Brevo).
 */
export function logoCorreo(): { url: string; animado: boolean } {
  if (process.env.EMAIL_LOGO_URL) return { url: process.env.EMAIL_LOGO_URL, animado: true };
  const frontend = process.env.FRONTEND_URL ?? '';
  const base = frontend.startsWith('https://') ? frontend : WEB_PUBLICA;
  return { url: `${base}/hidrofluid-logo-v2.png`, animado: false };
}

/** Firma del Departamento de Ventas con el logo (animado o estático) */
export function firmaEmpresa(logoUrl: string, logoAnimado: boolean): string {
  const logo = logoAnimado
    ? `<img src="${escaparHtml(logoUrl)}" width="180" height="110" alt="Hidrofluid Service" style="display:block;border:0;">`
    : `<img src="${escaparHtml(logoUrl)}" width="160" alt="Hidrofluid Service" style="display:block;border:0;height:auto;">`;
  return `<table cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:top;">${logo}</td>
    <td style="vertical-align:top;padding-left:14px;font-size:12px;line-height:1.6;">
      <strong style="font-size:15px;color:#0d4c92;">Departamento de Ventas</strong><br>
      <strong>Hidrofluid Service S.A.C.</strong><br>
      WhatsApp ${enlace('https://wa.me/51971537667', '971 537 667')} &nbsp;·&nbsp; Teléfono ${enlace('tel:+51944792027', '944 792 027')} &nbsp;·&nbsp; ${enlace('tel:+51946897942', '946 897 942')}<br>
      ${enlace(`mailto:${CORREO_EMPRESA}`, CORREO_EMPRESA)}<br>
      ${enlace('https://hidrofluidservice.com', 'hidrofluidservice.com')} &nbsp;·&nbsp; ${enlace('https://www.facebook.com/1488539571011625', 'Facebook')}<br>
      Av. Colectora Mz. C Lt. 01, Urb. Sucre, Santa Anita, Lima<br>
      RUC 20556463680
    </td>
  </tr></table>`;
}

/** Texto escrito por una persona → párrafos HTML seguros (sin etiquetas del usuario) */
export function parrafosHtml(texto: string): string {
  return escaparHtml(texto.trim())
    .replace(/'/g, '&#39;')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/**
 * Correo completo con la imagen de la marca: banner opcional arriba, el cuerpo y la firma.
 * `pieBaja` agrega la línea para darse de baja (correos comerciales a prospectos).
 */
export function htmlCorreoMarca(opciones: { cuerpoHtml: string; banner?: boolean; pieBaja?: boolean }): string {
  const { url, animado } = logoCorreo();
  const bannerUrl = opciones.banner ? process.env.EMAIL_BANNER_URL : undefined;
  const banner = bannerUrl
    ? `<tr><td><img src="${escaparHtml(bannerUrl)}" width="600" alt="Hidrofluid Service: venta, mantenimiento y fabricación de equipos hidráulicos" style="display:block;width:100%;height:auto;border:0;"></td></tr>`
    : '';
  const pie = opciones.pieBaja
    ? 'Si no desea recibir más correos nuestros, responda a este mensaje con la palabra BAJA.'
    : 'Este correo es confidencial y está dirigido solo a su destinatario.';
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:12px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
  ${banner}
  <tr><td style="padding:22px 0 6px;font-size:14px;line-height:1.65;">${opciones.cuerpoHtml}</td></tr>
  <tr><td>${firmaEmpresa(url, animado)}</td></tr>
  <tr><td style="padding:16px 0 0;font-size:11px;color:#8a97a8;">${pie}</td></tr>
</table>
</body>
</html>`;
}
