import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TipoComprobante } from '@prisma/client';

// Ítem individual dentro de la cotización
export class ItemCotizacionDto {
  @IsString()
  @IsNotEmpty({ message: 'El concepto del ítem no puede estar vacío' })
  concepto!: string;

  @IsNumber()
  @IsPositive({ message: 'La cantidad debe ser mayor a cero' })
  cantidad!: number;

  @IsNumber()
  @Min(0, { message: 'El precio unitario no puede ser negativo' })
  precioUnit!: number;
}

export class CreateCotizacionDto {
  @IsString()
  clienteId!: string;

  @IsString()
  descripcion!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'La cotización debe tener al menos un ítem' })
  @ValidateNested({ each: true })
  @Type(() => ItemCotizacionDto)
  items!: ItemCotizacionDto[];

  @IsDateString({}, { message: 'La fecha de vencimiento debe tener formato ISO 8601' })
  validaHasta!: string;

  @IsOptional()
  @IsIn(['PEN', 'USD'], { message: 'La moneda debe ser PEN o USD' })
  moneda?: string;

  /**
   * PEN: tarjeta | efectivo | yape | plin
   * USD: tarjeta | transferencia
   * Si es 'tarjeta' se aplica IGV 18%; resto sin IGV.
   */
  @IsOptional()
  @IsIn(['tarjeta', 'efectivo', 'yape', 'plin', 'transferencia'])
  metodoPago?: string;

  /** Si no se envía: FACTURA cuando el cliente tiene RUC, BOLETA cuando no */
  @IsOptional()
  @IsEnum(TipoComprobante, { message: 'El comprobante debe ser FACTURA o BOLETA' })
  tipoComprobante?: TipoComprobante;

  @IsOptional()
  @IsString()
  notas?: string;
}
