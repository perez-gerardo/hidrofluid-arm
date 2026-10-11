import { PartialType } from '@nestjs/mapped-types';
import { PlataformaAds } from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export const ESTADOS_CAMPANA = ['BORRADOR', 'ACTIVA', 'PAUSADA', 'FINALIZADA'] as const;
export const OBJETIVOS_CAMPANA = ['MENSAJES', 'LEADS', 'CONVERSIONES', 'BRANDING'] as const;

export class CreateCampanaDto {
  @IsString()
  @Length(3, 150, { message: 'El nombre debe tener entre 3 y 150 caracteres' })
  nombre!: string;

  @IsOptional()
  @IsEnum(PlataformaAds)
  plataforma?: PlataformaAds;

  @IsIn(OBJETIVOS_CAMPANA, { message: 'Objetivo no válido' })
  objetivo!: (typeof OBJETIVOS_CAMPANA)[number];

  /** Presupuesto mensual en soles; en la BD se guarda como presupuesto diario */
  @Type(() => Number)
  @IsNumber({}, { message: 'El presupuesto debe ser un número' })
  @Min(1, { message: 'El presupuesto debe ser mayor a 0' })
  @Max(1_000_000)
  presupuestoMensual!: number;

  @IsDateString({}, { message: 'La fecha de inicio debe tener formato ISO 8601' })
  inicio!: string;

  @IsOptional()
  @IsDateString()
  fin?: string;
}

export class UpdateCampanaDto extends PartialType(CreateCampanaDto) {
  @IsOptional()
  @IsIn(ESTADOS_CAMPANA, { message: 'Estado no válido' })
  estado?: (typeof ESTADOS_CAMPANA)[number];
}

/** Métricas de un día de una campaña (carga manual hasta que se sincronice con Meta) */
export class RegistrarMetricaDto {
  @IsDateString({}, { message: 'La fecha debe tener formato AAAA-MM-DD' })
  fecha!: string;

  @Type(() => Number) @IsNumber() @Min(0) @Max(1_000_000)
  gasto!: number;

  @Type(() => Number) @IsInt() @Min(0)
  impresiones!: number;

  @Type(() => Number) @IsInt() @Min(0)
  alcance!: number;

  @Type(() => Number) @IsInt() @Min(0)
  clics!: number;

  @Type(() => Number) @IsInt() @Min(0)
  leads!: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  conversaciones?: number;
}

export class RangoMetricasDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  dias?: number;
}
