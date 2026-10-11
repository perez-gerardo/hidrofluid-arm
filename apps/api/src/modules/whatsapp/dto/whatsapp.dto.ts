import { DireccionMensaje } from '@prisma/client';
import { IsEnum, IsString, Length, MaxLength } from 'class-validator';

export class AbrirConversacionDto {
  @IsString()
  @Length(1, 40)
  clienteId!: string;
}

export class RegistrarMensajeDto {
  @IsEnum(DireccionMensaje, { message: 'La dirección debe ser ENTRANTE o SALIENTE' })
  direccion!: DireccionMensaje;

  @IsString()
  @Length(1, 4000, { message: 'El mensaje debe tener entre 1 y 4000 caracteres' })
  @MaxLength(4000)
  contenido!: string;
}
