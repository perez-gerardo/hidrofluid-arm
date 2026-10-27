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

  // El administrador principal es la cuenta ADMIN más antigua: aquí es 'p1' y quien actúa en casi todas las pruebas
  const PRINCIPAL = 'p1';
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
    prisma.user.findFirst.mockResolvedValue({ id: PRINCIPAL } as any); // la cuenta ADMIN más antigua
  });

  describe('último administrador', () => {
    it('no se puede desactivar al último admin activo con PATCH activo:false (antes se saltaba la regla)', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(0); // no queda otro admin activo
      await expect(service.actualizar('u1', { activo: false }, PRINCIPAL)).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('no se puede quitar el rol de ADMIN al último admin activo', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(0);
      await expect(service.actualizar('u1', { rol: Rol.GERENTE }, PRINCIPAL)).rejects.toThrow(BadRequestException);
    });

    it('si queda otro admin activo, sí se puede desactivar a este', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(1);
      await expect(service.actualizar('u1', { activo: false }, PRINCIPAL)).resolves.toMatchObject({ activo: false });
    });

    it('editar el nombre de un admin no dispara la comprobación del último admin', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      await service.actualizar('u1', { nombre: 'Nuevo nombre' }, PRINCIPAL);
      expect(prisma.user.count).not.toHaveBeenCalled();
    });

    it('desactivar() sigue bloqueando al último admin', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario());
      prisma.user.count.mockResolvedValue(0);
      await expect(service.desactivar('u1', PRINCIPAL)).rejects.toThrow(BadRequestException);
    });
  });

  describe('solo el administrador principal gestiona usuarios', () => {
    const otroAdmin = 'a2'; // ADMIN, pero no es el principal

    it('otro administrador no puede crear, editar, cambiar contraseña, desactivar ni reactivar', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario({ rol: Rol.TECNICO }));
      const dto = { email: 'x@x.com', password: 'Abcdefg1', nombre: 'Ana', apellido: 'Paz' };
      await expect(service.crear(dto, otroAdmin)).rejects.toThrow(ForbiddenException);
      await expect(service.actualizar('u1', { nombre: 'X' }, otroAdmin)).rejects.toThrow(ForbiddenException);
      await expect(service.cambiarPassword('u1', 'Abcdefg1', otroAdmin)).rejects.toThrow(ForbiddenException);
      await expect(service.desactivar('u1', otroAdmin)).rejects.toThrow(ForbiddenException);
      await expect(service.reactivar('u1', otroAdmin)).rejects.toThrow(ForbiddenException);
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('si no existe ningún administrador, nadie puede gestionar usuarios', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      await expect(service.actualizar('u1', { nombre: 'X' }, PRINCIPAL)).rejects.toThrow(ForbiddenException);
    });

    it('el principal edita a otro usuario, incluido su rol', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario({ rol: Rol.TECNICO }));
      await expect(service.actualizar('u1', { nombre: 'Luis', rol: Rol.GERENTE }, PRINCIPAL)).resolves.toMatchObject({ nombre: 'Luis', rol: Rol.GERENTE });
    });

    it('el principal edita su propio perfil: nombre, apellido, teléfono y email', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(usuario({ id: PRINCIPAL, email: 'admin@hidrofluid.com' })); // buscarPorId
      prisma.user.findFirst.mockResolvedValueOnce({ id: PRINCIPAL } as any); // exigirPrincipal
      prisma.user.findFirst.mockResolvedValueOnce(null); // el email nuevo no está en uso
      const r = await service.actualizar(PRINCIPAL, { nombre: 'David', apellido: 'Pérez', telefono: '946897942', email: 'david@hidrofluid.com' }, PRINCIPAL);
      expect(r).toMatchObject({ nombre: 'David', email: 'david@hidrofluid.com' });
    });

    it('el principal no puede cambiarse el rol ni desactivarse a sí mismo', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario({ id: PRINCIPAL }));
      await expect(service.actualizar(PRINCIPAL, { rol: Rol.TECNICO }, PRINCIPAL)).rejects.toThrow(ForbiddenException);
      await expect(service.actualizar(PRINCIPAL, { activo: false }, PRINCIPAL)).rejects.toThrow(ForbiddenException);
      await expect(service.desactivar(PRINCIPAL, PRINCIPAL)).rejects.toThrow(ForbiddenException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('el principal sí puede cambiar su propia contraseña', async () => {
      prisma.user.findUnique.mockResolvedValue(usuario({ id: PRINCIPAL }));
      await expect(service.cambiarPassword(PRINCIPAL, 'Abcdefg1', PRINCIPAL)).resolves.toMatchObject({ mensaje: expect.any(String) });
      expect(prisma.user.update).toHaveBeenCalled();
    });

    it('el listado marca cuál es la cuenta principal', async () => {
      cache.obtener.mockResolvedValue(null);
      prisma.user.findMany.mockResolvedValue([usuario({ id: PRINCIPAL }), usuario({ id: 'u2', rol: Rol.TECNICO })]);
      const lista = await service.listar();
      expect(lista.map((u) => [u.id, u.esPrincipal])).toEqual([[PRINCIPAL, true], ['u2', false]]);
    });
  });

  it('al cambiar usuarios se borra toda la caché de usuarios por prefijo, sin listar claves a mano', async () => {
    prisma.user.findUnique.mockResolvedValue(usuario({ rol: Rol.TECNICO }));
    await service.actualizar('u1', { nombre: 'X' }, PRINCIPAL);
    expect(cache.eliminarPrefijo).toHaveBeenCalledWith('users:');
  });
});
