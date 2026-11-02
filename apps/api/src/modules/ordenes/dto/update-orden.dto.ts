import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { EstadoOT, Prioridad, TipoTrabajo } from '@prisma/client';

export class UpdateOrdenDto {
  @IsOptional()
  @IsEnum(Prioridad)
  prioridad?: Prioridad;

  @IsOptional()
  @IsEnum(EstadoOT, { message: 'Estado inválido' })
  estado?: EstadoOT;

  @IsOptional()
  @IsString()
  diagnostico?: string;

  @IsOptional()
  @IsString()
  trabajoRealizado?: string;

  @IsOptional()
  @IsString()
  observaciones?: string;

  // 0 es válido: un trabajo en garantía o sin materiales no tiene costo ejecutado
  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'El costo ejecutado no puede ser negativo' })
  costoEjecutado?: number;

  @IsOptional()
  @IsDateString()
  fechaFin?: string;

  @IsOptional()
  @IsString()
  tecnicoId?: string;

  /// Técnicos de apoyo que acompañan al responsable (texto libre)
  @IsOptional()
  @IsString()
  tecnicosApoyo?: string;

  @IsOptional()
  @IsEnum(TipoTrabajo, { message: 'El tipo debe ser SERVICIO o FABRICACION' })
  tipoTrabajo?: TipoTrabajo;

  /// Dirección donde se hace el servicio (vacío = en el taller)
  @IsOptional()
  @IsString()
  direccionServicio?: string;
}
