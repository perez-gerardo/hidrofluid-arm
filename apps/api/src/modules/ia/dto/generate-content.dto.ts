import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class GenerateContentDto {
  @IsString()
  @MinLength(3)
  tipoServicio!: string;

  @IsString()
  @IsOptional()
  detalles?: string;

  @IsEnum(Plataforma)
  plataforma!: Plataforma;

  @IsString()
  @IsOptional()
  tono?: string;
}
