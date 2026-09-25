import { IsEnum } from 'class-validator';
import { EtapaComercial } from '@prisma/client';

export class CambiarEtapaDto {
  @IsEnum(EtapaComercial, { message: 'Etapa inválida' })
  etapa!: EtapaComercial;
}
