import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { REGIONES_ZOHO } from '../zoho.client';

export class AppZohoDto {
  @IsString()
  @Length(10, 120, { message: 'El Client ID no es válido' })
  clientId!: string;

  @IsString()
  @Length(10, 200, { message: 'El Client Secret no es válido' })
  clientSecret!: string;

  @IsIn(REGIONES_ZOHO as unknown as string[])
  region!: string;
}

/** Código generado en la consola de Zoho (Self Client → Generate Code) */
export class CodigoZohoDto {
  @IsString()
  @Length(20, 300, { message: 'El código no es válido' })
  codigo!: string;
}

export class ListarCorreosDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,30}$/)
  carpeta?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  buscar?: string;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(5000)
  inicio?: number;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(5)
  @Max(100)
  limite?: number;
}

export class EnviarCorreoDto {
  /** Uno o varios correos separados por coma */
  @IsString()
  @MaxLength(500)
  @Matches(/^\s*[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+(\s*,\s*[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+)*\s*$/, { message: 'Revisa los correos del destinatario' })
  para!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Matches(/^$|^\s*[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+(\s*,\s*[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+)*\s*$/, { message: 'Revisa los correos en copia' })
  cc?: string;

  @IsString()
  @Length(1, 250, { message: 'Escribe el asunto' })
  asunto!: string;

  /** Cuerpo en texto plano: el servidor lo convierte a HTML seguro */
  @IsString()
  @Length(1, 20000, { message: 'Escribe el mensaje' })
  mensaje!: string;

  /** Si es respuesta: id del correo que se responde */
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,30}$/)
  responderA?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  clienteId?: string;
}

export class CorreoClienteDto {
  @IsEmail({}, { message: 'Correo no válido' })
  email!: string;
}
