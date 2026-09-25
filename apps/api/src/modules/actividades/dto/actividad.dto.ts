import { PartialType } from '@nestjs/mapped-types';
import { EstadoActividad, TipoActividad } from '@prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, Length } from 'class-validator';

export class CreateActividadDto {
  @IsEnum(TipoActividad, { message: 'El tipo debe ser LLAMADA, VISITA, SEGUIMIENTO o REUNION' })
  tipo!: TipoActividad;

  @IsString()
  @Length(3, 150)
  titulo!: string;

  @IsOptional()
  @IsString()
  clienteId?: string;

  /** Si no se envía, la actividad queda asignada a quien la crea */
  @IsOptional()
  @IsString()
  responsableId?: string;

  @IsDateString({}, { message: 'La fecha de inicio debe tener formato ISO 8601' })
  inicio!: string;

  @IsOptional()
  @IsDateString()
  fin?: string;

  @IsOptional()
  @IsString()
  notas?: string;
}

export class UpdateActividadDto extends PartialType(CreateActividadDto) {
  @IsOptional()
  @IsEnum(EstadoActividad)
  estado?: EstadoActividad;
}

export class RangoCalendarioDto {
  @IsDateString({}, { message: 'desde debe tener formato ISO 8601' })
  desde!: string;

  @IsDateString({}, { message: 'hasta debe tener formato ISO 8601' })
  hasta!: string;
}
