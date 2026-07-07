import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { RedisCacheService } from '@/modules/cache/redis-cache.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

// La cuenta de administrador principal del sistema. Existe permanentemente y nunca puede
// ser eliminada, desactivada ni modificar su email/rol por ningún otro usuario.
const ADMIN_PRINCIPAL_EMAIL = 'admin@hidrofluid.com';
const USERS_CACHE_TTL = 60; // segundos

const USER_SELECT = {
  id: true,
  email: true,
  nombre: true,
  apellido: true,
  telefono: true,
  rol: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: RedisCacheService,
  ) {}

  async listar(rol?: Rol, activo?: boolean) {
    const clave = `users:lista:${rol ?? 'todos'}:${activo ?? 'todos'}`;
    const cacheado = await this.cache.obtener<Prisma.UserGetPayload<{ select: typeof USER_SELECT }>[]>(clave);
    if (cacheado) return cacheado;

    const datos = await this.prisma.user.findMany({
      where: {
        ...(rol && { rol }),
        ...(activo !== undefined && { activo }),
      },
      select: USER_SELECT,
      orderBy: [{ activo: 'desc' }, { rol: 'asc' }, { nombre: 'asc' }],
    });

    await this.cache.guardar(clave, datos, USERS_CACHE_TTL);
    return datos;
  }

  async listarTecnicos() {
    return this.listar(Rol.TECNICO, true);
  }

  async buscarPorId(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });
    if (!user) throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    return user;
  }

  async crear(dto: CreateUserDto) {
    const existe = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existe) throw new BadRequestException('El email ya existe en el sistema');

    const password = await bcrypt.hash(dto.password, 10);
    const usuario = await this.prisma.user.create({
      data: {
        email: dto.email,
        password,
        nombre: dto.nombre,
        apellido: dto.apellido,
        telefono: dto.telefono,
        rol: dto.rol ?? Rol.TECNICO,
      },
      select: USER_SELECT,
    });
    await this.invalidarCache();
    return usuario;
  }

  async actualizar(id: string, dto: UpdateUserDto) {
    const usuario = await this.buscarPorId(id);

    // La cuenta de administrador principal es permanente e inmutable en sus campos críticos
    if (usuario.email === ADMIN_PRINCIPAL_EMAIL) {
      if (dto.email !== undefined || dto.rol !== undefined || dto.activo === false) {
        throw new ForbiddenException(
          'La cuenta de administrador principal no puede cambiar email, rol ni ser desactivada.',
        );
      }
    }

    if (dto.email) {
      const existe = await this.prisma.user.findFirst({ where: { email: dto.email, id: { not: id } } });
      if (existe) throw new BadRequestException('Ya existe otro usuario con ese email');
    }

    if (usuario.rol === Rol.ADMIN && dto.rol && dto.rol !== Rol.ADMIN) {
      await this.verificarUltimoAdmin(id);
    }

    const actualizado = await this.prisma.user.update({ where: { id }, data: dto, select: USER_SELECT });
    await this.invalidarCache();
    return actualizado;
  }

  async cambiarPassword(id: string, nuevaPassword: string) {
    await this.buscarPorId(id);
    const password = await bcrypt.hash(nuevaPassword, 10);
    await this.prisma.user.update({ where: { id }, data: { password } });
    return { mensaje: 'Contrasena actualizada correctamente' };
  }

  async desactivar(id: string) {
    const usuario = await this.buscarPorId(id);

    if (usuario.email === ADMIN_PRINCIPAL_EMAIL) {
      throw new ForbiddenException('La cuenta de administrador principal no puede ser desactivada.');
    }

    if (usuario.rol === Rol.ADMIN) await this.verificarUltimoAdmin(id);

    const actualizado = await this.prisma.user.update({ where: { id }, data: { activo: false }, select: USER_SELECT });
    await this.invalidarCache();
    return actualizado;
  }

  async reactivar(id: string) {
    await this.buscarPorId(id);
    const actualizado = await this.prisma.user.update({ where: { id }, data: { activo: true }, select: USER_SELECT });
    await this.invalidarCache();
    return actualizado;
  }

  private async invalidarCache() {
    // El TTL corto (60s) hace que la invalidación explícita no sea crítica,
    // pero guardar una clave especial de "versión" fuerza la expiración anticipada.
    const claves = [
      'users:lista:todos:todos',
      'users:lista:ADMIN:todos',
      'users:lista:GERENTE:todos',
      'users:lista:TECNICO:todos',
      'users:lista:TECNICO:true',
    ];
    await Promise.allSettled(claves.map((k) => this.cache.guardar(k, null, 0)));
  }

  private async verificarUltimoAdmin(excludeId: string) {
    const adminsActivos = await this.prisma.user.count({
      where: { rol: Rol.ADMIN, activo: true, id: { not: excludeId } },
    });
    if (adminsActivos === 0) {
      throw new BadRequestException(
        'No puedes realizar esta accion: debe quedar al menos un administrador activo en el sistema.',
      );
    }
  }
}
