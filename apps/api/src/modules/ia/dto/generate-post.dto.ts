import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { Plataforma } from '@prisma/client';

export class GeneratePostDto {
  @IsUUID()
  ordenId!: string;

  @IsEnum(Plataforma)
  plataforma!: Plataforma;

  @IsString()
  @IsOptional()
  tono?: string;
}
