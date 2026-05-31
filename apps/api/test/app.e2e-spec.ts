// Tests e2e del módulo Auth — se implementan en Sprint 4
// Por ahora verificamos que el servidor levanta correctamente
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/v1/auth/login — rechaza credenciales inválidas', () => {
    return request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'noexiste@test.com', password: 'wrongpassword' })
      .expect(401);
  });
});
