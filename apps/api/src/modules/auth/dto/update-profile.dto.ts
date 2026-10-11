import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @MinLength(2)
  nombre!: string;

  @IsString()
  @MinLength(2)
  apellido!: string;

  // Misma regla que CreateUserDto y UpdateUserDto: celular peruano de 9 dígitos que empieza con 9
  @IsOptional()
  @Matches(/^9\d{8}$/, { message: 'El teléfono peruano debe tener 9 dígitos y empezar con 9' })
  telefono?: string;
}
