import { Injectable } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import PdfPrinter = require('pdfmake');
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { montoEnLetras } from './numero-a-letras';

export interface DatosPdfCotizacion {
  numero: string;
  fechaEmision: Date;
  validaHasta: Date;
  descripcion: string;
  items: { concepto: string; cantidad: number; precioUnit: number; subtotal: number }[];
  subtotal: number;
  igv: number;
  total: number;
  moneda: string;
  metodoPago?: string | null;
  tipoComprobante: 'FACTURA' | 'BOLETA';
  notas?: string | null;
  cliente: {
    nombre: string;
    razonSocial?: string | null;
    ruc?: string | null;
    dni?: string | null;
    contactoPrincipal?: string | null;
    telefono?: string | null;
    email?: string | null;
    direccion?: string | null;
  } | null;
  /** Vista previa: agrega marca de agua y no numera */
  borrador?: boolean;
}

const EMPRESA = {
  razonSocial: 'HIDROFLUID SERVICE S.A.C.',
  ruc: '20556463680',
  direccion: 'Av. Colectora Mz C Lt 01, Urb. Sucre, Santa Anita, Lima',
  telefonos: '946 897 942 · 971 537 667',
  email: 'hidrofluid@hotmail.com',
};

const COLOR = { primario: '#0B3B66', acento: '#0891B2', suave: '#EEF6FB', borde: '#D5E3EE', texto: '#1F2937', gris: '#6B7280' };

const METODOS_PAGO: Record<string, string> = {
  tarjeta: 'Tarjeta (incluye IGV)',
  efectivo: 'Efectivo',
  yape: 'Yape',
  plin: 'Plin',
  transferencia: 'Transferencia bancaria',
};

// Fuentes estándar de PDF: no requieren archivos .ttf y soportan tildes y ñ
const printer = new PdfPrinter({
  Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' },
});

@Injectable()
export class CotizacionPdfService {
  private logo: string | null = null;

  generar(datos: DatosPdfCotizacion): Promise<Buffer> {
    const doc = printer.createPdfKitDocument(this.definicion(datos));
    return new Promise((resolve, reject) => {
      const partes: Buffer[] = [];
      doc.on('data', (p: Buffer) => partes.push(p));
      doc.on('end', () => resolve(Buffer.concat(partes)));
      doc.on('error', reject);
      doc.end();
    });
  }

  private logoBase64(): string | null {
    if (this.logo !== null) return this.logo;
    const candidatos = [
      join(__dirname, 'assets', 'logo.png'),
      join(process.cwd(), 'src', 'modules', 'cotizaciones', 'pdf', 'assets', 'logo.png'),
      join(process.cwd(), 'apps', 'api', 'dist', 'modules', 'cotizaciones', 'pdf', 'assets', 'logo.png'),
    ];
    const ruta = candidatos.find((c) => existsSync(c));
    this.logo = ruta ? `data:image/png;base64,${readFileSync(ruta).toString('base64')}` : '';
    return this.logo;
  }

