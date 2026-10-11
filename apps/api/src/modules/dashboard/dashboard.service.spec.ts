import { Test, TestingModule } from '@nestjs/testing';
import { DeepMockProxy, mockDeep } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { DashboardService } from './dashboard.service';

describe('DashboardService — cálculo de KPIs (sin DB real)', () => {
  let service: DashboardService;
  let prisma: DeepMockProxy<PrismaClient>;
  let cache: { obtener: jest.Mock; guardar: jest.Mock };

  beforeEach(async () => {
    cache = { obtener: jest.fn().mockResolvedValue(null), guardar: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: PrismaService, useValue: mockDeep<PrismaClient>() },
        { provide: CacheService, useValue: cache },
      ],
    }).compile();

    service = module.get(DashboardService);
    prisma = module.get(PrismaService);
  });

  function mockConsultasVacias() {
    prisma.ordenTrabajo.count.mockResolvedValue(0);
    prisma.ordenTrabajo.findMany.mockResolvedValue([]);
    prisma.cliente.count.mockResolvedValue(0);
    prisma.cotizacion.findMany.mockResolvedValue([]);
  }

  it('con cero datos devuelve KPIs en cero, no lanza error de división', async () => {
    mockConsultasVacias();
    const kpis = await service.obtenerKpis(7);
    expect(kpis.ordenesDelDia).toBe(0);
    expect(kpis.diasPromedioCierre).toBe(0);
    expect(kpis.margenMes).toBe(0);
  });

  it('margenMes = total cotizado de OTs completadas − costoEjecutado', async () => {
    prisma.ordenTrabajo.count.mockResolvedValue(0);
    prisma.ordenTrabajo.findMany.mockImplementation((args: any) => {
      // primera llamada: completadasMes (incluye cotizacion.total); segunda: ordenesRango (solo createdAt)
      if (args?.select?.cotizacion) {
        return Promise.resolve([
          { fechaInicio: new Date(), fechaFin: new Date(), costoEjecutado: 200, cotizacion: { total: 500 } },
        ]) as any;
      }
      return Promise.resolve([]) as any;
    });
    prisma.cliente.count.mockResolvedValue(0);
    prisma.cotizacion.findMany.mockResolvedValue([]);

    const kpis = await service.obtenerKpis(7);
    expect(kpis.inversionMes).toBe(200);
    expect(kpis.margenMes).toBe(300); // 500 - 200
  });

  it('diasPromedioCierre calcula el promedio en días completos entre fechaInicio y fechaFin', async () => {
    prisma.ordenTrabajo.count.mockResolvedValue(0);
    const inicio = new Date('2026-06-01T00:00:00.000Z');
    const fin = new Date('2026-06-04T00:00:00.000Z'); // 3 días después
    prisma.ordenTrabajo.findMany.mockImplementation((args: any) => {
      if (args?.select?.cotizacion) {
        return Promise.resolve([
          { fechaInicio: inicio, fechaFin: fin, costoEjecutado: 0, cotizacion: { total: 0 } },
        ]) as any;
      }
      return Promise.resolve([]) as any;
    });
    prisma.cliente.count.mockResolvedValue(0);
    prisma.cotizacion.findMany.mockResolvedValue([]);

    const kpis = await service.obtenerKpis(7);
    expect(kpis.diasPromedioCierre).toBe(3);
  });

  it('devuelve series con exactamente "dias" elementos, sin importar cuántos registros reales haya', async () => {
    mockConsultasVacias();
    const kpis30 = await service.obtenerKpis(30);
    expect(kpis30.ingresosPorDia).toHaveLength(30);
    expect(kpis30.serviciosPorDia).toHaveLength(30);
  });

  it('solo suma cotizaciones en soles: los dólares no se mezclan en los montos del panel', async () => {
    mockConsultasVacias();
    await service.obtenerKpis(7);
    for (const [args] of prisma.cotizacion.findMany.mock.calls) {
      expect((args as any).where.moneda).toBe('PEN');
    }
    const completadas = prisma.ordenTrabajo.findMany.mock.calls.map(([a]) => a as any).find((a) => a.select?.cotizacion);
    expect(completadas.where.cotizacion).toEqual({ moneda: 'PEN' });
  });

  it('usa la caché en memoria cuando hay un valor guardado, sin tocar la base de datos', async () => {
    const cacheado = { ordenesDelDia: 99 } as any;
    cache.obtener.mockResolvedValue(cacheado);

    const kpis = await service.obtenerKpis(7);
    expect(kpis).toBe(cacheado);
    expect(prisma.ordenTrabajo.findMany).not.toHaveBeenCalled();
  });

  it('guarda el resultado en caché bajo una clave distinta por rango de días (7 vs 30 no se mezclan)', async () => {
    mockConsultasVacias();
    await service.obtenerKpis(7);
    await service.obtenerKpis(30);

    const claves = cache.guardar.mock.calls.map((llamada) => llamada[0]);
    expect(claves).toContain('dashboard:kpis:7');
    expect(claves).toContain('dashboard:kpis:30');
  });
});
