import { IsEnum, IsOptional } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { EstadoCotizacion } from '@prisma/client';
import { CreateCotizacionDto } from './create-cotizacion.dto';

export class UpdateCotizacionDto extends PartialType(CreateCotizacionDto) {
  @IsOptional()
  @IsEnum(EstadoCotizacion, { message: 'Estado inválido' })
  estado?: EstadoCotizacion;
}
