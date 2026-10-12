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

  /** Cuenta publicitaria, con o sin el prefijo act_ */
  @IsOptional()
  @IsString()
  adAccountId?: string;

  /** Cuenta de WhatsApp Business (WABA) */
  @IsOptional()
  @IsString()
  wabaId?: string;

  /** Id del número de WhatsApp que envía */
  @IsOptional()
  @IsString()
  phoneNumberId?: string;

  /** Token del usuario del sistema del Business Manager (no expira) */
  @IsOptional()
  @IsString()
  @MinLength(4)
  systemUserToken?: string;
}
