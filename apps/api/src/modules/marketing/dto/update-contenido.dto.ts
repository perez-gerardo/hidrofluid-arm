import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsString, IsUrl } from 'class-validator';
import { CreateContenidoDto } from './create-contenido.dto';

export class UpdateContenidoDto extends PartialType(CreateContenidoDto) {
  @IsOptional()
  @IsString()
  motivoRechazo?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  postUrl?: string;

  @IsOptional()
  @IsString()
  postId?: string;
}
