import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { PrismaClient, Rol } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { UsersService } from './users.service';

describe('UsersService — reglas del administrador (sin DB real)', () => {
  let service: UsersService;
  let prisma: DeepMockProxy<PrismaClient>;
  const cache = { obtener: jest.fn(), guardar: jest.fn(), eliminar: jest.fn(), eliminarPrefijo: jest.fn() };

  const usuario = (extra: Record<string, unknown> = {}) =>
    ({ id: 'u1', email: 'otro.admin@hidrofluid.com', rol: Rol.ADMIN, activo: true, ...extra }) as any;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
        { provide: CacheService, useValue: cache },
      ],
    }).compile();
    service = module.get(UsersService);
    prisma = module.get(PrismaService);
    prisma.user.update.mockImplementation((({ data }: any) => Promise.resolve({ id: 'u1', ...data })) as any);
  });

  describe('último administrador', () => {
    it('no se puede desactivar al último admin activo con PATCH activo:false (antes se saltaba la regla)', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(0); // no queda otro admin activo
      await expect(service.actualizar('u1', { activo: false })).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('no se puede quitar el rol de ADMIN al último admin activo', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(0);
      await expect(service.actualizar('u1', { rol: Rol.GERENTE })).rejects.toThrow(BadRequestException);
    });

    it('si queda otro admin activo, sí se puede desactivar a este', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(1);
      await expect(service.actualizar('u1', { activo: false })).resolves.toMatchObject({ activo: false });
    });

    it('editar el nombre de un admin no dispara la comprobación del último admin', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      await service.actualizar('u1', { nombre: 'Nuevo nombre' });
      expect(prisma.user.count).not.toHaveBeenCalled();
    });

    it('desactivar() sigue bloqueando al último admin', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(0);
      await expect(service.desactivar('u1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('cuenta de administrador principal', () => {
    const principal = usuario({ email: 'admin@hidrofluid.com' });

    it('no se puede desactivar', async () => {
      prisma.user.findUnique.mockResolvedValue(principal);
      await expect(service.desactivar('u1')).rejects.toThrow(ForbiddenException);
      await expect(service.actualizar('u1', { activo: false })).rejects.toThrow(ForbiddenException);
    });

    it('no se le puede cambiar el email ni el rol', async () => {
      prisma.user.findUnique.mockResolvedValue(principal);
      await expect(service.actualizar('u1', { email: 'otro@hidrofluid.com' })).rejects.toThrow(ForbiddenException);
      await expect(service.actualizar('u1', { rol: Rol.TECNICO })).rejects.toThrow(ForbiddenException);
    });
  });

  it('al cambiar usuarios se borra toda la caché de usuarios por prefijo, sin listar claves a mano', async () => {
    prisma.user.findUnique.mockResolvedValue(usuario({ rol: Rol.TECNICO }));
    await service.actualizar('u1', { nombre: 'X' });
    expect(cache.eliminarPrefijo).toHaveBeenCalledWith('users:');
  });
});
