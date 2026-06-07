import { IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Rol } from '@prisma/client';

export class CreateUserDto {
  @IsEmail({}, { message: 'Email invalido' })
  email!: string;

  @IsString()
  @MinLength(8, { message: 'La contrasena debe tener minimo 8 caracteres' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'La contrasena debe contener mayuscula, minuscula y numero',
  })
  password!: string;

  @IsString()
  @MinLength(2)
  nombre!: string;

  @IsString()
  @MinLength(2)
  apellido!: string;

  @IsOptional()
  @Matches(/^9\d{8}$/, { message: 'El telefono peruano debe tener 9 digitos y empezar con 9' })
  telefono?: string;

  @IsOptional()
  @IsEnum(Rol, { message: 'Rol invalido' })
  rol?: Rol;
}
