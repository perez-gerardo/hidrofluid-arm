import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('WhatsApp (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;
  let clienteId: string;
  let sinTelefonoId: string;

  const prisma = new PrismaClient();
  const http = () => request(app.getHttpServer());
  const sufijo = Math.floor(Math.random() * 1e9).toString().padStart(9, '0');

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
    const cliente = await http().post('/api/v1/clientes').set(authHeader(adminToken)).send({ tipoCliente: 'EMPRESA', nombre: `Cliente WA ${sufijo}`, telefono: '987654321' });
    clienteId = cliente.body.datos.id;
    const sinTelefono = await http().post('/api/v1/clientes').set(authHeader(adminToken)).send({ tipoCliente: 'EMPRESA', nombre: `Sin teléfono WA ${sufijo}`, telefono: '912345678' });
    sinTelefonoId = sinTelefono.body.datos.id;
    // Los prospectos del GeoScraper pueden no tener teléfono: se simula quitándolo
    await prisma.cliente.update({ where: { id: sinTelefonoId }, data: { telefono: null } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('un técnico no accede a las conversaciones', async () => {
    await http().get('/api/v1/whatsapp/conversaciones').set(authHeader(tecnicoToken)).expect(403);
  });

  it('abre una conversación por cliente y no la duplica', async () => {
    const a = await http().post('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).send({ clienteId }).expect(200);
    const b = await http().post('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).send({ clienteId }).expect(200);
    expect(b.body.datos.id).toBe(a.body.datos.id);
  });

  it('no abre conversación para un cliente sin teléfono ni inexistente', async () => {
    await http().post('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).send({ clienteId: sinTelefonoId }).expect(400);
    await http().post('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).send({ clienteId: 'no-existe' }).expect(404);
  });

  it('registra mensajes, cuenta no leídos, abre la ventana de 24 h y marca como leída', async () => {
    const { id } = (await http().post('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).send({ clienteId })).body.datos;

    await http().post(`/api/v1/whatsapp/conversaciones/${id}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'SALIENTE', contenido: 'Hola, le escribo de Hidrofluid' }).expect(201);
    await http().post(`/api/v1/whatsapp/conversaciones/${id}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'ENTRANTE', contenido: 'Buenas, necesito un técnico' }).expect(201);
    await http().post(`/api/v1/whatsapp/conversaciones/${id}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'ENTRANTE', contenido: '¿Cuánto cuesta?' }).expect(201);

    const lista = await http().get('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).expect(200);
    const resumen = lista.body.datos.find((c: { id: string }) => c.id === id);
    expect(resumen).toMatchObject({ noLeidos: 2, ultimo: { contenido: '¿Cuánto cuesta?', direccion: 'ENTRANTE' } });
    expect(resumen.cliente.numero).toBe('51987654321');
    expect(new Date(resumen.ventanaHasta).getTime()).toBeGreaterThan(Date.now() + 23 * 3600 * 1000);

    const detalle = await http().get(`/api/v1/whatsapp/conversaciones/${id}`).set(authHeader(adminToken)).expect(200);
    expect(detalle.body.datos.mensajes.map((m: { contenido: string }) => m.contenido)).toEqual([
      'Hola, le escribo de Hidrofluid',
      'Buenas, necesito un técnico',
      '¿Cuánto cuesta?',
    ]);
    expect(detalle.body.datos.mensajes[0]).toMatchObject({ direccion: 'SALIENTE', autor: 'HUMANO' });
    expect(detalle.body.datos.mensajes[1]).toMatchObject({ direccion: 'ENTRANTE', autor: 'CONTACTO' });

    const despues = await http().get('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken));
    expect(despues.body.datos.find((c: { id: string }) => c.id === id).noLeidos).toBe(0);
  });

  it('valida el mensaje', async () => {
    const { id } = (await http().post('/api/v1/whatsapp/conversaciones').set(authHeader(adminToken)).send({ clienteId })).body.datos;
    await http().post(`/api/v1/whatsapp/conversaciones/${id}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'SALIENTE', contenido: '' }).expect(400);
    await http().post(`/api/v1/whatsapp/conversaciones/${id}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'SALIENTE', contenido: '   ' }).expect(400);
    await http().post(`/api/v1/whatsapp/conversaciones/${id}/mensajes`).set(authHeader(adminToken)).send({ direccion: 'OTRA', contenido: 'hola' }).expect(400);
    await http().post('/api/v1/whatsapp/conversaciones/no-existe/mensajes').set(authHeader(adminToken)).send({ direccion: 'SALIENTE', contenido: 'hola' }).expect(404);
  });

  it('el primer contacto del cliente queda registrado', async () => {
    const cliente = await prisma.cliente.findUniqueOrThrow({ where: { id: clienteId } });
    expect(cliente.primerContactoAt).toBeTruthy();
    expect(cliente.ultimaRespuestaAt).toBeTruthy();
  });
});
