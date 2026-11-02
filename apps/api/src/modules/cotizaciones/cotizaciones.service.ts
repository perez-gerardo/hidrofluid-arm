import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EstadoCotizacion, Prisma, TipoComprobante } from '@prisma/client';
import { siguienteNumero } from '@/common/numeracion';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { MetaConversionesService } from '@/modules/meta/meta-conversiones.service';
import { CreateCotizacionDto, ItemCotizacionDto } from './dto/create-cotizacion.dto';
import { VistaPreviaCotizacionDto } from './dto/vista-previa-cotizacion.dto';
import { CotizacionPdfService, DatosPdfCotizacion } from './pdf/cotizacion-pdf.service';
import { UpdateCotizacionDto } from './dto/update-cotizacion.dto';

const IGV = 0.18;
const DIAS_RENOVACION = 15;

interface ItemCalculado extends ItemCotizacionDto {
  subtotal: number;
}

interface TotalesCalculados {
  items: ItemCalculado[];
  subtotal: number;
  igv: number;
  total: number;
}

const redondear2 = (n: number) => Math.round(n * 100) / 100;

// IGV solo aplica cuando el método de pago es 'tarjeta'
function calcularTotales(items: ItemCotizacionDto[], metodoPago?: string | null): TotalesCalculados {
  const itemsCalculados = items.map((item) => ({
    ...item,
    subtotal: redondear2(item.cantidad * item.precioUnit),
  }));

  const subtotal = redondear2(itemsCalculados.reduce((acc, i) => acc + i.subtotal, 0));
  const igv = metodoPago === 'tarjeta' ? redondear2(subtotal * IGV) : 0;
  const total = redondear2(subtotal + igv);

  return { items: itemsCalculados, subtotal, igv, total };
}

/** Inicio del día de hoy en la zona horaria del servidor (America/Lima, ver main.ts) */
function inicioDeHoy(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Fecha local "AAAA-MM-DD" de hoy; permite comparar contra un ISO o una fecha sin hora */
function hoyLocalISO(): string {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

function validarVigencia(validaHasta: string) {
  if (validaHasta.slice(0, 10) < hoyLocalISO()) {
    throw new BadRequestException('La fecha de vencimiento no puede ser anterior a hoy');
  }
}

const textoFecha = (d: Date) => d.toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });

/** Escapa texto de usuario antes de ponerlo en el HTML del correo (los nombres vienen de formularios y de OpenStreetMap) */
function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Factura exige RUC (SUNAT); boleta se emite a quien no lo tiene */
function resolverComprobante(pedido: TipoComprobante | undefined, ruc: string | null): TipoComprobante {
  const tipo = pedido ?? (ruc ? TipoComprobante.FACTURA : TipoComprobante.BOLETA);
  if (tipo === TipoComprobante.FACTURA && !ruc) {
    throw new BadRequestException('Para emitir factura el cliente debe tener RUC. Registra su RUC o emite boleta.');
  }
  return tipo;
}

const WEB_PUBLICA = 'https://hidrofluid-web.onrender.com';

/**
 * URL del logo para el correo. Tiene que ser pública: Gmail/Outlook descargan la imagen desde sus
 * servidores, así que "localhost" nunca carga. Brevo no admite imágenes incrustadas (CID) en correos
 * transaccionales. EMAIL_LOGO_URL permite apuntar a un hosting permanente (p. ej. la galería de Brevo).
 */
function logoUrl(): string {
  if (process.env.EMAIL_LOGO_URL) return process.env.EMAIL_LOGO_URL;
  const frontend = process.env.FRONTEND_URL ?? '';
  const base = frontend.startsWith('https://') ? frontend : WEB_PUBLICA;
  return `${base}/hidrofluid-logo-v2.png`;
}

