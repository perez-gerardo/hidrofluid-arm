import { IsOptional, IsString, Length } from 'class-validator';

export class MensajeAsistenteDto {
  @IsString()
  @Length(2, 800, { message: 'Escribe una pregunta de 2 a 800 caracteres' })
  mensaje!: string;

  /** Conversación a continuar; sin ella se empieza una nueva. El historial lo lee el servidor de la base de datos. */
  @IsOptional()
  @IsString()
  conversacionId?: string;
}