  private dinero(n: number, moneda: string) {
    const simbolo = moneda === 'USD' ? 'US$' : 'S/';
    return `${simbolo} ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private fecha(d: Date) {
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  private fechaCorta(d: Date) {
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  private definicion(d: DatosPdfCotizacion): TDocumentDefinitions {
    const logo = this.logoBase64();
    const cliente = d.cliente;
    const documentoCliente = cliente?.ruc ? `RUC ${cliente.ruc}` : cliente?.dni ? `DNI ${cliente.dni}` : '—';
    const etiqueta = (t: string): Content => ({ text: t.toUpperCase(), fontSize: 7, bold: true, color: COLOR.gris, characterSpacing: 0.6 });
    const valor = (t: string, extra: Record<string, unknown> = {}): Content => ({ text: t, fontSize: 9.5, color: COLOR.texto, margin: [0, 1, 0, 6], ...extra });

    const filas: TableCell[][] = [
      ['#', 'Descripción', 'Cant.', 'P. unitario', 'Importe'].map((t, i) => ({
        text: t, bold: true, color: 'white', fontSize: 8.5, fillColor: COLOR.primario, alignment: i >= 2 ? 'right' : 'left', margin: [4, 5, 4, 5],
      })),
      ...(d.items.length
        ? d.items.map((it, i) => {
            const fill = i % 2 === 0 ? null : COLOR.suave;
            return [
              { text: String(i + 1).padStart(2, '0'), fontSize: 9, color: COLOR.gris, fillColor: fill, margin: [4, 5, 4, 5] },
              { text: it.concepto, fontSize: 9, fillColor: fill, margin: [4, 5, 4, 5] },
              { text: String(it.cantidad), fontSize: 9, alignment: 'right', fillColor: fill, margin: [4, 5, 4, 5] },
              { text: this.dinero(it.precioUnit, d.moneda), fontSize: 9, alignment: 'right', fillColor: fill, margin: [4, 5, 4, 5] },
              { text: this.dinero(it.subtotal, d.moneda), fontSize: 9, bold: true, alignment: 'right', fillColor: fill, margin: [4, 5, 4, 5] },
            ] as TableCell[];
          })
        : [[{ text: 'Agrega ítems para ver el detalle', colSpan: 5, italics: true, color: COLOR.gris, alignment: 'center', margin: [0, 12, 0, 12] }, '', '', '', ''] as TableCell[]]),
    ];

    const condiciones = [
      `Validez de la oferta: hasta el ${this.fecha(d.validaHasta)}.`,
      `Forma de pago: ${METODOS_PAGO[d.metodoPago ?? ''] ?? 'a coordinar'}.`,
      d.igv > 0 ? 'Los precios incluyen IGV (18%).' : 'Precios sin IGV; el IGV se aplica solo en pagos con tarjeta.',
      'Garantía de 90 días sobre la mano de obra. Repuestos según garantía del fabricante.',
      `Se emitirá ${d.tipoComprobante === 'FACTURA' ? 'factura electrónica' : 'boleta de venta electrónica'} al aprobar el servicio.`,
    ];

    return {
      pageSize: 'A4',
      pageMargins: [40, 36, 40, 60],
      defaultStyle: { font: 'Helvetica', fontSize: 9.5, color: COLOR.texto, lineHeight: 1.2 },
      info: { title: `Cotización ${d.numero}`, author: EMPRESA.razonSocial },
      watermark: d.borrador ? { text: 'BORRADOR', color: COLOR.acento, opacity: 0.07, bold: true, fontSize: 110 } : undefined,
      footer: (pagina, total) => ({
        margin: [40, 20, 40, 0],
        columns: [
          { text: 'Este documento es una cotización y no constituye comprobante de pago.', fontSize: 7.5, color: COLOR.gris },
          { text: `Página ${pagina} de ${total}`, fontSize: 7.5, color: COLOR.gris, alignment: 'right', width: 80 },
        ],
      }),
      content: [
        // ── Encabezado ──
        {
          columns: [
            {
              width: '*',
              stack: [
                logo ? { image: logo, width: 150, margin: [0, 0, 0, 8] } : { text: 'HIDROFLUID', fontSize: 22, bold: true, color: COLOR.primario },
                { text: EMPRESA.razonSocial, bold: true, fontSize: 10, color: COLOR.primario },
                { text: `RUC ${EMPRESA.ruc}`, fontSize: 8.5, color: COLOR.gris },
                { text: EMPRESA.direccion, fontSize: 8.5, color: COLOR.gris },
                { text: `${EMPRESA.telefonos} · ${EMPRESA.email}`, fontSize: 8.5, color: COLOR.gris },
              ],
            },
            {
              width: 190,
              table: {
                widths: ['*'],
                body: [
                  [{ text: 'COTIZACIÓN', bold: true, fontSize: 16, color: 'white', alignment: 'center', fillColor: COLOR.primario, margin: [0, 8, 0, 2] }],
                  [{ text: d.borrador ? 'Borrador (sin número)' : `N.° ${d.numero}`, bold: true, fontSize: 11, color: 'white', alignment: 'center', fillColor: COLOR.primario, margin: [0, 0, 0, 8] }],
                  [{
                    stack: [
                      { columns: [{ text: 'Emisión', color: COLOR.gris, fontSize: 8.5, width: 60 }, { text: this.fechaCorta(d.fechaEmision), alignment: 'right', fontSize: 8.5 }] },
                      { columns: [{ text: 'Válida hasta', color: COLOR.gris, fontSize: 8.5, width: 60 }, { text: this.fechaCorta(d.validaHasta), alignment: 'right', fontSize: 8.5 }], margin: [0, 3, 0, 0] },
                    ],
                    margin: [8, 7, 8, 7],
                  }],
                ],
              },
              layout: { hLineColor: () => COLOR.primario, vLineColor: () => COLOR.primario, hLineWidth: (i) => (i === 0 || i === 3 ? 1 : 0), vLineWidth: () => 1 },
            },
          ],
          columnGap: 20,
        },
        { canvas: [{ type: 'rect', x: 0, y: 0, w: 515, h: 3, color: COLOR.acento }], margin: [0, 14, 0, 14] },

        // ── Cliente ──
        {
          table: {
            widths: ['*', '*'],
            body: [[
              {
                stack: [
                  etiqueta(d.tipoComprobante === 'FACTURA' ? 'Razón social' : 'Cliente'),
                  valor(cliente ? cliente.razonSocial || cliente.nombre : 'Selecciona un cliente', { bold: true }),
                  etiqueta('Documento de identidad'),
                  valor(documentoCliente),
                  etiqueta('Dirección'),
                  valor(cliente?.direccion || '—'),
                ],
                margin: [10, 8, 10, 2],
              },
              {
                stack: [
                  etiqueta('Contacto'),
                  valor([cliente?.contactoPrincipal, cliente?.telefono].filter(Boolean).join(' · ') || '—'),
                  etiqueta('Email'),
                  valor(cliente?.email || '—'),
                  {
                    columns: [
                      { stack: [etiqueta('Comprobante'), valor(d.tipoComprobante === 'FACTURA' ? 'Factura' : 'Boleta', { bold: true, color: COLOR.acento })] },
                      { stack: [etiqueta('Moneda'), valor(d.moneda === 'USD' ? 'Dólares (USD)' : 'Soles (PEN)')] },
                    ],
                  },
                ],
                margin: [10, 8, 10, 2],
              },
            ]],
          },
          layout: { fillColor: () => COLOR.suave, hLineWidth: () => 0, vLineWidth: (i) => (i === 1 ? 1 : 0), vLineColor: () => COLOR.borde },
        },

        // ── Servicio ──
        { text: 'SERVICIO', fontSize: 8, bold: true, color: COLOR.acento, characterSpacing: 0.8, margin: [0, 16, 0, 3] },
        { text: d.descripcion || 'Describe el servicio a cotizar', fontSize: 10.5, bold: true, color: COLOR.primario, margin: [0, 0, 0, 10] },

        // ── Ítems ──
        {
          table: { headerRows: 1, widths: [22, '*', 38, 78, 82], body: filas },
          layout: { hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => COLOR.borde },
        },

        // ── Totales ──
        {
          columns: [
            {
              width: '*',
              stack: [
                { text: 'SON:', fontSize: 7.5, bold: true, color: COLOR.gris, margin: [0, 10, 0, 1] },
                { text: montoEnLetras(d.total, d.moneda), fontSize: 8.5, bold: true, color: COLOR.texto },
              ],
            },
            {
              width: 200,
              margin: [0, 8, 0, 0],
              table: {
                widths: ['*', 90],
                body: [
                  [{ text: 'Subtotal', color: COLOR.gris, margin: [8, 4, 0, 2] }, { text: this.dinero(d.subtotal, d.moneda), alignment: 'right', margin: [0, 4, 8, 2] }],
                  [{ text: 'IGV (18%)', color: COLOR.gris, margin: [8, 2, 0, 4] }, { text: d.igv > 0 ? this.dinero(d.igv, d.moneda) : 'No aplica', alignment: 'right', margin: [0, 2, 8, 4], color: d.igv > 0 ? COLOR.texto : COLOR.gris }],
                  [
                    { text: 'TOTAL', bold: true, color: 'white', fillColor: COLOR.primario, fontSize: 11, margin: [8, 6, 0, 6] },
                    { text: this.dinero(d.total, d.moneda), bold: true, color: 'white', fillColor: COLOR.primario, fontSize: 11, alignment: 'right', margin: [0, 6, 8, 6] },
                  ],
                ],
              },
              layout: 'noBorders',
            },
          ],
        },

        // ── Condiciones ──
        { text: 'CONDICIONES COMERCIALES', fontSize: 8, bold: true, color: COLOR.acento, characterSpacing: 0.8, margin: [0, 22, 0, 4] },
        { ul: condiciones, fontSize: 8.5, color: COLOR.texto, lineHeight: 1.3 },
        ...(d.notas ? [{ text: 'NOTAS', fontSize: 8, bold: true, color: COLOR.acento, characterSpacing: 0.8, margin: [0, 12, 0, 3] } as Content, { text: d.notas, fontSize: 8.5 } as Content] : []),

        // ── Firma ──
        {
          columns: [
            { width: '*', text: '' },
            {
              width: 200,
              stack: [
                { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 200, y2: 0, lineWidth: 0.8, lineColor: COLOR.borde }], margin: [0, 40, 0, 4] },
                { text: 'Área Comercial', alignment: 'center', fontSize: 8.5, bold: true },
                { text: EMPRESA.razonSocial, alignment: 'center', fontSize: 7.5, color: COLOR.gris },
              ],
            },
          ],
        },
      ],
    };
  }
}
