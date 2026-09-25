import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { EtapaComercial, TipoCliente } from '@prisma/client';

export class QueryClienteDto {
  @IsOptional()
  @IsString()
  buscar?: string;

  @IsOptional()
  @IsEnum(TipoCliente)
  tipoCliente?: TipoCliente;

  @IsOptional()
  @IsEnum(EtapaComercial)
  etapa?: EtapaComercial;

  // @Type(() => Boolean) NO sirve para query strings: Boolean("false") es true (string no vacío),
  // así que ?activo=false terminaba filtrando por activos en vez de inactivos. Se compara contra
  // el string literal, igual que ya se hace a mano en users.controller.ts.
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : value === 'true' || value === true))
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limite?: number = 20;
}
