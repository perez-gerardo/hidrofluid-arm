import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { EstadoCotizacion, PrismaClient } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CotizacionDocxService } from './docx/cotizacion-docx.service';
import { CotizacionesService } from './cotizaciones.service';

describe('CotizacionesService — lógica de negocio pura (sin DB real)', () => {
  let service: CotizacionesService;
  let prisma: DeepMockProxy<PrismaClient>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CotizacionesService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
        { provide: CotizacionDocxService, useValue: { generarDocx: jest.fn(), generarPdf: jest.fn() } },
      ],
    }).compile();

    service = module.get(CotizacionesService);
    prisma = module.get(PrismaService);
  });

  function mockTransaccion(clienteId = 'cliente-1', ruc: string | null = null) {
    prisma.$transaction.mockImplementation(async (cb: any) =>
      cb({
        $executeRaw: jest.fn().mockResolvedValue(undefined), // advisory lock — no-op en el mock
        cliente: { findUnique: jest.fn().mockResolvedValue({ id: clienteId, ruc }) },
        cotizacion: {
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'cot-1', ...data })),
        },
      }),
    );
  }

  describe('comprobante de pago (factura / boleta)', () => {
    const base = { clienteId: 'cliente-1', descripcion: 'x', items: [{ concepto: 'A', cantidad: 1, precioUnit: 100 }], validaHasta: new Date().toISOString() };

    it('cliente con RUC → factura por defecto', async () => {
      mockTransaccion('cliente-1', '20556463680');
      const res = await service.crear(base as any);
      expect(res.tipoComprobante).toBe('FACTURA');
    });

    it('cliente sin RUC → boleta por defecto', async () => {
      mockTransaccion('cliente-1', null);
      const res = await service.crear(base as any);
      expect(res.tipoComprobante).toBe('BOLETA');
    });

    it('pedir factura para un cliente sin RUC devuelve 400', async () => {
      mockTransaccion('cliente-1', null);
      await expect(service.crear({ ...base, tipoComprobante: 'FACTURA' } as any)).rejects.toThrow(/RUC/);
    });
  });

  describe('cálculo de IGV (18% solo con tarjeta) y total', () => {
    it('un ítem simple: 1 x S/100 → subtotal 100, igv 18, total 118', async () => {
      mockTransaccion();
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 100 }],
        validaHasta: new Date().toISOString(),
        metodoPago: 'tarjeta',
      } as any);
      expect(res.subtotal).toBe(100);
      expect(res.igv).toBe(18);
      expect(res.total).toBe(118);
    });

    it('varios ítems: suma subtotales antes de aplicar IGV, no aplica IGV por ítem', async () => {
      mockTransaccion();
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [
          { concepto: 'A', cantidad: 2, precioUnit: 50 }, // 100
          { concepto: 'B', cantidad: 3, precioUnit: 10 }, // 30
        ],
        validaHasta: new Date().toISOString(),
        metodoPago: 'tarjeta',
      } as any);
      expect(res.subtotal).toBe(130);
      expect(res.igv).toBe(23.4);
      expect(res.total).toBe(153.4);
    });

    it('redondea el IGV a 2 decimales en vez de dejar errores de punto flotante', async () => {
      mockTransaccion();
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [{ concepto: 'A', cantidad: 3, precioUnit: 33.33 }], // subtotal 99.99
        validaHasta: new Date().toISOString(),
        metodoPago: 'tarjeta',
      } as any);
      expect(res.subtotal).toBe(99.99);
      expect(res.igv).toBe(18); // 99.99 * 0.18 = 17.9982 → redondeado a 18.00
      expect(Number.isInteger(Number(res.igv) * 100)).toBe(true); // sin residuo de punto flotante
    });

    it('sin pago con tarjeta no se cobra IGV (efectivo, yape, plin, transferencia)', async () => {
      mockTransaccion();
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 100 }],
        validaHasta: new Date().toISOString(),
        metodoPago: 'efectivo',
      } as any);
      expect(res.igv).toBe(0);
      expect(res.total).toBe(100);
    });

    it('el subtotal de cada ítem es cantidad × precioUnit, calculado por el servicio (no confía en el cliente)', async () => {
      mockTransaccion();
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [{ concepto: 'A', cantidad: 4, precioUnit: 25 }],
        validaHasta: new Date().toISOString(),
      } as any);
      expect((res as any).items[0].subtotal).toBe(100);
    });
  });

  describe('numeración correlativa', () => {
    it('genera el primer número del año como COT-YYYY-001', async () => {
      mockTransaccion();
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [{ concepto: 'A', cantidad: 1, precioUnit: 1 }],
        validaHasta: new Date().toISOString(),
      } as any);
      const año = new Date().getFullYear();
      expect(res.numero).toBe(`COT-${año}-001`);
    });
  });

  describe('reglas de transición de estado', () => {
    it('no permite aprobar una cotización que no está en ENVIADA', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue({
        id: 'cot-1',
        estado: EstadoCotizacion.BORRADOR,
      } as any);

      await expect(service.aprobar('cot-1')).rejects.toThrow(BadRequestException);
    });

    it('no permite editar ítems de una cotización fuera de BORRADOR', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue({
        id: 'cot-1',
        estado: EstadoCotizacion.ENVIADA,
      } as any);

      await expect(
        service.actualizar('cot-1', { descripcion: 'cambio no permitido' } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
