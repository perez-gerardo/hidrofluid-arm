import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Dashboard KPIs (e2e)', () => {
  let app: INestApplication;
  let adminToken: string;
  let tecnicoToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it('TC-DASH-01: sin token devuelve 401', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/dashboard/kpis');
    expect(res.status).toBe(401);
  });

  it('TC-DASH-02: TECNICO no tiene acceso al dashboard (403)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/dashboard/kpis').set(authHeader(tecnicoToken));
    expect(res.status).toBe(403);
  });

  it('TC-DASH-03: dias=7 devuelve series de 7 días y todos los campos esperados', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/dashboard/kpis?dias=7')
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    const d = res.body.datos;
    expect(d.ingresosPorDia).toHaveLength(7);
    expect(d.serviciosPorDia).toHaveLength(7);
    for (const campo of ['ordenesDelDia', 'ingresosMensuales', 'clientesActivos', 'serviciosPendientes', 'inversionMes', 'margenMes', 'diasPromedioCierre']) {
      expect(d).toHaveProperty(campo);
    }
  });

  it('TC-DASH-04: dias=30 devuelve series de 30 días', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/dashboard/kpis?dias=30')
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.datos.ingresosPorDia).toHaveLength(30);
  });

  it('TC-DASH-05 (regresión cache): la caché de 7 días y la de 30 días no se mezclan', async () => {
    const siete = await request(app.getHttpServer()).get('/api/v1/dashboard/kpis?dias=7').set(authHeader(adminToken));
    const treinta = await request(app.getHttpServer()).get('/api/v1/dashboard/kpis?dias=30').set(authHeader(adminToken));
    const sieteOtraVez = await request(app.getHttpServer()).get('/api/v1/dashboard/kpis?dias=7').set(authHeader(adminToken));

    expect(siete.body.datos.ingresosPorDia).toHaveLength(7);
    expect(treinta.body.datos.ingresosPorDia).toHaveLength(30);
    expect(sieteOtraVez.body.datos.ingresosPorDia).toHaveLength(7); // sigue siendo 7, no se pisó con la de 30
  });

  it('TC-DASH-06: parámetro "dias" inválido cae al valor por defecto (7) sin romper', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/dashboard/kpis?dias=abc')
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.datos.ingresosPorDia).toHaveLength(7);
  });
});
