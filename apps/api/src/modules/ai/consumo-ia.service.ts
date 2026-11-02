import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { ClaudeService } from './claude.service';

const DIA_MS = 24 * 3600 * 1000;

/**
 * Consumo de Claude: tokens y costo estimado por función, por día y en total, y el saldo estimado del crédito
 * comprado. Anthropic no expone el saldo de la cuenta por API: el crédito y su fecha se registran en el servidor
 * (ANTHROPIC_CREDITO_USD y ANTHROPIC_CREDITO_FECHA) y el saldo es crédito − gasto estimado desde esa fecha.
 */
@Injectable()
export class ConsumoIaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly claude: ClaudeService,
    private readonly config: ConfigService,
  ) {}

  private numero(clave: string, porDefecto: number) {
    const valor = Number(this.config.get<string>(clave));
    return Number.isFinite(valor) && valor > 0 ? valor : porDefecto;
  }

  async resumen(ahora = new Date()) {
    // Precio por millón de tokens (USD). Por defecto, el de la familia Haiku; se ajusta en el servidor si cambia.
    const precioEntrada = this.numero('ANTHROPIC_PRECIO_ENTRADA_USD', 1);
    const precioSalida = this.numero('ANTHROPIC_PRECIO_SALIDA_USD', 5);
    const costo = (entrada: number, salida: number) => (entrada * precioEntrada + salida * precioSalida) / 1_000_000;

    const montoCredito = this.numero('ANTHROPIC_CREDITO_USD', 0);
    const fechaTexto = this.config.get<string>('ANTHROPIC_CREDITO_FECHA');
    const fechaCredito = fechaTexto && !Number.isNaN(Date.parse(fechaTexto)) ? new Date(fechaTexto) : null;

    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const hace14 = new Date(inicioHoy.getTime() - 13 * DIA_MS);

    const sumar = (desde?: Date) =>
      this.prisma.usoIA.aggregate({ where: desde ? { createdAt: { gte: desde } } : undefined, _count: { _all: true }, _sum: { tokensEntrada: true, tokensSalida: true } });

    const [total, mes, hoy, desdeCredito, porOrigen, ultimos] = await Promise.all([
      sumar(),
      sumar(inicioMes),
      sumar(inicioHoy),
      fechaCredito ? sumar(fechaCredito) : Promise.resolve(null),
      this.prisma.usoIA.groupBy({ by: ['origen'], _count: { _all: true }, _sum: { tokensEntrada: true, tokensSalida: true } }),
      this.prisma.usoIA.findMany({ where: { createdAt: { gte: hace14 } }, select: { createdAt: true, tokensEntrada: true, tokensSalida: true } }),
    ]);

    const bloque = (a: Awaited<ReturnType<typeof sumar>>) => {
      const entrada = a._sum.tokensEntrada ?? 0;
      const salida = a._sum.tokensSalida ?? 0;
      return { llamadas: a._count._all, tokensEntrada: entrada, tokensSalida: salida, costoUsd: costo(entrada, salida) };
    };

    // Serie de los últimos 14 días (incluye días sin uso, en cero)
    const porDia = Array.from({ length: 14 }, (_, i) => {
      const dia = new Date(hace14.getTime() + i * DIA_MS);
      return { dia: dia.toISOString().slice(0, 10), tokens: 0, costoUsd: 0 };
    });
    for (const u of ultimos) {
      const d = new Date(u.createdAt.getFullYear(), u.createdAt.getMonth(), u.createdAt.getDate());
      const i = Math.round((d.getTime() - hace14.getTime()) / DIA_MS);
      if (porDia[i]) {
        porDia[i].tokens += u.tokensEntrada + u.tokensSalida;
        porDia[i].costoUsd += costo(u.tokensEntrada, u.tokensSalida);
      }
    }

    const gastadoDesdeCredito = desdeCredito ? bloque(desdeCredito).costoUsd : null;
    return {
      conectado: this.claude.disponible(),
      modelo: this.claude.modelo,
      precios: { entradaUsdPorMillon: precioEntrada, salidaUsdPorMillon: precioSalida },
      credito: montoCredito
        ? {
            montoUsd: montoCredito,
            fecha: fechaCredito?.toISOString() ?? null,
            gastadoUsd: gastadoDesdeCredito ?? bloque(total).costoUsd,
            saldoEstimadoUsd: Math.max(0, montoCredito - (gastadoDesdeCredito ?? bloque(total).costoUsd)),
          }
        : null,
      total: bloque(total),
      mes: bloque(mes),
      hoy: bloque(hoy),
      porOrigen: porOrigen
        .map((o) => ({ origen: o.origen, ...bloque(o) }))
        .sort((a, b) => b.tokensEntrada + b.tokensSalida - (a.tokensEntrada + a.tokensSalida)),
      porDia,
    };
  }
}
