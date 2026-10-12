import { ClassSerializerInterceptor, INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as compression from 'compression';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

/**
 * Configuración común de la API. La usan main.ts (producción) y las pruebas e2e, para que las pruebas
 * ejerciten exactamente el mismo prefijo, middleware, validación y filtros que el servidor real.
 */
export function configurarApp(app: INestApplication): void {
  // Cabeceras de seguridad HTTP (X-Content-Type-Options, X-Frame-Options, HSTS, etc.)
  app.use(helmet());

  // Respuestas comprimidas (las listas de clientes y cotizaciones son JSON grande). El flujo SSE de tiempo real
  // NO se comprime: el compresor lo retendría en un búfer y los avisos llegarían tarde.
  app.use(compression({ filter: (req, res) => !req.originalUrl.includes('/tiempo-real') && compression.filter(req, res) }));

  // Prefijo global para todos los endpoints
  app.setGlobalPrefix('api/v1');

  // Validación global de DTOs
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // Filtro global de excepciones y envoltorio { datos } de las respuestas exitosas
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)), new ResponseInterceptor());
}
