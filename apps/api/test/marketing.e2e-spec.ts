import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Marketing / Banco de Contenido (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;
  let clienteId: string;
  let tecnicoId: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');

    const perfil = await request(app.getHttpServer()).get('/api/v1/auth/perfil').set(authHeader(tecnicoToken));
    tecnicoId = perfil.body.datos.id;

    const cliente = await request(app.getHttpServer())
      .post('/api/v1/clientes')
      .set(authHeader(adminToken))
      .send({ tipoCliente: 'EMPRESA', nombre: 'Cliente Marketing E2E', telefono: '987222333' });
    clienteId = cliente.body.datos.id;
  });

  afterAll(async () => {
    await app.close();
  });

  async function crearOrdenCompletada() {
    const validaHasta = new Date();
    validaHasta.setDate(validaHasta.getDate() + 15);
    const cot = await request(app.getHttpServer())
      .post('/api/v1/cotizaciones')
      .set(authHeader(adminToken))
      .send({
        clienteId,
        descripcion: 'Servicio para marketing E2E',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 120 }],
        validaHasta: validaHasta.toISOString(),
      });
    const cotId = cot.body.datos.id;
    await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${cotId}/enviar`).set(authHeader(adminToken));
    await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${cotId}/aprobar`).set(authHeader(adminToken));

    const orden = await request(app.getHttpServer())
      .post('/api/v1/ordenes')
      .set(authHeader(adminToken))
      .send({
        cotizacionId: cotId,
        tecnicoId,
        prioridad: 'MEDIA',
        problemaReportado: 'Fuga en válvula principal',
        fechaInicio: new Date().toISOString(),
      });
    const ordenId = orden.body.datos.id;

    await request(app.getHttpServer())
      .patch(`/api/v1/ordenes/${ordenId}`)
      .set(authHeader(adminToken))
      .send({ estado: 'COMPLETADA', trabajoRealizado: 'Reemplazo de válvula y prueba de presión' });

    return ordenId;
  }

  describe('RBAC', () => {
    it('TC-MKT-01: TECNICO no tiene acceso al banco de contenido (403)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/marketing').set(authHeader(tecnicoToken));
      expect(res.status).toBe(403);
    });
  });

  describe('POST /marketing (manual)', () => {
    it('TC-MKT-02: texto menor a 20 caracteres es rechazado', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/marketing')
        .set(authHeader(adminToken))
        .send({ titulo: 'Promo', texto: 'Muy corto', hashtags: ['#Hidrofluid'], plataforma: ['INSTAGRAM'] });
      expect(res.status).toBe(400);
    });

    it('TC-MKT-03: más de 12 hashtags es rechazado', async () => {
      const hashtags = Array.from({ length: 13 }, (_, i) => `#Tag${i}`);
      const res = await request(app.getHttpServer())
        .post('/api/v1/marketing')
        .set(authHeader(adminToken))
        .send({ titulo: 'Promo', texto: 'Este es un texto de prueba con más de veinte caracteres.', hashtags, plataforma: ['INSTAGRAM'] });
      expect(res.status).toBe(400);
    });

    it('TC-MKT-04 (regresión enum THREADS): se crea contenido con plataforma THREADS sin error de enum', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/marketing')
        .set(authHeader(adminToken))
        .send({
          titulo: 'Promo multiplataforma',
          texto: 'Texto válido de más de veinte caracteres para la publicación de prueba.',
          hashtags: ['#Hidrofluid', '#Test'],
          plataforma: ['FACEBOOK', 'INSTAGRAM', 'THREADS'],
        });
      expect(res.status).toBe(201);
      expect(res.body.datos.plataforma).toEqual(['FACEBOOK', 'INSTAGRAM', 'THREADS']);
      expect(res.body.datos.estado).toBe('BORRADOR');
    });
  });

  describe('POST /marketing/desde-orden/:ordenId', () => {
    it('TC-MKT-05: OT no COMPLETADA devuelve 400', async () => {
      const validaHasta = new Date();
      validaHasta.setDate(validaHasta.getDate() + 15);
      const cot = await request(app.getHttpServer())
        .post('/api/v1/cotizaciones')
        .set(authHeader(adminToken))
        .send({ clienteId, descripcion: 'x', items: [{ concepto: 'x', cantidad: 1, precioUnit: 1 }], validaHasta: validaHasta.toISOString() });
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${cot.body.datos.id}/enviar`).set(authHeader(adminToken));
      await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${cot.body.datos.id}/aprobar`).set(authHeader(adminToken));
      const orden = await request(app.getHttpServer())
        .post('/api/v1/ordenes')
        .set(authHeader(adminToken))
        .send({ cotizacionId: cot.body.datos.id, tecnicoId, prioridad: 'BAJA', problemaReportado: 'x', fechaInicio: new Date().toISOString() });

      const res = await request(app.getHttpServer())
        .post(`/api/v1/marketing/desde-orden/${orden.body.datos.id}`)
        .set(authHeader(adminToken));
      expect(res.status).toBe(400);
    });

    it('TC-MKT-06: es idempotente — llamarlo dos veces sobre la misma OT no crea contenido duplicado', async () => {
      const ordenId = await crearOrdenCompletada();

      const primero = await request(app.getHttpServer())
        .post(`/api/v1/marketing/desde-orden/${ordenId}`)
        .set(authHeader(adminToken));
      expect(primero.status).toBe(201);

      const segundo = await request(app.getHttpServer())
        .post(`/api/v1/marketing/desde-orden/${ordenId}`)
        .set(authHeader(adminToken));
      expect(segundo.status).toBe(201);
      expect(segundo.body.datos.id).toBe(primero.body.datos.id); // mismo registro, no duplicado
    });
  });

  describe('Flujo de aprobación y publicación', () => {
    it('TC-MKT-07: no se puede publicar contenido en BORRADOR', async () => {
      const ordenId = await crearOrdenCompletada();
      const contenido = await request(app.getHttpServer())
        .post(`/api/v1/marketing/desde-orden/${ordenId}`)
        .set(authHeader(adminToken));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/marketing/${contenido.body.datos.id}/publicar`)
        .set(authHeader(adminToken));
      expect(res.status).toBe(400);
    });

    it('TC-MKT-08: flujo BORRADOR -> APROBADO, reaprobar ya no funciona', async () => {
      const ordenId = await crearOrdenCompletada();
      const contenido = await request(app.getHttpServer())
        .post(`/api/v1/marketing/desde-orden/${ordenId}`)
        .set(authHeader(adminToken));
      const id = contenido.body.datos.id;

      const aprobado = await request(app.getHttpServer())
        .patch(`/api/v1/marketing/${id}/aprobar`)
        .set(authHeader(adminToken));
      expect(aprobado.status).toBe(200);
      expect(aprobado.body.datos.estado).toBe('APROBADO');

      const reAprobar = await request(app.getHttpServer())
        .patch(`/api/v1/marketing/${id}/aprobar`)
        .set(authHeader(adminToken));
      expect(reAprobar.status).toBe(400); // ya no está en BORRADOR
    });

    it('TC-MKT-09 (regresión): publicar sin credenciales de Meta configuradas devuelve 400 y el contenido se queda en APROBADO (no se marca PUBLICADO falsamente)', async () => {
      const ordenId = await crearOrdenCompletada();
      const contenido = await request(app.getHttpServer())
        .post(`/api/v1/marketing/desde-orden/${ordenId}`)
        .set(authHeader(adminToken));
      const id = contenido.body.datos.id;
      // La OT de prueba no sube fotos — fijamos una imagenUrl a mano para que el 400 que
      // probamos sea específicamente el de "Meta no configurado", no el de "falta imagen".
      await request(app.getHttpServer())
        .patch(`/api/v1/marketing/${id}`)
        .set(authHeader(adminToken))
        .send({ imagenUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg' });
      await request(app.getHttpServer()).patch(`/api/v1/marketing/${id}/aprobar`).set(authHeader(adminToken));

      const publicado = await request(app.getHttpServer())
        .patch(`/api/v1/marketing/${id}/publicar`)
        .set(authHeader(adminToken));
      expect(publicado.status).toBe(400);

      const sigueAprobado = await request(app.getHttpServer())
        .get(`/api/v1/marketing/${id}`)
        .set(authHeader(adminToken));
      expect(sigueAprobado.body.datos.estado).toBe('APROBADO');

      // Como nunca llegó a PUBLICADO, todavía se puede rechazar
      const rechazo = await request(app.getHttpServer())
        .patch(`/api/v1/marketing/${id}/rechazar`)
        .set(authHeader(adminToken));
      expect(rechazo.status).toBe(200);
    });
  });

  describe('POST /marketing/upload', () => {
    it('TC-MKT-13: sin archivo devuelve 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/marketing/upload')
        .set(authHeader(adminToken));
      expect(res.status).toBe(400);
    });
  });
});
