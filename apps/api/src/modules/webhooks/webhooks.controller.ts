import { Controller, Get, Headers, HttpStatus, Logger, Post, Query, RawBodyRequest, Req, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { PayloadWebhook, WebhooksService } from './webhooks.service';

/**
 * Receptor público de Meta (leads de formularios y WhatsApp Cloud API). No lleva JWT: la autenticidad se
 * comprueba con el token de verificación (suscripción) y la firma HMAC de cada entrega.
 * Responde con @Res() porque Meta espera el `challenge` en texto plano, no el envoltorio { datos } de la API.
 */
@Controller('webhooks/meta')
@SkipThrottle()
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(private readonly webhooks: WebhooksService) {}

  // GET /api/v1/webhooks/meta?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…
  @Get()
  async verificar(
    @Query('hub.mode') modo: string | undefined,
    @Query('hub.verify_token') token: string | undefined,
    @Query('hub.challenge') challenge: string | undefined,
    @Res() res: Response,
  ) {
    const respuesta = await this.webhooks.verificarSuscripcion(modo, token, challenge);
    // No se devuelve `res`: el interceptor global intentaría serializar el objeto de Express
    if (respuesta === null) res.status(HttpStatus.FORBIDDEN).send('Token de verificación incorrecto');
    else res.status(HttpStatus.OK).type('text/plain').send(respuesta);
  }

  // POST /api/v1/webhooks/meta
  @Post()
  async recibir(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') firma: string | undefined,
    @Res() res: Response,
  ) {
    if (!(await this.webhooks.firmaValida(req.rawBody, firma))) {
      res.sendStatus(HttpStatus.UNAUTHORIZED);
      return;
    }
    // Se responde 200 enseguida: si Meta no recibe respuesta rápida, reintenta y duplica las entregas
    res.sendStatus(HttpStatus.OK);
    // La respuesta ya salió: un fallo aquí no debe intentar responder de nuevo (ni quedar como promesa sin capturar)
    try {
      await this.webhooks.procesar(req.body as PayloadWebhook);
    } catch (error) {
      this.logger.error(`Entrega de Meta no procesada: ${error instanceof Error ? error.message : error}`);
    }
  }
}
