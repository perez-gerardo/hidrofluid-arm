import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { GenerateImageDto } from './generate-image.dto';

export class GenerateMultipleImagesDto extends GenerateImageDto {
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(4)
  cantidad?: number;
}
