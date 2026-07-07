import { IsArray, IsEnum, IsIn, IsOptional, IsString } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class GeneratePostDto {
  @IsString()
  ordenId!: string;

  @IsArray()
  @IsEnum(Plataforma, { each: true })
  plataforma!: Plataforma[];

  @IsString()
  @IsOptional()
  tono?: string;

  /** 'simple' (default) = solo la imagen IA. 'flyer' = imagen IA sin texto compuesta con plantilla SVG de la empresa. */
  @IsOptional()
  @IsIn(['simple', 'flyer'])
  formato?: 'simple' | 'flyer';
}
