import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class GenerateImageDto {
  @IsString()
  @MinLength(5)
  prompt!: string;

  @IsOptional()
  @IsString()
  ordenId?: string;

  /** 'simple' (default) = solo la imagen IA. 'flyer' = imagen IA sin texto compuesta con plantilla SVG de la empresa. */
  @IsOptional()
  @IsIn(['simple', 'flyer'])
  formato?: 'simple' | 'flyer';

  /** 'publicidad' = imagen comercial limpia y profesional. 'trabajo' (default) = foto documental del servicio realizado. */
  @IsOptional()
  @IsIn(['publicidad', 'trabajo'])
  modo?: 'publicidad' | 'trabajo';
}
