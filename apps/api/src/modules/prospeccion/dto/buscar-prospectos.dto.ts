import { Type } from 'class-transformer';
import { IsIn, IsInt, IsLatitude, IsLongitude, IsOptional, IsString, Length, Max, Min, ValidateIf } from 'class-validator';
import { RUBROS_IDS } from '../rubros';

/** Se busca por texto ("Ate, Lima") o por coordenadas (GPS del navegador): basta una de las dos */
export class BuscarProspectosDto {
  @ValidateIf((o: BuscarProspectosDto) => o.lat === undefined || o.lng === undefined)
  @IsString({ message: 'Escribe una ubicación o usa tu ubicación actual' })
  @Length(2, 120, { message: 'Escribe una ubicación, ej. "Ate, Lima"' })
  ubicacion?: string;

  @IsOptional()
  @Type(() => Number)
  @IsLatitude({ message: 'Latitud inválida' })
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsLongitude({ message: 'Longitud inválida' })
  lng?: number;

  @IsIn(RUBROS_IDS, { message: `El rubro debe ser uno de: ${RUBROS_IDS.join(', ')}` })
  rubro!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20, { message: 'El radio máximo es 20 km' })
  radioKm?: number = 3;
}
