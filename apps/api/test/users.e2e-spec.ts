import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Users (e2e)', () => {
  let app: INestApplication;
  // Las cuentas que crean las pruebas llevan un sufijo distinto en cada corrida: la base de pruebas conserva datos
  const sufijo = Date.now();
  let adminToken: string;
  let gerenteToken: string;
  let tecnicoToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    adminToken = await loginAs(app, 'admin.e2e@hidrofluid.com');
    gerenteToken = await loginAs(app, 'gerente.e2e@hidrofluid.com');
    tecnicoToken = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /users', () => {
    it('TC-USR-01: TECNICO no puede listar usuarios (403)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/users').set(authHeader(tecnicoToken));
      expect(res.status).toBe(403);
    });

    it('TC-USR-02: GERENTE puede listar usuarios', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/users').set(authHeader(gerenteToken));
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.datos)).toBe(true);
    });

    it('TC-USR-03: GET /users/tecnicos solo devuelve técnicos activos', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/users/tecnicos')
        .set(authHeader(adminToken));
      expect(res.status).toBe(200);
      expect(res.body.datos.every((u: { rol: string; activo: boolean }) => u.rol === 'TECNICO' && u.activo)).toBe(true);
    });
  });

  describe('POST /users', () => {
    it('TC-USR-04: GERENTE no puede crear usuarios (solo ADMIN)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set(authHeader(gerenteToken))
        .send({ email: 'creado-por-gerente@hidrofluid.com', password: 'Clave123!', nombre: 'X', apellido: 'Y' });
      expect(res.status).toBe(403);
    });

    it('TC-USR-05: ADMIN crea un técnico nuevo', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set(authHeader(adminToken))
        .send({
          email: `tecnico-nuevo-${sufijo}.e2e@hidrofluid.com`,
          password: 'Clave123!',
          nombre: 'Nuevo',
          apellido: 'Tecnico',
          rol: 'TECNICO',
        });
      expect(res.status).toBe(201);
      expect(res.body.datos.password).toBeUndefined();
    });

    it('TC-USR-06: email duplicado devuelve 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set(authHeader(adminToken))
        .send({
          email: `tecnico-nuevo-${sufijo}.e2e@hidrofluid.com`,
          password: 'Clave123!',
          nombre: 'Otro',
          apellido: 'Tecnico',
        });
      expect(res.status).toBe(400);
    });

    it('TC-USR-07: campo no declarado en el DTO es rechazado (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set(authHeader(adminToken))
        .send({
          email: 'con-campo-extra@hidrofluid.com',
          password: 'Clave123!',
          nombre: 'X',
          apellido: 'Y',
          esSuperAdminSecreto: true,
        });
      expect(res.status).toBe(400);
    });

    it('TC-USR-11 (regresión): el teléfono se valida igual al crear que al editar (celular peruano que empieza con 9)', async () => {
      const crear = (telefono: string, correo: string) =>
        request(app.getHttpServer())
          .post('/api/v1/users')
          .set(authHeader(adminToken))
          .send({ email: correo, password: 'Clave123!', nombre: 'Tel', apellido: 'Efono', telefono });

      const malo = await crear('123456789', `tel-malo-${sufijo}.e2e@hidrofluid.com`);
      expect(malo.status).toBe(400);
      expect(JSON.stringify(malo.body.mensaje)).toMatch(/empezar con 9/);

      const bueno = await crear('987654321', `tel-bueno-${sufijo}.e2e@hidrofluid.com`);
      expect(bueno.status).toBe(201);

      // y el usuario recién creado se puede editar sin que la validación lo rechace
      const editado = await request(app.getHttpServer())
        .patch(`/api/v1/users/${bueno.body.datos.id}`)
        .set(authHeader(adminToken))
        .send({ telefono: '987654321' });
      expect(editado.status).toBe(200);
    });
  });

  describe('PATCH /users/:id y DELETE /users/:id', () => {
    it('TC-USR-08: ADMIN puede cambiar el rol de un usuario', async () => {
      const creado = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set(authHeader(adminToken))
        .send({ email: `para-ascender-${sufijo}.e2e@hidrofluid.com`, password: 'Clave123!', nombre: 'Ana', apellido: 'Bravo' });

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/users/${creado.body.datos.id}`)
        .set(authHeader(adminToken))
        .send({ rol: 'GERENTE' });

      expect(res.status).toBe(200);
      expect(res.body.datos.rol).toBe('GERENTE');
    });

    it('TC-USR-09: desactivar usuario hace soft-delete (activo=false), no lo borra', async () => {
      const creado = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set(authHeader(adminToken))
        .send({ email: `para-desactivar-${sufijo}.e2e@hidrofluid.com`, password: 'Clave123!', nombre: 'Carlos', apellido: 'Diaz' });

      const eliminado = await request(app.getHttpServer())
        .delete(`/api/v1/users/${creado.body.datos.id}`)
        .set(authHeader(adminToken));
      expect(eliminado.status).toBe(200);
      expect(eliminado.body.datos.activo).toBe(false);

      const consulta = await request(app.getHttpServer())
        .get(`/api/v1/users/${creado.body.datos.id}`)
        .set(authHeader(adminToken));
      expect(consulta.status).toBe(200); // sigue existiendo
    });

    it('TC-USR-10: usuario inexistente en GET /:id devuelve 404', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/users/id-que-no-existe')
        .set(authHeader(adminToken));
      expect(res.status).toBe(404);
    });
  });
});
