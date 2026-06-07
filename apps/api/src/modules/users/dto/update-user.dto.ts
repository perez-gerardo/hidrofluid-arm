import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Rol } from '@prisma/client';

export class UpdateUserDto {
  @IsOptional()
  @IsEmail({}, { message: 'Email invalido' })
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  apellido?: string;

  @IsOptional()
  @Matches(/^9\d{8}$/, { message: 'El telefono peruano debe tener 9 digitos y empezar con 9' })
  telefono?: string;

  @IsOptional()
  @IsEnum(Rol, { message: 'Rol invalido' })
  rol?: Rol;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
