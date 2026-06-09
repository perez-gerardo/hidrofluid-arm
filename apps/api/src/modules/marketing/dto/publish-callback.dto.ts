import { IsOptional, IsString, IsUrl } from 'class-validator';

export class PublishCallbackDto {
  @IsString()
  contenidoId!: string;

  @IsString()
  postId!: string;

  @IsUrl({ require_protocol: true })
  postUrl!: string;

  @IsOptional()
  @IsString()
  provider?: string;
}
