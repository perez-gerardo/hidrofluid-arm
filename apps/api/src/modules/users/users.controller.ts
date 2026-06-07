import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Roles } from '@/common/decorators/roles.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(Rol.ADMIN, Rol.GERENTE)
  listar(@Query('rol') rol?: Rol, @Query('activo') activo?: string) {
    const activoBool = activo === undefined ? undefined : activo === 'true';
    return this.usersService.listar(rol, activoBool);
  }

  @Get('tecnicos')
  @Roles(Rol.ADMIN, Rol.GERENTE)
  listarTecnicos() {
    return this.usersService.listarTecnicos();
  }

  @Get(':id')
  @Roles(Rol.ADMIN, Rol.GERENTE)
  buscarPorId(@Param('id') id: string) {
    return this.usersService.buscarPorId(id);
  }

  @Post()
  @Roles(Rol.ADMIN)
  crear(@Body() dto: CreateUserDto) {
    return this.usersService.crear(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN)
  actualizar(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.actualizar(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMIN)
  desactivar(@Param('id') id: string) {
    return this.usersService.desactivar(id);
  }
}
