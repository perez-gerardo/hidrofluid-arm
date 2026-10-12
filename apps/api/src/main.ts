// Hidrofluid opera en Lima. Render corre en UTC: sin esto, "hoy" cambiaba a las 7 p. m. hora de Lima en
// el panel y en las cotizaciones, y las fechas de los PDF salían un día adelantadas por la noche.
process.env.TZ ??= 'America/Lima';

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
  // rawBody: la firma de los webhooks de Meta se calcula sobre el cuerpo exacto que llega
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const config = app.get(ConfigService);

  // Cabeceras de seguridad HTTP (X-Content-Type-Options, X-Frame-Options, HSTS, etc.)
  // No había ninguna protección de este tipo antes.
  app.use(helmet());

  // Prefijo global para todos los endpoints
  app.setGlobalPrefix('api/v1');

  // CORS — permite solicitudes desde el frontend. La web vive en Render (*.onrender.com); Vercel ya no se usa.
  const frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:3000');
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true); // peticiones server-side (sin origin)
      if (
        origin === frontendUrl ||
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

  const enProduccion = config.get<string>('NODE_ENV') === 'production';
  // Detrás del proxy de Render, req.ip es siempre la IP del proxy: el límite de peticiones (150/min y
  // 20/min en el login) lo compartían TODOS los usuarios juntos. Con esto se toma la IP real del cliente.
  if (enProduccion) expressApp.set('trust proxy', 1);

  const puerto = config.get<number>('PORT', 3001);
  // Render exige 0.0.0.0. En local se usa '::' (IPv4 + IPv6): Windows resuelve "localhost" primero
  // a ::1 y, si nadie escucha ahí, cada conexión perdía ~200 ms antes de reintentar por IPv4.
  const host = enProduccion ? '0.0.0.0' : '::';
  await app.listen(puerto, host);

  console.log(`🚀 Servidor Hidrofluid API corriendo en: http://localhost:${puerto}/api/v1`);
}

bootstrap();
