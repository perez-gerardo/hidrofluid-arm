import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class RenovarCotizacionDto {
  /** Días de vigencia nueva, contados desde hoy. Si no se envía: 15 */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Los días deben ser un número entero' })
  @Min(1, { message: 'La vigencia mínima es de 1 día' })
  @Max(90, { message: 'La vigencia máxima es de 90 días' })
  dias?: number;
}
