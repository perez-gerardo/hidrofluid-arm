import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';

export const FORMATOS = ['1:1', '4:5', '9:16', '16:9'] as const;

export class GenerarImagenDto {
  /** Plantilla del sistema (fondo-taller, producto-estudio, producto-taller, servicio, libre) */
  @IsString()
  @MaxLength(40)
  plantilla!: string;

  /** Idea o descripción en palabras del usuario */
  @IsOptional()
  @IsString()
  @MaxLength(600)
  idea?: string;

  /** Equipo del catálogo (nombre) para las plantillas de producto */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  equipo?: string;

  @IsIn(FORMATOS as unknown as string[], { message: 'Formato no válido' })
  formato!: string;
}

export class EstimarImagenDto {
  @IsIn(FORMATOS as unknown as string[], { message: 'Formato no válido' })
  formato!: string;
}

export class ConectarHiggsfieldDto {
  @IsString()
  @Length(8, 200, { message: 'El ID de la clave no es válido' })
  keyId!: string;

  @IsString()
  @Length(8, 300, { message: 'El secreto de la clave no es válido' })
  keySecret!: string;
}

export class RegistrarRecargaDto {
  @Type(() => Number)
  @IsNumber({}, { message: 'El monto debe ser un número' })
  @Min(1)
  @Max(10_000)
  montoUsd!: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  nota?: string;
}
