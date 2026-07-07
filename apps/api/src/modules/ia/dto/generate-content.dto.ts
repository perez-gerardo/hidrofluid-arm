import { IsArray, IsEnum, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class GenerateContentDto {
  @IsString()
  @MinLength(3)
  tipoServicio!: string;

  @IsString()
  @IsOptional()
  detalles?: string;

  @IsArray()
  @IsEnum(Plataforma, { each: true })
  plataforma!: Plataforma[];

  @IsString()
  @IsOptional()
  tono?: string;

  @IsString()
  @IsOptional()
  imagenReferenciaUrl?: string;

  /** 'rapida' (FLUX.1-schnell, gratis) por defecto. 'alta' (FLUX.1-dev) consume créditos pagos de Hugging Face. */
  @IsOptional()
  @IsIn(['rapida', 'alta'])
  calidad?: 'rapida' | 'alta';

  /** 'simple' (default) = solo la imagen IA. 'flyer' = imagen IA sin texto compuesta con plantilla SVG de la empresa. */
  @IsOptional()
  @IsIn(['simple', 'flyer'])
  formato?: 'simple' | 'flyer';

  /** 'publicidad' (default) = imagen comercial limpia. 'trabajo' = foto documental del servicio. */
  @IsOptional()
  @IsIn(['publicidad', 'trabajo'])
  modo?: 'publicidad' | 'trabajo';
}
