import { Injectable } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import PDFDocument = require('pdfkit');

interface ItemCot {
  concepto: string;
  cantidad: number;
  precioUnit: number;
  subtotal: number;
}

interface DatosCotizacionPdf {
  numero: string;
  descripcion: string;
  items: ItemCot[];
  subtotal: number;
  igv: number;
  total: number;
  moneda: string;
  validaHasta: Date;
  notas?: string | null;
  cliente: {
    nombre: string;
    razonSocial?: string | null;
    ruc?: string | null;
    telefono: string;
    email?: string | null;
    direccion?: string | null;
  };
}

const BLUE = '#0C4B8E';
const BLUE_DARK = '#063A73';
const BLUE_LIGHT = '#DDEAF7';
const CYAN = '#1D9FE3';
const TEXT = '#1F2937';
const MUTED = '#5B6777';
const BORDER = '#B7C7D9';
const ROW = '#F5F9FD';
const FOOTER_Y = 755;
const LEFT = 48;
const RIGHT = 547;
const WIDTH = RIGHT - LEFT;

@Injectable()
export class CotizacionPdfService {
  async generarPdf(cotizacion: DatosCotizacionPdf): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        bufferPages: true,
        info: {
          Title: `Cotizacion ${cotizacion.numero}`,
          Author: 'Hidrofluid Service SAC',
          Subject: 'Cotizacion comercial',
        },
      });

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      this.renderizar(doc, cotizacion);
      doc.end();
    });
  }

  private renderizar(doc: InstanceType<typeof PDFDocument>, c: DatosCotizacionPdf) {
    this.marcaAgua(doc);
    this.encabezado(doc);
    this.bloqueInicial(doc, c);
    this.textoPresentacion(doc);
    this.tablaItems(doc, c.items, c.moneda);
    this.bloqueTotales(doc, c);
    this.notas(doc, c.notas);
    this.firma(doc);
    this.pieTodasLasPaginas(doc);
  }

  private encabezado(doc: InstanceType<typeof PDFDocument>) {
    const icon = this.assetPath('template-header-icon.jpg');

    doc.rect(LEFT, 32, 5, 84).fill(BLUE);
    doc.roundedRect(LEFT + 12, 34, 76, 76, 12).strokeColor(BLUE_LIGHT).lineWidth(1).stroke();

    if (icon) {
      doc.image(icon, LEFT + 16, 38, { width: 68, height: 68, fit: [68, 68] });
    }

    doc
      .fillColor(BLUE_DARK)
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('HIDROFLUID SERVICE SAC', LEFT + 105, 42, { width: 330 });

    doc
      .fillColor(BLUE)
      .fontSize(10)
      .text('VENTA Y MANTENIMIENTO DE EQUIPOS INDUSTRIALES', LEFT + 105, 63, {
        width: 330,
      })
      .fillColor(TEXT)
      .font('Helvetica-Bold')
      .text('RUC: 20556463680', LEFT + 105, 80);

    doc
      .moveTo(LEFT, 124)
      .lineTo(RIGHT, 124)
      .lineWidth(2)
      .strokeColor(BLUE)
      .stroke();

    doc.y = 148;
  }

  private bloqueInicial(doc: InstanceType<typeof PDFDocument>, c: DatosCotizacionPdf) {
    const cliente = c.cliente.razonSocial || c.cliente.nombre;
    const fecha = this.fechaLarga(new Date());

    doc
      .fillColor(TEXT)
      .font('Helvetica')
      .fontSize(11)
      .text('Señores:', LEFT, doc.y)
      .moveDown(0.2)
      .font('Helvetica-Bold')
      .text(cliente.toUpperCase(), LEFT)
      .font('Helvetica')
      .text('Presente.', LEFT);

    const infoX = 382;
    doc
      .roundedRect(infoX, 146, RIGHT - infoX, 52, 8)
      .fillAndStroke('#F7FBFF', BORDER);
    doc
      .fillColor(BLUE_DARK)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(`cot No ${this.numeroCorto(c.numero)}`, infoX + 12, 157, {
        width: RIGHT - infoX - 24,
        align: 'right',
      })
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(9)
      .text(fecha, infoX + 12, 176, {
        width: RIGHT - infoX - 24,
        align: 'right',
      });

    doc
      .fillColor(MUTED)
      .fontSize(8)
      .text(`RUC: ${c.cliente.ruc ?? '-'}`, LEFT, 207)
      .text(`Teléfono: ${c.cliente.telefono || '-'}`, LEFT + 135, 207)
      .text(`Email: ${c.cliente.email ?? '-'}`, LEFT + 285, 207, { width: 210 });

    if (c.cliente.direccion) {
      doc.text(`Dirección: ${c.cliente.direccion}`, LEFT, 220, { width: WIDTH });
    }

    doc.y = c.cliente.direccion ? 244 : 232;
  }

  private textoPresentacion(doc: InstanceType<typeof PDFDocument>) {
    doc
      .fillColor(TEXT)
      .font('Helvetica')
      .fontSize(10)
      .text(
        'Nos es grato dirigirnos a Ud. Mediante la presente para saludarlo y a la vez detallarle nuestra oferta comercial',
        LEFT,
        doc.y,
        { width: WIDTH, lineGap: 2 },
      );
    doc.y += 18;
  }

  private tablaItems(doc: InstanceType<typeof PDFDocument>, items: ItemCot[], moneda: string) {
    const symbol = this.simbolo(moneda);
    const widths = [44, 236, 66, 82, 71];
    const headers = ['ITEM', 'DESCRIPCIÓN', 'cantidad', 'PRECIO\nunitario', `PRECIO TOTAL\n(${moneda})`];
    const startX = LEFT;
    let y = doc.y;

    this.ensureSpace(doc, 110);
    y = doc.y;

    doc.rect(startX, y, WIDTH, 34).fill(BLUE);
    let x = startX;
    headers.forEach((header, index) => {
      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(index === 1 ? 8.8 : 8)
        .text(header, x + 4, y + 8, {
          width: widths[index] - 8,
          align: index === 1 ? 'left' : 'center',
          lineGap: 1,
        });
      x += widths[index];
    });

    y += 34;
    const rows = items.length ? items : [{ concepto: '-', cantidad: 0, precioUnit: 0, subtotal: 0 }];

    rows.forEach((item, index) => {
      const conceptHeight = doc.heightOfString(item.concepto, {
        width: widths[1] - 12,
        lineGap: 2,
      });
      const rowHeight = Math.max(30, conceptHeight + 14);
      if (y + rowHeight > FOOTER_Y - 20) {
        doc.addPage();
        this.marcaAgua(doc);
        this.encabezado(doc);
        y = doc.y;
      }

      doc.rect(startX, y, WIDTH, rowHeight).fill(index % 2 === 0 ? '#FFFFFF' : ROW);
      doc.rect(startX, y, WIDTH, rowHeight).strokeColor(BORDER).lineWidth(0.7).stroke();

      x = startX;
      const values = [
        String(index + 1).padStart(2, '0'),
        item.concepto,
        this.fmtCantidad(item.cantidad),
        `${symbol} ${this.fmtMoneda(item.precioUnit)}`,
        `${symbol} ${this.fmtMoneda(item.subtotal)}`,
      ];

      values.forEach((value, col) => {
        doc
          .fillColor(TEXT)
          .font(col === 1 ? 'Helvetica' : 'Helvetica-Bold')
          .fontSize(col === 1 ? 8.7 : 8.5)
          .text(value, x + 6, y + 9, {
            width: widths[col] - 12,
            align: col === 1 ? 'left' : 'center',
            lineGap: 2,
          });
        x += widths[col];
      });

      x = startX;
      widths.slice(0, -1).forEach((width) => {
        x += width;
        doc.moveTo(x, y).lineTo(x, y + rowHeight).strokeColor(BORDER).lineWidth(0.5).stroke();
      });

      y += rowHeight;
    });

    doc.y = y + 12;
  }

  private bloqueTotales(doc: InstanceType<typeof PDFDocument>, c: DatosCotizacionPdf) {
    const symbol = this.simbolo(c.moneda);
    this.ensureSpace(doc, 108);

    const boxW = 265;
    const boxX = RIGHT - boxW;
    const y = doc.y;

    doc
      .roundedRect(boxX, y, boxW, 35, 7)
      .fillAndStroke('#F7FBFF', BORDER);
    doc
      .fillColor(TEXT)
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text('Precio no incluye IGV 18%', boxX + 12, y + 11, { width: 145 })
      .fillColor(BLUE_DARK)
      .fontSize(11)
      .text(`${symbol} ${this.fmtMoneda(c.subtotal)}`, boxX + 152, y + 10, {
        width: boxW - 164,
        align: 'right',
      });

    doc
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8)
      .text(`IGV referencial: ${symbol} ${this.fmtMoneda(c.igv)}`, boxX + 12, y + 43)
      .text(`Total con IGV: ${symbol} ${this.fmtMoneda(c.total)}`, boxX + 12, y + 56);

    doc.y = y + 78;
  }

  private notas(doc: InstanceType<typeof PDFDocument>, notas?: string | null) {
    const texto = notas?.trim();
    if (!texto) return;

    this.ensureSpace(doc, 70);
    doc
      .fillColor(BLUE_DARK)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('Notas y condiciones', LEFT, doc.y);
    doc
      .moveDown(0.25)
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8.5)
      .text(texto, LEFT, doc.y, { width: WIDTH, lineGap: 2 });
    doc.y += 16;
  }

  private firma(doc: InstanceType<typeof PDFDocument>) {
    this.ensureSpace(doc, 78);
    const y = Math.max(doc.y + 18, 650);

    doc
      .moveTo(LEFT, y)
      .lineTo(LEFT + 190, y)
      .strokeColor(BORDER)
      .lineWidth(1)
      .stroke();

    doc
      .fillColor(BLUE_DARK)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('FRANCISCO HUACHACA', LEFT, y + 8, { width: 220, align: 'center' })
      .fillColor(MUTED)
      .font('Helvetica')
      .fontSize(8)
      .text('DEPARTAMENTO DE VENTAS', LEFT, y + 22, { width: 220, align: 'center' });

    doc.y = y + 45;
  }

  private marcaAgua(doc: InstanceType<typeof PDFDocument>) {
    const watermark = this.assetPath('template-watermark.jpg');
    if (!watermark) return;

    doc.save();
    doc.opacity(0.16);
    doc.image(watermark, 258, 160, { width: 270 });
    doc.opacity(1);
    doc.restore();
  }

  private pieTodasLasPaginas(doc: InstanceType<typeof PDFDocument>) {
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      this.piePagina(doc);
    }
  }

  private piePagina(doc: InstanceType<typeof PDFDocument>) {
    doc
      .moveTo(LEFT, FOOTER_Y)
      .lineTo(RIGHT, FOOTER_Y)
      .lineWidth(2)
      .strokeColor(BLUE)
      .stroke();

    doc
      .fillColor(MUTED)
      .font('Helvetica-Bold')
      .fontSize(7.4)
      .text('DIRECCIÓN: AV. COLECTORA MZ C LT 01 URB. SUCRE SANTA ANITA', LEFT, FOOTER_Y + 9, {
        width: WIDTH,
        align: 'center',
      })
      .font('Helvetica')
      .text('E-MAIL: hidrofluid@hotmail.com    TELÉFONOS: 944792027', LEFT, FOOTER_Y + 23, {
        width: WIDTH,
        align: 'center',
      });
  }

  private ensureSpace(doc: InstanceType<typeof PDFDocument>, needed: number) {
    if (doc.y + needed <= FOOTER_Y - 20) return;
    doc.addPage();
    this.marcaAgua(doc);
    this.encabezado(doc);
  }

  private assetPath(filename: string): string | null {
    const candidates = [
      join(__dirname, 'assets', filename),
      join(process.cwd(), 'src', 'modules', 'cotizaciones', 'pdf', 'assets', filename),
      join(process.cwd(), 'dist', 'modules', 'cotizaciones', 'pdf', 'assets', filename),
    ];
    return candidates.find((path) => existsSync(path)) ?? null;
  }

  private numeroCorto(numero: string): string {
    return numero.replace(/^COT-/, '').replace(/-/g, '');
  }

  private simbolo(moneda: string): string {
    return moneda === 'USD' ? '$' : 'S/';
  }

  private fmtMoneda(valor: number): string {
    return Number(valor || 0).toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  private fmtCantidad(valor: number): string {
    return Number(valor || 0).toLocaleString('es-PE', {
      maximumFractionDigits: 2,
    });
  }

  private fechaLarga(fecha: Date): string {
    return fecha.toLocaleDateString('es-PE', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
}
