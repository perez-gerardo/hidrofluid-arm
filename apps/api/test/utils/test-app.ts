import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/app.setup';

// Usa la misma configuración que main.ts (configurarApp): prefijo, helmet, compresión, validación, filtros e
// interceptores, para que las pruebas E2E vean exactamente el mismo comportamiento que producción.
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ rawBody: true });

  configurarApp(app);

  await app.init();
  return app;
}

export async function loginAs(app: INestApplication, email: string, password = 'Test123!') {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password });

  if (res.status !== 200) {
    throw new Error(`Login falló para ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body.datos.accessToken as string;
}

export function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}

// superagent (debajo de supertest) sólo reconoce binarios para content-types conocidos;
// para .docx/.pdf hay que decirle explícitamente que junte los bytes crudos en un Buffer.
export function binaryParser(res: any, callback: (err: Error | null, body: Buffer) => void) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk: string) => {
    data += chunk;
  });
  res.on('end', () => {
    callback(null, Buffer.from(data, 'binary'));
  });
}
