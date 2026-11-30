import { Prisma } from '@prisma/client';
import { ActividadesService } from './actividades.service';

const usuario = { id: 'u1', email: 'g@h.pe', nombre: 'Gerente', apellido: 'Uno', rol: 'GERENTE', activo: true } as never;

describe('ActividadesService — visitas técnicas con ubicación', () => {
  let prisma: {
    actividad: { create: jest.Mock; findMany: jest.Mock; update: jest.Mock; findUnique: jest.Mock };
    cliente: { findUnique: jest.Mock; updateMany: jest.Mock };
  };
  let osm: { geocodificar: jest.Mock };
  let servicio: ActividadesService;

  beforeEach(() => {
    prisma = {
      actividad: { create: jest.fn().mockResolvedValue({ id: 'a1' }), findMany: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
      cliente: { findUnique: jest.fn(), updateMany: jest.fn() },
    };
    osm = { geocodificar: jest.fn() };
    servicio = new ActividadesService(prisma as never, osm as never);
  });

  it('una visita sin dirección toma la del cliente', async () => {
    prisma.cliente.findUnique.mockResolvedValue({ direccion: 'Av. Los Frutales 120', distrito: 'Ate' });
    await servicio.crear({ tipo: 'VISITA', titulo: 'Revisión de prensa', clienteId: 'c1', inicio: '2026-12-01T15:00:00.000Z' } as never, usuario);
    expect(prisma.actividad.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ direccion: 'Av. Los Frutales 120, Ate' }) }));
  });

  it('una llamada no recibe dirección', async () => {
    await servicio.crear({ tipo: 'LLAMADA', titulo: 'Seguimiento', clienteId: 'c1', inicio: '2026-12-01T15:00:00.000Z' } as never, usuario);
    expect(prisma.cliente.findUnique).not.toHaveBeenCalled();
    expect(prisma.actividad.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ direccion: null }) }));
  });

  it('en el mapa ubica la dirección con OpenStreetMap y guarda las coordenadas', async () => {
    const ahora = new Date('2026-11-29T12:00:00.000Z');
    prisma.actividad.findMany.mockResolvedValue([
      {
        id: 'v1', titulo: 'Visita', estado: 'PENDIENTE', inicio: new Date('2026-11-30T15:00:00.000Z'), notas: null,
        direccion: 'Av. Colectora 1, Santa Anita', lat: null, lng: null,
        cliente: { id: 'c1', nombre: 'Taller Uno', distrito: 'Santa Anita', lat: null, lng: null },
        responsable: { nombre: 'Carlos', apellido: 'Quispe' },
      },
    ]);
    osm.geocodificar.mockResolvedValue({ lat: -12.04, lng: -76.97 });
    const [v] = await servicio.mapaVisitas(30, ahora);
    expect(osm.geocodificar).toHaveBeenCalledWith('Av. Colectora 1, Santa Anita, Lima, Perú');
    expect(prisma.actividad.update).toHaveBeenCalledWith({ where: { id: 'v1' }, data: { lat: -12.04, lng: -76.97 } });
    expect(v).toMatchObject({ lat: -12.04, lng: -76.97, pasada: false, responsable: 'Carlos Quispe', cliente: { nombre: 'Taller Uno' } });
  });

  it('si OpenStreetMap no encuentra la dirección ni el distrito, fija la ubicación del cliente', async () => {
    prisma.actividad.findMany.mockResolvedValue([
      {
        id: 'v2', titulo: 'Visita', estado: 'HECHA', inicio: new Date('2026-11-20T15:00:00.000Z'), notas: null,
        direccion: 'Calle inventada 999', lat: null, lng: null,
        cliente: { id: 'c2', nombre: 'Industria Dos', distrito: 'Ate', lat: new Prisma.Decimal(-12.05), lng: new Prisma.Decimal(-76.93) },
        responsable: { nombre: 'Ana', apellido: 'Ruiz' },
      },
    ]);
    osm.geocodificar.mockRejectedValue(new Error('sin resultados'));
    const [v] = await servicio.mapaVisitas(30, new Date('2026-11-29T12:00:00.000Z'));
    // Se probó la dirección y el distrito del cliente antes de rendirse
    expect(osm.geocodificar).toHaveBeenCalledTimes(2);
    expect(osm.geocodificar).toHaveBeenLastCalledWith('Ate, Lima, Perú');
    expect(prisma.actividad.update).toHaveBeenCalledWith({ where: { id: 'v2' }, data: { lat: -12.05, lng: -76.93 } });
    expect(v).toMatchObject({ lat: -12.05, lng: -76.93, pasada: true });
  });

  it('una visita antigua sin dirección se ubica con la dirección del cliente', async () => {
    prisma.actividad.findMany.mockResolvedValue([
      {
        id: 'v3', titulo: 'Visita', estado: 'PENDIENTE', inicio: new Date('2026-12-03T15:00:00.000Z'), notas: null,
        direccion: null, lat: null, lng: null,
        cliente: { id: 'c3', nombre: 'Taller Tres', direccion: 'Av. Ferrocarril 400', distrito: 'Santa Anita', lat: null, lng: null },
        responsable: { nombre: 'Carlos', apellido: 'Quispe' },
      },
    ]);
    osm.geocodificar.mockResolvedValue({ lat: -12.045, lng: -76.97 });
    const [v] = await servicio.mapaVisitas(30, new Date('2026-11-29T12:00:00.000Z'));
    expect(osm.geocodificar).toHaveBeenCalledWith('Av. Ferrocarril 400, Santa Anita, Lima, Perú');
    expect(v).toMatchObject({ direccion: 'Av. Ferrocarril 400, Santa Anita', lat: -12.045, lng: -76.97 });
  });

  it('no hace más de 8 búsquedas por carga: el resto se ubica en las siguientes', async () => {
    prisma.actividad.findMany.mockResolvedValue(
      Array.from({ length: 12 }, (_, i) => ({
        id: `v${i}`, titulo: 'Visita', estado: 'PENDIENTE', inicio: new Date('2026-12-02T15:00:00.000Z'), notas: null,
        direccion: `Jr. Prueba ${i}, Ate`, lat: null, lng: null,
        cliente: null,
        responsable: { nombre: 'Carlos', apellido: 'Quispe' },
      })),
    );
    osm.geocodificar.mockResolvedValue({ lat: -12.03, lng: -76.92 });
    const visitas = await servicio.mapaVisitas(30, new Date('2026-11-29T12:00:00.000Z'));
    expect(osm.geocodificar).toHaveBeenCalledTimes(8);
    expect(visitas.filter((v) => v.lat !== null)).toHaveLength(8);
    expect(visitas[11]).toMatchObject({ lat: null, lng: null, cliente: null });
  });
});
