import { Injectable } from '@nestjs/common';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import PizZip = require('pizzip');

interface ItemCotizacionDocx {
  concepto: string;
  cantidad: number;
  precioUnit: number;
  subtotal: number;
}

interface DatosCotizacionDocx {
  numero: string;
  descripcion: string;
  items: ItemCotizacionDocx[];
  subtotal: number;
  igv: number;
  total: number;
  moneda: string;
  metodoPago?: string | null;
  tipoComprobante?: 'FACTURA' | 'BOLETA';
  validaHasta: Date;
  notas?: string | null;
  cliente: {
    nombre: string;
    razonSocial?: string | null;
    ruc?: string | null;
    dni?: string | null;
    telefono: string;
    email?: string | null;
    direccion?: string | null;
  };
}

const TEMPLATE_FILE = 'cotizacion_nuevo.docx';

@Injectable()
export class CotizacionDocxService {
  generarDocx(cotizacion: DatosCotizacionDocx): Buffer {
    const templatePath = this.assetPath(TEMPLATE_FILE);
    const zip = new PizZip(readFileSync(templatePath, 'binary'));
    const documentXml = zip.file('word/document.xml')?.asText();

    if (!documentXml) {
      throw new Error('La plantilla DOCX no contiene word/document.xml');
    }

    const xml = this.renderizarDocumento(documentXml, cotizacion);
    zip.file('word/document.xml', xml);

    return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  }

  generarPdf(cotizacion: DatosCotizacionDocx): Buffer {
    const workdir = mkdtempSync(join(tmpdir(), 'hidrofluid-cotizacion-'));
    const docxPath = join(workdir, `${cotizacion.numero}.docx`);
    const pdfPath = join(workdir, `${cotizacion.numero}.pdf`);

    try {
      writeFileSync(docxPath, this.generarDocx(cotizacion));
      this.convertirConWord(docxPath, pdfPath);
      return readFileSync(pdfPath);
    } finally {
      rmSync(workdir, { recursive: true, force: true });
    }
  }

  private renderizarDocumento(xml: string, c: DatosCotizacionDocx) {
    const documento = c.cliente.ruc ? ` · RUC ${c.cliente.ruc}` : c.cliente.dni ? ` · DNI ${c.cliente.dni}` : '';
    const comprobante = c.tipoComprobante ? ` · ${c.tipoComprobante === 'FACTURA' ? 'Factura' : 'Boleta'}` : '';
    const cliente = `${c.cliente.razonSocial || c.cliente.nombre}${documento}${comprobante}`;
    let result = xml
      .replaceAll('JCH COMERCIAL SA.', this.escape(cliente))
      .replaceAll('cot No 250715M', this.escape(`Cotizacion No ${c.numero}`))
      .replaceAll('jueves 24 de julio de 2025', this.escape(this.fechaLarga(new Date())))
      .replaceAll('(PEN)', this.escape(`(${c.moneda})`))
      .replaceAll(
        'Nos es grato dirigirnos a Ud. Mediante la presente para saludarlo y a la vez detallarle nuestra oferta comercial',
        this.escape(
          `Nos es grato dirigirnos a Ud. Mediante la presente para saludarlo y a la vez detallarle nuestra oferta comercial: ${c.descripcion}`,
        ),
      );

    // Usar c.items / c.subtotal / c.igv / c.total tal como vienen de la cotización guardada —
    // antes este servicio los recalculaba desde cero con su propia función calcularTotales(),
    // que redondea cada ítem antes de sumar (cotizaciones.service.ts redondea sólo al final).
    // Para ciertos precios con decimales, ambos cálculos podían divergir en centavos: el Word
    // impreso mostraba un total distinto al que quedó realmente guardado en la base de datos.
    result = this.reemplazarFilasItems(result, c.items, c.moneda);
    result = this.reemplazarBloqueTotales(result, c, c.moneda);

    return result;
  }

  private reemplazarFilasItems(xml: string, items: ItemCotizacionDocx[], moneda: string) {
    const rows = xml.match(/<w:tr[\s\S]*?<\/w:tr>/g) ?? [];
    if (rows.length < 4) return xml;

    const dataRows = rows.slice(1, 4).join('');
    const rowTemplate = rows[1];
    const renderedRows = items.map((item, index) => (
      this.rellenarFila(rowTemplate, [
        String(index + 1).padStart(2, '0'),
        item.concepto,
        this.numero(item.cantidad),
        this.moneda(item.precioUnit, moneda),
        this.moneda(item.subtotal, moneda),
      ])
    )).join('');

    return xml.replace(dataRows, renderedRows);
  }

