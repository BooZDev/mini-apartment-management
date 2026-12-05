import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EnvironmentVariables } from 'src/config/env.validation';

@Injectable()
export class NotificationEmailService {
  private readonly logger = new Logger(NotificationEmailService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  @Cron('*/1 * * * *', { name: 'notification-email-mock', waitForCompletion: true })
  async run() {
    if (
      this.config.get('SCHEDULER', { infer: true }) === 'false' ||
      this.config.get('EMAIL_NOTIFICATIONS', { infer: true }) !== 'mock'
    ) {
      return 0;
    }
    try {
      const captured = await this.dataSource.query<{ notification_id: string }[]>(
        `insert into public.notification_email_captures (notification_id, recipient_email, subject, body)
         select n.id, u.email, n.title, n.message
           from public.notifications n
           join public.users u on u.id = n.user_id
          where u.email is not null and u.status = 'ACTIVE'
            and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'TENANT')
            and not exists (
              select 1 from public.notification_email_captures c where c.notification_id = n.id
            )
          order by n.created_at, n.id
          limit 100
         on conflict (notification_id) do nothing
         returning notification_id`,
      );
      return captured.length;
    } catch (error) {
      this.logger.error('Không ghi được hộp thư thông báo thử nghiệm', (error as Error).name);
      return 0;
    }
  }
}
