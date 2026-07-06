import { IsArray, IsEnum, IsOptional, IsString, IsUrl, MinLength } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class CreateContenidoDto {
  @IsOptional()
  @IsString()
  ordenId?: string;

  @IsString()
  @MinLength(4)
  titulo!: string;

  @IsString()
  @MinLength(20)
  texto!: string;

  @IsArray()
  @IsString({ each: true })
  hashtags!: string[];

  @IsOptional()
  @IsUrl({ require_protocol: true })
  imagenUrl?: string;

  @IsArray()
  @IsEnum(Plataforma, { each: true })
  plataforma!: Plataforma[];
}
