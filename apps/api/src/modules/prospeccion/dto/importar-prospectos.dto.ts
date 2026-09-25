import { ArrayMaxSize, ArrayMinSize, IsArray, IsString } from 'class-validator';

export class ImportarProspectosDto {
  @IsString()
  busquedaId!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Selecciona al menos un negocio' })
  @ArrayMaxSize(100)
  @IsString({ each: true })
  osmIds!: string[];
}
