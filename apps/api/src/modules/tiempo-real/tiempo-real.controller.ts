import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { TiempoRealService } from './tiempo-real.service';

// Render (y otros proxies) cortan conexiones inactivas; un comentario cada 25 s la mantiene viva
const LATIDO_MS = 25_000;

@Controller('tiempo-real')
@UseGuards(JwtAuthGuard)
@SkipThrottle()
export class TiempoRealController {
  constructor(private readonly tiempoReal: TiempoRealService) {}

  // GET /api/v1/tiempo-real — flujo Server-Sent Events con los cambios de datos.
  // Se responde a mano con @Res() para que el ResponseInterceptor no envuelva cada evento.
  @Get()
  suscribir(@Req() req: Request, @Res() res: Response): void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 3000\n\n');

    const suscripcion = this.tiempoReal.flujo.subscribe((cambio) => {
      res.write(`event: cambio\ndata: ${JSON.stringify(cambio)}\n\n`);
    });
    const latido = setInterval(() => res.write(': latido\n\n'), LATIDO_MS);

    req.on('close', () => {
      clearInterval(latido);
      suscripcion.unsubscribe();
    });
  }
}
