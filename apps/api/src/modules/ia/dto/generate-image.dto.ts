import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class GenerateImageDto {
  @IsString()
  @MinLength(5)
  prompt!: string;

  @IsOptional()
  @IsUUID()
  ordenId?: string;

  @IsEnum(Plataforma)
  @IsOptional()
  plataforma?: Plataforma;
}