  private reemplazarBloqueTotales(
    xml: string,
    c: DatosCotizacionDocx,
    moneda: string,
  ) {
    const marker = /(<\/w:tbl>)[\s\S]*?(<w:p\s[^>]*w14:paraId="0000002C")/;
    const igvLabel = c.igv > 0 ? 'IGV 18%' : 'Sin IGV';
    const igvValor = c.igv > 0 ? this.moneda(c.igv, moneda) : 'No aplica';
    const pagoLabel = c.metodoPago
      ? `Forma de pago: ${this.nombrePago(c.metodoPago)}`
      : '';
    const bloqueArr = [
      this.parrafoTotal('Subtotal', this.moneda(c.subtotal, moneda), false),
      this.parrafoTotal(igvLabel, igvValor, false),
      this.parrafoTotal('TOTAL', this.moneda(c.total, moneda), true),
      ...(pagoLabel ? [this.parrafoTotal(pagoLabel, '', false)] : []),
    ];

    return xml.replace(marker, `$1${bloqueArr.join('')}$2`);
  }

  private nombrePago(metodo: string): string {
    const nombres: Record<string, string> = {
      tarjeta: 'Tarjeta (incluye IGV 18%)',
      efectivo: 'Efectivo',
      yape: 'Yape',
      plin: 'Plin',
      transferencia: 'Transferencia bancaria',
    };
    return nombres[metodo] ?? metodo;
  }

  private parrafoTotal(label: string, value: string, strong: boolean) {
    const bold = strong ? '<w:b/><w:bCs/>' : '';
    const size = strong ? '24' : '22';

    return `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="none" w:pos="9200"/></w:tabs><w:spacing w:before="40" w:after="0"/><w:jc w:val="right"/></w:pPr><w:r><w:rPr>${bold}<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${this.escape(label)}: </w:t></w:r><w:r><w:rPr>${bold}<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${this.escape(value)}</w:t></w:r></w:p>`;
  }

  private rellenarFila(rowXml: string, values: string[]) {
    const cells = rowXml.match(/<w:tc[\s\S]*?<\/w:tc>/g) ?? [];
    let rendered = rowXml;

    cells.forEach((cell, index) => {
      const tcPr = cell.match(/<w:tcPr[\s\S]*?<\/w:tcPr>/)?.[0] ?? '<w:tcPr/>';
      const align = index === 1 ? 'left' : index >= 3 ? 'right' : 'center';
      const newCell = `<w:tc>${tcPr}<w:p><w:pPr><w:jc w:val="${align}"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${this.escape(values[index] ?? '')}</w:t></w:r></w:p></w:tc>`;
      rendered = rendered.replace(cell, newCell);
    });

    return rendered;
  }

  private convertirConWord(docxPath: string, pdfPath: string) {
    // Intentar LibreOffice primero (Linux/macOS, Railway)
    const libreOffice = this.encontrarLibreOffice();
    if (libreOffice) {
      const outDir = join(docxPath, '..'); // mismo directorio que el docx
      const result = spawnSync(
        libreOffice,
        ['--headless', '--convert-to', 'pdf', '--outdir', outDir, docxPath],
        { stdio: 'pipe', timeout: 60000 },
      );
      if (result.status === 0) return; // éxito
    }

    // Fallback: Microsoft Word vía PowerShell (solo Windows)
    if (process.platform === 'win32') {
      const script = `
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Open('${this.ps(docxPath)}')
$doc.SaveAs([ref] '${this.ps(pdfPath)}', [ref] 17)
$doc.Close()
$word.Quit()
`;
      execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
        stdio: 'pipe',
        timeout: 60000,
      });
      return;
    }

    throw new Error(
      'No se puede generar PDF: instala LibreOffice en el servidor (apt-get install libreoffice) o ejecuta en Windows con Microsoft Word.',
    );
  }

  private encontrarLibreOffice(): string | null {
    const candidatos = [
      'libreoffice',
      'soffice',
      '/usr/bin/libreoffice',
      '/usr/bin/soffice',
      '/usr/local/bin/libreoffice',
      'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    ];
    for (const cmd of candidatos) {
      try {
        const check = spawnSync(cmd, ['--version'], { stdio: 'pipe', timeout: 5000 });
        if (check.status === 0) return cmd;
      } catch { /* no disponible */ }
    }
    return null;
  }

  private fechaLarga(fecha: Date) {
    return new Intl.DateTimeFormat('es-PE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: '2-digit',
    }).format(fecha);
  }

  private moneda(value: number, moneda: string) {
    const symbol = moneda === 'USD' ? 'US$' : 'S/';
    return `${symbol} ${Number(value).toFixed(2)}`;
  }

  private numero(value: number) {
    return Number.isInteger(value) ? String(value) : Number(value).toFixed(2);
  }

  private escape(value: string) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private ps(value: string) {
    return value.replace(/'/g, "''");
  }

  private assetPath(filename: string) {
    const candidates = [
      join(__dirname, 'assets', filename),
      join(process.cwd(), 'src', 'modules', 'cotizaciones', 'docx', 'assets', filename),
      join(process.cwd(), 'dist', 'modules', 'cotizaciones', 'docx', 'assets', filename),
    ];

    const found = candidates.find((candidate) => existsSync(candidate));
    if (!found) {
      throw new Error(`No se encontro la plantilla de cotizacion: ${filename}`);
    }

    return found;
  }
}
