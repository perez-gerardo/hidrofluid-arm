import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TiempoRealController } from './tiempo-real.controller';
import { TiempoRealInterceptor } from './tiempo-real.interceptor';
import { TiempoRealService } from './tiempo-real.service';

@Module({
  controllers: [TiempoRealController],
  providers: [TiempoRealService, { provide: APP_INTERCEPTOR, useClass: TiempoRealInterceptor }],
  exports: [TiempoRealService],
})
export class TiempoRealModule {}
