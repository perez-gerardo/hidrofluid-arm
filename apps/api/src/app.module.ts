import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './modules/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { ClientesModule } from './modules/clientes/clientes.module';
import { CotizacionesModule } from './modules/cotizaciones/cotizaciones.module';
import { OrdenesModule } from './modules/ordenes/ordenes.module';
import { UsersModule } from './modules/users/users.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { IaModule } from './modules/ia/ia.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AgentesModule } from './modules/agentes/agentes.module';

@Module({
  imports: [
    // Variables de entorno disponibles globalmente
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Rate limiting: máximo 20 requests por minuto por IP
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 20,
      },
    ]),

    // Bus de eventos entre módulos (sin acoplamiento directo)
    EventEmitterModule.forRoot(),

    // Módulo de base de datos Prisma (global)
    PrismaModule,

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
  ],
})
export class AppModule {}
