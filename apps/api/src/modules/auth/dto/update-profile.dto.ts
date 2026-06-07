import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @MinLength(2)
  nombre!: string;

  @IsString()
  @MinLength(2)
  apellido!: string;

  @IsOptional()
  @Matches(/^9\d{8}$/, { message: 'El telefono peruano debe tener 9 digitos y empezar con 9' })
  telefono?: string;
}
