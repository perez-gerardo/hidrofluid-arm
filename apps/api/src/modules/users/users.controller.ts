import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { IsString, Matches, MinLength } from 'class-validator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Roles } from '@/common/decorators/roles.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { UsersService } from './users.service';

class CambiarPasswordDto {
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener mínimo 8 caracteres' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'La contraseña debe contener mayúscula, minúscula y número',
  })
  password!: string;
}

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
  crear(@Body() dto: CreateUserDto, @CurrentUser() actor: UsuarioAutenticado) {
    return this.usersService.crear(dto, actor.id);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN)
  actualizar(@Param('id') id: string, @Body() dto: UpdateUserDto, @CurrentUser() actor: UsuarioAutenticado) {
    return this.usersService.actualizar(id, dto, actor.id);
  }

  @Patch(':id/password')
  @Roles(Rol.ADMIN)
  cambiarPassword(@Param('id') id: string, @Body() dto: CambiarPasswordDto, @CurrentUser() actor: UsuarioAutenticado) {
    return this.usersService.cambiarPassword(id, dto.password, actor.id);
  }

  @Patch(':id/reactivar')
  @Roles(Rol.ADMIN)
  reactivar(@Param('id') id: string, @CurrentUser() actor: UsuarioAutenticado) {
    return this.usersService.reactivar(id, actor.id);
  }

  @Delete(':id')
  @Roles(Rol.ADMIN)
  desactivar(@Param('id') id: string, @CurrentUser() actor: UsuarioAutenticado) {
    return this.usersService.desactivar(id, actor.id);
  }
}
