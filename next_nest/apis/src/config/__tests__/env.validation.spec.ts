import 'reflect-metadata';
import { validateEnv } from '../env.validation';

describe('US-34: cấu hình gửi email', () => {
  const base = {
    DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:54329/postgres',
    JWT_SECRET: 'local-test-secret-0123456789abcdefghij',
  };

  it('mặc định tắt email và không cần khóa Resend', () => {
    expect(validateEnv(base).EMAIL_NOTIFICATIONS).toBe('off');
    expect(validateEnv({ ...base, EMAIL_NOTIFICATIONS: 'mock' }).EMAIL_NOTIFICATIONS).toBe('mock');
  });

  it('chế độ resend bắt buộc RESEND_API_KEY', () => {
    expect(() => validateEnv({ ...base, EMAIL_NOTIFICATIONS: 'resend' })).toThrow(/RESEND_API_KEY/);
    expect(() => validateEnv({ ...base, EMAIL_NOTIFICATIONS: 'resend', RESEND_API_KEY: '' })).toThrow(
      /RESEND_API_KEY/,
    );
  });

  it('từ chối khóa không phải của Resend và không in giá trị khóa', () => {
    const run = () => validateEnv({ ...base, EMAIL_NOTIFICATIONS: 'resend', RESEND_API_KEY: 'sk_live_bimat' });
    expect(run).toThrow(/RESEND_API_KEY/);
    expect(run).not.toThrow(/sk_live_bimat/);
  });

  it('có khóa thì dùng người gửi mặc định của Resend', () => {
    const env = validateEnv({ ...base, EMAIL_NOTIFICATIONS: 'resend', RESEND_API_KEY: 're_test_123' });
    expect(env.EMAIL_NOTIFICATIONS).toBe('resend');
    expect(env.EMAIL_FROM).toBe('ASHES <onboarding@resend.dev>');
  });

  it.each(['thongbao@ashes.example', 'ASHES <thongbao@ashes.example>'])('chấp nhận người gửi %s', (from) => {
    expect(validateEnv({ ...base, EMAIL_FROM: from }).EMAIL_FROM).toBe(from);
  });

  it.each(['ashes', 'ASHES <thongbao>', 'a@b.c, d@e.f'])('từ chối người gửi %s', (from) => {
    expect(() => validateEnv({ ...base, EMAIL_FROM: from })).toThrow(/EMAIL_FROM/);
  });

  it('từ chối chế độ email không hỗ trợ', () => {
    expect(() => validateEnv({ ...base, EMAIL_NOTIFICATIONS: 'smtp' })).toThrow(/EMAIL_NOTIFICATIONS/);
  });
});
