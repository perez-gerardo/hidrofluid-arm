import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

interface RespuestaError {
  statusCode: number;
  error: string;
  mensaje: string | string[];
  timestamp: string;
  path: string;
}

interface ErrorNormalizado {
  estado: number;
  error: string;
  mensaje: string | string[];
}

/** Errores HTTP que lanzan Express o body-parser (JSON mal formado, cuerpo demasiado grande…) */
function estadoDeErrorExterno(excepcion: unknown): number | null {
  const e = excepcion as { status?: unknown; statusCode?: unknown };
  const estado = typeof e?.status === 'number' ? e.status : typeof e?.statusCode === 'number' ? e.statusCode : null;
  return estado !== null && estado >= 400 && estado < 500 ? estado : null;
}

/**
 * Convierte CUALQUIER error en la respuesta `{ statusCode, error, mensaje, … }` que espera el front.
 * Antes solo se atrapaban los HttpException: un error de Prisma (duplicado por una condición de
 * carrera, registro inexistente, llave foránea) salía como un 500 genérico sin el campo `mensaje`.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Excepciones');

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const respuesta = ctx.getResponse<Response>();
    const solicitud = ctx.getRequest<Request>();
    const { estado, error, mensaje } = this.normalizar(excepcion);

    if (estado >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${solicitud.method} ${solicitud.url} → ${estado}`,
        excepcion instanceof Error ? excepcion.stack : String(excepcion),
      );
    }

    const cuerpo: RespuestaError = {
      statusCode: estado,
      error,
      mensaje,
      timestamp: new Date().toISOString(),
      path: solicitud.url,
    };
    respuesta.status(estado).json(cuerpo);
  }

  private normalizar(excepcion: unknown): ErrorNormalizado {
    if (excepcion instanceof HttpException) {
      const cuerpo = excepcion.getResponse();
      const mensaje =
        typeof cuerpo === 'object' && cuerpo !== null && 'message' in cuerpo
          ? (cuerpo as { message: string | string[] }).message
          : excepcion.message;
      return { estado: excepcion.getStatus(), error: excepcion.name, mensaje };
    }

    if (excepcion instanceof Prisma.PrismaClientKnownRequestError) {
      switch (excepcion.code) {
        case 'P2002': {
          const campos = (excepcion.meta?.target as string[] | string | undefined) ?? 'ese valor';
          return {
            estado: HttpStatus.CONFLICT,
            error: 'ConflictException',
            mensaje: `Ya existe un registro con el mismo ${Array.isArray(campos) ? campos.join(', ') : campos}`,
          };
        }
        case 'P2025':
          return { estado: HttpStatus.NOT_FOUND, error: 'NotFoundException', mensaje: 'El registro no existe o ya fue eliminado' };
        case 'P2003':
          return {
            estado: HttpStatus.BAD_REQUEST,
            error: 'BadRequestException',
            mensaje: 'El registro relacionado no existe, o este registro está en uso y no se puede eliminar',
          };
      }
    }

    if (excepcion instanceof Prisma.PrismaClientValidationError) {
      return { estado: HttpStatus.BAD_REQUEST, error: 'BadRequestException', mensaje: 'Los datos enviados no son válidos' };
    }

    const externo = estadoDeErrorExterno(excepcion);
    if (externo !== null) {
      return {
        estado: externo,
        error: externo === HttpStatus.PAYLOAD_TOO_LARGE ? 'PayloadTooLargeException' : 'BadRequestException',
        mensaje: externo === HttpStatus.PAYLOAD_TOO_LARGE ? 'La solicitud es demasiado grande' : 'Solicitud inválida',
      };
    }

    return {
      estado: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'InternalServerError',
      mensaje: 'Ocurrió un error interno. Intenta de nuevo; si persiste, avisa al administrador.',
    };
  }
}
