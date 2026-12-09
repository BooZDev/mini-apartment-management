import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BillingModule } from 'src/billing/billing.module';
import { NotificationEmailService } from 'src/notifications/notification-email.service';
import { ResendEmailClient } from 'src/notifications/resend-email.client';
import { OccupantsModule } from 'src/occupants/occupants.module';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [ScheduleModule.forRoot(), BillingModule, OccupantsModule],
  // US-34: tác vụ định kỳ cần ConfigService nên đặt cùng các tác vụ lịch khác
  providers: [SchedulerService, NotificationEmailService, ResendEmailClient],
  exports: [SchedulerService],
})
export class SchedulerModule {}
