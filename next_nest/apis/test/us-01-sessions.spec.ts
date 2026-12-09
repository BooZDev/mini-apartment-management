import fs from 'node:fs';
import path from 'node:path';
import { PGlite, types } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import type { DataSource, EntityManager } from 'typeorm';
import type sessionConfig from 'src/auth/config/session.config';
import { LoginAttemptsService } from 'src/auth/services/login-attempts.service';
import { SessionService } from 'src/auth/services/session.service';

jest.setTimeout(60_000);

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');
const USER_ID = '01000000-0000-4000-8000-000000000001';
const CONFIG = {
  secure: false,
  accessCookie: 'access_token',
  refreshCookie: 'refresh_token',
  refreshPath: '/api/v1/auth',
  accessSeconds: 900,
  idleSeconds: 1800,
  maxSeconds: 43_200,
  reuseGraceSeconds: 15,
} as ReturnType<typeof sessionConfig>;

describe('US-01: chặn đăng nhập sai và phiên đăng nhập (PGlite)', () => {
  let db: PGlite;
  let source: DataSource;

  beforeAll(async () => {
    // BIGINT đọc thành number như cấu hình pg-types của API
    db = await PGlite.create({ extensions: { btree_gist }, parsers: { [types.INT8]: (value: string) => Number(value) } });
    await db.exec('create role anon nologin; create role authenticated nologin');
    for (const file of fs.readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
    }
    await db.query(
      `insert into public.users (id, username, full_name, password_hash, status)
       values ($1, 'ketoan01', 'Kế toán thử', 'fixture', 'ACTIVE')`,
      [USER_ID],
    );
    const query = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;
    source = { query, manager: { query } } as unknown as DataSource;
  });

  afterAll(async () => {
    await db.close();
  });

  describe('chặn theo cặp tên đăng nhập và IP (AC-01-10)', () => {
    const attempts = () => new LoginAttemptsService(source);
    const failTimes = async (service: LoginAttemptsService, username: string, ip: string, times: number) => {
      for (let i = 0; i < times; i++) await service.recordFailure(username, ip);
    };
    const row = async (username: string, ip: string) =>
      (
        await db.query<{ failed_count: number; locked: boolean }>(
          `select failed_count, coalesce(locked_until > now(), false) as locked
             from public.login_attempts where username_normalized = $1 and client_ip = $2`,
          [username, ip],
        )
      ).rows[0];

    beforeEach(async () => {
      await db.exec('delete from public.login_attempts');
    });

    it('sai 4 lần chưa chặn, sai lần thứ 5 thì chặn máy đó', async () => {
      const service = attempts();
      await failTimes(service, 'ketoan01', '203.0.113.10', 4);
      await expect(service.assertNotLocked('ketoan01', '203.0.113.10')).resolves.toBeUndefined();

      await service.recordFailure('ketoan01', '203.0.113.10');
      await expect(service.assertNotLocked('ketoan01', '203.0.113.10')).rejects.toMatchObject({
        code: 'TOO_MANY_LOGIN_ATTEMPTS',
      });
      expect(await row('ketoan01', '203.0.113.10')).toEqual({ failed_count: 5, locked: true });
    });

    it('máy khác vẫn đăng nhập được với cùng tên', async () => {
      const service = attempts();
      await failTimes(service, 'ketoan01', '203.0.113.10', 5);

      await expect(service.assertNotLocked('ketoan01', '198.51.100.7')).resolves.toBeUndefined();
    });

    it('tên đăng nhập viết hoa hoặc có khoảng trắng tính chung một lượt đếm', async () => {
      const service = attempts();
      await failTimes(service, ' KeToan01 ', '203.0.113.10', 3);
      await failTimes(service, 'KETOAN01', '203.0.113.10', 2);

      await expect(service.assertNotLocked('ketoan01', '203.0.113.10')).rejects.toMatchObject({
        code: 'TOO_MANY_LOGIN_ATTEMPTS',
      });
    });

    it('tên không tồn tại cũng bị đếm và chặn như tên có thật', async () => {
      const service = attempts();
      await failTimes(service, 'khongtontai', '203.0.113.10', 5);

      await expect(service.assertNotLocked('khongtontai', '203.0.113.10')).rejects.toMatchObject({
        code: 'TOO_MANY_LOGIN_ATTEMPTS',
      });
    });

    it('hết 15 phút chặn thì đăng nhập lại được, lần sai kế tiếp đếm lại từ 1', async () => {
      const service = attempts();
      await failTimes(service, 'ketoan01', '203.0.113.10', 5);
      await db.exec(`update public.login_attempts set locked_until = now() - interval '1 second',
                       first_failed_at = now() - interval '16 minutes'`);

      await expect(service.assertNotLocked('ketoan01', '203.0.113.10')).resolves.toBeUndefined();
      await service.recordFailure('ketoan01', '203.0.113.10');
      expect(await row('ketoan01', '203.0.113.10')).toEqual({ failed_count: 1, locked: false });
    });

    it('lần sai đầu đã quá 15 phút thì không cộng dồn', async () => {
      const service = attempts();
      await failTimes(service, 'ketoan01', '203.0.113.10', 4);
      await db.exec(`update public.login_attempts set first_failed_at = now() - interval '16 minutes'`);

      await service.recordFailure('ketoan01', '203.0.113.10');
      expect(await row('ketoan01', '203.0.113.10')).toEqual({ failed_count: 1, locked: false });
    });

    it('đăng nhập đúng xóa lượt đếm của đúng cặp tên và IP', async () => {
      const service = attempts();
      await failTimes(service, 'ketoan01', '203.0.113.10', 3);
      await failTimes(service, 'ketoan01', '198.51.100.7', 2);

      await service.clear(' KETOAN01', '203.0.113.10');
      expect(await row('ketoan01', '203.0.113.10')).toBeUndefined();
      expect(await row('ketoan01', '198.51.100.7')).toEqual({ failed_count: 2, locked: false });
    });

    it('một tên bị sai 30 lần từ nhiều IP trong 15 phút thì ghi cảnh báo một lần', async () => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      try {
        const service = attempts();
        for (let i = 1; i <= 7; i++) await failTimes(service, 'ketoan01', `203.0.113.${i}`, 5);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain('"ketoan01"');
      } finally {
        warn.mockRestore();
      }
    });
  });

  describe('xoay vòng refresh token', () => {
    const sessions = () => new SessionService(new JwtService({ secret: 'us-01-local-test-secret-0123456789abcdef' }), CONFIG, source);
    const manager = () => source.manager as EntityManager;

    async function login(service: SessionService) {
      const cookies: Record<string, string> = {};
      const res = { cookie: (name: string, value: string) => (cookies[name] = value) } as unknown as Response;
      await service.create(res, USER_ID, 1);
      return cookies;
    }
    const requestWith = (refresh: string | undefined) => ({ cookies: { refresh_token: refresh } }) as unknown as Request;

    beforeEach(async () => {
      await db.exec('delete from public.user_sessions');
    });

    it('đăng nhập tạo phiên, đặt cookie và chỉ lưu mã băm của token', async () => {
      const service = sessions();
      const cookies = await login(service);
      const [sessionId, secret] = cookies.refresh_token.split('.');

      expect(cookies.access_token).toBeDefined();
      const stored = (await db.query<{ refresh_token_hash: string }>(
        `select refresh_token_hash from public.user_sessions where id = $1`,
        [sessionId],
      )).rows[0];
      expect(stored.refresh_token_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(stored.refresh_token_hash).not.toContain(secret);
    });

    it('token hợp lệ được đổi sang token mới', async () => {
      const service = sessions();
      const cookies = await login(service);
      const [sessionId] = cookies.refresh_token.split('.');

      const result = await service.rotate(manager(), requestWith(cookies.refresh_token));
      expect(result).toMatchObject({ ok: true, userId: USER_ID, sessionId });
      const next = result.ok ? `${sessionId}.${result.secret}` : '';
      await expect(service.rotate(manager(), requestWith(next))).resolves.toMatchObject({ ok: true });
    });

    it('hai tab làm mới cùng lúc bằng token cũ trong 15 giây không bị coi là đánh cắp', async () => {
      const service = sessions();
      const cookies = await login(service);

      await expect(service.rotate(manager(), requestWith(cookies.refresh_token))).resolves.toMatchObject({ ok: true });
      await expect(service.rotate(manager(), requestWith(cookies.refresh_token))).resolves.toMatchObject({ ok: true });
    });

    it('token cũ dùng lại sau thời gian cho phép thì báo dùng lại để hủy phiên', async () => {
      const service = sessions();
      const cookies = await login(service);
      const [sessionId] = cookies.refresh_token.split('.');
      await service.rotate(manager(), requestWith(cookies.refresh_token));
      await db.exec(`update public.user_sessions set rotated_at = now() - interval '16 seconds'`);

      await expect(service.rotate(manager(), requestWith(cookies.refresh_token))).resolves.toEqual({
        ok: false,
        sessionId,
        reused: true,
      });
    });

    it.each([
      ['đã đăng xuất', `revoked_at = now()`],
      ['quá 12 giờ từ khi đăng nhập', `created_at = now() - interval '13 hours', expires_at = now() - interval '1 hour'`],
      ['30 phút không hoạt động', `last_seen_at = now() - interval '31 minutes'`],
    ])('phiên %s thì không làm mới được', async (_case, change) => {
      const service = sessions();
      const cookies = await login(service);
      await db.exec(`update public.user_sessions set ${change}`);

      await expect(service.rotate(manager(), requestWith(cookies.refresh_token))).resolves.toMatchObject({
        ok: false,
        reused: false,
      });
    });

    it.each([undefined, 'khong-dung-dang', `${USER_ID}.ngan`])('cookie %s không hợp lệ thì từ chối', async (value) => {
      await expect(sessions().rotate(manager(), requestWith(value))).resolves.toEqual({ ok: false, reused: false });
    });

    it('kiểm tra phiên ở mỗi yêu cầu theo đúng người dùng và thời gian không hoạt động', async () => {
      const service = sessions();
      const cookies = await login(service);
      const [sessionId] = cookies.refresh_token.split('.');

      await expect(service.touch(sessionId, USER_ID)).resolves.toBe(true);
      await expect(service.touch(sessionId, '01000000-0000-4000-8000-000000000099')).resolves.toBe(false);
      await db.exec(`update public.user_sessions set last_seen_at = now() - interval '31 minutes'`);
      await expect(service.touch(sessionId, USER_ID)).resolves.toBe(false);
    });
  });
});
