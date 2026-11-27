import { Injectable, Logger } from '@nestjs/common';
import { EstadoAgente, Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { SecretCryptoService } from '@/common/crypto/secret-crypto.service';

export interface Credencial<C = Record<string, unknown>> {
  clave: string;
  config: C;
  secretos: Record<string, string>;
  estado: EstadoAgente;
  ultimoError: string | null;
  conectadoAt: Date | null;
}

/**
 * Guarda las conexiones con servicios externos (tabla `integraciones`). Lo que no es secreto va en `config`;
 * los tokens y claves se guardan como un JSON cifrado con AES-256-GCM y nunca salen de este servicio.
 */
@Injectable()
export class CredencialesService {
  private readonly logger = new Logger(CredencialesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: SecretCryptoService,
  ) {}

  async leer<C = Record<string, unknown>>(clave: string): Promise<Credencial<C> | null> {
    const fila = await this.prisma.integracion.findUnique({ where: { clave } });
    if (!fila) return null;
    let secretos: Record<string, string> = {};
    if (fila.secretosCifrados) {
      try {
        secretos = JSON.parse(this.crypto.descifrar(fila.secretosCifrados)) as Record<string, string>;
      } catch {
        // Si cambió la clave de cifrado del servidor, los secretos guardados ya no sirven: hay que volver a conectar
        this.logger.warn(`No se pudieron descifrar los secretos de «${clave}»`);
      }
    }
    return {
      clave,
      config: (fila.config ?? {}) as C,
      secretos,
      estado: fila.estado,
      ultimoError: fila.ultimoError,
      conectadoAt: fila.conectadoAt,
    };
  }

  /** Busca todas las filas cuya clave empieza con un prefijo (p. ej. las bandejas conectadas: "zoho:cuenta:") */
  async listar<C = Record<string, unknown>>(prefijo: string): Promise<Credencial<C>[]> {
    const filas = await this.prisma.integracion.findMany({ where: { clave: { startsWith: prefijo } }, orderBy: { createdAt: 'asc' } });
    const resultado = await Promise.all(filas.map((f) => this.leer<C>(f.clave)));
    return resultado.filter((c): c is Credencial<C> => c !== null);
  }

  /** Mezcla lo nuevo con lo guardado: un campo que no se envía se conserva */
  async guardar(
    clave: string,
    cambios: {
      config?: Record<string, unknown>;
      secretos?: Record<string, string | null>;
      estado?: EstadoAgente;
      ultimoError?: string | null;
      conectadoAt?: Date | null;
    },
  ): Promise<void> {
    const actual = await this.leer(clave);
    const config = { ...(actual?.config ?? {}), ...(cambios.config ?? {}) };
    const secretos: Record<string, string> = { ...(actual?.secretos ?? {}) };
    for (const [k, v] of Object.entries(cambios.secretos ?? {})) {
      if (v === null || v === '') delete secretos[k];
      else secretos[k] = v;
    }
    const datos = {
      config: config as Prisma.InputJsonValue,
      secretosCifrados: Object.keys(secretos).length ? this.crypto.cifrar(JSON.stringify(secretos)) : null,
      ...(cambios.estado !== undefined && { estado: cambios.estado }),
      ...(cambios.ultimoError !== undefined && { ultimoError: cambios.ultimoError }),
      ...(cambios.conectadoAt !== undefined && { conectadoAt: cambios.conectadoAt }),
    };
    await this.prisma.integracion.upsert({ where: { clave }, create: { clave, ...datos }, update: datos });
  }

  async borrar(clave: string): Promise<void> {
    await this.prisma.integracion.deleteMany({ where: { clave } });
  }

  enmascarar(valor?: string | null) {
    return this.crypto.enmascarar(valor);
  }
}
