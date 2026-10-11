import { IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Rol } from '@prisma/client';

export class CreateUserDto {
  @IsEmail({}, { message: 'El email no es válido' })
  email!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener mínimo 8 caracteres' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'La contraseña debe contener mayúscula, minúscula y número',
  })
  password!: string;

  @IsString()
  @MinLength(2)
  nombre!: string;

  @IsString()
  @MinLength(2)
  apellido!: string;

  // Misma regla que al editar (UpdateUserDto): antes un usuario se creaba con 9 dígitos cualquiera y
  // luego no se podía guardar su perfil porque la edición exigía que empiece con 9
  @IsOptional()
  @Matches(/^9\d{8}$/, { message: 'El teléfono peruano debe tener 9 dígitos y empezar con 9' })
  telefono?: string;

  @IsOptional()
  @IsEnum(Rol, { message: 'Rol inválido' })
  rol?: Rol;
}
