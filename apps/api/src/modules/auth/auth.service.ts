import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { RedisCacheService } from '@/modules/cache/redis-cache.service';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtPayload, RespuestaLogin, UsuarioAutenticado } from './interfaces/jwt-payload.interface';

const SALT_ROUNDS = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly cache: RedisCacheService,
  ) {}

  async login(dto: LoginDto): Promise<RespuestaLogin> {
    const usuario = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!usuario) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    if (!usuario.activo) {
      throw new UnauthorizedException('La cuenta está desactivada. Contacta al administrador');
    }

    const passwordValida = await bcrypt.compare(dto.password, usuario.password);
    if (!passwordValida) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    const payload: JwtPayload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
    };

    const { password: _password, ...usuarioSinPassword } = usuario;

    return {
      accessToken: this.generarToken(payload),
      usuario: usuarioSinPassword,
    };
  }

  async registrar(dto: RegistroDto): Promise<UsuarioAutenticado> {
    // Verificar que el email no esté registrado
    const existe = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existe) {
      throw new BadRequestException('El email ya está registrado en el sistema');
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const usuario = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: passwordHash,
        nombre: dto.nombre,
        apellido: dto.apellido,
        telefono: dto.telefono,
        rol: dto.rol ?? Rol.TECNICO,
      },
      select: {
        id: true,
        email: true,
        nombre: true,
        apellido: true,
        telefono: true,
        rol: true,
        activo: true,
      },
    });

    await this.cache.eliminar(
      'users:lista:todos:todos',
      'users:lista:ADMIN:todos',
      'users:lista:GERENTE:todos',
      'users:lista:TECNICO:todos',
      'users:lista:TECNICO:true',
    );

    return usuario;
  }

  async perfil(userId: string): Promise<UsuarioAutenticado> {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        nombre: true,
        apellido: true,
        telefono: true,
        rol: true,
        activo: true,
      },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return usuario;
  }

  async actualizarPerfil(userId: string, dto: UpdateProfileDto): Promise<UsuarioAutenticado> {
    await this.perfil(userId);

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        nombre: dto.nombre.trim(),
        apellido: dto.apellido.trim(),
        telefono: dto.telefono?.trim() || null,
      },
      select: {
        id: true,
        email: true,
        nombre: true,
        apellido: true,
        telefono: true,
        rol: true,
        activo: true,
      },
    });
  }

  async cambiarPassword(userId: string, dto: CambiarPasswordDto): Promise<void> {
    const usuario = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const passwordValida = await bcrypt.compare(dto.passwordActual, usuario.password);
    if (!passwordValida) {
      throw new UnauthorizedException('La contraseña actual es incorrecta');
    }

    if (dto.passwordActual === dto.passwordNueva) {
      throw new BadRequestException('La nueva contraseña no puede ser igual a la actual');
    }

    const nuevoHash = await bcrypt.hash(dto.passwordNueva, SALT_ROUNDS);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: nuevoHash },
    });
  }

  private generarToken(payload: JwtPayload): string {
    return this.jwtService.sign(payload);
  }
}
