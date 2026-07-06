import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Clientes (e2e)', () => {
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

  describe('POST /clientes', () => {
    it('TC-CLI-01: TECNICO no tiene acceso al CRM (403)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(tecnicoToken))
        .send({ tipoCliente: 'EMPRESA', nombre: 'X', telefono: '987654321' });
      expect(res.status).toBe(403);
    });

    it('TC-CLI-02: crea cliente EMPRESA con RUC válido', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({
          tipoCliente: 'EMPRESA',
          nombre: 'Taller ABC E2E',
          ruc: '20100000001',
          telefono: '987654321',
          email: 'contacto@tallerabc-e2e.com',
        });
      expect(res.status).toBe(201);
      expect(res.body.datos.activo).toBe(true);
    });

    it('TC-CLI-03: RUC duplicado devuelve 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({
          tipoCliente: 'EMPRESA',
          nombre: 'Otro nombre, mismo RUC',
          ruc: '20100000001',
          telefono: '987654322',
        });
      expect(res.status).toBe(400);
    });

    it('TC-CLI-04: crea cliente PERSONA_NATURAL sin RUC', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({ tipoCliente: 'PERSONA_NATURAL', nombre: 'Juan Perez E2E', telefono: '999888777' });
      expect(res.status).toBe(201);
      expect(res.body.datos.ruc).toBeNull();
    });

    it('TC-CLI-05: falta el campo obligatorio telefono devuelve 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({ tipoCliente: 'EMPRESA', nombre: 'Sin telefono' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /clientes', () => {
    it('TC-CLI-06: búsqueda por nombre es case-insensitive', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/clientes?buscar=taller abc e2e')
        .set(authHeader(adminToken));
      expect(res.status).toBe(200);
      expect(res.body.datos.datos.length).toBeGreaterThanOrEqual(1);
    });

    it('TC-CLI-07: paginación respeta "limite" y devuelve meta.total', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/clientes?limite=1&pagina=1')
        .set(authHeader(adminToken));
      expect(res.status).toBe(200);
      expect(res.body.datos.datos.length).toBeLessThanOrEqual(1);
      expect(typeof res.body.datos.meta.total).toBe('number');
    });

    it('TC-CLI-08: limite fuera de rango (>1000) es rechazado por el DTO', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/clientes?limite=5000')
        .set(authHeader(adminToken));
      expect(res.status).toBe(400);
    });
  });

  describe('PATCH y DELETE /clientes/:id', () => {
    it('TC-CLI-09: actualizar cliente con RUC de otro cliente devuelve 400', async () => {
      const clienteB = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({ tipoCliente: 'EMPRESA', nombre: 'Cliente B E2E', ruc: '20100000002', telefono: '911111111' });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/clientes/${clienteB.body.datos.id}`)
        .set(authHeader(adminToken))
        .send({ ruc: '20100000001' }); // ya usado por Taller ABC E2E

      expect(res.status).toBe(400);
    });

    it('TC-CLI-10: desactivar (soft delete) no borra el registro', async () => {
      const creado = await request(app.getHttpServer())
        .post('/api/v1/clientes')
        .set(authHeader(adminToken))
        .send({ tipoCliente: 'PERSONA_NATURAL', nombre: 'Para desactivar E2E', telefono: '922222222' });

      const eliminado = await request(app.getHttpServer())
        .delete(`/api/v1/clientes/${creado.body.datos.id}`)
        .set(authHeader(adminToken));
      expect(eliminado.status).toBe(200);
      expect(eliminado.body.datos.activo).toBe(false);

      const buscado = await request(app.getHttpServer())
        .get(`/api/v1/clientes/${creado.body.datos.id}`)
        .set(authHeader(adminToken));
      expect(buscado.status).toBe(200);

      const listadoActivos = await request(app.getHttpServer())
        .get('/api/v1/clientes?buscar=Para desactivar E2E')
        .set(authHeader(adminToken));
      expect(listadoActivos.body.datos.datos.length).toBe(0); // por defecto activo=true excluye desactivados
    });

    it('TC-CLI-11: cliente inexistente devuelve 404', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/clientes/no-existe')
        .set(authHeader(adminToken));
      expect(res.status).toBe(404);
    });
  });
});
