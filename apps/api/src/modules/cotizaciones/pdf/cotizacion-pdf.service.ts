import { Injectable } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
// El proyecto no usa esModuleInterop: pdfmake solo se importa así
// eslint-disable-next-line @typescript-eslint/no-require-imports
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

// Datos tal como aparecen en la plantilla oficial de Hidrofluid (docx/assets/cotizacion_nuevo.docx)
const EMPRESA = {
  razonSocial: 'HIDROFLUID SERVICE SAC',
  lema: 'VENTA Y MANTENIMIENTO DE EQUIPOS INDUSTRIALES',
  ruc: '20556463680',
  direccion: 'AV. COLECTORA MZ C LT 01 URB. SUCRE SANTA ANITA',
  email: 'hidrofluidservice@hidrofluidservice.com',
  telefonos: '944792027',
  firmante: 'FRANCISCO HUACHACA',
  area: 'DEPARTAMENTO DE VENTAS',
};

const COLOR = { azul: '#0D4C92', celeste: '#EEF4FB', borde: '#C9D6E6', texto: '#1F2937', gris: '#6B7280' };

const METODOS_PAGO: Record<string, string> = {
  tarjeta: 'Tarjeta',
  efectivo: 'Efectivo',
  yape: 'Yape',
  plin: 'Plin',
  transferencia: 'Transferencia bancaria',
};

// Fuentes estándar de PDF: no requieren archivos .ttf y soportan tildes y ñ
const printer = new PdfPrinter({
  Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' },
});

const ANCHO = 515; // ancho útil de un A4 con márgenes de 40

@Injectable()
export class CotizacionPdfService {
  private imagenes = new Map<string, string>();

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

  /** Imágenes de la plantilla oficial en base64 (icono del encabezado y robot de fondo) */
  private imagen(archivo: string): string {
    if (this.imagenes.has(archivo)) return this.imagenes.get(archivo)!;
    const candidatos = [
      join(__dirname, 'assets', archivo),
      join(process.cwd(), 'src', 'modules', 'cotizaciones', 'pdf', 'assets', archivo),
      join(process.cwd(), 'apps', 'api', 'dist', 'modules', 'cotizaciones', 'pdf', 'assets', archivo),
    ];
    const ruta = candidatos.find((c) => existsSync(c));
    const tipo = archivo.endsWith('.png') ? 'png' : 'jpeg';
    const datos = ruta ? `data:image/${tipo};base64,${readFileSync(ruta).toString('base64')}` : '';
    this.imagenes.set(archivo, datos);
    return datos;
  }

