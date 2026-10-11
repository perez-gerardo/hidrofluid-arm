import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { EstadoCotizacion, PrismaClient } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CotizacionPdfService } from './pdf/cotizacion-pdf.service';
import { CotizacionesService } from './cotizaciones.service';

describe('CotizacionesService — lógica de negocio pura (sin DB real)', () => {
  let service: CotizacionesService;
  let prisma: DeepMockProxy<PrismaClient>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CotizacionesService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
        { provide: CotizacionPdfService, useValue: { generar: jest.fn() } },
      ],
    }).compile();

    service = module.get(CotizacionesService);
    prisma = module.get(PrismaService);
  });

  function mockTransaccion(clienteId = 'cliente-1', ruc: string | null = null, opciones: { activo?: boolean; maximo?: number } = {}) {
    prisma.$transaction.mockImplementation(async (cb: any) =>
      cb({
        $executeRaw: jest.fn().mockResolvedValue(undefined), // lock de la numeración — no-op en el mock
        $queryRaw: jest.fn().mockResolvedValue([{ maximo: opciones.maximo ?? 0 }]), // mayor correlativo usado
        cliente: { findUnique: jest.fn().mockResolvedValue({ id: clienteId, ruc, activo: opciones.activo ?? true }) },
        cotizacion: {
          create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'cot-1', ...data })),
        },
      }),
    );
  }

  const diasDesdeHoy = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d;
  };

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

    it('no repite número cuando se borró una cotización intermedia: usa el mayor usado, no la cantidad de filas', async () => {
      mockTransaccion('cliente-1', null, { maximo: 8 }); // quedan 7 filas (se borró la 004) pero el mayor es el 008
      const res = await service.crear({
        clienteId: 'cliente-1',
        descripcion: 'x',
        items: [{ concepto: 'A', cantidad: 1, precioUnit: 1 }],
        validaHasta: new Date().toISOString(),
      } as any);
      expect(res.numero).toBe(`COT-${new Date().getFullYear()}-009`);
    });
  });

  describe('validaciones al crear', () => {
    const base = { clienteId: 'cliente-1', descripcion: 'x', items: [{ concepto: 'A', cantidad: 1, precioUnit: 100 }] };

    it('no se puede cotizar a un cliente desactivado', async () => {
      mockTransaccion('cliente-1', null, { activo: false });
      await expect(service.crear({ ...base, validaHasta: new Date().toISOString() } as any)).rejects.toThrow(/desactivado/);
    });

    it('la vigencia no puede estar en el pasado', async () => {
      mockTransaccion();
      await expect(service.crear({ ...base, validaHasta: diasDesdeHoy(-2).toISOString() } as any)).rejects.toThrow(/anterior a hoy/);
    });

    it('la vigencia de hoy es válida', async () => {
      mockTransaccion();
      await expect(service.crear({ ...base, validaHasta: new Date().toISOString() } as any)).resolves.toBeDefined();
    });
  });

  describe('edición de un borrador: los montos siempre quedan consistentes', () => {
    const borrador = (extra: Record<string, unknown> = {}) => ({
      id: 'cot-1',
      estado: EstadoCotizacion.BORRADOR,
      clienteId: 'cliente-1',
      metodoPago: 'tarjeta',
      tipoComprobante: 'FACTURA',
      items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 100, subtotal: 100 }],
      ...extra,
    });

    beforeEach(() => {
      prisma.cotizacion.update.mockImplementation((({ data }: any) => Promise.resolve({ id: 'cot-1', ...data })) as any);
    });

    it('al editar solo los ítems de una cotización con tarjeta se conserva el IGV (antes se perdía)', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(borrador() as any);
      const res: any = await service.actualizar('cot-1', { items: [{ concepto: 'Nuevo', cantidad: 3, precioUnit: 50 }] } as any);
      expect(res.subtotal).toBe(150);
      expect(res.igv).toBe(27);
      expect(res.total).toBe(177);
    });

    it('al pasar de efectivo a tarjeta sin tocar los ítems se agrega el IGV', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(borrador({ metodoPago: 'efectivo' }) as any);
      const res: any = await service.actualizar('cot-1', { metodoPago: 'tarjeta' } as any);
      expect(res.subtotal).toBe(100);
      expect(res.igv).toBe(18);
      expect(res.total).toBe(118);
    });

    it('al pasar de tarjeta a yape se quita el IGV', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(borrador() as any);
      const res: any = await service.actualizar('cot-1', { metodoPago: 'yape' } as any);
      expect(res.igv).toBe(0);
      expect(res.total).toBe(100);
    });

    it('editar la descripción no toca los montos', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(borrador() as any);
      const res: any = await service.actualizar('cot-1', { descripcion: 'Otro texto' } as any);
      expect(res.descripcion).toBe('Otro texto');
      expect(res.total).toBeUndefined();
    });

    it('cambiar a un cliente sin RUC no deja una FACTURA', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(borrador() as any);
      prisma.cliente.findUnique.mockResolvedValue({ id: 'cliente-2', ruc: null, activo: true } as any);
      await expect(service.actualizar('cot-1', { clienteId: 'cliente-2' } as any)).rejects.toThrow(/RUC/);
    });

    it('la fecha de vencimiento llega a la base como Date, no como texto', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(borrador() as any);
      const res: any = await service.actualizar('cot-1', { validaHasta: diasDesdeHoy(10).toISOString() } as any);
      expect(res.validaHasta).toBeInstanceOf(Date);
    });
  });

  describe('vencimiento y renovación', () => {
    const enviada = (validaHasta: Date, estado: EstadoCotizacion = EstadoCotizacion.ENVIADA) =>
      ({ id: 'cot-1', estado, validaHasta, clienteId: 'c1' }) as any;

    it('al listar, las ENVIADAS con vigencia pasada se marcan VENCIDAS', async () => {
      prisma.cotizacion.updateMany.mockResolvedValue({ count: 2 } as any);
      prisma.cotizacion.findMany.mockResolvedValue([]);
      await service.listar();
      const { where, data } = (prisma.cotizacion.updateMany.mock.calls[0][0] as any);
      expect(where.estado).toBe(EstadoCotizacion.ENVIADA);
      expect(where.validaHasta.lt).toBeInstanceOf(Date);
      expect(data.estado).toBe(EstadoCotizacion.VENCIDA);
    });

    it('no se puede aprobar una cotización vencida y queda marcada como VENCIDA', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(enviada(diasDesdeHoy(-3)));
      prisma.cotizacion.update.mockResolvedValue({} as any);
      await expect(service.aprobar('cot-1')).rejects.toThrow(/venció/);
      expect(prisma.cotizacion.update).toHaveBeenCalledWith({ where: { id: 'cot-1' }, data: { estado: EstadoCotizacion.VENCIDA } });
    });

    it('una cotización ya VENCIDA tampoco se aprueba', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(enviada(diasDesdeHoy(-3), EstadoCotizacion.VENCIDA));
      await expect(service.aprobar('cot-1')).rejects.toThrow(/Renueva/);
    });

    it('una cotización con vigencia hasta hoy todavía se puede aprobar', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(enviada(new Date()));
      prisma.cotizacion.update.mockResolvedValue({ estado: EstadoCotizacion.APROBADA } as any);
      await expect(service.aprobar('cot-1')).resolves.toBeDefined();
    });

    it('renovar una VENCIDA la devuelve a ENVIADA con vigencia nueva de 15 días', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(enviada(diasDesdeHoy(-5), EstadoCotizacion.VENCIDA));
      prisma.cotizacion.update.mockResolvedValue({} as any);
      await service.renovar('cot-1');
      const { data } = (prisma.cotizacion.update.mock.calls[0][0] as any);
      expect(data.estado).toBe(EstadoCotizacion.ENVIADA);
      const dias = Math.round((data.validaHasta.getTime() - Date.now()) / 86_400_000);
      expect(dias).toBeGreaterThanOrEqual(14);
      expect(dias).toBeLessThanOrEqual(15);
    });

    it('solo se renueva lo que está VENCIDA', async () => {
      prisma.cotizacion.findUnique.mockResolvedValue(enviada(diasDesdeHoy(5)));
      await expect(service.renovar('cot-1')).rejects.toThrow(BadRequestException);
    });
  });

  describe('eliminar', () => {
    const conEstado = (estado: EstadoCotizacion) => prisma.cotizacion.findUnique.mockResolvedValue({ id: 'cot-1', estado } as any);

    it.each([EstadoCotizacion.BORRADOR, EstadoCotizacion.RECHAZADA, EstadoCotizacion.VENCIDA])('se puede eliminar en estado %s', async (estado) => {
      conEstado(estado);
      prisma.cotizacion.delete.mockResolvedValue({} as any);
      await expect(service.eliminar('cot-1')).resolves.toEqual({ eliminado: true });
    });

    it.each([EstadoCotizacion.ENVIADA, EstadoCotizacion.APROBADA, EstadoCotizacion.CONVERTIDA_OT])('NO se puede eliminar en estado %s', async (estado) => {
      conEstado(estado);
      await expect(service.eliminar('cot-1')).rejects.toThrow(BadRequestException);
      expect(prisma.cotizacion.delete).not.toHaveBeenCalled();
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
