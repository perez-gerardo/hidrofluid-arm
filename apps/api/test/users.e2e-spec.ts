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

  describe('administrador principal', () => {
    // admin.e2e es el principal: la cuenta ADMIN más antigua de la base de pruebas
    const api = () => request(app.getHttpServer());

    it('TC-USR-12: otro administrador solo puede leer; no crea ni edita usuarios (403)', async () => {
      const email = `segundo-admin-${sufijo}.e2e@hidrofluid.com`;
      const creado = await api().post('/api/v1/users').set(authHeader(adminToken)).send({ email, password: 'Clave123!', nombre: 'Segundo', apellido: 'Admin', rol: 'ADMIN' });
      expect(creado.status).toBe(201);
      const segundoToken = await loginAs(app, email, 'Clave123!');

      expect((await api().get('/api/v1/users').set(authHeader(segundoToken))).status).toBe(200);
      expect((await api().post('/api/v1/users').set(authHeader(segundoToken)).send({ email: `x-${sufijo}.e2e@hidrofluid.com`, password: 'Clave123!', nombre: 'Luis', apellido: 'Paz' })).status).toBe(403);
      expect((await api().patch(`/api/v1/users/${creado.body.datos.id}`).set(authHeader(segundoToken)).send({ nombre: 'Otro' })).status).toBe(403);
      expect((await api().delete(`/api/v1/users/${creado.body.datos.id}`).set(authHeader(segundoToken))).status).toBe(403);
    });

    it('TC-USR-13: el listado indica cuál es la cuenta principal', async () => {
      const res = await api().get('/api/v1/users').set(authHeader(adminToken));
      const principales = (res.body.datos as { email: string; esPrincipal: boolean }[]).filter((u) => u.esPrincipal);
      expect(principales).toHaveLength(1);
      expect(principales[0].email).toBe('admin.e2e@hidrofluid.com');
    });

    it('TC-USR-14: el principal edita su propio perfil, pero no puede quitarse el rol ni desactivarse', async () => {
      const yo = ((await api().get('/api/v1/users').set(authHeader(adminToken))).body.datos as { id: string; esPrincipal: boolean }[]).find((u) => u.esPrincipal)!;

      const editado = await api().patch(`/api/v1/users/${yo.id}`).set(authHeader(adminToken)).send({ telefono: '946897942' });
      expect(editado.status).toBe(200);
      expect(editado.body.datos.telefono).toBe('946897942');

      expect((await api().patch(`/api/v1/users/${yo.id}`).set(authHeader(adminToken)).send({ rol: 'TECNICO' })).status).toBe(403);
      expect((await api().patch(`/api/v1/users/${yo.id}`).set(authHeader(adminToken)).send({ activo: false })).status).toBe(403);
      expect((await api().delete(`/api/v1/users/${yo.id}`).set(authHeader(adminToken))).status).toBe(403);
    });
  });
});
