import { IsOptional, IsString, MinLength } from 'class-validator';

export class ActualizarMetaDto {
  @IsOptional()
  @IsString()
  appId?: string;

  @IsOptional()
  @IsString()
  @MinLength(4)
  appSecret?: string;

  @IsOptional()
  @IsString()
  @MinLength(4)
  pageAccessToken?: string;

  @IsOptional()
  @IsString()
  pageId?: string;

  @IsOptional()
  @IsString()
  igBusinessAccountId?: string;
}
