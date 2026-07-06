import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SecretCryptoService } from './secret-crypto.service';

describe('SecretCryptoService', () => {
  async function crearServicio(env: Record<string, string | undefined>) {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecretCryptoService,
        { provide: ConfigService, useValue: { get: (k: string) => env[k], getOrThrow: (k: string) => {
          if (env[k] === undefined) throw new Error(`Falta ${k}`);
          return env[k];
        } } },
      ],
    }).compile();
    return module.get(SecretCryptoService);
  }

  it('cifra y descifra de vuelta el mismo texto original', async () => {
    const service = await crearServicio({ JWT_SECRET: 'un-secreto-de-prueba-largo' });
    const original = 'AIzaSyEjemploDeApiKeyMuySecreta';
    const cifrado = service.cifrar(original);
    expect(cifrado).not.toContain(original); // el texto plano nunca queda visible en el payload cifrado
    expect(service.descifrar(cifrado)).toBe(original);
  });

  it('produce un IV distinto en cada llamada (mismo texto, distinto cifrado)', async () => {
    const service = await crearServicio({ JWT_SECRET: 'un-secreto-de-prueba-largo' });
    const a = service.cifrar('misma-clave');
    const b = service.cifrar('misma-clave');
    expect(a).not.toBe(b);
  });

  it('rechaza un payload manipulado en vez de devolver datos corruptos silenciosamente', async () => {
    const service = await crearServicio({ JWT_SECRET: 'un-secreto-de-prueba-largo' });
    const cifrado = service.cifrar('dato-sensible');
    const [iv, tag, data] = cifrado.split(':');
    const manipulado = `${iv}:${tag}:${data.slice(0, -2)}ff`; // se altera el último byte cifrado
    expect(() => service.descifrar(manipulado)).toThrow(); // AES-GCM detecta la manipulación (auth tag)
  });

  it('usa AGENTS_ENCRYPTION_KEY cuando está configurada, en vez de JWT_SECRET', async () => {
    const compartidoJwt = 'jwt-secret-compartido-por-ambas-instancias';
    const conKeyDedicada = await crearServicio({
      AGENTS_ENCRYPTION_KEY: 'clave-dedicada-para-agentes',
      JWT_SECRET: compartidoJwt,
    });
    // Misma JWT_SECRET, pero SIN AGENTS_ENCRYPTION_KEY: si el servicio ignorara la dedicada
    // y usara JWT_SECRET de todas formas, esta segunda instancia podría descifrar el payload.
    const soloJwt = await crearServicio({ JWT_SECRET: compartidoJwt });

    const cifrado = conKeyDedicada.cifrar('texto');
    expect(() => soloJwt.descifrar(cifrado)).toThrow();
  });

  it('falla al construirse si no hay ni AGENTS_ENCRYPTION_KEY ni JWT_SECRET (sin fallback hardcodeado)', async () => {
    await expect(crearServicio({})).rejects.toThrow();
  });

  describe('enmascarar', () => {
    it('oculta el valor dejando solo los primeros y últimos 4 caracteres visibles', async () => {
      const service = await crearServicio({ JWT_SECRET: 'x' });
      expect(service.enmascarar('AIzaSyEjemploDeApiKey1234')).toBe('AIza••••1234');
    });

    it('enmascara por completo valores muy cortos en vez de exponerlos enteros', async () => {
      const service = await crearServicio({ JWT_SECRET: 'x' });
      expect(service.enmascarar('short')).toBe('••••••••');
    });

    it('devuelve null para valores vacíos o ausentes', async () => {
      const service = await crearServicio({ JWT_SECRET: 'x' });
      expect(service.enmascarar(null)).toBeNull();
      expect(service.enmascarar(undefined)).toBeNull();
    });
  });
});
