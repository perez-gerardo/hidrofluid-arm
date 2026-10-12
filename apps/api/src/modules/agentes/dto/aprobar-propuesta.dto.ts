import { IsOptional, IsString, MaxLength } from 'class-validator';

export class AprobarPropuestaDto {
  /** Solo para respuestas de WhatsApp: el texto final (si el asesor editó el borrador) */
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  texto?: string;
}
