import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @MinLength(2)
  nombre!: string;

  @IsString()
  @MinLength(2)
  apellido!: string;

  @IsOptional()
  @Matches(/^\d{9}$/, { message: 'El telefono debe tener exactamente 9 digitos' })
  telefono?: string;
}
