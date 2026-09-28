import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { TiempoRealService } from './tiempo-real.service';

const METODOS_DE_ESCRITURA = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Publica un cambio en tiempo real después de cada escritura exitosa. Así ningún servicio de
 * dominio tiene que acordarse de avisar: basta con que la ruta figure en TiempoRealService.
 */
@Injectable()
export class TiempoRealInterceptor implements NestInterceptor {
  constructor(private readonly tiempoReal: TiempoRealService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (!METODOS_DE_ESCRITURA.has(req.method)) return next.handle();

    const ruta = req.path.replace(/^\/api\/v1\//, '');
    const recursos = this.tiempoReal.recursosDeRuta(ruta);
    if (recursos.length === 0) return next.handle();

    return next.handle().pipe(tap(() => void this.tiempoReal.publicar(recursos)));
  }
}
