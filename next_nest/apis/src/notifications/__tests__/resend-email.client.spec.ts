import type { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from 'src/config/env.validation';
import { ResendEmailClient } from '../resend-email.client';

describe('US-34: gửi thư qua Resend', () => {
  const email = {
    to: 'tenant@example.test',
    subject: 'Hóa đơn mới',
    text: 'Có hóa đơn mới cho phòng của bạn',
    idempotencyKey: 'notification-email/notification-1',
  };
  const settings: Record<string, string> = {
    RESEND_API_KEY: 're_test_key',
    EMAIL_FROM: 'ASHES <onboarding@resend.dev>',
  };
  const config = { get: (key: string) => settings[key] } as unknown as ConfigService<EnvironmentVariables, true>;
  let fetchMock: jest.SpiedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  const reply = (status: number, body: unknown) =>
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
    );

  it('gửi một thư tới API Resend kèm khóa chống gửi trùng', async () => {
    reply(200, { id: 'email-1' });

    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({ outcome: 'sent', id: 'email-1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      Authorization: 'Bearer re_test_key',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'notification-email/notification-1',
    });
    expect(JSON.parse(init?.body as string)).toEqual({
      from: 'ASHES <onboarding@resend.dev>',
      to: ['tenant@example.test'],
      subject: 'Hóa đơn mới',
      text: 'Có hóa đơn mới cho phòng của bạn',
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    [429, 'rate_limit_exceeded', 'halt'],
    [429, 'daily_quota_exceeded', 'halt'],
    [401, 'validation_error', 'halt'],
    [403, 'restricted_api_key', 'halt'],
    [403, 'validation_error', 'failed'],
    [422, 'invalid_parameter', 'failed'],
    [409, 'invalid_idempotent_request', 'failed'],
    [409, 'concurrent_idempotent_requests', 'retry'],
    [500, 'application_error', 'retry'],
    [503, 'service_unavailable', 'retry'],
  ])('phản hồi %i %s thì xử lý theo kiểu %s', async (status, name, outcome) => {
    reply(status, { statusCode: status, name, message: 'Thông điệp có thể chứa email người nhận' });

    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({ outcome, error: name });
  });

  it('thân phản hồi không đọc được thì ghi mã HTTP', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));

    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({ outcome: 'retry', error: 'http_502' });
  });

  it('tên lỗi không đúng dạng mã thì không lưu nguyên văn', async () => {
    reply(400, { name: 'Lỗi với tenant@example.test' });

    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({ outcome: 'failed', error: 'http_400' });
  });

  it('phản hồi thành công nhưng thiếu mã thư thì thử lại lượt sau', async () => {
    reply(200, {});

    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({
      outcome: 'retry',
      error: 'invalid_response',
    });
  });

  it('lỗi mạng hoặc quá thời gian chờ thì thử lại lượt sau', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({
      outcome: 'retry',
      error: 'network_error',
    });

    fetchMock.mockRejectedValueOnce(new DOMException('The operation timed out', 'TimeoutError'));
    await expect(new ResendEmailClient(config).send(email)).resolves.toEqual({ outcome: 'retry', error: 'timeout' });
  });
});
