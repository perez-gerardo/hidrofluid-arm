import { IsDateString, IsEnum, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import { EstadoOT, Prioridad } from '@prisma/client';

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

  @IsOptional()
  @IsNumber()
  @IsPositive()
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
}