/** Traduce los errores de Brevo (que vienen en inglés y en JSON crudo) a algo que el asesor entienda */
export function mensajeErrorBrevo(status: number, cuerpo: Record<string, unknown>): string {
  const code = String(cuerpo.code ?? '');
  const texto = String(cuerpo.message ?? '');
  if (status === 401 && /ip|unrecognised/i.test(texto)) {
    return 'Brevo bloqueó este servidor por su dirección IP. En Brevo → Seguridad → IP autorizadas, desactiva el bloqueo o agrega la IP.';
  }
  if (status === 401 || code === 'unauthorized') return 'Brevo rechazó la clave de API (incorrecta o revocada). Genera una nueva en Brevo y actualiza BREVO_API_KEY.';
  if (code === 'invalid_parameter' && /email/i.test(texto)) return 'El correo del cliente no es válido. Corrígelo en su ficha y vuelve a enviar.';
  if (status === 402 || /credit|quota|limit/i.test(texto)) return 'La cuenta de Brevo alcanzó su límite de envíos. Revisa el plan o espera al día siguiente.';
  if (status === 429) return 'Brevo recibió demasiados envíos seguidos. Espera un minuto e inténtalo de nuevo.';
  return `Brevo no pudo enviar el correo (${status})${texto ? `: ${texto}` : ''}.`;
}

