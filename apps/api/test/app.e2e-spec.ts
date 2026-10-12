import { INestApplication } from '@nestjs/common';
import * as http from 'node:http';
import * as request from 'supertest';
import { createTestApp, loginAs, authHeader } from './utils/test-app';

/** Comportamiento transversal de la API (el mismo que arma main.ts con configurarApp) */
describe('Configuración común de la API (e2e)', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    token = await loginAs(app, 'admin.e2e@hidrofluid.com');
  });

  afterAll(async () => {
    await app.close();
  });

  it('manda las cabeceras de seguridad de helmet', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/auth/perfil').set(authHeader(token));
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('comprime las respuestas grandes cuando el cliente acepta gzip', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/clientes?limite=1000').set(authHeader(token)).set('Accept-Encoding', 'gzip');
    expect(res.status).toBe(200);
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(Array.isArray(res.body.datos.datos)).toBe(true); // supertest ya la descomprimió
  });

  it('NO comprime el flujo SSE de tiempo real (se retendría en un búfer y los avisos llegarían tarde)', async () => {
    await app.listen(0);
    const { port } = app.getHttpServer().address() as { port: number };
    const cabeceras = await new Promise<http.IncomingHttpHeaders>((resolve, reject) => {
      const req = http.get(
        { port, path: '/api/v1/tiempo-real', headers: { ...authHeader(token), 'Accept-Encoding': 'gzip', Accept: 'text/event-stream' } },
        (res) => {
          resolve(res.headers);
          req.destroy();
        },
      );
      req.on('error', (e) => (e as NodeJS.ErrnoException).code === 'ECONNRESET' ? undefined : reject(e));
    });
    expect(cabeceras['content-type']).toContain('text/event-stream');
    expect(cabeceras['content-encoding']).toBeUndefined();
  });

  it('el envoltorio { datos } y los errores en español siguen vigentes', async () => {
    const ok = await request(app.getHttpServer()).get('/api/v1/auth/perfil').set(authHeader(token));
    expect(ok.body.datos.email).toBe('admin.e2e@hidrofluid.com');
    const mal = await request(app.getHttpServer()).get('/api/v1/auth/perfil');
    expect(mal.status).toBe(401);
  });
});
