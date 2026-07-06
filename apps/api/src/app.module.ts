import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './modules/prisma/prisma.module';
import { CacheModule } from './modules/cache/cache.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientesModule } from './modules/clientes/clientes.module';
import { CotizacionesModule } from './modules/cotizaciones/cotizaciones.module';
import { OrdenesModule } from './modules/ordenes/ordenes.module';
import { UsersModule } from './modules/users/users.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { IaModule } from './modules/ia/ia.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AgentesModule } from './modules/agentes/agentes.module';
import { AutomationsModule } from './modules/automations/automations.module';
import { MetaModule } from './modules/meta/meta.module';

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

    // Bus de eventos entre módulos (sin acoplamiento directo)
    EventEmitterModule.forRoot(),

    // Módulo de base de datos Prisma (global)
    PrismaModule,

    // Caché en Redis (global) — vive en el proceso de Redis, sobrevive a restarts del backend
    CacheModule,

    // Módulos de dominio
    AuthModule,
    ClientesModule,
    CotizacionesModule,
    OrdenesModule,
    UsersModule,
    MarketingModule,
    IaModule,
    DashboardModule,
    AgentesModule,
    AutomationsModule,
    MetaModule,
  ],
  providers: [
    // ThrottlerModule.forRoot() solo registra la configuración — sin este guard global,
    // el rate limiting nunca se aplicaba a ninguna ruta (incluido el límite de login).
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
