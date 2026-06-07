import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Rol } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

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
  constructor(private readonly prisma: PrismaService) {}

  async listar(rol?: Rol, activo: boolean = true) {
    return this.prisma.user.findMany({
      where: {
        ...(rol && { rol }),
        ...(activo !== undefined && { activo }),
      },
      select: USER_SELECT,
      orderBy: [{ activo: 'desc' }, { nombre: 'asc' }],
    });
  }

  async listarTecnicos() {
    return this.listar(Rol.TECNICO, true);
  }

  async buscarPorId(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    }

    return user;
  }

  async crear(dto: CreateUserDto) {
    const existe = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existe) {
      throw new BadRequestException('El email ya existe en el sistema');
    }

    const password = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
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
  }

  async actualizar(id: string, dto: UpdateUserDto) {
    await this.buscarPorId(id);

    if (dto.email) {
      const existe = await this.prisma.user.findFirst({
        where: { email: dto.email, id: { not: id } },
      });

      if (existe) {
        throw new BadRequestException('Ya existe otro usuario con ese email');
      }
    }

    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: USER_SELECT,
    });
  }

  async desactivar(id: string) {
    await this.buscarPorId(id);

    return this.prisma.user.update({
      where: { id },
      data: { activo: false },
      select: USER_SELECT,
    });
  }
}
