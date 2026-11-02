import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsString, Length, ValidateNested } from 'class-validator';

export class TurnoDto {
  @IsIn(['usuario', 'asistente'])
  rol!: 'usuario' | 'asistente';

  @IsString()
  @Length(1, 4000)
  texto!: string;
}

export class MensajeAsistenteDto {
  @IsString()
  @Length(2, 800, { message: 'Escribe una pregunta de 2 a 800 caracteres' })
  mensaje!: string;

  /** Últimos turnos de la conversación, para que entienda "¿y de ese cliente?" */
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => TurnoDto)
  historial!: TurnoDto[];
}
