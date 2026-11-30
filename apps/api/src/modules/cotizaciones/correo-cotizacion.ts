/**
 * Cuerpo del correo con el que se envía una cotización: banner, texto corto, total y firma de la empresa.
 * Va en tablas y estilos en línea porque Gmail y Outlook ignoran casi todo lo demás.
 */
export interface DatosCorreoCotizacion {
  numero: string;
  cliente: string;
  descripcion?: string | null;
  moneda: string;
  igv: number;
  total: number;
  validaHasta: string;
  /** Logo de la firma; tiene que ser una URL pública */
  logoUrl: string;
  /** El logo animado es un recuadro de 360×220; el estático conserva su propia proporción */
  logoAnimado: boolean;
  /** Banner de cabecera (URL pública). Sin él, el correo sale sin imagen arriba */
  bannerUrl?: string;
}

const CORREO_EMPRESA = 'hidrofluidservice@hidrofluidservice.com';

const escapar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function dinero(moneda: string, monto: number): string {
  const simbolo = moneda === 'PEN' ? 'S/' : moneda === 'USD' ? 'US$' : moneda;
  return `${simbolo} ${monto.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const enlace = (href: string, texto: string) => `<a href="${href}" style="color:#1565c0;text-decoration:none;">${texto}</a>`;

export function htmlCorreoCotizacion(d: DatosCorreoCotizacion): string {
  const banner = d.bannerUrl
    ? `<tr><td><img src="${escapar(d.bannerUrl)}" width="600" alt="Hidrofluid Service: venta, mantenimiento y fabricación de equipos hidráulicos" style="display:block;width:100%;height:auto;border:0;"></td></tr>`
    : '';
  const descripcion = d.descripcion?.trim() ? ` por <strong>${escapar(d.descripcion.trim().replace(/\.+$/, ''))}</strong>` : '';
  const impuesto = d.igv > 0 ? `Incluye IGV: ${dinero(d.moneda, d.igv)}` : 'Sin IGV';
  const logo = d.logoAnimado
    ? `<img src="${escapar(d.logoUrl)}" width="180" height="110" alt="Hidrofluid Service" style="display:block;border:0;">`
    : `<img src="${escapar(d.logoUrl)}" width="160" alt="Hidrofluid Service" style="display:block;border:0;height:auto;">`;

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:12px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
  ${banner}
  <tr><td style="padding:22px 0 0;font-size:14px;line-height:1.65;">
    <p style="margin:0 0 14px;">Estimado/a <strong>${escapar(d.cliente)}</strong>:</p>
    <p style="margin:0 0 14px;">Le hacemos llegar la cotización <strong>${escapar(d.numero)}</strong>${descripcion}. El detalle completo va en el PDF adjunto.</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-top:3px solid #0d4c92;background:#eef4fb;"><tr>
      <td style="padding:14px 16px;font-size:13px;color:#52627a;">Total a pagar<br><span style="font-size:24px;font-weight:bold;color:#0d4c92;">${dinero(d.moneda, d.total)}</span><br>${impuesto}</td>
      <td align="right" style="padding:14px 16px;font-size:13px;color:#52627a;">Válida hasta<br><span style="font-size:15px;font-weight:bold;color:#1f2937;">${escapar(d.validaHasta)}</span></td>
    </tr></table>
    <p style="margin:0 0 20px;">Para aprobarla o coordinar una visita técnica, responda a este correo.</p>
    <p style="margin:0 0 14px;">Atentamente.</p>
  </td></tr>
  <tr><td><table cellpadding="0" cellspacing="0"><tr>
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
  </tr></table></td></tr>
  <tr><td style="padding:16px 0 0;font-size:11px;color:#8a97a8;">Este correo es confidencial y está dirigido solo a su destinatario.</td></tr>
</table>
</body>
</html>`;
}
