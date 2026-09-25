import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { EtapaComercial, TipoCliente } from '@prisma/client';

export class CreateClienteDto {
  @IsEnum(TipoCliente, { message: 'El tipo debe ser EMPRESA o PERSONA_NATURAL' })
  tipoCliente!: TipoCliente;

  @IsString()
  @Length(2, 150, { message: 'El nombre debe tener entre 2 y 150 caracteres' })
  nombre!: string;

  @IsOptional()
  @IsString()
  @Length(2, 150, { message: 'La razon social debe tener entre 2 y 150 caracteres' })
  razonSocial?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{11}$/, { message: 'El RUC debe tener exactamente 11 digitos' })
  ruc?: string;

  /** Solo persona natural: se usa para emitir boleta */
  @IsOptional()
  @IsString()
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener exactamente 8 digitos' })
  dni?: string;

  @IsOptional()
  @IsString()
  contactoPrincipal?: string;

  @IsString()
  @Matches(/^\d{9}$/, { message: 'El telefono debe tener exactamente 9 digitos' })
  telefono!: string;

  @IsOptional()
  @IsEmail({}, { message: 'El email debe tener un formato valido e incluir @' })
  email?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsString()
  notas?: string;

  @IsOptional()
  @IsEnum(EtapaComercial, { message: 'Etapa inválida' })
  etapa?: EtapaComercial;

  @IsOptional()
  @IsString()
  rubro?: string;

  @IsOptional()
  @IsString()
  distrito?: string;
}
