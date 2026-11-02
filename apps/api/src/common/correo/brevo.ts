/** Envío de un correo simple con la API de Brevo (la misma cuenta que envía las cotizaciones) */
export async function enviarCorreoBrevo(opciones: { para: string; nombre?: string; asunto: string; html: string }): Promise<void> {
  const clave = process.env.BREVO_API_KEY;
  const remitente = process.env.BREVO_FROM_EMAIL;
  if (!clave || !remitente) throw new Error('Falta configurar BREVO_API_KEY y BREVO_FROM_EMAIL en el servidor');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': clave, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: process.env.BREVO_FROM_NAME ?? 'Hidrofluid Service S.A.C.', email: remitente },
      to: [{ email: opciones.para, ...(opciones.nombre ? { name: opciones.nombre } : {}) }],
      subject: opciones.asunto,
      htmlContent: opciones.html,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const cuerpo = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(cuerpo.message ?? `Brevo respondió ${res.status}`);
  }
}

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Texto plano (con saltos de línea) a HTML seguro, con el pie de Hidrofluid */
export function textoAHtml(texto: string): string {
  const parrafos = escapar(texto.trim())
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
  return `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#0f2647;max-width:600px">${parrafos}`
    + `<hr style="border:none;border-top:1px solid #dbe4f0;margin:20px 0">`
    + `<p style="margin:0;font-size:12px;color:#52627a">HIDROFLUID SERVICE S.A.C. · Av. Colectora Industrial Mz. C Lt. 01, Santa Anita, Lima · hidrofluidservice.com<br>`
    + `Si no desea recibir más correos nuestros, responda a este mensaje con la palabra BAJA.</p></div>`;
}
