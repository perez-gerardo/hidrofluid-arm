import { Injectable } from '@nestjs/common';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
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
    const cliente = c.cliente.razonSocial || c.cliente.nombre;
    const totales = this.calcularTotales(c.items);
    let result = xml
      .replace('JCH COMERCIAL SA.', this.escape(cliente))
      .replace('cot No 250715M', this.escape(`Cotizacion No ${c.numero}`))
      .replace('jueves 24 de julio de 2025', this.escape(this.fechaLarga(new Date())))
      .replace('(PEN)', this.escape(`(${c.moneda})`))
      .replace(
        'Nos es grato dirigirnos a Ud. Mediante la presente para saludarlo y a la vez detallarle nuestra oferta comercial',
        this.escape(
          `Nos es grato dirigirnos a Ud. Mediante la presente para saludarlo y a la vez detallarle nuestra oferta comercial: ${c.descripcion}`,
        ),
      );

    result = this.reemplazarFilasItems(result, totales.items, c.moneda);
    result = this.reemplazarBloqueTotales(result, totales, c.moneda);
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
    totales: { subtotal: number; igv: number; total: number },
    moneda: string,
  ) {
    const marker = /(<\/w:tbl>)[\s\S]*?(<w:p\s[^>]*w14:paraId="0000002C")/;
    const bloque = [
      this.parrafoTotal('Subtotal', this.moneda(totales.subtotal, moneda), false),
      this.parrafoTotal('IGV 18%', this.moneda(totales.igv, moneda), false),
      this.parrafoTotal('TOTAL', this.moneda(totales.total, moneda), true),
    ].join('');

    return xml.replace(marker, `$1${bloque}$2`);
  }

  private parrafoTotal(label: string, value: string, strong: boolean) {
    const bold = strong ? '<w:b/><w:bCs/>' : '';
    const size = strong ? '24' : '22';

    return `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="none" w:pos="9200"/></w:tabs><w:spacing w:before="40" w:after="0"/><w:jc w:val="right"/></w:pPr><w:r><w:rPr>${bold}<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${this.escape(label)}: </w:t></w:r><w:r><w:rPr>${bold}<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${this.escape(value)}</w:t></w:r></w:p>`;
  }

  private calcularTotales(items: ItemCotizacionDocx[]) {
    const itemsCalculados = items.map((item) => ({
      ...item,
      cantidad: Number(item.cantidad),
      precioUnit: Number(item.precioUnit),
      subtotal: Math.round(Number(item.cantidad) * Number(item.precioUnit) * 100) / 100,
    }));
    const subtotal = Math.round(itemsCalculados.reduce((acc, item) => acc + item.subtotal, 0) * 100) / 100;
    const igv = Math.round(subtotal * 0.18 * 100) / 100;
    const total = Math.round((subtotal + igv) * 100) / 100;

    return { items: itemsCalculados, subtotal, igv, total };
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
