import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEmail, IsString, Length, ValidateNested } from 'class-validator';

export class DestinatarioDto {
  @IsString()
  @Length(1, 120)
  nombre!: string;

  @IsEmail({}, { message: 'Hay un correo inválido' })
  email!: string;
}

export class EnviarPresentacionDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Elige al menos un negocio con correo' })
  @ArrayMaxSize(25, { message: 'Máximo 25 correos por envío' })
  @ValidateNested({ each: true })
  @Type(() => DestinatarioDto)
  destinatarios!: DestinatarioDto[];

  @IsString()
  @Length(5, 150)
  asunto!: string;

  /** Cuerpo en texto plano; {negocio} se reemplaza por el nombre de cada destinatario */
  @IsString()
  @Length(20, 4000)
  mensaje!: string;
}
