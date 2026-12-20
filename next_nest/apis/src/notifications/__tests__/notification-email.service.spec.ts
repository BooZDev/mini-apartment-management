import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { EmailSender } from '../email-sender';
import { NotificationEmailService } from '../notification-email.service';

const pendingEmail = (code: string) => ({
  notification_id: `notification-${code}`,
  recipient_email: `${code}@example.test`,
  subject: `Thư ${code}`,
  body: `Nội dung ${code}`,
});

describe('US-34: lượt gửi thư thông báo', () => {
  async function setup(settings: { EMAIL_NOTIFICATIONS: string; SCHEDULER?: string }) {
    const query = jest.fn();
    const send = jest.fn();
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationEmailService,
        { provide: DataSource, useValue: { query } },
        { provide: ConfigService, useValue: { get: (key: keyof typeof settings) => settings[key] } },
        { provide: EmailSender, useValue: { send } },
      ],
    }).compile();
    return { service: moduleRef.get(NotificationEmailService), query, send };
  }

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['tắt gửi thư', { EMAIL_NOTIFICATIONS: 'off' }],
    ['tắt tác vụ định kỳ', { EMAIL_NOTIFICATIONS: 'resend', SCHEDULER: 'false' }],
  ])('%s thì không đọc CSDL, không gửi', async (_, settings) => {
    const { service, query, send } = await setup(settings);

    await expect(service.run()).resolves.toBe(0);
    expect(query).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('chế độ mock chỉ chép thư vào CSDL, không gửi', async () => {
    const { service, query, send } = await setup({ EMAIL_NOTIFICATIONS: 'mock' });
    query.mockResolvedValueOnce([{ notification_id: 'notification-a' }]);

    await expect(service.run()).resolves.toBe(1);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('insert into public.notification_email_captures'), ['MOCK', false, 100]);
    expect(send).not.toHaveBeenCalled();
  });

  it('gửi thư đang chờ kèm khóa chống gửi trùng rồi ghi SENT', async () => {
    const { service, query, send } = await setup({ EMAIL_NOTIFICATIONS: 'resend' });
    query.mockResolvedValueOnce([{ notification_id: 'notification-a' }]).mockResolvedValueOnce([pendingEmail('a')]);
    send.mockResolvedValueOnce({ outcome: 'sent', id: 'email-1' });

    await expect(service.run()).resolves.toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      to: 'a@example.test',
      subject: 'Thư a',
      text: 'Nội dung a\n\nĐây là thư tự động từ ASHES. Xem chi tiết trong mục Thông báo của ứng dụng.',
      idempotencyKey: 'notification-email/notification-a',
    });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining(`set delivery_status = 'SENT'`), ['notification-a', 'email-1']);
  });

  it('lỗi khóa API hoặc hạn mức thì dừng lượt, các thư giữ nguyên trạng thái chờ', async () => {
    const { service, query, send } = await setup({ EMAIL_NOTIFICATIONS: 'resend' });
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([pendingEmail('a'), pendingEmail('b')]);
    send.mockResolvedValueOnce({ outcome: 'halt', error: 'rate_limit_exceeded' });

    await expect(service.run()).resolves.toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('lỗi của một thư không chặn thư sau; lỗi tạm thời được thử lại tối đa 5 lần', async () => {
    const { service, query, send } = await setup({ EMAIL_NOTIFICATIONS: 'resend' });
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([pendingEmail('a'), pendingEmail('b')]);
    send
      .mockResolvedValueOnce({ outcome: 'failed', error: 'validation_error' })
      .mockResolvedValueOnce({ outcome: 'retry', error: 'network_error' });

    await service.run();
    expect(query).toHaveBeenNthCalledWith(3, expect.stringContaining('set attempts = attempts + 1'), [
      'notification-a',
      'validation_error',
      true,
      5,
    ]);
    expect(query).toHaveBeenNthCalledWith(4, expect.stringContaining('set attempts = attempts + 1'), [
      'notification-b',
      'network_error',
      false,
      5,
    ]);
  });

  it('lỗi CSDL khi chép thư thì không gửi và không làm hỏng tác vụ định kỳ', async () => {
    const { service, query, send } = await setup({ EMAIL_NOTIFICATIONS: 'resend' });
    query.mockRejectedValueOnce(new Error('Lỗi CSDL mô phỏng'));

    await expect(service.run()).resolves.toBe(0);
    expect(send).not.toHaveBeenCalled();
  });
});
