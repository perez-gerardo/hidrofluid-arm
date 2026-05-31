import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { TipoCliente } from '@prisma/client';

export class CreateClienteDto {
  @IsEnum(TipoCliente, { message: 'El tipo debe ser EMPRESA o PERSONA_NATURAL' })
  tipoCliente!: TipoCliente;

  @IsString()
  @Length(2, 150, { message: 'El nombre debe tener entre 2 y 150 caracteres' })
  nombre!: string;

  @IsOptional()
  @IsString()
  @Length(2, 150)
  razonSocial?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{11}$/, { message: 'El RUC debe tener 11 dígitos' })
  ruc?: string;

  @IsOptional()
  @IsString()
  contactoPrincipal?: string;

  @IsString()
  @Length(7, 20, { message: 'El teléfono debe tener entre 7 y 20 caracteres' })
  telefono!: string;

  @IsOptional()
  @IsEmail({}, { message: 'El email no es válido' })
  email?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsString()
  notas?: string;
}
