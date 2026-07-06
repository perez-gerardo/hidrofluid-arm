import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('IA Generativa (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;
  let ordenId: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');

    const perfil = await request(app.getHttpServer()).get('/api/v1/auth/perfil').set(authHeader(adminToken));
    const cliente = await request(app.getHttpServer())
      .post('/api/v1/clientes')
      .set(authHeader(adminToken))
      .send({ tipoCliente: 'EMPRESA', nombre: 'Cliente IA E2E', telefono: '987333444' });

    const validaHasta = new Date();
    validaHasta.setDate(validaHasta.getDate() + 15);
    const cot = await request(app.getHttpServer())
      .post('/api/v1/cotizaciones')
      .set(authHeader(adminToken))
      .send({
        clienteId: cliente.body.datos.id,
        descripcion: 'Servicio para IA E2E',
        items: [{ concepto: 'Servicio', cantidad: 1, precioUnit: 90 }],
        validaHasta: validaHasta.toISOString(),
      });
    await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${cot.body.datos.id}/enviar`).set(authHeader(adminToken));
    await request(app.getHttpServer()).patch(`/api/v1/cotizaciones/${cot.body.datos.id}/aprobar`).set(authHeader(adminToken));

    const tecnicos = await request(app.getHttpServer()).get('/api/v1/users/tecnicos').set(authHeader(adminToken));
    const orden = await request(app.getHttpServer())
      .post('/api/v1/ordenes')
      .set(authHeader(adminToken))
      .send({
        cotizacionId: cot.body.datos.id,
        tecnicoId: tecnicos.body.datos[0].id,
        prioridad: 'MEDIA',
        problemaReportado: 'Bomba con fuga de presión',
        fechaInicio: new Date().toISOString(),
      });
    ordenId = orden.body.datos.id;
    void perfil;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /ia/generate-post', () => {
    it('TC-IA-01: TECNICO no tiene acceso (403)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/ia/generate-post')
        .set(authHeader(tecnicoToken))
        .send({ ordenId, plataforma: ['INSTAGRAM'] });
      expect(res.status).toBe(403);
    });

    it('TC-IA-02: ordenId inexistente devuelve 404', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/ia/generate-post')
        .set(authHeader(adminToken))
        .send({ ordenId: 'no-existe', plataforma: ['INSTAGRAM'] });
      expect(res.status).toBe(404);
    });

    it('TC-IA-03 (regresión bug WorkOrdersView): plataforma como string (formato viejo, roto) devuelve 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/ia/generate-post')
        .set(authHeader(adminToken))
        .send({ ordenId, plataforma: 'INSTAGRAM' }); // <- string, no array
      expect(res.status).toBe(400);
    });

    it(
      'TC-IA-04: plataforma como array genera contenido con título, caption, hashtags e imagen',
      async () => {
        const res = await request(app.getHttpServer())
          .post('/api/v1/ia/generate-post')
          .set(authHeader(adminToken))
          .send({ ordenId, plataforma: ['INSTAGRAM'] });

        expect(res.status).toBe(201);
        expect(typeof res.body.datos.titulo).toBe('string');
        expect(typeof res.body.datos.caption).toBe('string');
        expect(Array.isArray(res.body.datos.hashtags)).toBe(true);
        expect(typeof res.body.datos.imagenUrl).toBe('string');
      },
      30000,
    );
  });

  describe('POST /ia/generate-content', () => {
    it(
      'TC-IA-05: genera contenido libre a partir de un tipo de servicio',
      async () => {
        const res = await request(app.getHttpServer())
          .post('/api/v1/ia/generate-content')
          .set(authHeader(adminToken))
          .send({ tipoServicio: 'Mantenimiento de motor trifásico', plataforma: ['FACEBOOK'] });
        expect(res.status).toBe(201);
        expect(typeof res.body.datos.caption).toBe('string');
      },
      30000,
    );

    it('TC-IA-06: sin tipoServicio devuelve 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/ia/generate-content')
        .set(authHeader(adminToken))
        .send({ plataforma: ['FACEBOOK'] });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /ia/generate-image', () => {
    it(
      'TC-IA-07: genera una imagen standalone con cascada de fallback (sin credenciales externas)',
      async () => {
        const res = await request(app.getHttpServer())
          .post('/api/v1/ia/generate-image')
          .set(authHeader(adminToken))
          .send({ prompt: 'Tablero eléctrico industrial recién instalado' });
        expect(res.status).toBe(201);
        expect(typeof res.body.datos.url).toBe('string');
        expect(res.body.datos.url.length).toBeGreaterThan(0);
      },
      30000,
    );
  });
});
