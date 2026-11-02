import { IsEmail, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

export const TIPOS_SOLICITUD = [
  'Compra de equipo',
  'Mantenimiento o reparación',
  'Fabricación a medida',
  'Calibración de torquímetros',
  'Otro',
] as const;

/** Lo que envía el formulario "Solicitar cotización" de hidrofluidservice.com */
export class SolicitudWebDto {
  @IsString()
  @Length(2, 80, { message: 'El nombre debe tener entre 2 y 80 caracteres' })
  nombre!: string;

  @IsOptional()
  @IsString()
  @Length(0, 100)
  empresa?: string;

  @IsString()
  @Matches(/^[0-9 +()-]{6,20}$/, { message: 'Teléfono inválido' })
  telefono!: string;

  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  correo?: string;

  @IsIn(TIPOS_SOLICITUD, { message: 'Tipo de solicitud inválido' })
  tipo!: (typeof TIPOS_SOLICITUD)[number];

  @IsString()
  @Length(3, 1000, { message: 'Cuéntanos qué necesitas (máximo 1000 caracteres)' })
  mensaje!: string;

  /** Campo trampa: las personas no lo ven; si viene lleno lo envió un robot */
  @IsOptional()
  @IsString()
  sitio?: string;
}
