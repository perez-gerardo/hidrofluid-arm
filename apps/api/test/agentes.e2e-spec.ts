import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Agentes (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;
  const prisma = new PrismaClient();
  const http = () => request(app.getHttpServer());
  const sufijo = Math.floor(Math.random() * 1e9).toString();

  type Propuesta = { id: string; agente: string; titulo: string; clienteId: string | null };
  const pendientes = async (): Promise<Propuesta[]> => (await http().get('/api/v1/agentes/propuestas').set(authHeader(adminToken)).expect(200)).body.datos;
  const ejecutar = () => http().post('/api/v1/agentes/ejecutar').set(authHeader(adminToken)).expect(200);

  // La base de pruebas conserva datos entre corridas. Los agentes revisan solo unos pocos prospectos por pasada
  // (los de mayor puntaje), así que los prospectos que dejaban las corridas anteriores terminaban desplazando a los
  // de esta y las pruebas fallaban de forma intermitente. Esta suite borra los suyos al empezar y al terminar.
  const limpiarDatosDeEstaSuite = async () => {
    const propios = await prisma.cliente.findMany({
      where: { OR: [{ nombre: { startsWith: 'Prospecto Tanda' } }, { nombre: { startsWith: 'Lavadero Calificado' } }, { nombre: { startsWith: 'Lavadero Concurrente' } }] },
      select: { id: true },
    });
    const ids = propios.map((c) => c.id);
    await prisma.accionAgente.deleteMany({ where: { clienteId: { in: ids } } });
    await prisma.actividad.deleteMany({ where: { clienteId: { in: ids } } });
    await prisma.cliente.deleteMany({ where: { id: { in: ids } } });
  };

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
    await limpiarDatosDeEstaSuite();
  });

  afterAll(async () => {
    await limpiarDatosDeEstaSuite();
    await prisma.$disconnect();
    await app.close();
  });

  it('un técnico no accede a los agentes', async () => {
    await http().get('/api/v1/agentes/propuestas').set(authHeader(tecnicoToken)).expect(403);
    await http().post('/api/v1/agentes/ejecutar').set(authHeader(tecnicoToken)).expect(403);
  });

  describe('Agente de Calificación', () => {
    let prospectoId: string;

    it('propone llamar al prospecto calificado y no lo repite', async () => {
      const p = await prisma.cliente.create({
        data: { tipoCliente: 'EMPRESA', nombre: `Lavadero Calificado ${sufijo}`, telefono: '987123456', etapa: 'PROSPECTO', origen: 'GEO', puntaje: 65, rubro: 'lavadero de autos' },
      });
      prospectoId = p.id;
      await ejecutar();
      const propuesta = (await pendientes()).find((x) => x.clienteId === prospectoId);
      expect(propuesta).toMatchObject({ agente: 'calificacion' });
      expect(propuesta?.titulo).toContain('Lavadero Calificado');

      await ejecutar();
      expect((await pendientes()).filter((x) => x.clienteId === prospectoId)).toHaveLength(1);
    });

    it('al aprobar agenda la llamada y el prospecto pasa a lead; no se puede aprobar dos veces', async () => {
      const propuesta = (await pendientes()).find((x) => x.clienteId === prospectoId) as Propuesta;
      await http().post(`/api/v1/agentes/propuestas/${propuesta.id}/aprobar`).set(authHeader(adminToken)).expect(200);
      await http().post(`/api/v1/agentes/propuestas/${propuesta.id}/aprobar`).set(authHeader(adminToken)).expect(409);

      const actividad = await prisma.actividad.findFirst({ where: { clienteId: prospectoId } });
      expect(actividad).toMatchObject({ tipo: 'LLAMADA', estado: 'PENDIENTE' });
      const cliente = await prisma.cliente.findUniqueOrThrow({ where: { id: prospectoId } });
      expect(cliente.etapa).toBe('LEAD');
      expect((await pendientes()).some((x) => x.clienteId === prospectoId)).toBe(false);

      // Ya tiene actividad: no vuelve a proponerse
      await ejecutar();
      expect((await pendientes()).some((x) => x.clienteId === prospectoId)).toBe(false);
    });
  });

  describe('Agente de Seguimiento', () => {
    it('propone seguir una cotización enviada sin respuesta y se puede rechazar', async () => {
      const cliente = await http().post('/api/v1/clientes').set(authHeader(adminToken)).send({ tipoCliente: 'EMPRESA', nombre: `Cliente Seguimiento ${sufijo}`, telefono: '987222333' });
      const clienteId = cliente.body.datos.id as string;
      const cot = await http().post('/api/v1/cotizaciones').set(authHeader(adminToken)).send({
        clienteId,
        descripcion: 'Cotización sin respuesta',
        items: [{ concepto: 'Mantenimiento', cantidad: 1, precioUnit: 300 }],
        validaHasta: new Date(Date.now() + 20 * 86_400_000).toISOString(),
      });
      await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/enviar`).set(authHeader(adminToken)).expect(200);

      await ejecutar();
      // Recién enviada: todavía no corresponde hacer seguimiento
      expect((await pendientes()).some((x) => x.clienteId === clienteId)).toBe(false);

      await prisma.cotizacion.update({ where: { id: cot.body.datos.id }, data: { updatedAt: new Date(Date.now() - 5 * 86_400_000) } });
      await ejecutar();
      const propuesta = (await pendientes()).find((x) => x.clienteId === clienteId);
      expect(propuesta).toMatchObject({ agente: 'seguimiento' });

      await http().post(`/api/v1/agentes/propuestas/${propuesta?.id}/rechazar`).set(authHeader(adminToken)).expect(200);
      expect(await prisma.actividad.count({ where: { clienteId } })).toBe(0);

      // Rechazada hace poco: no insiste
      await ejecutar();
      expect((await pendientes()).some((x) => x.clienteId === clienteId)).toBe(false);
    });
  });

  describe('Agente de Meta Ads', () => {
    it('propone pausar la campaña que gasta sin traer leads y al aprobar la pausa', async () => {
      const campana = await prisma.campana.create({
        data: { externalId: `LOCAL-e2e-agentes-${sufijo}`, nombre: `Campaña sin leads ${sufijo}`, estado: 'ACTIVA', presupuestoDiario: 30 },
      });
      const hoy = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
      await prisma.metricaDiaria.create({ data: { campanaId: campana.id, entidadId: campana.externalId, fecha: hoy, gasto: 80, impresiones: 4000, alcance: 3000, clics: 60, leads: 0 } });

      await ejecutar();
      const propuesta = (await pendientes()).find((x) => x.titulo.includes(`Campaña sin leads ${sufijo}`));
      expect(propuesta).toMatchObject({ agente: 'meta' });

      await http().post(`/api/v1/agentes/propuestas/${propuesta?.id}/aprobar`).set(authHeader(adminToken)).expect(200);
      expect((await prisma.campana.findUniqueOrThrow({ where: { id: campana.id } })).estado).toBe('PAUSADA');
    });

    it('falla con claridad si la campaña ya no estaba activa', async () => {
      const campana = await prisma.campana.create({
        data: { externalId: `LOCAL-e2e-agentes-b-${sufijo}`, nombre: `Campaña ya pausada ${sufijo}`, estado: 'ACTIVA', presupuestoDiario: 30 },
      });
      const hoy = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
      await prisma.metricaDiaria.create({ data: { campanaId: campana.id, entidadId: campana.externalId, fecha: hoy, gasto: 90, impresiones: 4000, alcance: 3000, clics: 60, leads: 0 } });
      await ejecutar();
      const propuesta = (await pendientes()).find((x) => x.titulo.includes(`Campaña ya pausada ${sufijo}`));
      await prisma.campana.update({ where: { id: campana.id }, data: { estado: 'PAUSADA' } });

      const res = await http().post(`/api/v1/agentes/propuestas/${propuesta?.id}/aprobar`).set(authHeader(adminToken)).expect(409);
      expect(JSON.stringify(res.body)).toContain('ya no está activa');
    });
  });

  it('varias ejecuciones simultáneas no duplican propuestas', async () => {
    const p = await prisma.cliente.create({
      data: { tipoCliente: 'EMPRESA', nombre: `Lavadero Concurrente ${sufijo}`, telefono: '987555444', etapa: 'PROSPECTO', origen: 'GEO', puntaje: 70 },
    });
    await Promise.all([ejecutar(), ejecutar(), ejecutar()]);
    expect((await pendientes()).filter((x) => x.clienteId === p.id)).toHaveLength(1);
  });

  it('más candidatos que el tope por revisión: los de la segunda tanda no quedan tapados por los ya propuestos', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) {
      const c = await prisma.cliente.create({
        data: { tipoCliente: 'EMPRESA', nombre: `Prospecto Tanda ${sufijo}-${i}`, telefono: '987333444', etapa: 'PROSPECTO', origen: 'GEO', puntaje: 99 },
      });
      ids.push(c.id);
    }
    await ejecutar();
    await ejecutar();
    const pendientesIds = new Set((await pendientes()).map((x) => x.clienteId));
    expect(ids.every((id) => pendientesIds.has(id))).toBe(true);
  });

  it('el resumen cuenta lo decidido', async () => {
    const res = await http().get('/api/v1/agentes/resumen').set(authHeader(adminToken)).expect(200);
    expect(res.body.datos.aprobadasHoy).toBeGreaterThanOrEqual(2);
    expect(res.body.datos.tasaAprobacion).toBeGreaterThan(0);
    expect(res.body.datos.porAgente.meta.propuestas).toBeGreaterThanOrEqual(2);
    expect(res.body.datos.actividad.length).toBeGreaterThan(0);
  });
});
