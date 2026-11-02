import { EtapaComercial, OrigenContacto, TipoCliente } from '@prisma/client';
import { PublicoService } from './publico.service';
import type { SolicitudWebDto } from './dto/solicitud-web.dto';

const dto: SolicitudWebDto = {
  nombre: 'Ana Torres',
  empresa: 'Lavadero El Sol SAC',
  telefono: '987 654 321',
  correo: 'Ana@Sol.pe',
  tipo: 'Mantenimiento o reparación',
  mensaje: 'Necesito mantenimiento de 2 hidrolavadoras',
};

describe('PublicoService', () => {
  let prisma: { cliente: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock } };
  let tiempoReal: { publicar: jest.Mock };
  let servicio: PublicoService;

  beforeEach(() => {
    prisma = { cliente: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn(), update: jest.fn() } };
    tiempoReal = { publicar: jest.fn() };
    servicio = new PublicoService(prisma as never, tiempoReal as never);
  });

  it('crea un lead con origen WEB y datos de empresa', async () => {
    await expect(servicio.registrarSolicitud(dto)).resolves.toEqual({ recibido: true });
    const { data } = prisma.cliente.create.mock.calls[0][0];
    expect(data).toMatchObject({
      tipoCliente: TipoCliente.EMPRESA,
      nombre: 'Lavadero El Sol SAC',
      contactoPrincipal: 'Ana Torres',
      telefono: '987654321',
      email: 'ana@sol.pe',
      origen: OrigenContacto.WEB,
      etapa: EtapaComercial.LEAD,
    });
    expect(data.notas).toContain('Mantenimiento o reparación');
    expect(tiempoReal.publicar).toHaveBeenCalledWith(['clientes', 'dashboard']);
  });

  it('sin empresa lo registra como persona natural', async () => {
    await servicio.registrarSolicitud({ ...dto, empresa: undefined, correo: undefined });
    const { data } = prisma.cliente.create.mock.calls[0][0];
    expect(data).toMatchObject({ tipoCliente: TipoCliente.PERSONA_NATURAL, nombre: 'Ana Torres', contactoPrincipal: null, email: null });
  });

  it('si el contacto ya existe agrega la solicitud a sus notas y no lo duplica', async () => {
    prisma.cliente.findFirst.mockResolvedValue({ id: 'c1', notas: 'Nota previa' });
    await servicio.registrarSolicitud(dto);
    expect(prisma.cliente.create).not.toHaveBeenCalled();
    const { where, data } = prisma.cliente.update.mock.calls[0][0];
    expect(where).toEqual({ id: 'c1' });
    expect(data.notas).toMatch(/^Nota previa\nSolicitud web/);
  });

  it('el campo trampa lleno (robot) responde igual pero no guarda nada', async () => {
    await expect(servicio.registrarSolicitud({ ...dto, sitio: 'http://spam.example' })).resolves.toEqual({ recibido: true });
    expect(prisma.cliente.findFirst).not.toHaveBeenCalled();
    expect(prisma.cliente.create).not.toHaveBeenCalled();
    expect(tiempoReal.publicar).not.toHaveBeenCalled();
  });
});
