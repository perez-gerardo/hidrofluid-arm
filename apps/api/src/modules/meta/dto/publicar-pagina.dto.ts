import { IsOptional, IsString, IsUrl, Length } from 'class-validator';

export class PublicarPaginaDto {
  @IsString()
  @Length(3, 2000, { message: 'El texto debe tener entre 3 y 2000 caracteres' })
  mensaje!: string;

  /** Si se envía, la publicación sale como foto con el texto de pie; Meta descarga la imagen desde esa URL */
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'La imagen debe ser una URL https pública' })
  imagenUrl?: string;
}

export class RedactarPublicacionDto {
  @IsString()
  @Length(3, 500, { message: 'Describe la idea en 3 a 500 caracteres' })
  idea!: string;
}
