import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EnvironmentVariables } from 'src/config/env.validation';
import { ResendEmailClient, type SendOutcome } from './resend-email.client';

// Mỗi lượt chép và gửi tối đa 100 thư
const BATCH_SIZE = 100;
// Lỗi tạm thời lặp lại đến lần thứ 5 thì thôi gửi thư đó
const MAX_ATTEMPTS = 5;
const FOOTER = 'Đây là thư tự động từ ASHES. Xem chi tiết trong mục Thông báo của ứng dụng.';

interface PendingEmail {
  notification_id: string;
  recipient_email: string;
  subject: string;
  body: string;
}

@Injectable()
export class NotificationEmailService {
  private readonly logger = new Logger(NotificationEmailService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly resend: ResendEmailClient,
  ) {}

  @Cron('*/1 * * * *', { name: 'notification-email', waitForCompletion: true })
  async run() {
    const mode = this.config.get('EMAIL_NOTIFICATIONS', { infer: true });
    if (this.config.get('SCHEDULER', { infer: true }) === 'false' || (mode !== 'mock' && mode !== 'resend')) {
      return 0;
    }
    let captured: number;
    try {
      captured = await this.capture(mode);
    } catch (error) {
      this.logger.error('Không ghi được hộp thư thông báo', (error as Error).name);
      return 0;
    }
    if (mode === 'resend') {
      try {
        await this.deliverPending();
      } catch (error) {
        // Thư chưa cập nhật trạng thái vẫn ở PENDING; lượt sau gửi lại cùng khóa nên Resend không tạo thư thứ hai
        this.logger.error('Không cập nhật được trạng thái gửi thư', (error as Error).name);
      }
    }
    return captured;
  }

  // mock: chép mọi thông báo chưa có thư, không gửi. resend: chỉ chép thông báo trong 24 giờ gần nhất
  // để lúc vừa bật không gửi dồn thông báo cũ
  private async capture(mode: 'mock' | 'resend') {
    const rows = await this.dataSource.query<{ notification_id: string }[]>(
      `insert into public.notification_email_captures (notification_id, recipient_email, subject, body, delivery_status)
       select n.id, u.email, n.title, n.message, $1::varchar
         from public.notifications n
         join public.users u on u.id = n.user_id
        where u.email is not null and u.status = 'ACTIVE'
          and exists (select 1 from public.user_roles r where r.user_id = u.id and r.role = 'TENANT')
          and (not $2::boolean or n.created_at > now() - interval '24 hours')
          and not exists (
            select 1 from public.notification_email_captures c where c.notification_id = n.id
          )
        order by n.created_at, n.id
        limit $3
       on conflict (notification_id) do nothing
       returning notification_id`,
      [mode === 'resend' ? 'PENDING' : 'MOCK', mode === 'resend', BATCH_SIZE],
    );
    return rows.length;
  }

  private async deliverPending() {
    const pending = await this.dataSource.query<PendingEmail[]>(
      `select c.notification_id, c.recipient_email, c.subject, c.body
         from public.notification_email_captures c
         join public.notifications n on n.id = c.notification_id
        where c.delivery_status = 'PENDING'
        order by n.created_at, n.id
        limit $1`,
      [BATCH_SIZE],
    );
    for (const email of pending) {
      const result = await this.resend.send({
        to: email.recipient_email,
        subject: email.subject,
        text: `${email.body}\n\n${FOOTER}`,
        idempotencyKey: `notification-email/${email.notification_id}`,
      });
      if (result.outcome === 'halt') {
        // Khóa API sai hoặc hết hạn mức: các thư còn lại cũng sẽ lỗi, giữ chờ đến lượt sau
        this.logger.warn(`Dừng lượt gửi thư: ${result.error}`);
        return;
      }
      await this.record(email.notification_id, result);
    }
  }

  private async record(notificationId: string, result: Exclude<SendOutcome, { outcome: 'halt' }>) {
    if (result.outcome === 'sent') {
      await this.dataSource.query(
        `update public.notification_email_captures
            set delivery_status = 'SENT', attempts = attempts + 1, provider_message_id = $2,
                last_error = null, sent_at = now()
          where notification_id = $1 and delivery_status = 'PENDING'`,
        [notificationId, result.id],
      );
      return;
    }
    await this.dataSource.query(
      `update public.notification_email_captures
          set attempts = attempts + 1, last_error = $2,
              delivery_status = case when $3::boolean or attempts + 1 >= $4 then 'FAILED' else 'PENDING' end
        where notification_id = $1 and delivery_status = 'PENDING'`,
      [notificationId, result.error, result.outcome === 'failed', MAX_ATTEMPTS],
    );
  }
}
