import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { MetaPublicacionService } from '@/modules/meta/meta-publicacion.service';
import { RedisCacheService } from '@/modules/cache/redis-cache.service';
import { MarketingService } from './marketing.service';

describe('MarketingService — validación y normalización de contenido', () => {
  let service: MarketingService;
  let prisma: DeepMockProxy<PrismaClient>;
  let metaPublicacion: { publicarContenido: jest.Mock };

  const cacheStub = { obtener: jest.fn().mockResolvedValue(null), guardar: jest.fn(), eliminar: jest.fn() };

  beforeEach(async () => {
    metaPublicacion = { publicarContenido: jest.fn() };
    cacheStub.obtener.mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarketingService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
        { provide: CloudinaryService, useValue: { subirMedia: jest.fn() } },
        { provide: MetaPublicacionService, useValue: metaPublicacion },
        { provide: RedisCacheService, useValue: cacheStub },
      ],
    }).compile();

    service = module.get(MarketingService);
    prisma = module.get(PrismaService);
  });

  describe('validación del texto comercial', () => {
    it('rechaza un texto de menos de 20 caracteres', async () => {
      await expect(
        service.crearManual({
          titulo: 'Promo',
          texto: 'Muy corto',
          hashtags: ['#Hidrofluid'],
          plataforma: ['INSTAGRAM'],
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('acepta exactamente 20 caracteres (límite inclusivo)', async () => {
      prisma.contenidoMarketing.create.mockResolvedValue({ id: '1' } as any);
      await expect(
        service.crearManual({
          titulo: 'Promo',
          texto: '12345678901234567890', // exactamente 20
          hashtags: ['#Hidrofluid'],
          plataforma: ['INSTAGRAM'],
        } as any),
      ).resolves.toBeDefined();
    });
  });

  describe('validación de hashtags', () => {
    it('rechaza si no hay ningún hashtag', async () => {
      await expect(
        service.crearManual({
          titulo: 'Promo',
          texto: 'Texto suficientemente largo para pasar la otra validación.',
          hashtags: [],
          plataforma: ['INSTAGRAM'],
        } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('rechaza si hay más de 25 hashtags', async () => {
      const hashtags = Array.from({ length: 26 }, (_, i) => `#Tag${i}`);
      await expect(
        service.crearManual({
          titulo: 'Promo',
          texto: 'Texto suficientemente largo para pasar la otra validación.',
          hashtags,
          plataforma: ['INSTAGRAM'],
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('normalización de hashtags', () => {
    it('agrega "#" a los hashtags que no lo traen, elimina duplicados y recorta a 25', async () => {
      (prisma.contenidoMarketing.create as jest.Mock).mockImplementation(({ data }: any) => Promise.resolve(data));

      const resultado = await service.crearManual({
        titulo: 'Promo',
        texto: 'Texto suficientemente largo para pasar la otra validación.',
        hashtags: ['Hidrofluid', '#Hidrofluid', ' Servicio ', '#servicio2', 'Hidrofluid'],
        plataforma: ['INSTAGRAM'],
      } as any);

      expect(resultado.hashtags).toEqual(['#Hidrofluid', '#Servicio', '#servicio2']);
    });
  });

  describe('publicación en Meta — aprobar() publica automáticamente en un solo paso', () => {
    const contenidoBorrador = {
      id: 'cont-1',
      estado: 'BORRADOR',
      titulo: 'Mantenimiento de hidrolavadora',
      texto: 'Reparamos la hidrolavadora Karcher del cliente en tiempo récord.',
      hashtags: ['#Hidrofluid', '#ServicioTecnico'],
      imagenUrl: 'https://res.cloudinary.com/demo/image/upload/foto-real.jpg',
      plataforma: ['FACEBOOK', 'INSTAGRAM'],
    };

    it('al aprobar, llama a Meta con un caption que conserva la descripción real y todos los hashtags reales (no un texto genérico)', async () => {
      (prisma.contenidoMarketing.findUnique as jest.Mock).mockResolvedValue(contenidoBorrador);
      (prisma.contenidoMarketing.update as jest.Mock).mockResolvedValue({ ...contenidoBorrador, estado: 'APROBADO' });
      metaPublicacion.publicarContenido.mockResolvedValue([
        { plataforma: 'FACEBOOK', estado: 'CONECTADO', postUrl: 'https://facebook.com/x' },
        { plataforma: 'INSTAGRAM', estado: 'CONECTADO', postUrl: 'https://instagram.com/p/x' },
      ]);

      await service.aprobar(contenidoBorrador.id);

      expect(metaPublicacion.publicarContenido).toHaveBeenCalledTimes(1);
      const llamada = metaPublicacion.publicarContenido.mock.calls[0][0];
      expect(llamada.id).toBe(contenidoBorrador.id);
      expect(llamada.imagenUrl).toBe(contenidoBorrador.imagenUrl);
      expect(llamada.plataforma).toEqual(contenidoBorrador.plataforma);
      // El caption real enviado a Meta debe contener la descripción real...
      expect(llamada.caption).toContain(contenidoBorrador.texto);
      // ...y cada uno de los hashtags reales, no un caption genérico tipo "Imagen subida".
      for (const tag of contenidoBorrador.hashtags) {
        expect(llamada.caption).toContain(tag);
      }
    });

    it('si la publicación en Meta tiene éxito, el contenido pasa a PUBLICADO en el mismo aprobar()', async () => {
      (prisma.contenidoMarketing.findUnique as jest.Mock).mockResolvedValue(contenidoBorrador);
      (prisma.contenidoMarketing.update as jest.Mock).mockResolvedValue({});
      metaPublicacion.publicarContenido.mockResolvedValue([
        { plataforma: 'FACEBOOK', estado: 'CONECTADO', postUrl: 'https://facebook.com/x' },
      ]);

      await service.aprobar(contenidoBorrador.id);

      // Dos updates: BORRADOR->APROBADO, y luego APROBADO->PUBLICADO dentro del mismo aprobar().
      const llamadasUpdate = (prisma.contenidoMarketing.update as jest.Mock).mock.calls;
      expect(llamadasUpdate[0][0].data.estado).toBe('APROBADO');
      expect(llamadasUpdate[1][0].data.estado).toBe('PUBLICADO');
    });

    it('si Meta no tiene credenciales configuradas (o falla), el contenido se queda en APROBADO en vez de fallar la aprobación', async () => {
      (prisma.contenidoMarketing.findUnique as jest.Mock).mockResolvedValue(contenidoBorrador);
      (prisma.contenidoMarketing.update as jest.Mock).mockResolvedValue({});
      metaPublicacion.publicarContenido.mockRejectedValue(
        new BadRequestException('Configura las credenciales de Meta en Agentes antes de publicar'),
      );

      await expect(service.aprobar(contenidoBorrador.id)).resolves.toBeDefined();

      // Solo el update BORRADOR->APROBADO debió ejecutarse — nunca se llega a PUBLICADO.
      const llamadasUpdate = (prisma.contenidoMarketing.update as jest.Mock).mock.calls;
      expect(llamadasUpdate).toHaveLength(1);
      expect(llamadasUpdate[0][0].data.estado).toBe('APROBADO');
    });

    it('publicar() (reintento manual) también envía la descripción y hashtags reales, y lanza error claro si Meta falla', async () => {
      const aprobado = { ...contenidoBorrador, estado: 'APROBADO' };
      (prisma.contenidoMarketing.findUnique as jest.Mock).mockResolvedValue(aprobado);
      metaPublicacion.publicarContenido.mockResolvedValue([
        { plataforma: 'FACEBOOK', estado: 'ERROR', ultimoError: 'Token de acceso expirado o inválido.' },
        { plataforma: 'INSTAGRAM', estado: 'ERROR', ultimoError: 'Token de acceso expirado o inválido.' },
      ]);

      await expect(service.publicar(aprobado.id)).rejects.toThrow(BadRequestException);

      const llamada = metaPublicacion.publicarContenido.mock.calls[0][0];
      expect(llamada.caption).toContain(contenidoBorrador.texto);
      expect(llamada.caption).toContain(contenidoBorrador.hashtags[0]);
    });
  });
});
