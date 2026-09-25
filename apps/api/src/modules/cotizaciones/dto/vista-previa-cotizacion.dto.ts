import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsEnum, IsIn, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { TipoComprobante } from '@prisma/client';

class ItemVistaPreviaDto {
  @IsString()
  concepto!: string;

  @IsNumber()
  @Min(0)
  cantidad!: number;

  @IsNumber()
  @Min(0)
  precioUnit!: number;
}

/** Igual que crear una cotización pero todo opcional: se usa mientras el usuario escribe */
export class VistaPreviaCotizacionDto {
  @IsOptional()
  @IsString()
  clienteId?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemVistaPreviaDto)
  items?: ItemVistaPreviaDto[];

  @IsOptional()
  @IsDateString()
  validaHasta?: string;

  @IsOptional()
  @IsIn(['PEN', 'USD'])
  moneda?: string;

  @IsOptional()
  @IsIn(['tarjeta', 'efectivo', 'yape', 'plin', 'transferencia'])
  metodoPago?: string;

  @IsOptional()
  @IsEnum(TipoComprobante)
  tipoComprobante?: TipoComprobante;

  @IsOptional()
  @IsString()
  notas?: string;
}
