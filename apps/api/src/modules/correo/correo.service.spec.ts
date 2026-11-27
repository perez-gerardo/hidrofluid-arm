import { aResumen, decodificar, separarRemitente, textoAHtml } from './correo.service';

describe('CorreoService — utilidades', () => {
  it('decodifica las entidades que devuelve Zoho', () => {
    expect(decodificar('Ana &lt;ana@x.com&gt; &amp; Co')).toBe('Ana <ana@x.com> & Co');
  });

  it('separa nombre y correo del remitente', () => {
    expect(separarRemitente('"Ana Pérez" <ana@x.com>')).toEqual({ nombre: 'Ana Pérez', correo: 'ana@x.com' });
    expect(separarRemitente('ana@x.com', 'Ana')).toEqual({ nombre: 'Ana', correo: 'ana@x.com' });
    expect(separarRemitente('&lt;ventas@y.pe&gt;')).toEqual({ nombre: 'ventas@y.pe', correo: 'ventas@y.pe' });
  });

  it('convierte la lista de Zoho en un resumen con fecha y estado de lectura', () => {
    const r = aResumen({ messageId: '11', folderId: '22', subject: 'Cotización', fromAddress: 'cli@x.com', sender: 'Cliente', receivedTime: '1764200000000', status: '0', hasAttachment: '1' });
    expect(r).toMatchObject({ id: '11', carpetaId: '22', asunto: 'Cotización', de: { nombre: 'Cliente', correo: 'cli@x.com' }, leido: false, adjuntos: true });
    expect(r.fecha).toBe(new Date(1764200000000).toISOString());
    expect(aResumen({ messageId: '1', folderId: '2', status: 'read' }).asunto).toBe('(sin asunto)');
  });

  it('escapa el HTML del texto escrito por el usuario', () => {
    const html = textoAHtml('Hola <b>Ana</b>\n\nSaludos & gracias');
    expect(html).toContain('Hola &lt;b&gt;Ana&lt;/b&gt;');
    expect(html).toContain('Saludos &amp; gracias');
    expect(html).not.toContain('<b>');
  });
});
