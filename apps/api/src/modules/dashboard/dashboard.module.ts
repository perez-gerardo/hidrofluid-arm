import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { DashboardArmService } from './dashboard-arm.service';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, DashboardArmService],
})
export class DashboardModule {}
