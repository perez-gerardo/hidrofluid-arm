import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './modules/prisma/prisma.module';
import { CacheModule } from './modules/cache/cache.module';
import { CryptoModule } from './common/crypto/crypto.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientesModule } from './modules/clientes/clientes.module';
import { CotizacionesModule } from './modules/cotizaciones/cotizaciones.module';
import { OrdenesModule } from './modules/ordenes/ordenes.module';
import { UsersModule } from './modules/users/users.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { MetaModule } from './modules/meta/meta.module';
import { ProspeccionModule } from './modules/prospeccion/prospeccion.module';
import { ActividadesModule } from './modules/actividades/actividades.module';
import { TiempoRealModule } from './modules/tiempo-real/tiempo-real.module';
import { IntegracionesModule } from './modules/integraciones/integraciones.module';
import { CampanasModule } from './modules/campanas/campanas.module';
import { WhatsappModule } from './modules/whatsapp/whatsapp.module';
import { AgentesModule } from './modules/agentes/agentes.module';
import { AiModule } from './modules/ai/ai.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { PublicoModule } from './modules/publico/publico.module';
import { AsistenteModule } from './modules/asistente/asistente.module';
import { BaseDatosModule } from './modules/base-datos/base-datos.module';
import { CredencialesModule } from './common/credenciales/credenciales.module';
import { WebModule } from './modules/web/web.module';
import { CorreoModule } from './modules/correo/correo.module';
import { ImagenesModule } from './modules/imagenes/imagenes.module';

@Module({
  imports: [
    // Variables de entorno disponibles globalmente
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Rate limiting: máximo 150 requests por minuto por IP
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 150,
      },
    ]),

    // Módulo de base de datos Prisma (global)
    PrismaModule,

    // Caché en memoria (global) y cifrado AES-256-GCM de credenciales (global)
    CacheModule,
    CryptoModule,
    CredencialesModule,

    // Módulos de dominio
    AuthModule,
    ClientesModule,
    CotizacionesModule,
    OrdenesModule,
    UsersModule,
    DashboardModule,
    MetaModule,
    ProspeccionModule,
    ActividadesModule,

    // Avisos en vivo (SSE) al frontend cuando cambian los datos
    TiempoRealModule,

    // Estado real de las integraciones (pantalla Configuración)
    IntegracionesModule,
    CampanasModule,
    WhatsappModule,
    AgentesModule,
    AiModule,
    WebhooksModule,
    PublicoModule,
    AsistenteModule,
    BaseDatosModule,

    // Página web (vitrina de la landing vía GitHub) y correo de Zoho Mail
    WebModule,
    CorreoModule,
    // Estudio de imágenes con IA (Higgsfield)
    ImagenesModule,
  ],
  providers: [
    // ThrottlerModule.forRoot() solo registra la configuración — sin este guard global,
    // el rate limiting nunca se aplicaba a ninguna ruta (incluido el límite de login).
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
