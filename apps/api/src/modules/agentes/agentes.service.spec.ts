import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { EstadoAgente, PrismaClient, TipoProveedorIa } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { SecretCryptoService } from '@/common/crypto/secret-crypto.service';
import { AgentesService } from './agentes.service';

describe('AgentesService.actualizar — recálculo de estado (regresión)', () => {
  let service: AgentesService;
  let prisma: DeepMockProxy<PrismaClient>;

  const agenteGeminiBase = {
    id: 'agente-1',
    tipo: TipoProveedorIa.GEMINI,
    nombre: 'Google Gemini',
    modelo: 'gemini-1.5-flash',
    activo: true,
    estado: EstadoAgente.NO_CONFIGURADO,
    apiKeyCifrada: null as string | null,
    apiSecretCifrada: null,
    cloudName: null,
    baseUrl: null,
    tokensEntrada: 0,
    tokensSalida: 0,
    solicitudes: 0,
    ultimoError: null,
    ultimaPruebaAt: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgentesService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: SecretCryptoService, useValue: { cifrar: (s: string) => `cifrado:${s}`, descifrar: (s: string) => s.replace('cifrado:', ''), enmascarar: (s: string) => `mask:${s}` } },
      ],
    }).compile();

    service = module.get(AgentesService);
    prisma = module.get(PrismaService);
  });

  it('guardar una apiKey nueva pasa el estado a CONECTADO', async () => {
    prisma.configuracionAgente.findUnique.mockResolvedValue({ ...agenteGeminiBase } as any);
    prisma.configuracionAgente.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ ...agenteGeminiBase, ...data }) as any,
    );

    const resultado = await service.actualizar(TipoProveedorIa.GEMINI, { apiKey: 'una-clave-valida' });
    expect(resultado.estado).toBe(EstadoAgente.CONECTADO);
  });

  it('limpiar la apiKey (null) vuelve el estado a NO_CONFIGURADO, no lo deja "CONECTADO" obsoleto', async () => {
    // El agente YA estaba conectado de una llamada anterior
    prisma.configuracionAgente.findUnique.mockResolvedValue({
      ...agenteGeminiBase,
      estado: EstadoAgente.CONECTADO,
      apiKeyCifrada: 'cifrado:una-clave-vieja',
    } as any);
    prisma.configuracionAgente.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ ...agenteGeminiBase, estado: EstadoAgente.CONECTADO, apiKeyCifrada: 'cifrado:una-clave-vieja', ...data }) as any,
    );

    const resultado = await service.actualizar(TipoProveedorIa.GEMINI, { apiKey: null as any });
    expect(resultado.estado).toBe(EstadoAgente.NO_CONFIGURADO);
    expect(resultado.apiKeyEnmascarada).toBeNull();
  });

  it('para CLOUDINARY exige los 3 campos (key, secret, cloudName) para quedar CONECTADO', async () => {
    const agenteCloudinary = { ...agenteGeminiBase, tipo: TipoProveedorIa.CLOUDINARY, nombre: 'Cloudinary' };
    prisma.configuracionAgente.findUnique.mockResolvedValue(agenteCloudinary as any);
    prisma.configuracionAgente.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ ...agenteCloudinary, ...data }) as any,
    );

    // Solo se manda la apiKey, falta secret y cloudName — no debería quedar CONECTADO
    const resultado = await service.actualizar(TipoProveedorIa.CLOUDINARY, { apiKey: 'solo-la-key' });
    expect(resultado.estado).toBe(EstadoAgente.NO_CONFIGURADO);
  });

  it('no crashea (TypeError) cuando se envía null explícito en vez de string vacío', async () => {
    prisma.configuracionAgente.findUnique.mockResolvedValue({ ...agenteGeminiBase } as any);
    prisma.configuracionAgente.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ ...agenteGeminiBase, ...data }) as any,
    );

    await expect(
      service.actualizar(TipoProveedorIa.GEMINI, { apiKey: null as any, apiSecret: null as any, cloudName: null as any, baseUrl: null as any }),
    ).resolves.toBeDefined();
  });
});
