import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

// El administrador principal es la cuenta ADMIN más antigua. No se identifica por el email: así puede
// editar su propio perfil (nombre, email, teléfono, contraseña) y poner los de la persona real.
// Es el único que gestiona usuarios; nunca puede desactivarse ni cambiar su propio rol.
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

type UsuarioListado = Prisma.UserGetPayload<{ select: typeof USER_SELECT }> & { esPrincipal: boolean };

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async listar(rol?: Rol, activo?: boolean) {
    const clave = `users:lista:${rol ?? 'todos'}:${activo ?? 'todos'}`;
    const cacheado = await this.cache.obtener<UsuarioListado[]>(clave);
    if (cacheado) return cacheado;

    const [filas, principalId] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          ...(rol && { rol }),
          ...(activo !== undefined && { activo }),
        },
        select: USER_SELECT,
        orderBy: [{ activo: 'desc' }, { rol: 'asc' }, { nombre: 'asc' }],
      }),
      this.idAdminPrincipal(),
    ]);
    const datos = filas.map((u) => ({ ...u, esPrincipal: u.id === principalId }));

    await this.cache.guardar(clave, datos, USERS_CACHE_TTL);
    return datos;
  }

  /** La cuenta ADMIN más antigua (desempata por id): es la única que gestiona usuarios */
  async idAdminPrincipal(): Promise<string | null> {
    const principal = await this.prisma.user.findFirst({
      where: { rol: Rol.ADMIN },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    return principal?.id ?? null;
  }

  private async exigirPrincipal(actorId: string) {
    if ((await this.idAdminPrincipal()) !== actorId) {
      throw new ForbiddenException('Solo el administrador principal puede gestionar usuarios.');
    }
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

  async crear(dto: CreateUserDto, actorId: string) {
    await this.exigirPrincipal(actorId);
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

  async actualizar(id: string, dto: UpdateUserDto, actorId: string) {
    await this.exigirPrincipal(actorId);
    const usuario = await this.buscarPorId(id);

    // El principal puede editar su propio perfil, pero no cambiarse el rol ni desactivarse
    if (id === actorId && ((dto.rol !== undefined && dto.rol !== Rol.ADMIN) || dto.activo === false)) {
      throw new ForbiddenException('La cuenta de administrador principal no puede cambiar de rol ni desactivarse.');
    }

    if (dto.email) {
      const existe = await this.prisma.user.findFirst({ where: { email: dto.email, id: { not: id } } });
      if (existe) throw new BadRequestException('Ya existe otro usuario con ese email');
    }

    // Quitarle el rol de administrador, o desactivarlo por este PATCH, no puede dejar al sistema sin admin
    // (desactivar() ya lo comprobaba, pero activo:false por PATCH se saltaba la comprobación)
    const dejaDeSerAdmin = dto.rol !== undefined && dto.rol !== Rol.ADMIN;
    if (usuario.rol === Rol.ADMIN && (dejaDeSerAdmin || dto.activo === false)) {
      await this.verificarUltimoAdmin(id);
    }

    const actualizado = await this.prisma.user.update({ where: { id }, data: dto, select: USER_SELECT });
    await this.invalidarCache();
    return actualizado;
  }

  async cambiarPassword(id: string, nuevaPassword: string, actorId: string) {
    await this.exigirPrincipal(actorId);
    await this.buscarPorId(id);
    const password = await bcrypt.hash(nuevaPassword, 10);
    await this.prisma.user.update({ where: { id }, data: { password } });
    return { mensaje: 'Contraseña actualizada correctamente' };
  }

  async desactivar(id: string, actorId: string) {
    await this.exigirPrincipal(actorId);
    const usuario = await this.buscarPorId(id);

    if (id === actorId) {
      throw new ForbiddenException('La cuenta de administrador principal no puede ser desactivada.');
    }

    if (usuario.rol === Rol.ADMIN) await this.verificarUltimoAdmin(id);

    const actualizado = await this.prisma.user.update({ where: { id }, data: { activo: false }, select: USER_SELECT });
    await this.invalidarCache();
    return actualizado;
  }

  async reactivar(id: string, actorId: string) {
    await this.exigirPrincipal(actorId);
    await this.buscarPorId(id);
    const actualizado = await this.prisma.user.update({ where: { id }, data: { activo: true }, select: USER_SELECT });
    await this.invalidarCache();
    return actualizado;
  }

  private async invalidarCache() {
    // Por prefijo: antes se listaban 5 claves a mano y las combinaciones nuevas quedaban viejas
    await this.cache.eliminarPrefijo('users:');
  }

  private async verificarUltimoAdmin(excludeId: string) {
    const adminsActivos = await this.prisma.user.count({
      where: { rol: Rol.ADMIN, activo: true, id: { not: excludeId } },
    });
    if (adminsActivos === 0) {
      throw new BadRequestException(
        'No puedes realizar esta acción: debe quedar al menos un administrador activo en el sistema.',
      );
    }
  }
}
