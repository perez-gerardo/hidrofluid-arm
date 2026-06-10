import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { Prioridad } from '@prisma/client';

export class CreateOrdenDto {
  @IsString()
  cotizacionId!: string;

  @IsString()
  tecnicoId!: string;

  @IsOptional()
  @IsString()
  equipoId?: string;

  @IsEnum(Prioridad, { message: 'La prioridad debe ser BAJA, MEDIA, ALTA o URGENTE' })
  prioridad!: Prioridad;

  @IsString()
  problemaReportado!: string;

  /// Técnicos de apoyo que acompañan al responsable (texto libre)
  @IsOptional()
  @IsString()
  tecnicosApoyo?: string;

  @IsDateString({}, { message: 'La fecha de inicio debe tener formato ISO 8601' })
  fechaInicio!: string;

  @IsOptional()
  @IsString()
  observaciones?: string;
}
