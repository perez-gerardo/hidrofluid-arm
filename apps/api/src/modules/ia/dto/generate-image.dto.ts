import { IsArray, IsEnum, IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class GenerateImageDto {
  @IsString()
  @MinLength(5)
  prompt!: string;

  @IsOptional()
  @IsString()
  ordenId?: string;

  @IsArray()
  @IsEnum(Plataforma, { each: true })
  @IsOptional()
  plataforma?: Plataforma[];

  /** 'rapida' (FLUX.1-schnell, gratis) por defecto. 'alta' (FLUX.1-dev) consume créditos pagos de Hugging Face. */
  @IsOptional()
  @IsIn(['rapida', 'alta'])
  calidad?: 'rapida' | 'alta';

  /** 'simple' (default) = solo la imagen IA. 'flyer' = imagen IA sin texto compuesta con plantilla SVG de la empresa. */
  @IsOptional()
  @IsIn(['simple', 'flyer'])
  formato?: 'simple' | 'flyer';

  /** 'publicidad' = imagen comercial limpia y profesional. 'trabajo' (default) = foto documental del servicio realizado. */
  @IsOptional()
  @IsIn(['publicidad', 'trabajo'])
  modo?: 'publicidad' | 'trabajo';
}
