import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  // Las cuentas que crean las pruebas llevan un sufijo distinto en cada corrida: la base de pruebas conserva datos
  const sufijo = Date.now();

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/login', () => {
    it('TC-AUTH-01: credenciales correctas devuelve token y usuario sin password', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin.e2e@hidrofluid.com', password: 'Test123!' });

      expect(res.status).toBe(200);
      expect(res.body.exito).toBe(true);
      expect(typeof res.body.datos.accessToken).toBe('string');
      expect(res.body.datos.usuario.email).toBe('admin.e2e@hidrofluid.com');
      expect(res.body.datos.usuario.password).toBeUndefined();
    });

    it('TC-AUTH-02: password incorrecta devuelve 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin.e2e@hidrofluid.com', password: 'incorrecta' });
      expect(res.status).toBe(401);
    });

    it('TC-AUTH-03: email inexistente devuelve 401 (no revela si el email existe)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'no-existe@hidrofluid.com', password: 'cualquiera' });
      expect(res.status).toBe(401);
    });

    it('TC-AUTH-04: cuenta desactivada devuelve 401 aunque la password sea correcta', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'inactivo.e2e@hidrofluid.com', password: 'Test123!' });
      expect(res.status).toBe(401);
    });

    it('TC-AUTH-05: body sin password es rechazado por el ValidationPipe (400)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin.e2e@hidrofluid.com' });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /auth/registro', () => {
    it('TC-AUTH-06: sin token devuelve 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/registro')
        .send({ email: 'nuevo@hidrofluid.com', password: 'Nuevo123!', nombre: 'N', apellido: 'N' });
      expect(res.status).toBe(401);
    });

    it('TC-AUTH-07: con token de TECNICO devuelve 403 (solo ADMIN registra usuarios)', async () => {
      const token = await loginAs(app, 'tecnico.e2e@hidrofluid.com');
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/registro')
        .set(authHeader(token))
        .send({ email: 'otro-nuevo@hidrofluid.com', password: 'Nuevo123!', nombre: 'N', apellido: 'N' });
      expect(res.status).toBe(403);
    });

    it('TC-AUTH-08: con token ADMIN crea usuario correctamente', async () => {
      const token = await loginAs(app, 'admin.e2e@hidrofluid.com');
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/registro')
        .set(authHeader(token))
        .send({ email: `registrado-${sufijo}.e2e@hidrofluid.com`, password: 'Nuevo123!', nombre: 'Reg', apellido: 'Istrado' });
      expect(res.status).toBe(201);
      expect(res.body.datos.rol).toBe('TECNICO'); // default cuando no se especifica
    });

    it('TC-AUTH-09: email duplicado devuelve 400', async () => {
      const token = await loginAs(app, 'admin.e2e@hidrofluid.com');
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/registro')
        .set(authHeader(token))
        .send({ email: `registrado-${sufijo}.e2e@hidrofluid.com`, password: 'Otra123!', nombre: 'Dup', apellido: 'Licado' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /auth/perfil', () => {
    it('TC-AUTH-10: sin token devuelve 401', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/auth/perfil');
      expect(res.status).toBe(401);
    });

    it('TC-AUTH-11: con token devuelve el perfil propio', async () => {
      const token = await loginAs(app, 'gerente.e2e@hidrofluid.com');
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/perfil')
        .set(authHeader(token));
      expect(res.status).toBe(200);
      expect(res.body.datos.email).toBe('gerente.e2e@hidrofluid.com');
      expect(res.body.datos.rol).toBe('GERENTE');
    });

    it('TC-AUTH-12: token con firma inválida devuelve 401', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/perfil')
        .set(authHeader('Bearer-invalido.no.es.un.jwt'));
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /auth/cambiar-password', () => {
    it('TC-AUTH-13: password actual incorrecta devuelve 401', async () => {
      const token = await loginAs(app, 'tecnico2.e2e@hidrofluid.com');
      const res = await request(app.getHttpServer())
        .patch('/api/v1/auth/cambiar-password')
        .set(authHeader(token))
        .send({ passwordActual: 'incorrecta', passwordNueva: 'NuevaClave123!' });
      expect(res.status).toBe(401);
    });

    it('TC-AUTH-14: nueva password igual a la actual devuelve 400', async () => {
      const token = await loginAs(app, 'tecnico2.e2e@hidrofluid.com');
      const res = await request(app.getHttpServer())
        .patch('/api/v1/auth/cambiar-password')
        .set(authHeader(token))
        .send({ passwordActual: 'Test123!', passwordNueva: 'Test123!' });
      expect(res.status).toBe(400);
    });

    it('TC-AUTH-15: cambio válido permite loguear con la nueva password', async () => {
      const token = await loginAs(app, 'tecnico2.e2e@hidrofluid.com');
      const cambio = await request(app.getHttpServer())
        .patch('/api/v1/auth/cambiar-password')
        .set(authHeader(token))
        .send({ passwordActual: 'Test123!', passwordNueva: 'NuevaClave123!' });
      expect(cambio.status).toBe(200);

      const nuevoLogin = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'tecnico2.e2e@hidrofluid.com', password: 'NuevaClave123!' });
      expect(nuevoLogin.status).toBe(200);

      // revertir para no afectar otras specs que reusen este usuario
      await request(app.getHttpServer())
        .patch('/api/v1/auth/cambiar-password')
        .set(authHeader(nuevoLogin.body.datos.accessToken))
        .send({ passwordActual: 'NuevaClave123!', passwordNueva: 'Test123!' });
    });
  });
});
