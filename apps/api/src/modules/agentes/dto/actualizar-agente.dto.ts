import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class ActualizarAgenteDto {
  @IsOptional()
  @IsString()
  @MinLength(4)
  apiKey?: string;

  @IsOptional()
  @IsString()
  apiSecret?: string;

  @IsOptional()
  @IsString()
  cloudName?: string;

  @IsOptional()
  @IsString()
  baseUrl?: string;

  @IsOptional()
  @IsString()
  modelo?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
