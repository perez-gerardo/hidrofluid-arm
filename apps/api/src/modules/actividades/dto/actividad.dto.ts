import { PartialType } from '@nestjs/mapped-types';
import { EstadoActividad, TipoActividad } from '@prisma/client';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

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

  /** Visitas técnicas: dónde se hace. Si se deja vacía, se usa la dirección del cliente */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string;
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

export class MapaVisitasDto {
  /** Días hacia atrás y hacia adelante que se muestran (por defecto 30) */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  dias?: number;
}