  private dinero(n: number, moneda: string) {
    const simbolo = moneda === 'USD' ? 'US$' : 'S/';
    return `${simbolo} ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private fecha(d: Date, conDia = false) {
    return d.toLocaleDateString('es-PE', { ...(conDia ? { weekday: 'long' as const } : {}), day: '2-digit', month: 'long', year: 'numeric' });
  }

  private definicion(d: DatosPdfCotizacion): TDocumentDefinitions {
    const icono = this.imagen('icono.jpg');
    const fondo = this.imagen('fondo.jpg');
    const cliente = d.cliente;
    const conIgv = d.igv > 0;
    const numero = d.borrador ? 'BORRADOR' : d.numero.replace(/^COT-(\d{4})-(\d+)$/, (_, anio: string, n: string) => `${anio}${n}`);
    const documento = cliente?.ruc ? `RUC: ${cliente.ruc}` : cliente?.dni ? `DNI: ${cliente.dni}` : 'RUC/DNI: —';
    const celda = { fontSize: 8.5, fillColor: 'white', margin: [4, 6, 4, 6] as [number, number, number, number] };
    const cabecera = (text: string, alignment: 'left' | 'center' = 'center'): TableCell => ({
      text, bold: true, color: 'white', fontSize: 8, fillColor: COLOR.azul, alignment, margin: [4, 6, 4, 6],
    });

    const filas: TableCell[][] = [
      [cabecera('ITEM'), cabecera('DESCRIPCIÓN', 'left'), cabecera('cantidad'), cabecera('PRECIO\nunitario'), cabecera(`PRECIO TOTAL\n(${d.moneda === 'USD' ? 'USD' : 'PEN'})`)],
      ...(d.items.length
        ? d.items.map((it, i) => [
            { ...celda, text: String(i + 1).padStart(2, '0'), bold: true, alignment: 'center' },
            { ...celda, text: it.concepto },
            { ...celda, text: String(it.cantidad), bold: true, alignment: 'center' },
            { ...celda, text: this.dinero(it.precioUnit, d.moneda), bold: true, alignment: 'center' },
            { ...celda, text: this.dinero(it.subtotal, d.moneda), bold: true, alignment: 'center' },
          ] as TableCell[])
        : [[{ text: 'Agrega ítems para ver el detalle', colSpan: 5, italics: true, color: COLOR.gris, fillColor: 'white', alignment: 'center', margin: [0, 12, 0, 12] }, '', '', '', ''] as TableCell[]]),
    ];

    const condiciones = [
      `Validez de la oferta: hasta el ${this.fecha(d.validaHasta)}.`,
      `Forma de pago: ${METODOS_PAGO[d.metodoPago ?? ''] ?? 'a coordinar'}${conIgv ? ' (el pago con tarjeta incluye IGV 18%)' : ''}.`,
      `Comprobante: se emitirá ${d.tipoComprobante === 'FACTURA' ? 'factura electrónica' : 'boleta de venta electrónica'} al aprobar el servicio.`,
      'Garantía de 90 días sobre la mano de obra. Repuestos según garantía del fabricante.',
      ...(d.notas ? [d.notas] : []),
    ];

    const recuadro = (contenido: Content, width: number) => ({
      width,
      table: { widths: ['*'], body: [[contenido as TableCell]] },
      layout: {
        fillColor: () => COLOR.celeste,
        hLineColor: () => COLOR.borde,
        vLineColor: () => COLOR.borde,
        hLineWidth: () => 1,
        vLineWidth: () => 1,
      },
    });

    return {
      pageSize: 'A4',
      pageMargins: [40, 30, 40, 70],
      defaultStyle: { font: 'Helvetica', fontSize: 9.5, color: COLOR.texto, lineHeight: 1.15 },
      info: { title: `Cotización ${d.numero}`, author: EMPRESA.razonSocial },
      // Robot de fondo de la plantilla oficial (ya viene aclarado en la imagen)
      background: () => (fondo ? { image: fondo, width: 300, absolutePosition: { x: 255, y: 190 } } : ''),
      watermark: d.borrador ? { text: 'BORRADOR', color: COLOR.azul, opacity: 0.06, bold: true, fontSize: 110 } : undefined,
      footer: () => ({
        margin: [40, 10, 40, 0],
        stack: [
          { canvas: [{ type: 'line', x1: 0, y1: 0, x2: ANCHO, y2: 0, lineWidth: 1.5, lineColor: COLOR.azul }] },
          { text: `DIRECCIÓN: ${EMPRESA.direccion}`, bold: true, fontSize: 7.5, color: '#4B5563', alignment: 'center', margin: [0, 8, 0, 2] },
          { text: `E-MAIL: ${EMPRESA.email}     TELÉFONOS: ${EMPRESA.telefonos}`, fontSize: 7.5, color: COLOR.gris, alignment: 'center' },
        ],
      }),
      content: [
        // ── Encabezado: barra azul, icono y razón social ──
        {
          columns: [
            { width: 5, canvas: [{ type: 'rect', x: 0, y: 0, w: 5, h: 72, color: COLOR.azul }] },
            icono ? { width: 72, image: icono, fit: [72, 72], margin: [10, 0, 0, 0] } : { width: 72, text: '' },
            {
              width: '*',
              margin: [24, 4, 0, 0],
              stack: [
                { text: EMPRESA.razonSocial, bold: true, fontSize: 17, color: COLOR.azul },
                { text: EMPRESA.lema, bold: true, fontSize: 8.5, color: '#1E6BB8', margin: [0, 4, 0, 4] },
                { text: `RUC: ${EMPRESA.ruc}`, bold: true, fontSize: 8.5, color: '#374151' },
              ],
            },
          ],
        },
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: ANCHO, y2: 0, lineWidth: 1.5, lineColor: COLOR.azul }], margin: [0, 8, 0, 14] },

        // ── Señores / número de cotización ──
        {
          columns: [
            {
              width: '*',
              stack: [
                { text: 'Señores:', fontSize: 10.5 },
                { text: cliente ? (cliente.razonSocial || cliente.nombre).toUpperCase() : 'SELECCIONA UN CLIENTE', bold: true, fontSize: 10.5 },
                { text: 'Presente.', fontSize: 10.5 },
              ],
            },
            recuadro(
              {
                stack: [
                  { text: `cot No ${numero}`, bold: true, fontSize: 11.5, color: COLOR.azul, alignment: 'right' },
                  { text: this.fecha(d.fechaEmision, true), fontSize: 8, color: COLOR.gris, alignment: 'right', margin: [0, 6, 0, 0] },
                  { text: d.tipoComprobante === 'FACTURA' ? 'Comprobante: FACTURA' : 'Comprobante: BOLETA', bold: true, fontSize: 7.5, color: COLOR.azul, alignment: 'right', margin: [0, 3, 0, 0] },
                ],
                margin: [10, 8, 10, 8],
              },
              180,
            ),
          ],
        },

        // ── Datos del cliente ──
        {
          margin: [0, 12, 0, 0],
          columns: [
            { width: 150, text: documento, fontSize: 7.5, color: COLOR.gris },
            { width: 170, text: `Teléfono: ${cliente?.telefono || '—'}`, fontSize: 7.5, color: COLOR.gris },
            { width: '*', text: `Email: ${cliente?.email || '—'}`, fontSize: 7.5, color: COLOR.gris },
          ],
        },
        {
          margin: [0, 3, 0, 0],
          columns: [
            { width: 320, text: `Dirección: ${cliente?.direccion || '—'}`, fontSize: 7.5, color: COLOR.gris },
            { width: '*', text: cliente?.contactoPrincipal ? `Atención: ${cliente.contactoPrincipal}` : '', fontSize: 7.5, color: COLOR.gris },
          ],
        },

        {
          text: [
            'Nos es grato dirigirnos a Ud. Mediante la presente para saludarlo y a la vez detallarle nuestra oferta comercial',
            d.descripcion ? { text: ` por: ${d.descripcion}`, bold: true } : '',
            '.',
          ],
          fontSize: 9.5,
          margin: [0, 14, 0, 14],
        },

        // ── Ítems ──
        {
          table: { headerRows: 1, widths: [40, '*', 58, 72, 72], body: filas },
          layout: {
            hLineColor: () => COLOR.borde,
            vLineColor: () => COLOR.borde,
            hLineWidth: () => 0.8,
            vLineWidth: () => 0.8,
          },
        },

        // ── Totales ──
        {
          margin: [0, 12, 0, 0],
          columns: [
            { width: '*', text: '' },
            recuadro(
              {
                columns: [
                  { text: conIgv ? 'Precio incluye IGV 18%' : 'Precio no incluye IGV 18%', bold: true, fontSize: 9 },
                  { text: this.dinero(d.total, d.moneda), bold: true, fontSize: 12, color: COLOR.azul, alignment: 'right' },
                ],
                margin: [10, 9, 10, 9],
              },
              295,
            ),
          ],
        },
        {
          columns: [
            { width: '*', text: '' },
            {
              width: 295,
              margin: [14, 6, 0, 0],
              stack: conIgv
                ? [
                    { text: `Subtotal: ${this.dinero(d.subtotal, d.moneda)}`, fontSize: 7.5, color: COLOR.gris },
                    { text: `IGV (18%): ${this.dinero(d.igv, d.moneda)}`, fontSize: 7.5, color: COLOR.gris },
                    { text: `SON: ${montoEnLetras(d.total, d.moneda)}`, fontSize: 7.5, bold: true, color: '#374151', margin: [0, 4, 0, 0] },
                  ]
                : [
                    { text: `IGV referencial: ${this.dinero(Math.round(d.subtotal * 18) / 100, d.moneda)} (solo pago con tarjeta)`, fontSize: 7.5, color: COLOR.gris },
                    { text: `Total con IGV: ${this.dinero(Math.round(d.subtotal * 118) / 100, d.moneda)}`, fontSize: 7.5, color: COLOR.gris },
                    { text: `SON: ${montoEnLetras(d.total, d.moneda)}`, fontSize: 7.5, bold: true, color: '#374151', margin: [0, 4, 0, 0] },
                  ],
            },
          ],
        },

        // ── Notas y condiciones ──
        { text: 'Notas y condiciones', bold: true, fontSize: 9, color: COLOR.azul, margin: [0, 18, 0, 4] },
        { ul: condiciones, fontSize: 8, color: '#4B5563', lineHeight: 1.3 },

        // ── Firma ──
        {
          unbreakable: true,
          margin: [0, 50, 0, 0],
          columns: [
            {
              width: 210,
              stack: [
                { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 210, y2: 0, lineWidth: 1, lineColor: COLOR.borde }] },
                { text: EMPRESA.firmante, bold: true, fontSize: 8.5, color: COLOR.azul, alignment: 'center', margin: [0, 8, 0, 2] },
                { text: EMPRESA.area, fontSize: 7.5, color: COLOR.gris, alignment: 'center' },
              ],
            },
            { width: '*', text: '' },
          ],
        },
      ],
    };
  }
}
