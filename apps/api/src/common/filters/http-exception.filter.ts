import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface RespuestaError {
  statusCode: number;
  error: string;
  mensaje: string | string[];
  timestamp: string;
  path: string;
}

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(excepcion: HttpException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const respuesta = ctx.getResponse<Response>();
    const solicitud = ctx.getRequest<Request>();
    const estado = excepcion.getStatus
      ? excepcion.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const cuerpoExcepcion = excepcion.getResponse();
    const mensaje =
      typeof cuerpoExcepcion === 'object' &&
      cuerpoExcepcion !== null &&
      'message' in cuerpoExcepcion
        ? (cuerpoExcepcion as { message: string | string[] }).message
        : excepcion.message;

    const cuerpoRespuesta: RespuestaError = {
      statusCode: estado,
      error: excepcion.name,
      mensaje,
      timestamp: new Date().toISOString(),
      path: solicitud.url,
    };

    respuesta.status(estado).json(cuerpoRespuesta);
  }
}
