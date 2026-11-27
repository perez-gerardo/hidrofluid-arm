import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Rol } from '@prisma/client';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { AppZohoDto, CodigoZohoDto, EnviarCorreoDto, ListarCorreosDto } from './dto/correo.dto';
import { CorreoService } from './correo.service';

/** URL de retorno de Zoho: la de la API tal como la ve el navegador (detrás del proxy de Render llega en x-forwarded-*) */
export function urlRetorno(req: Request, config: ConfigService): string {
  const fija = config.get<string>('ZOHO_REDIRECT_URI')?.trim();
  if (fija) return fija;
  const proto = String(req.headers['x-forwarded-proto'] ?? req.protocol).split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost:3001').split(',')[0].trim();
  return `${proto}://${host}/api/v1/correo/oauth/callback`;
}

@Controller('correo')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class CorreoController {
  constructor(
    private readonly correo: CorreoService,
    private readonly config: ConfigService,
  ) {}

  // GET /api/v1/correo/estado — app de Zoho, URL de retorno y bandejas conectadas
  @Get('estado')
  estado(@Req() req: Request) {
    return this.correo.estado(urlRetorno(req, this.config));
  }

  // Client ID / Secret de la app de Zoho: solo el administrador
  @Put('app')
  @Roles(Rol.ADMIN)
  guardarApp(@Body() dto: AppZohoDto) {
    return this.correo.guardarApp(dto);
  }

  @Get('oauth/url')
  @Roles(Rol.ADMIN)
  urlAutorizacion(@Req() req: Request, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.correo.urlAutorizacion(usuario.id, urlRetorno(req, this.config));
  }

  @Post('codigo')
  @Roles(Rol.ADMIN)
  @HttpCode(HttpStatus.OK)
  conectarConCodigo(@Body() dto: CodigoZohoDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.correo.conectarConCodigo(dto.codigo, usuario.id);
  }

  @Delete('cuentas/:accountId')
  @Roles(Rol.ADMIN)
  desconectar(@Param('accountId') accountId: string) {
    return this.correo.desconectar(accountId);
  }

  @Get('cuentas/:accountId/carpetas')
  carpetas(@Param('accountId') accountId: string) {
    return this.correo.carpetas(accountId);
  }

  @Get('cuentas/:accountId/mensajes')
  mensajes(@Param('accountId') accountId: string, @Query() q: ListarCorreosDto) {
    return this.correo.mensajes(accountId, q);
  }

  @Get('cuentas/:accountId/mensajes/:carpetaId/:mensajeId')
  mensaje(@Param('accountId') accountId: string, @Param('carpetaId') carpetaId: string, @Param('mensajeId') mensajeId: string) {
    return this.correo.mensaje(accountId, carpetaId, mensajeId);
  }

  @Post('cuentas/:accountId/enviar')
  @HttpCode(HttpStatus.OK)
  enviar(@Param('accountId') accountId: string, @Body() dto: EnviarCorreoDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.correo.enviar(accountId, dto, usuario);
  }
}

/**
 * Vuelta de Zoho después de dar el permiso. No lleva sesión (es una redirección del navegador desde Zoho):
 * el parámetro `state` va firmado por el servidor y vence en 10 minutos.
 */
@Controller('correo/oauth')
export class CorreoOAuthController {
  private readonly logger = new Logger(CorreoOAuthController.name);

  constructor(
    private readonly correo: CorreoService,
    private readonly config: ConfigService,
  ) {}

  @Get('callback')
  async callback(
    @Req() req: Request,
    @Res() res: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') error?: string,
    @Query('accounts-server') servidorCuentas?: string,
  ) {
    const web = (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    const volver = (params: Record<string, string>) => res.redirect(`${web}/correo?${new URLSearchParams(params)}`);
    if (error || !code || !state) return volver({ zoho: 'error', detalle: error === 'access_denied' ? 'Se canceló el permiso en Zoho.' : 'Zoho no devolvió el código.' });
    try {
      const r = await this.correo.completarAutorizacion(code, state, urlRetorno(req, this.config), servidorCuentas);
      return volver({ zoho: 'ok', bandejas: String(r.conectadas) });
    } catch (e) {
      const detalle = e instanceof Error ? e.message : 'No se pudo conectar Zoho';
      this.logger.warn(`Conexión con Zoho fallida: ${detalle}`);
      return volver({ zoho: 'error', detalle: detalle.slice(0, 200) });
    }
  }
}
