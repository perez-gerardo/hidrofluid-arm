import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsOptional, IsString, Length, Matches, MaxLength, ValidateNested } from 'class-validator';

export class AvisoWebDto {
  @IsBoolean()
  activo!: boolean;

  @IsString()
  @MaxLength(160, { message: 'El aviso puede tener hasta 160 caracteres' })
  texto!: string;

  /** Vacío, una ruta de la web ("/productos/gatas-de-taller/") o una URL https */
  @IsString()
  @MaxLength(300)
  @Matches(/^$|^\/[\w\-/#?=&.]*$|^https:\/\/[\w.-]+(\/[\w\-/#?=&.%]*)?$/, { message: 'El enlace debe empezar con / o con https://' })
  enlace!: string;
}

export class PublicarVitrinaDto {
  @IsArray()
  @ArrayMaxSize(24, { message: 'Puedes destacar hasta 24 equipos' })
  @IsString({ each: true })
  @Matches(/^[a-z0-9-]{1,120}$/, { each: true, message: 'Producto no válido' })
  destacados!: string[];

  @ValidateNested()
  @Type(() => AvisoWebDto)
  aviso!: AvisoWebDto;

  /** Nota opcional que acompaña al commit ("Campaña de diciembre") */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nota?: string;
}

export class ConectarGithubDto {
  @IsString()
  @Length(20, 300, { message: 'El token de GitHub no es válido' })
  token!: string;
}
