// Hidrofluid opera en Lima. Render corre en UTC: sin esto, "hoy" cambiaba a las 7 p. m. hora de Lima en
// el panel y en las cotizaciones, y las fechas de los PDF salían un día adelantadas por la noche.
process.env.TZ ??= 'America/Lima';

import { config as dotenvConfig } from 'dotenv';
dotenvConfig(); // carga .env ANTES de que cualquier módulo instancie PrismaClient
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configurarApp } from './app.setup';

async function bootstrap(): Promise<void> {
  // rawBody: la firma de los webhooks de Meta se calcula sobre el cuerpo exacto que llega
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const config = app.get(ConfigService);

  configurarApp(app); // helmet, compresión, prefijo api/v1, validación, filtros e interceptores

  // CORS — permite solicitudes desde el frontend. La web vive en Render (*.onrender.com); Vercel ya no se usa.
  const frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:3000');
  // La página web pública también envía su formulario de cotización (solo a /publico)
  const sitiosWeb = config
    .get<string>('SITIO_WEB_URLS', 'https://hidrofluidservice.com,https://www.hidrofluidservice.com,http://localhost:4321')
    .split(',')
    .map((u) => u.trim());
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true); // peticiones server-side (sin origin)
      if (
        origin === frontendUrl ||
        origin.endsWith('.onrender.com') ||
        origin === 'http://localhost:3000' ||
        sitiosWeb.includes(origin)
      ) {
        return callback(null, true);
      }
      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  });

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
