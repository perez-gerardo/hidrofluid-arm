import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Rol } from '@prisma/client';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Roles } from '@/common/decorators/roles.decorator';
import { UsuarioAutenticado } from './interfaces/jwt-payload.interface';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // POST /api/v1/auth/login — público. Límite propio mucho más estricto que el global (150/min):
  // sin esto, un atacante podía intentar ~2.5 contraseñas por segundo contra una sola cuenta.
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // POST /api/v1/auth/registro — solo ADMIN puede crear usuarios
  @Post('registro')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN)
  registrar(@Body() dto: RegistroDto) {
    return this.authService.registrar(dto);
  }

  // GET /api/v1/auth/perfil — usuario autenticado ve su propio perfil
  @Get('perfil')
  @UseGuards(JwtAuthGuard)
  perfil(@CurrentUser() usuario: UsuarioAutenticado) {
    return this.authService.perfil(usuario.id);
  }

  // PATCH /api/v1/auth/perfil — usuario autenticado actualiza sus datos visibles
  @Patch('perfil')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  actualizarPerfil(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.actualizarPerfil(usuario.id, dto);
  }

  // PATCH /api/v1/auth/cambiar-password — usuario autenticado cambia su contraseña
  @Patch('cambiar-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  cambiarPassword(
    @CurrentUser() usuario: UsuarioAutenticado,
    @Body() dto: CambiarPasswordDto,
  ) {
    return this.authService.cambiarPassword(usuario.id, dto);
  }
}
