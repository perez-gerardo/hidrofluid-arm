import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Campañas (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;

  const http = () => request(app.getHttpServer());
  const hoy = () => new Date().toISOString().slice(0, 10);
  const nueva = (nombre: string) =>
    http().post('/api/v1/campanas').set(authHeader(adminToken)).send({
      nombre,
      objetivo: 'MENSAJES',
      presupuestoMensual: 900,
      inicio: hoy(),
    });

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it('un técnico no puede ver campañas', async () => {
    await http().get('/api/v1/campanas').set(authHeader(tecnicoToken)).expect(403);
  });

  it('crea una campaña en borrador con presupuesto mensual', async () => {
    const res = await nueva('Campaña E2E crear').expect(201);
    expect(res.body.datos).toMatchObject({ estado: 'BORRADOR', presupuesto: 900, local: true, gastado: 0, leads: 0 });
  });

  it('valida nombre, presupuesto y fechas', async () => {
    await http().post('/api/v1/campanas').set(authHeader(adminToken)).send({ nombre: 'ab', objetivo: 'MENSAJES', presupuestoMensual: 900, inicio: hoy() }).expect(400);
    await http().post('/api/v1/campanas').set(authHeader(adminToken)).send({ nombre: 'Campaña mala', objetivo: 'MENSAJES', presupuestoMensual: 0, inicio: hoy() }).expect(400);
    await http()
      .post('/api/v1/campanas')
      .set(authHeader(adminToken))
      .send({ nombre: 'Campaña fechas', objetivo: 'MENSAJES', presupuestoMensual: 100, inicio: '2026-10-10', fin: '2026-10-01' })
      .expect(400);
  });

  it('cambia de estado y edita', async () => {
    const { id } = (await nueva('Campaña E2E estado')).body.datos;
    const activa = await http().patch(`/api/v1/campanas/${id}`).set(authHeader(adminToken)).send({ estado: 'ACTIVA' }).expect(200);
    expect(activa.body.datos.estado).toBe('ACTIVA');
    const editada = await http().patch(`/api/v1/campanas/${id}`).set(authHeader(adminToken)).send({ nombre: 'Campaña E2E editada', presupuestoMensual: 1500 }).expect(200);
    expect(editada.body.datos).toMatchObject({ nombre: 'Campaña E2E editada', presupuesto: 1500 });
    await http().patch(`/api/v1/campanas/${id}`).set(authHeader(adminToken)).send({ estado: 'INVENTADO' }).expect(400);
  });

  it('registra métricas, las corrige el mismo día y calcula la serie', async () => {
    const { id } = (await nueva('Campaña E2E métricas')).body.datos;
    const metricas = { fecha: hoy(), gasto: 40.5, impresiones: 1000, alcance: 800, clics: 50, leads: 4 };
    await http().post(`/api/v1/campanas/${id}/metricas`).set(authHeader(adminToken)).send(metricas).expect(200);
    const corregida = await http().post(`/api/v1/campanas/${id}/metricas`).set(authHeader(adminToken)).send({ ...metricas, gasto: 60, leads: 6 }).expect(200);
    expect(corregida.body.datos).toMatchObject({ gastado: 60, leads: 6, clics: 50, impresiones: 1000 });

    const serie = await http().get(`/api/v1/campanas/${id}/metricas?dias=7`).set(authHeader(adminToken)).expect(200);
    expect(serie.body.datos).toHaveLength(7);
    expect(serie.body.datos[6]).toMatchObject({ fecha: hoy(), gastado: 60, leads: 6 });
    expect(serie.body.datos[0]).toMatchObject({ gastado: 0, leads: 0 });

    const global = await http().get('/api/v1/campanas/metricas?dias=7').set(authHeader(adminToken)).expect(200);
    expect(global.body.datos).toHaveLength(7);
    expect(global.body.datos[6].gastado).toBeGreaterThanOrEqual(60);

    const rendimiento = await http().get('/api/v1/campanas/rendimiento?dias=7').set(authHeader(adminToken)).expect(200);
    expect(rendimiento.body.datos.find((c: { id: string }) => c.id === id)).toMatchObject({ gastado: 60, clics: 50 });
  });

  it('rechaza métricas incoherentes o futuras', async () => {
    const { id } = (await nueva('Campaña E2E incoherente')).body.datos;
    const base = { fecha: hoy(), gasto: 10, impresiones: 100, alcance: 80, clics: 5, leads: 1 };
    await http().post(`/api/v1/campanas/${id}/metricas`).set(authHeader(adminToken)).send({ ...base, clics: 500 }).expect(400);
    await http().post(`/api/v1/campanas/${id}/metricas`).set(authHeader(adminToken)).send({ ...base, alcance: 500 }).expect(400);
    await http().post(`/api/v1/campanas/${id}/metricas`).set(authHeader(adminToken)).send({ ...base, fecha: '2999-01-01' }).expect(400);
    await http().post(`/api/v1/campanas/${id}/metricas`).set(authHeader(adminToken)).send({ ...base, gasto: -1 }).expect(400);
  });

  it('solo borra campañas sin historial', async () => {
    const vacia = (await nueva('Campaña E2E borrar')).body.datos.id;
    await http().delete(`/api/v1/campanas/${vacia}`).set(authHeader(adminToken)).expect(200);
    await http().delete(`/api/v1/campanas/${vacia}`).set(authHeader(adminToken)).expect(404);

    const conMetricas = (await nueva('Campaña E2E con historial')).body.datos.id;
    await http().post(`/api/v1/campanas/${conMetricas}/metricas`).set(authHeader(adminToken)).send({ fecha: hoy(), gasto: 1, impresiones: 10, alcance: 8, clics: 1, leads: 0 }).expect(200);
    await http().delete(`/api/v1/campanas/${conMetricas}`).set(authHeader(adminToken)).expect(409);
  });

  it('atribuye al ROAS las ventas aprobadas de los contactos de la campaña', async () => {
    const { id } = (await nueva('Campaña E2E ROAS')).body.datos;
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    try {
      const cliente = await http().post('/api/v1/clientes').set(authHeader(adminToken)).send({ tipoCliente: 'EMPRESA', nombre: 'Cliente de campaña E2E', telefono: '987000111' });
      await prisma.cliente.update({ where: { id: cliente.body.datos.id }, data: { campanaOrigenId: id } });
      const valida = new Date(Date.now() + 15 * 86_400_000).toISOString();
      const cot = await http().post('/api/v1/cotizaciones').set(authHeader(adminToken)).send({
        clienteId: cliente.body.datos.id,
        descripcion: 'Venta atribuida',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 200 }],
        validaHasta: valida,
      });
      await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/enviar`).set(authHeader(adminToken));
      await http().patch(`/api/v1/cotizaciones/${cot.body.datos.id}/aprobar`).set(authHeader(adminToken));

      const lista = await http().get('/api/v1/campanas').set(authHeader(adminToken)).expect(200);
      const campana = lista.body.datos.find((c: { id: string }) => c.id === id);
      expect(campana).toMatchObject({ contactos: 1, ingresos: 200 });
    } finally {
      await prisma.$disconnect();
    }
  });
});
