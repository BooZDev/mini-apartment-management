import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvironmentVariables } from 'src/config/env.validation';

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 10_000;

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  // Resend giữ khóa 24 giờ: gửi lại cùng khóa và cùng nội dung thì không tạo thư thứ hai
  idempotencyKey: string;
}

// sent: Resend đã nhận thư. retry: lỗi tạm thời, lượt sau gửi lại.
// failed: thư này không gửi được, thôi gửi. halt: lỗi khóa API hoặc hạn mức, dừng cả lượt và giữ thư chờ.
export type SendOutcome =
  | { outcome: 'sent'; id: string }
  | { outcome: 'retry' | 'failed' | 'halt'; error: string };

// Chỉ giữ tên lỗi dạng mã (rate_limit_exceeded...). Thông điệp lỗi của Resend có thể chứa email người nhận
const ERROR_NAME = /^[a-z][a-z0-9_]{0,59}$/;
const RETRY_NAMES = new Set(['concurrent_idempotent_requests', 'resource_locked']);

function classify(status: number, name: string): 'retry' | 'failed' | 'halt' {
  // 429: quá tốc độ hoặc hết hạn mức ngày, tháng. 401, 403 (trừ validation_error): khóa API sai, bị khóa, thiếu quyền
  if (status === 429 || status === 401 || (status === 403 && name !== 'validation_error')) return 'halt';
  if (status >= 500 || RETRY_NAMES.has(name)) return 'retry';
  // 403 validation_error: người nhận không được phép (tên miền chưa xác minh) hoặc người gửi sai
  return 'failed';
}

@Injectable()
export class ResendEmailClient {
  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  async send(email: OutgoingEmail): Promise<SendOutcome> {
    let response: Response;
    try {
      response = await fetch(RESEND_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.get('RESEND_API_KEY', { infer: true })}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': email.idempotencyKey,
        },
        body: JSON.stringify({
          from: this.config.get('EMAIL_FROM', { infer: true }),
          to: [email.to],
          subject: email.subject,
          text: email.text,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      return { outcome: 'retry', error: (error as Error).name === 'TimeoutError' ? 'timeout' : 'network_error' };
    }

    const body = (await response.json().catch(() => null)) as { id?: unknown; name?: unknown } | null;
    if (response.ok) {
      return typeof body?.id === 'string' && body.id.length > 0 && body.id.length <= 100
        ? { outcome: 'sent', id: body.id }
        : { outcome: 'retry', error: 'invalid_response' };
    }
    const name = typeof body?.name === 'string' && ERROR_NAME.test(body.name) ? body.name : `http_${response.status}`;
    return { outcome: classify(response.status, name), error: name };
  }
}
