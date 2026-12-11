import { Module } from '@nestjs/common';
import { BillingModule } from 'src/billing/billing.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { MeterReadingsController } from './meter-readings.controller';
import { MeterReadingsService } from './meter-readings.service';
import { MeterReplacementsController } from './meter-replacements.controller';
import { MeterReplacementsService } from './meter-replacements.service';

@Module({
  imports: [BillingModule, NotificationsModule],
  controllers: [MeterReadingsController, MeterReplacementsController],
  providers: [MeterReadingsService, MeterReplacementsService],
})
export class MeterReadingsModule {}
