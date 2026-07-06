import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Agentes IA (e2e)', () => {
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

  it('TC-AGT-01: TECNICO no tiene acceso (403)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/agentes').set(authHeader(tecnicoToken));
    expect(res.status).toBe(403);
  });

  it('TC-AGT-02: ADMIN ve los 3 proveedores (GEMINI, CLOUDINARY, OLLAMA)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/agentes').set(authHeader(adminToken));
    expect(res.status).toBe(200);
    const tipos = res.body.datos.map((a: { tipo: string }) => a.tipo).sort();
    expect(tipos).toEqual(['CLOUDINARY', 'GEMINI', 'OLLAMA']);
  });

  it('TC-AGT-03: tipo de proveedor inválido en la URL devuelve 400', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/agentes/NO_EXISTE')
      .set(authHeader(adminToken))
      .send({ apiKey: 'clave-de-prueba' });
    expect(res.status).toBe(400);
  });

  it('TC-AGT-04: apiKey vacío ("") es rechazado por el DTO (MinLength 4)', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/agentes/GEMINI')
      .set(authHeader(adminToken))
      .send({ apiKey: '' });
    expect(res.status).toBe(400);
  });

  it('TC-AGT-05: guardar una apiKey válida pasa el agente a CONECTADO', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/v1/agentes/GEMINI')
      .set(authHeader(adminToken))
      .send({ apiKey: 'AIzaTestKeyE2E1234567890' });
    expect(res.status).toBe(200);
    expect(res.body.datos.estado).toBe('CONECTADO');
    expect(res.body.datos.apiKeyEnmascarada).not.toBeNull();
  });

  it('TC-AGT-06 (regresión): limpiar la apiKey con null vuelve el estado a NO_CONFIGURADO (antes quedaba "CONECTADO" stale)', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/agentes/GEMINI')
      .set(authHeader(adminToken))
      .send({ apiKey: 'AIzaTestKeyE2E1234567890' });

    const res = await request(app.getHttpServer())
      .patch('/api/v1/agentes/GEMINI')
      .set(authHeader(adminToken))
      .send({ apiKey: null });

    expect(res.status).toBe(200); // antes del fix: TypeError 500 al hacer null.trim()
    expect(res.body.datos.estado).toBe('NO_CONFIGURADO');
    expect(res.body.datos.apiKeyEnmascarada).toBeNull();
  });

  it('TC-AGT-07: probar OLLAMA sin servidor local responde exito:false (no lanza 500)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/agentes/OLLAMA/probar')
      .set(authHeader(adminToken));
    expect([200, 201]).toContain(res.status);
    expect(res.body.datos.exito).toBe(false);
    expect(typeof res.body.datos.mensaje).toBe('string');
  });

  it('TC-AGT-08: GERENTE también puede actualizar agentes (rol permitido)', async () => {
    const gerenteToken = await loginAs(app, 'gerente.e2e@hidrofluid.com');
    const res = await request(app.getHttpServer())
      .patch('/api/v1/agentes/OLLAMA')
      .set(authHeader(gerenteToken))
      .send({ baseUrl: 'http://localhost:11434' });
    expect(res.status).toBe(200);
  });
});
