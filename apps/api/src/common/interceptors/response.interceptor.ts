import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

interface RespuestaEnvuelta<T> {
  exito: boolean;
  datos: T;
  timestamp: string;
}

function normalizarDecimales(valor: unknown): unknown {
  if (Prisma.Decimal.isDecimal(valor)) {
    return Number(valor.toString());
  }

  if (valor instanceof Date) {
    return valor;
  }

  if (Array.isArray(valor)) {
    return valor.map((item) => normalizarDecimales(item));
  }

  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([clave, item]) => [clave, normalizarDecimales(item)]),
    );
  }

  return valor;
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, RespuestaEnvuelta<T>> {
  intercept(_ctx: ExecutionContext, next: CallHandler<T>): Observable<RespuestaEnvuelta<T>> {
    return next.handle().pipe(
      map((datos) => ({
        exito: true,
        datos: normalizarDecimales(datos) as T,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
