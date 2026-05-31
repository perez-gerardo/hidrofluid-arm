import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

interface RespuestaEnvuelta<T> {
  exito: boolean;
  datos: T;
  timestamp: string;
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, RespuestaEnvuelta<T>> {
  intercept(_ctx: ExecutionContext, next: CallHandler<T>): Observable<RespuestaEnvuelta<T>> {
    return next.handle().pipe(
      map((datos) => ({
        exito: true,
        datos,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
