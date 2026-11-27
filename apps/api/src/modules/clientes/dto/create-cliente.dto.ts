import {
  MaxLength,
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
  @Length(2, 150, { message: 'La razón social debe tener entre 2 y 150 caracteres' })
  razonSocial?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{11}$/, { message: 'El RUC debe tener exactamente 11 dígitos' })
  ruc?: string;

  /** Solo persona natural: se usa para emitir boleta */
  @IsOptional()
  @IsString()
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener exactamente 8 dígitos' })
  dni?: string;

  @IsOptional()
  @IsString()
  contactoPrincipal?: string;

  @IsString()
  @Matches(/^\d{9}$/, { message: 'El teléfono debe tener exactamente 9 dígitos' })
  telefono!: string;

  @IsOptional()
  @IsEmail({}, { message: 'El email debe tener un formato válido e incluir @' })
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

  /** Página web de la empresa (de aquí sale su logo en el sistema) */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sitioWeb?: string;

  /** Logo o foto del contacto: URL https pública; vacío para quitarla */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Matches(/^$|^https:\/\/\S+$/, { message: 'La foto debe ser un enlace https' })
  fotoUrl?: string;
}