@Injectable()
export class CotizacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdfService: CotizacionPdfService,
    @Optional() private readonly conversiones?: MetaConversionesService,
  ) {}

  async crear(dto: CreateCotizacionDto) {
    return this.prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findUnique({ where: { id: dto.clienteId } });
      if (!cliente) throw new NotFoundException(`Cliente con id ${dto.clienteId} no encontrado`);
      if (!cliente.activo) {
        throw new BadRequestException('El cliente está desactivado. Reactívalo antes de cotizarle.');
      }
      validarVigencia(dto.validaHasta);
      const tipoComprobante = resolverComprobante(dto.tipoComprobante, cliente.ruc);

      const { items, subtotal, igv, total } = calcularTotales(dto.items, dto.metodoPago);

      // El correlativo sale del mayor número usado (con lock), no de contar filas: ver common/numeracion.ts
      const numero = await siguienteNumero(tx, 'COT');

      return tx.cotizacion.create({
        data: {
          numero,
          clienteId: dto.clienteId,
          descripcion: dto.descripcion,
          items: items as unknown as Prisma.InputJsonValue,
          subtotal,
          igv,
          total,
          moneda: dto.moneda ?? 'PEN',
          metodoPago: dto.metodoPago,
          tipoComprobante,
          validaHasta: new Date(dto.validaHasta),
          notas: dto.notas,
        },
        include: {
          cliente: { select: { id: true, nombre: true, ruc: true, dni: true, tipoCliente: true } },
        },
      });
    });
  }

  /**
   * Una cotización ENVIADA cuya vigencia ya pasó queda VENCIDA. No hay tarea programada (Render
   * free duerme el servidor): se aplica al consultar, así el estado siempre es el real.
   * La vigencia cuenta completa hasta el final del día indicado en "válida hasta".
   */
  async marcarVencidas(): Promise<number> {
    const { count } = await this.prisma.cotizacion.updateMany({
      where: { estado: EstadoCotizacion.ENVIADA, validaHasta: { lt: inicioDeHoy() } },
      data: { estado: EstadoCotizacion.VENCIDA },
    });
    return count;
  }

  async listar(clienteId?: string) {
    await this.marcarVencidas();
    const where: Prisma.CotizacionWhereInput = clienteId ? { clienteId } : {};

    return this.prisma.cotizacion.findMany({
      where,
      include: {
        cliente: { select: { id: true, nombre: true, ruc: true, dni: true, tipoCliente: true } },
        // OT vinculada — permite mostrar el número de OT en cotizaciones convertidas
        orden: { select: { id: true, numero: true, estado: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async buscarPorId(id: string) {
    const cotizacion = await this.prisma.cotizacion.findUnique({
      where: { id },
      include: {
        cliente: {
          select: {
            id: true, nombre: true, razonSocial: true,
            ruc: true, dni: true, telefono: true, email: true, direccion: true, contactoPrincipal: true,
          },
        },
        orden: { select: { id: true, numero: true, estado: true } },
      },
    });

    if (!cotizacion) {
      throw new NotFoundException(`Cotización con id ${id} no encontrada`);
    }

    return cotizacion;
  }

  async actualizar(id: string, dto: UpdateCotizacionDto) {
    const cotizacion = await this.buscarPorId(id);

    // El cambio de estado solo se hace vía enviar()/aprobar()/rechazar() (cada uno valida
    // su propia transición de origen). Este PATCH genérico nunca escribe `estado` — si se
    // permitiera, una cotización podría saltar de BORRADOR a APROBADA sin pasar por ENVIADA.
    const { estado: _nuevoEstado, items: itemsDto, ...restoDto } = dto;
    const actualizandoDatos = Object.keys(restoDto).length > 0 || Boolean(itemsDto?.length);
    if (actualizandoDatos && cotizacion.estado !== EstadoCotizacion.BORRADOR) {
      throw new BadRequestException(
        'Solo se pueden editar cotizaciones en estado BORRADOR',
      );
    }

    const datosActualizacion: Prisma.CotizacionUncheckedUpdateInput = {};
    if (restoDto.descripcion !== undefined) datosActualizacion.descripcion = restoDto.descripcion;
    if (restoDto.notas !== undefined) datosActualizacion.notas = restoDto.notas;
    if (restoDto.moneda !== undefined) datosActualizacion.moneda = restoDto.moneda;
    if (restoDto.metodoPago !== undefined) datosActualizacion.metodoPago = restoDto.metodoPago;
    if (restoDto.validaHasta !== undefined) {
      validarVigencia(restoDto.validaHasta);
      datosActualizacion.validaHasta = new Date(restoDto.validaHasta);
    }

    // Cambiar de cliente o de comprobante obliga a revalidar: una FACTURA exige que el cliente tenga RUC
    if (restoDto.clienteId !== undefined || restoDto.tipoComprobante !== undefined) {
      const clienteId = restoDto.clienteId ?? cotizacion.clienteId;
      const cliente = await this.prisma.cliente.findUnique({ where: { id: clienteId } });
      if (!cliente) throw new NotFoundException(`Cliente con id ${clienteId} no encontrado`);
      if (!cliente.activo) throw new BadRequestException('El cliente está desactivado');
      datosActualizacion.clienteId = clienteId;
      datosActualizacion.tipoComprobante = resolverComprobante(
        restoDto.tipoComprobante ?? cotizacion.tipoComprobante,
        cliente.ruc,
      );
    }

    // Los montos se recalculan si cambian los ítems O el método de pago: el IGV depende de este
    // último y antes se perdía al editar solo los ítems de una cotización pagada con tarjeta
    if (itemsDto?.length || restoDto.metodoPago !== undefined) {
      const itemsBase = itemsDto?.length ? itemsDto : (cotizacion.items as unknown as ItemCotizacionDto[]);
      const metodoPago = restoDto.metodoPago ?? cotizacion.metodoPago;
      const { items, subtotal, igv, total } = calcularTotales(itemsBase, metodoPago);
      datosActualizacion.items = items as unknown as Prisma.InputJsonValue;
      datosActualizacion.subtotal = subtotal;
      datosActualizacion.igv = igv;
      datosActualizacion.total = total;
    }

    return this.prisma.cotizacion.update({
      where: { id },
      data: datosActualizacion,
      include: {
        cliente: { select: { id: true, nombre: true, ruc: true, dni: true, tipoCliente: true } },
      },
    });
  }

  // Transición de estado: BORRADOR → ENVIADA
  async enviar(id: string) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.BORRADOR) {
      throw new BadRequestException('Solo se pueden enviar cotizaciones en estado BORRADOR');
    }
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.ENVIADA },
    });
  }

  // Transición de estado: ENVIADA → APROBADA
  async aprobar(id: string) {
    const cotizacion = await this.buscarPorId(id);

    // Una oferta vencida ya no obliga a los precios: hay que renovarla antes de aprobarla
    const vencida =
      cotizacion.estado === EstadoCotizacion.VENCIDA ||
      (cotizacion.estado === EstadoCotizacion.ENVIADA && cotizacion.validaHasta < inicioDeHoy());
    if (vencida) {
      if (cotizacion.estado === EstadoCotizacion.ENVIADA) {
        await this.prisma.cotizacion.update({ where: { id }, data: { estado: EstadoCotizacion.VENCIDA } });
      }
      throw new BadRequestException(
        `La cotización venció el ${textoFecha(cotizacion.validaHasta)}. Renueva su vigencia para poder aprobarla.`,
      );
    }

    if (cotizacion.estado !== EstadoCotizacion.ENVIADA) {
      throw new BadRequestException('Solo se pueden aprobar cotizaciones en estado ENVIADA');
    }
    const aprobada = await this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.APROBADA },
    });
    // Si el contacto llegó por un anuncio, Meta se entera de la venta (no bloquea ni falla la aprobación)
    void this.conversiones?.reportarCompra(id);
    return aprobada;
  }

  // Transición de estado: VENCIDA → ENVIADA con una vigencia nueva (contada desde hoy)
  async renovar(id: string, dias: number = DIAS_RENOVACION) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.VENCIDA) {
      throw new BadRequestException('Solo se pueden renovar cotizaciones en estado VENCIDA');
    }
    const validaHasta = inicioDeHoy();
    validaHasta.setDate(validaHasta.getDate() + dias);
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.ENVIADA, validaHasta },
    });
  }

  // Transición de estado: ENVIADA → RECHAZADA
  async rechazar(id: string) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.ENVIADA) {
      throw new BadRequestException('Solo se pueden rechazar cotizaciones en estado ENVIADA');
    }
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.RECHAZADA },
    });
  }

  // Transición de estado: RECHAZADA → BORRADOR (para reenviar con ajustes)
  async reabrir(id: string) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.RECHAZADA) {
      throw new BadRequestException('Solo se pueden reabrir cotizaciones en estado RECHAZADA');
    }
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.BORRADOR },
    });
  }

  // Eliminar definitivamente: solo lo que nunca llegó a ser un compromiso (borrador, rechazada o vencida).
  // Antes un borrador con un error no tenía salida: había que "enviarlo" al cliente para poder borrarlo.
  async eliminar(id: string) {
    const cotizacion = await this.buscarPorId(id);
    const eliminables: EstadoCotizacion[] = [
      EstadoCotizacion.BORRADOR,
      EstadoCotizacion.RECHAZADA,
      EstadoCotizacion.VENCIDA,
    ];
    if (!eliminables.includes(cotizacion.estado)) {
      throw new BadRequestException('Solo se pueden eliminar cotizaciones en estado BORRADOR, RECHAZADA o VENCIDA');
    }
    await this.prisma.cotizacion.delete({ where: { id } });
    return { eliminado: true };
  }

  async enviarPorEmail(id: string): Promise<{ enviado: boolean; emailDestino: string }> {
    const cotizacion = await this.buscarPorId(id);
    const datos = this.mapearDatosDocumento(cotizacion);

    if (!datos.cliente.email) {
      throw new BadRequestException('El cliente no tiene email registrado');
    }

    const brevoApiKey = process.env.BREVO_API_KEY;
    if (!brevoApiKey) {
      throw new BadRequestException('BREVO_API_KEY no configurado en .env');
    }

    const fromEmail = process.env.BREVO_FROM_EMAIL;
    const fromName = process.env.BREVO_FROM_NAME;
    if (!fromEmail || !fromName) {
      throw new BadRequestException('BREVO_FROM_EMAIL y BREVO_FROM_NAME deben estar configurados en .env');
    }

    // Se adjunta el PDF (plantilla oficial con pdfmake): el .docx se veía deformado en la vista
    // previa de Gmail y en celulares sin Word
    let pdfBuffer: Buffer;
    try {
      pdfBuffer = await this.pdfService.generar(this.datosPdf(cotizacion));
    } catch (e) {
      throw new BadRequestException(`Error al generar el documento: ${e instanceof Error ? e.message : 'error desconocido'}`);
    }
    const emailCliente = datos.cliente.email;
    const fechaVence = textoFecha(new Date(datos.validaHasta));
    const montoFormato = `${datos.moneda} ${datos.total.toFixed(2)}`;
    const nombreHtml = escaparHtml(datos.cliente.nombre);

    const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#eef2f7;font-family:'Helvetica Neue',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f7;padding:32px 16px;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,0.12);">
  <tr>
    <td style="background:#ffffff;padding:32px 40px 24px;text-align:center;border-bottom:3px solid #1565c0;">
      <img src="${logoUrl()}" alt="Hidrofluid Service S.A.C." style="height:90px;max-width:300px;object-fit:contain;display:block;margin:0 auto;" />
    </td>
  </tr>
  <tr>
    <td style="background:linear-gradient(90deg,#0d47a1 0%,#1565c0 50%,#1976d2 100%);padding:18px 40px;text-align:center;">
      <p style="margin:0;color:#bbdefb;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">Cotización</p>
      <p style="margin:4px 0 0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:1px;">${cotizacion.numero}</p>
    </td>
  </tr>
  <tr>
    <td style="background:#ffffff;padding:36px 40px 28px;">
      <p style="margin:0 0 4px;color:#78909c;font-size:12px;text-transform:uppercase;letter-spacing:1.5px;font-weight:600;">Estimado/a</p>
      <p style="margin:0 0 20px;color:#0d1b2a;font-size:22px;font-weight:700;">${nombreHtml}</p>
      <p style="margin:0 0 28px;color:#546e7a;font-size:15px;line-height:1.7;">
        Nos complace hacerle llegar la cotización por los servicios solicitados.
        El documento PDF con el detalle completo está adjunto a este correo.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;border-radius:10px;overflow:hidden;border:1px solid #e1e8f0;">
        <tr>
          <td colspan="2" style="background:#0d47a1;padding:12px 20px;">
            <span style="color:#ffffff;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Resumen de la cotización</span>
          </td>
        </tr>
        <tr>
          <td style="padding:13px 20px;color:#546e7a;font-size:14px;width:55%;border-bottom:1px solid #f0f4f8;">N° de Cotización</td>
          <td style="padding:13px 20px;color:#0d1b2a;font-size:14px;font-weight:600;border-bottom:1px solid #f0f4f8;">${cotizacion.numero}</td>
        </tr>
        <tr style="background:#f8fafd;">
          <td style="padding:13px 20px;color:#546e7a;font-size:14px;border-bottom:1px solid #f0f4f8;">Subtotal</td>
          <td style="padding:13px 20px;color:#37474f;font-size:14px;border-bottom:1px solid #f0f4f8;">${datos.moneda} ${datos.subtotal.toFixed(2)}</td>
        </tr>
        <tr>
          <td style="padding:13px 20px;color:#546e7a;font-size:14px;border-bottom:1px solid #f0f4f8;">${datos.igv > 0 ? 'IGV (18%)' : 'IGV'}</td>
          <td style="padding:13px 20px;color:#37474f;font-size:14px;border-bottom:1px solid #f0f4f8;">${datos.igv > 0 ? `${datos.moneda} ${datos.igv.toFixed(2)}` : 'Sin IGV'}</td>
        </tr>
        <tr style="background:#e3f2fd;">
          <td style="padding:16px 20px;color:#0d47a1;font-size:16px;font-weight:700;border-bottom:1px solid #bbdefb;">TOTAL A PAGAR</td>
          <td style="padding:16px 20px;color:#0d47a1;font-size:22px;font-weight:800;border-bottom:1px solid #bbdefb;">${montoFormato}</td>
        </tr>
        <tr style="background:#fff8e1;">
          <td style="padding:12px 20px;color:#546e7a;font-size:13px;">Válida hasta</td>
          <td style="padding:12px 20px;color:#e65100;font-size:13px;font-weight:700;">${fechaVence}</td>
        </tr>
      </table>
      <p style="margin:0 0 28px;color:#546e7a;font-size:14px;line-height:1.7;">
        Para aprobar esta cotización, consultar precios o coordinar una visita técnica,
        puede responder directamente a este correo.
      </p>
    </td>
  </tr>
  <tr>
    <td style="background:#0d1b2a;padding:24px 40px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="color:#78909c;font-size:12px;line-height:1.8;">
            <strong style="color:#b0bec5;font-size:13px;">Hidrofluid Service S.A.C.</strong><br>
            Lima, Perú &nbsp;·&nbsp; Servicios Técnicos Industriales<br>
            <span style="color:#546e7a;font-size:11px;">Este correo es confidencial y está dirigido exclusivamente al destinatario indicado.</span>
          </td>
          <td align="right" style="vertical-align:middle;">
            <span style="color:#37474f;font-size:11px;">© ${new Date().getFullYear()}</span>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;

    let resp: Response;
    try {
      resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': brevoApiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: emailCliente, name: datos.cliente.nombre }],
          subject: `Cotización ${cotizacion.numero} — Hidrofluid Service S.A.C.`,
          htmlContent,
          attachment: [{
            content: pdfBuffer.toString('base64'),
            name: `cotizacion-${cotizacion.numero}.pdf`,
          }],
        }),
      });
    } catch (networkErr) {
      throw new BadRequestException(
        `Error de conexión con Brevo: ${networkErr instanceof Error ? networkErr.message : 'sin respuesta del servidor'}`,
      );
    }

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({})) as Record<string, unknown>;
      throw new BadRequestException(mensajeErrorBrevo(resp.status, err));
    }

    // Si el correo salió, la cotización ya está en manos del cliente: deja de ser borrador
    if (cotizacion.estado === EstadoCotizacion.BORRADOR) {
      await this.prisma.cotizacion.update({ where: { id }, data: { estado: EstadoCotizacion.ENVIADA } });
    }

    // La web gratuita de Render duerme y tarda ~45 s en despertar; Gmail no espera tanto al logo.
    // Se despierta ahora, sin bloquear la respuesta, para que el logo cargue al abrir el correo.
    void fetch(logoUrl(), { method: 'HEAD' }).catch(() => undefined);

    return { enviado: true, emailDestino: emailCliente };
  }

  mapearDatosDocumento(cotizacion: Awaited<ReturnType<CotizacionesService['buscarPorId']>>) {
    const cliente = cotizacion.cliente as {
      nombre: string; razonSocial?: string | null; ruc?: string | null; dni?: string | null;
      telefono: string; email?: string | null; direccion?: string | null;
    };

    return {
      numero: cotizacion.numero,
      descripcion: cotizacion.descripcion,
      items: cotizacion.items as unknown as Array<{
        concepto: string; cantidad: number; precioUnit: number; subtotal: number;
      }>,
      subtotal: cotizacion.subtotal.toNumber(),
      igv: cotizacion.igv.toNumber(),
      total: cotizacion.total.toNumber(),
      moneda: cotizacion.moneda ?? 'PEN',
      metodoPago: cotizacion.metodoPago ?? null,
      tipoComprobante: cotizacion.tipoComprobante,
      validaHasta: cotizacion.validaHasta,
      notas: cotizacion.notas,
      cliente: {
        nombre: cliente.nombre,
        razonSocial: cliente.razonSocial,
        ruc: cliente.ruc,
        dni: cliente.dni,
        telefono: cliente.telefono,
        email: cliente.email,
        direccion: cliente.direccion,
      },
    };
  }

  datosPdf(cotizacion: Awaited<ReturnType<CotizacionesService['buscarPorId']>>): DatosPdfCotizacion {
    return {
      numero: cotizacion.numero,
      fechaEmision: cotizacion.createdAt,
      validaHasta: cotizacion.validaHasta,
      descripcion: cotizacion.descripcion,
      items: cotizacion.items as unknown as DatosPdfCotizacion['items'],
      subtotal: cotizacion.subtotal.toNumber(),
      igv: cotizacion.igv.toNumber(),
      total: cotizacion.total.toNumber(),
      moneda: cotizacion.moneda ?? 'PEN',
      metodoPago: cotizacion.metodoPago,
      tipoComprobante: cotizacion.tipoComprobante,
      notas: cotizacion.notas,
      cliente: cotizacion.cliente,
    };
  }

  /** Arma los datos del PDF sin guardar nada: la pantalla de creación los muestra en vivo */
  async datosVistaPrevia(dto: VistaPreviaCotizacionDto): Promise<DatosPdfCotizacion> {
    const cliente = dto.clienteId
      ? await this.prisma.cliente.findUnique({
          where: { id: dto.clienteId },
          select: { nombre: true, razonSocial: true, ruc: true, dni: true, contactoPrincipal: true, telefono: true, email: true, direccion: true },
        })
      : null;
    const items = (dto.items ?? []).filter((i) => i.concepto.trim());
    const { items: calculados, subtotal, igv, total } = calcularTotales(items, dto.metodoPago);
    const validaHasta = dto.validaHasta ? new Date(dto.validaHasta) : new Date(Date.now() + 15 * 86_400_000);
    return {
      numero: 'BORRADOR',
      fechaEmision: new Date(),
      validaHasta,
      descripcion: dto.descripcion ?? '',
      items: calculados,
      subtotal,
      igv,
      total,
      moneda: dto.moneda ?? 'PEN',
      metodoPago: dto.metodoPago,
      tipoComprobante: dto.tipoComprobante ?? (cliente?.ruc ? TipoComprobante.FACTURA : TipoComprobante.BOLETA),
      notas: dto.notas,
      cliente,
      borrador: true,
    };
  }
}
