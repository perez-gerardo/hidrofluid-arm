import { config as dotenvConfig } from 'dotenv';
dotenvConfig(); // carga .env ANTES de que cualquier módulo instancie PrismaClient
import helmet from 'helmet';
import { NestFactory, Reflector } from '@nestjs/core';
import { ValidationPipe, ClassSerializerInterceptor } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Cabeceras de seguridad HTTP (X-Content-Type-Options, X-Frame-Options, HSTS, etc.)
  // No había ninguna protección de este tipo antes.
  app.use(helmet());

  // Prefijo global para todos los endpoints
  app.setGlobalPrefix('api/v1');

  // CORS — permite solicitudes desde el frontend (prod) y previews de Vercel
  const frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:3000');
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true); // peticiones server-side (sin origin)
      if (
        origin === frontendUrl ||
        origin.endsWith('.vercel.app') ||
        origin.endsWith('.onrender.com') ||
        origin === 'http://localhost:3000'
      ) {
        return callback(null, true);
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  });

  // Validación global de DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Filtro global de excepciones HTTP
  app.useGlobalFilters(new HttpExceptionFilter());

  // Interceptor global de respuestas exitosas
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector)),
    new ResponseInterceptor(),
  );

  // Health check para Render (verifica que el servicio está vivo)
  const expressApp = app.getHttpAdapter().getInstance() as import('express').Express;
  expressApp.get('/api/v1/health', (_req, res) => res.json({ status: 'ok' }));

  const puerto = config.get<number>('PORT', 3001);
  // Render exige 0.0.0.0. En local se usa '::' (IPv4 + IPv6): Windows resuelve "localhost" primero
  // a ::1 y, si nadie escucha ahí, cada conexión perdía ~200 ms antes de reintentar por IPv4.
  const host = config.get<string>('NODE_ENV') === 'production' ? '0.0.0.0' : '::';
  await app.listen(puerto, host);

  console.log(`🚀 Servidor Hidrofluid API corriendo en: http://localhost:${puerto}/api/v1`);
}

bootstrap();
