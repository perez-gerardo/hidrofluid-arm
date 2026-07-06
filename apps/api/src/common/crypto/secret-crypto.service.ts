import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';

/** Cifrado reversible para API keys de agentes IA (AES-256-GCM) */
@Injectable()
export class SecretCryptoService {
  private readonly key: Buffer;

  constructor(private readonly config: ConfigService) {
    // Sin fallback hardcodeado: ese valor vivía en el código fuente público del repo, así que
    // cualquiera podía descifrar las API keys guardadas si el deploy olvidaba ambas variables.
    // JWT_SECRET es obligatorio (getOrThrow en AuthModule), así que reusarlo como respaldo es
    // aceptable, pero si tampoco existiera preferimos que la app falle a arrancar en vez de
    // cifrar con un secreto conocido públicamente.
    const secreto = this.config.get<string>('AGENTS_ENCRYPTION_KEY') ?? this.config.getOrThrow<string>('JWT_SECRET');
    this.key = scryptSync(secreto, 'hidrofluid-agentes', 32);
  }

  cifrar(texto: string): string {
    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const cifrado = Buffer.concat([cipher.update(texto, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${cifrado.toString('hex')}`;
  }

  descifrar(payload: string): string {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) {
      throw new Error('Payload cifrado inválido');
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
  }

  enmascarar(valor: string | null | undefined): string | null {
    if (!valor) return null;
    if (valor.length <= 8) return '••••••••';
    return `${valor.slice(0, 4)}••••${valor.slice(-4)}`;
  }
}
