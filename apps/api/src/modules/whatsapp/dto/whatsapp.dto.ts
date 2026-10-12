import { DireccionMensaje } from '@prisma/client';
import { ArrayMaxSize, IsArray, IsEnum, IsOptional, IsString, Length, MaxLength } from 'class-validator';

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

/** Envío de una plantilla aprobada por Meta (fuera de la ventana de 24 h) */
export class EnviarPlantillaDto {
  @IsString()
  @Length(1, 512)
  nombre!: string;

  @IsOptional()
  @IsString()
  @Length(2, 10)
  idioma?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(1024, { each: true })
  variables?: string[];
}
