import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { RUBROS_IDS } from '../rubros';

export class BuscarProspectosDto {
  @IsString()
  @Length(2, 120, { message: 'Escribe una ubicación, ej. "Ate, Lima"' })
  ubicacion!: string;

  @IsIn(RUBROS_IDS, { message: `El rubro debe ser uno de: ${RUBROS_IDS.join(', ')}` })
  rubro!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20, { message: 'El radio máximo es 20 km' })
  radioKm?: number = 5;
}
