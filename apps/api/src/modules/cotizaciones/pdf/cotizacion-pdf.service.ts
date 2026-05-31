import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

// ─── Tipos internos ───────────────────────────────────────────────────────────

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

// ─── Colores y fuentes ────────────────────────────────────────────────────────

const COLOR_PRIMARIO = '#003D7A';  // Azul marino Hidrofluid
const COLOR_ACENTO   = '#0066CC';
const COLOR_TEXTO    = '#1A1A1A';
const COLOR_GRIS     = '#666666';
const COLOR_BORDE    = '#CCCCCC';
const COLOR_FONDO_TH = '#E8F0FE';
const COLOR_FONDO_TOTAL = '#003D7A';

@Injectable()
export class CotizacionPdfService {
  /**
   * Genera el buffer PDF de una cotización.
   * Se llama desde CotizacionesController vía GET /cotizaciones/:id/pdf
   */
  async generarPdf(cotizacion: DatosCotizacionPdf): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });

      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      this.renderizar(doc, cotizacion);
      doc.end();
    });
  }

  // ─── Render principal ──────────────────────────────────────────────────────

  private renderizar(doc: InstanceType<typeof PDFDocument>, c: DatosCotizacionPdf) {
    const pageW = doc.page.width - 100; // ancho útil (margin 50 a cada lado)

    this.encabezado(doc, pageW);
    this.tituloCotizacion(doc, pageW, c.numero, c.moneda);
    this.datosCliente(doc, pageW, c.cliente, c.validaHasta);
    this.descripcion(doc, c.descripcion);
    this.tablaItems(doc, pageW, c.items, c.moneda);
    this.totalBox(doc, pageW, c.subtotal, c.igv, c.total, c.moneda);
    if (c.notas) this.notas(doc, c.notas);
    this.piePagina(doc, pageW);
  }

  // ─── Encabezado empresa ────────────────────────────────────────────────────

  private encabezado(doc: InstanceType<typeof PDFDocument>, pageW: number) {
    // Barra superior azul
    doc.rect(50, 40, pageW, 4).fill(COLOR_PRIMARIO);
    doc.moveDown(0.8);

    // Nombre de empresa
    doc
      .fontSize(20)
      .font('Helvetica-Bold')
      .fillColor(COLOR_PRIMARIO)
      .text('HIDROFLUID SERVICE', 50, 55, { continued: false });

    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text('Servicio de mantenimiento y reparación de sistemas hidráulicos', 50, 78)
      .text('RUC: 10XXXXXXXXX  |  Lima, Perú', 50, 89)
      .text('Tel: +51 999 999 999  |  hidrofluid@hotmail.com', 50, 100);

    doc.moveDown(2);
  }

  // ─── Título cotización ─────────────────────────────────────────────────────

  private tituloCotizacion(
    doc: InstanceType<typeof PDFDocument>,
    pageW: number,
    numero: string,
    moneda: string,
  ) {
    const y = doc.y;

    // Caja título
    doc
      .rect(50, y, pageW, 30)
      .fill(COLOR_PRIMARIO);

    doc
      .fontSize(14)
      .font('Helvetica-Bold')
      .fillColor('#FFFFFF')
      .text(`COTIZACIÓN N° ${numero}`, 50, y + 8, { align: 'center', width: pageW });

    doc.moveDown(0.3);

    // Subtítulo moneda
    const ySubtitle = doc.y + 12;
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text(
        `Moneda: ${moneda === 'PEN' ? 'Soles (S/)' : 'Dólares (USD $)'}`,
        50, ySubtitle, { align: 'right', width: pageW }
      );

    doc.y = ySubtitle + 20;
  }

  // ─── Datos del cliente ─────────────────────────────────────────────────────

  private datosCliente(
    doc: InstanceType<typeof PDFDocument>,
    pageW: number,
    cliente: DatosCotizacionPdf['cliente'],
    validaHasta: Date,
  ) {
    const y = doc.y;
    const colW = (pageW - 10) / 2;

    // Caja izquierda: cliente
    doc.rect(50, y, colW, 90).stroke(COLOR_BORDE);
    doc
      .fontSize(8)
      .font('Helvetica-Bold')
      .fillColor(COLOR_PRIMARIO)
      .text('DATOS DEL CLIENTE', 58, y + 8);

    doc
      .fontSize(9)
      .font('Helvetica-Bold')
      .fillColor(COLOR_TEXTO)
      .text(cliente.razonSocial ?? cliente.nombre, 58, y + 22, { width: colW - 16 });

    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text(`RUC: ${cliente.ruc ?? '—'}`, 58, y + 38)
      .text(`Tel: ${cliente.telefono}`, 58, y + 50)
      .text(`Email: ${cliente.email ?? '—'}`, 58, y + 62)
      .text(`Dir: ${cliente.direccion ?? '—'}`, 58, y + 74, { width: colW - 16 });

    // Caja derecha: fechas
    const xRight = 50 + colW + 10;
    doc.rect(xRight, y, colW, 90).stroke(COLOR_BORDE);
    doc
      .fontSize(8)
      .font('Helvetica-Bold')
      .fillColor(COLOR_PRIMARIO)
      .text('INFORMACIÓN', xRight + 8, y + 8);

    const hoy = new Date();
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text(`Fecha de emisión:`, xRight + 8, y + 22)
      .font('Helvetica-Bold')
      .fillColor(COLOR_TEXTO)
      .text(this.fmtFecha(hoy), xRight + 8, y + 34)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text(`Válida hasta:`, xRight + 8, y + 50)
      .font('Helvetica-Bold')
      .fillColor(COLOR_TEXTO)
      .text(this.fmtFecha(validaHasta), xRight + 8, y + 62)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text('Forma de pago:', xRight + 8, y + 74)
      .font('Helvetica-Bold')
      .fillColor(COLOR_TEXTO)
      .text('Por confirmar', xRight + 8, y + 84);

    doc.y = y + 105;
  }

  // ─── Descripción del servicio ──────────────────────────────────────────────

  private descripcion(doc: InstanceType<typeof PDFDocument>, descripcion: string) {
    doc
      .fontSize(8)
      .font('Helvetica-Bold')
      .fillColor(COLOR_PRIMARIO)
      .text('DESCRIPCIÓN DEL SERVICIO', 50, doc.y);
    doc.moveDown(0.3);
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor(COLOR_TEXTO)
      .text(descripcion, 50, doc.y, { width: doc.page.width - 100 });
    doc.moveDown(1);
  }

  // ─── Tabla de ítems ────────────────────────────────────────────────────────

  private tablaItems(
    doc: InstanceType<typeof PDFDocument>,
    pageW: number,
    items: ItemCot[],
    moneda: string,
  ) {
    const simbolo = moneda === 'PEN' ? 'S/' : '$';
    const colWidths = [Math.floor(pageW * 0.48), 60, 90, 90];
    const headers = ['CONCEPTO / DESCRIPCIÓN', 'CANT.', `P. UNIT. (${simbolo})`, `SUBTOTAL (${simbolo})`];
    const ROW_H = 22;
    const HEADER_H = 24;

    let x = 50;
    const y = doc.y;

    // Cabecera
    doc.rect(50, y, pageW, HEADER_H).fill(COLOR_FONDO_TH);
    headers.forEach((h, i) => {
      doc
        .fontSize(8)
        .font('Helvetica-Bold')
        .fillColor(COLOR_PRIMARIO)
        .text(h, x + 4, y + 7, { width: colWidths[i] - 8, align: i > 0 ? 'right' : 'left' });
      x += colWidths[i];
    });

    // Filas
    items.forEach((item, idx) => {
      const rowY = y + HEADER_H + idx * ROW_H;

      if (idx % 2 === 0) {
        doc.rect(50, rowY, pageW, ROW_H).fill('#F7F9FC');
      }

      doc.rect(50, rowY, pageW, ROW_H).stroke(COLOR_BORDE);

      let rx = 50;
      [
        item.concepto,
        String(item.cantidad),
        this.fmtMoneda(item.precioUnit),
        this.fmtMoneda(item.subtotal),
      ].forEach((val, i) => {
        doc
          .fontSize(8)
          .font('Helvetica')
          .fillColor(COLOR_TEXTO)
          .text(val, rx + 4, rowY + 6, {
            width: colWidths[i] - 8,
            align: i > 0 ? 'right' : 'left',
          });
        rx += colWidths[i];
      });
    });

    doc.y = y + HEADER_H + items.length * ROW_H + 10;
  }

  // ─── Caja de totales ───────────────────────────────────────────────────────

  private totalBox(
    doc: InstanceType<typeof PDFDocument>,
    pageW: number,
    subtotal: number,
    igv: number,
    total: number,
    moneda: string,
  ) {
    const simbolo = moneda === 'PEN' ? 'S/' : '$';
    const boxW = 240;
    const boxX = 50 + pageW - boxW;
    const y = doc.y;

    const filas = [
      { label: 'Subtotal', valor: subtotal },
      { label: 'IGV (18%)', valor: igv },
    ];

    filas.forEach((fila, i) => {
      const fy = y + i * 22;
      doc.rect(boxX, fy, boxW, 22).stroke(COLOR_BORDE);
      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor(COLOR_GRIS)
        .text(fila.label, boxX + 8, fy + 6, { width: boxW / 2 })
        .font('Helvetica-Bold')
        .fillColor(COLOR_TEXTO)
        .text(`${simbolo} ${this.fmtMoneda(fila.valor)}`, boxX + 8, fy + 6, {
          width: boxW - 16, align: 'right',
        });
    });

    // Fila TOTAL
    const totalY = y + 44;
    doc.rect(boxX, totalY, boxW, 28).fill(COLOR_FONDO_TOTAL);
    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .fillColor('#FFFFFF')
      .text('TOTAL', boxX + 8, totalY + 7, { width: boxW / 2 })
      .text(`${simbolo} ${this.fmtMoneda(total)}`, boxX + 8, totalY + 7, {
        width: boxW - 16, align: 'right',
      });

    doc.y = totalY + 42;
  }

  // ─── Notas ─────────────────────────────────────────────────────────────────

  private notas(doc: InstanceType<typeof PDFDocument>, notas: string) {
    doc.moveDown(0.5);
    doc
      .fontSize(8)
      .font('Helvetica-Bold')
      .fillColor(COLOR_PRIMARIO)
      .text('NOTAS Y CONDICIONES', 50, doc.y);
    doc.moveDown(0.2);
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text(notas, 50, doc.y, { width: doc.page.width - 100 });
    doc.moveDown(1);
  }

  // ─── Pie de página ─────────────────────────────────────────────────────────

  private piePagina(doc: InstanceType<typeof PDFDocument>, pageW: number) {
    const pageH = doc.page.height;

    // Línea separadora
    doc.rect(50, pageH - 80, pageW, 1).fill(COLOR_BORDE);

    doc
      .fontSize(7)
      .font('Helvetica')
      .fillColor(COLOR_GRIS)
      .text(
        'Esta cotización tiene carácter informativo. Los precios no incluyen costos adicionales no descritos. ' +
        'Hidrofluid Service se reserva el derecho de modificar precios sin previo aviso.',
        50, pageH - 70, { width: pageW, align: 'center' }
      )
      .text('hidrofluid@hotmail.com  |  Lima, Perú', 50, pageH - 52, { align: 'center', width: pageW });

    // Línea final
    doc.rect(50, pageH - 40, pageW, 4).fill(COLOR_PRIMARIO);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private fmtMoneda(valor: number): string {
    return valor.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  private fmtFecha(fecha: Date): string {
    return fecha.toLocaleDateString('es-PE', {
      day: '2-digit', month: 'long', year: 'numeric'
    });
  }
}
