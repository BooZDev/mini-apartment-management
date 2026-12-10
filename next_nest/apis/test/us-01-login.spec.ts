import * as bcrypt from 'bcryptjs';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import type { DataSource } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { AuthService } from 'src/auth/auth.service';
import { ALLOW_PASSWORD_CHANGE_KEY } from 'src/auth/decorators/allow-password-change.decorator';
import { IS_PUBLIC_KEY } from 'src/auth/decorators/public.decorator';
import { ROLE_KEY } from 'src/auth/decorators/role.decorator';
import { Role } from 'src/auth/enums/role.enum';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth/jwt-auth.guard';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import type { LoginAttemptsService } from 'src/auth/services/login-attempts.service';
import type { SessionService } from 'src/auth/services/session.service';
import type { CurrentUser } from 'src/auth/types/current-user';
import { addDays, vnToday } from 'src/common/utils/date.util';
import { clientIp } from 'src/common/utils/ip.util';
import { UserStatus } from 'src/users/enums/user-status.enum';
import type { AccountRow } from 'src/users/types/account.type';
import { UsersService } from 'src/users/users.service';

jest.setTimeout(30_000);

const PASSWORD = 'Abc@12345';
const IP = '203.0.113.10';

function account(overrides: Partial<AccountRow> = {}): AccountRow {
  return {
    id: 'user-1',
    username: 'quanly01',
    full_name: 'Quản lý thử',
    phone: null,
    email: null,
    status: 'ACTIVE',
    must_change_password: false,
    session_version: 3,
    last_login_at: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
    roles: [Role.MANAGER],
    contract_id: null,
    room_id: null,
    room_code: null,
    primary_occupant_id: null,
    ended_on: null,
    ...overrides,
  };
}

describe('US-01: đăng nhập', () => {
  // AuthService băm một mật khẩu giả (bcrypt 12 vòng) khi khởi tạo: tạo một lần cho cả bộ test
  const users = new UsersService({} as DataSource, {} as AuditLogsService);
  const findCredentials = jest.spyOn(users, 'findCredentials');
  const findAccount = jest.spyOn(users, 'findAccount');
  const attempts = { assertNotLocked: jest.fn(), recordFailure: jest.fn(), clear: jest.fn() };
  const sessions = {
    rotate: jest.fn(),
    revoke: jest.fn(),
    clearCookies: jest.fn(),
    setAccessCookie: jest.fn(),
    setRefreshCookie: jest.fn(),
    touch: jest.fn(),
    sessionIdOf: jest.fn(),
  };
  const transaction = jest.fn((work: (manager: unknown) => Promise<unknown>) => work({}));
  const service = new AuthService(
    { transaction } as unknown as DataSource,
    users,
    attempts as unknown as LoginAttemptsService,
    sessions as unknown as SessionService,
  );
  let passwordHash: string;

  beforeAll(async () => {
    // bcrypt so được hash ở mọi số vòng; 4 vòng cho nhanh, đăng nhập thật vẫn dùng hashPassword 12 vòng
    passwordHash = await bcrypt.hash(PASSWORD, 4);
  });

  beforeEach(() => {
    for (const mock of [...Object.values(attempts), ...Object.values(sessions), findCredentials, findAccount]) {
      mock.mockReset();
    }
    findCredentials.mockResolvedValue({ id: 'user-1', password_hash: passwordHash });
    findAccount.mockResolvedValue(account());
    attempts.assertNotLocked.mockResolvedValue(undefined);
    attempts.recordFailure.mockResolvedValue(undefined);
    attempts.clear.mockResolvedValue(undefined);
    sessions.revoke.mockResolvedValue(undefined);
    sessions.touch.mockResolvedValue(true);
  });

  const setup = () => ({ service, findCredentials, findAccount, attempts, sessions });

  describe('kiểm tra tên đăng nhập và mật khẩu', () => {
    it('AC-01-01: đúng mật khẩu thì xóa lượt sai của máy này và trả mã tài khoản', async () => {
      const { service, attempts } = setup();

      await expect(service.validateUser('quanly01', PASSWORD, IP)).resolves.toEqual({ id: 'user-1' });
      expect(attempts.assertNotLocked).toHaveBeenCalledWith('quanly01', IP);
      expect(attempts.clear).toHaveBeenCalledWith('quanly01', IP);
      expect(attempts.recordFailure).not.toHaveBeenCalled();
    });

    it('AC-01-02: sai mật khẩu thì ghi một lượt sai và báo lỗi chung', async () => {
      const { service, attempts, findAccount } = setup();

      await expect(service.validateUser('quanly01', 'Sai@12345', IP)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
      expect(attempts.recordFailure).toHaveBeenCalledWith('quanly01', IP);
      expect(attempts.clear).not.toHaveBeenCalled();
      expect(findAccount).not.toHaveBeenCalled();
    });

    it('AC-01-03: tên không tồn tại cũng ghi lượt sai và trả cùng lỗi như sai mật khẩu', async () => {
      const { service, attempts, findCredentials } = setup();
      findCredentials.mockResolvedValue(null);

      await expect(service.validateUser('khongtontai', PASSWORD, IP)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
      expect(attempts.recordFailure).toHaveBeenCalledWith('khongtontai', IP);
    });

    it('mật khẩu đúng nhưng tài khoản vừa bị xóa thì báo lỗi chung, không lộ lý do', async () => {
      const { service, attempts, findAccount } = setup();
      findAccount.mockResolvedValue(null);

      await expect(service.validateUser('quanly01', PASSWORD, IP)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
      expect(attempts.clear).toHaveBeenCalledWith('quanly01', IP);
    });

    it('AC-01-10: máy đang bị chặn thì từ chối trước khi đọc mật khẩu', async () => {
      const { service, attempts, findCredentials } = setup();
      attempts.assertNotLocked.mockRejectedValue(Object.assign(new Error('chặn'), { code: 'TOO_MANY_LOGIN_ATTEMPTS' }));

      await expect(service.validateUser('ketoan01', PASSWORD, IP)).rejects.toMatchObject({
        code: 'TOO_MANY_LOGIN_ATTEMPTS',
      });
      expect(findCredentials).not.toHaveBeenCalled();
      expect(attempts.recordFailure).not.toHaveBeenCalled();
    });

    it('AC-01-05: tài khoản bị khóa tay chỉ báo khóa khi mật khẩu đúng', async () => {
      const { service, findAccount } = setup();
      findAccount.mockResolvedValue(account({ status: 'LOCKED' }));

      await expect(service.validateUser('quanly01', PASSWORD, IP)).rejects.toMatchObject({ code: 'ACCOUNT_LOCKED' });
      await expect(service.validateUser('quanly01', 'Sai@12345', IP)).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
    });

    it('AC-01-05: người thuê có hợp đồng kết thúc quá 30 ngày bị khóa', async () => {
      const { service, findAccount } = setup();
      findAccount.mockResolvedValue(
        account({ roles: [Role.TENANT], contract_id: 'c-102', ended_on: addDays(vnToday(), -31) }),
      );

      await expect(service.validateUser('nguoithue_p102', PASSWORD, IP)).rejects.toMatchObject({
        code: 'ACCOUNT_LOCKED',
      });
    });

    it('AC-01-09: hợp đồng kết thúc chưa quá 30 ngày vẫn đăng nhập được', async () => {
      const { service, findAccount } = setup();
      findAccount.mockResolvedValue(
        account({ roles: [Role.TENANT], contract_id: 'c-105', ended_on: addDays(vnToday(), -30) }),
      );

      await expect(service.validateUser('nguoithue_p105', PASSWORD, IP)).resolves.toEqual({ id: 'user-1' });
    });
  });

  describe('kiểm tra phiên ở mỗi yêu cầu', () => {
    const payload = { sub: 'user-1', sid: 'session-1', sv: 3 };

    it('trả người dùng với vai trò đọc lại từ CSDL', async () => {
      const { service, findAccount } = setup();
      findAccount.mockResolvedValue(account({ roles: [Role.OWNER, Role.MANAGER] }));

      await expect(service.validateSession(payload)).resolves.toMatchObject({
        id: 'user-1',
        roles: [Role.OWNER, Role.MANAGER],
        status: UserStatus.ACTIVE,
        sessionId: 'session-1',
      });
    });

    it.each([
      ['phiên đã hủy hoặc hết hạn', { touch: false }],
      ['mật khẩu đã đổi (session_version tăng)', { version: 4 }],
      ['tài khoản đã khóa', { status: 'LOCKED' as const }],
      ['không còn tài khoản', { missing: true }],
    ])('từ chối khi %s', async (_case, change: { touch?: boolean; version?: number; status?: 'LOCKED'; missing?: boolean }) => {
      const { service, findAccount, sessions } = setup();
      sessions.touch.mockResolvedValue(change.touch ?? true);
      findAccount.mockResolvedValue(
        change.missing ? null : account({ session_version: change.version ?? 3, status: change.status ?? 'ACTIVE' }),
      );

      await expect(service.validateSession(payload)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it('từ chối token thiếu trường hoặc sai kiểu', async () => {
      const { service, findAccount } = setup();
      await expect(service.validateSession({ sub: 'user-1', sid: 'session-1', sv: '3' } as never)).rejects.toMatchObject({
        code: 'UNAUTHENTICATED',
      });
      expect(findAccount).not.toHaveBeenCalled();
    });
  });

  describe('làm mới phiên', () => {
    const req = {} as Request;
    const res = {} as Response;

    it('refresh token cũ bị dùng lại thì hủy cả phiên và xóa cookie', async () => {
      const { service, sessions } = setup();
      sessions.rotate.mockResolvedValue({ ok: false, sessionId: 'session-1', reused: true });

      await expect(service.refresh(req, res)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
      expect(sessions.revoke).toHaveBeenCalledWith('session-1');
      expect(sessions.clearCookies).toHaveBeenCalledWith(res);
    });

    it('phiên hết hạn thì chỉ xóa cookie, không hủy thêm', async () => {
      const { service, sessions } = setup();
      sessions.rotate.mockResolvedValue({ ok: false, sessionId: 'session-1', reused: false });

      await expect(service.refresh(req, res)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
      expect(sessions.revoke).not.toHaveBeenCalled();
      expect(sessions.clearCookies).toHaveBeenCalledWith(res);
    });

    it('tài khoản bị khóa giữa chừng thì hủy phiên khi làm mới', async () => {
      const { service, sessions, findAccount } = setup();
      const expiresAt = new Date(Date.now() + 3_600_000);
      sessions.rotate.mockResolvedValue({ ok: true, userId: 'user-1', sessionId: 'session-1', secret: 's', expiresAt });
      findAccount.mockResolvedValue(account({ status: 'LOCKED' }));

      await expect(service.refresh(req, res)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
      expect(sessions.revoke).toHaveBeenCalledWith('session-1');
      expect(sessions.setAccessCookie).not.toHaveBeenCalled();
    });

    it('thành công thì đặt lại cả hai cookie với phiên bản mật khẩu hiện tại', async () => {
      const { service, sessions } = setup();
      const expiresAt = new Date(Date.now() + 3_600_000);
      sessions.rotate.mockResolvedValue({ ok: true, userId: 'user-1', sessionId: 'session-1', secret: 'moi', expiresAt });

      await expect(service.refresh(req, res)).resolves.toMatchObject({ id: 'user-1' });
      expect(sessions.setAccessCookie).toHaveBeenCalledWith(res, { sub: 'user-1', sid: 'session-1', sv: 3 }, expiresAt);
      expect(sessions.setRefreshCookie).toHaveBeenCalledWith(res, 'session-1', 'moi', expiresAt);
    });
  });
});

describe('US-01: phân quyền theo vai trò', () => {
  function context(user: Partial<CurrentUser> | undefined): ExecutionContext {
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
  }

  function reflectorWith(values: Record<string, unknown>): Reflector {
    return { getAllAndOverride: (key: string) => values[key] } as unknown as Reflector;
  }

  it('route không yêu cầu vai trò thì cho qua', () => {
    expect(new RoleGuard(reflectorWith({})).canActivate(context({ roles: [Role.TENANT] }))).toBe(true);
  });

  it('AC-01-08: người thuê mở chức năng của Quản lý bị từ chối', () => {
    const guard = new RoleGuard(reflectorWith({ [ROLE_KEY]: [Role.MANAGER] }));
    expect(() => guard.canActivate(context({ roles: [Role.TENANT] }))).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
  });

  it('AC-01-06: người giữ hai vai trò dùng được chức năng của cả hai', () => {
    const user = { roles: [Role.OWNER, Role.MANAGER] };
    expect(new RoleGuard(reflectorWith({ [ROLE_KEY]: [Role.OWNER] })).canActivate(context(user))).toBe(true);
    expect(new RoleGuard(reflectorWith({ [ROLE_KEY]: [Role.MANAGER] })).canActivate(context(user))).toBe(true);
    expect(() => new RoleGuard(reflectorWith({ [ROLE_KEY]: [Role.ACCOUNTANT] })).canActivate(context(user))).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
  });

  it('route cho phép nhiều vai trò thì chỉ cần giữ một trong số đó', () => {
    const guard = new RoleGuard(reflectorWith({ [ROLE_KEY]: [Role.MANAGER, Role.ACCOUNTANT] }));
    expect(guard.canActivate(context({ roles: [Role.ACCOUNTANT] }))).toBe(true);
    expect(() => guard.canActivate(context({ roles: [Role.TENANT] }))).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
  });

  it('AC-01-07: chưa đăng nhập thì báo cần đăng nhập', () => {
    const guard = new RoleGuard(reflectorWith({ [ROLE_KEY]: [Role.MANAGER] }));
    expect(() => guard.canActivate(context(undefined))).toThrow(expect.objectContaining({ code: 'UNAUTHENTICATED' }));
  });

  describe('guard đăng nhập toàn cục', () => {
    const user = { id: 'user-1', roles: [Role.MANAGER], mustChangePassword: false } as CurrentUser;

    it('route công khai không cần token', () => {
      expect(new JwtAuthGuard(reflectorWith({ [IS_PUBLIC_KEY]: true })).canActivate(context(undefined))).toBe(true);
    });

    it('AC-01-07: không có người dùng hợp lệ thì báo cần đăng nhập', () => {
      const guard = new JwtAuthGuard(reflectorWith({}));
      expect(() => guard.handleRequest(null, false, undefined, context(undefined))).toThrow(
        expect.objectContaining({ code: 'UNAUTHENTICATED' }),
      );
      expect(() => guard.handleRequest(new Error('jwt expired'), false, undefined, context(undefined))).toThrow(
        expect.objectContaining({ code: 'UNAUTHENTICATED' }),
      );
    });

    it('tài khoản dùng mật khẩu được cấp chỉ gọi được các route đổi mật khẩu', () => {
      const mustChange = { ...user, mustChangePassword: true };
      expect(() => new JwtAuthGuard(reflectorWith({})).handleRequest(null, mustChange, undefined, context(mustChange))).toThrow(
        expect.objectContaining({ code: 'PASSWORD_CHANGE_REQUIRED' }),
      );
      const allowed = new JwtAuthGuard(reflectorWith({ [ALLOW_PASSWORD_CHANGE_KEY]: true }));
      expect(allowed.handleRequest(null, mustChange, undefined, context(mustChange))).toBe(mustChange);
    });

    it('người dùng hợp lệ thì cho qua', () => {
      expect(new JwtAuthGuard(reflectorWith({})).handleRequest(null, user, undefined, context(user))).toBe(user);
    });
  });
});

describe('US-01: IP dùng để đếm đăng nhập sai', () => {
  const ipOf = (ip: string | undefined, remote?: string) =>
    clientIp({ ip, socket: { remoteAddress: remote } } as unknown as Request);

  it('IPv4 giữ nguyên, IPv4 dạng IPv6 đổi về IPv4', () => {
    expect(ipOf('203.0.113.10')).toBe('203.0.113.10');
    expect(ipOf('::ffff:203.0.113.10')).toBe('203.0.113.10');
  });

  it('IPv6 gộp theo dải /64 để đổi địa chỉ trong dải không né được giới hạn', () => {
    expect(ipOf('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64');
    expect(ipOf('2001:DB8:1:2:bbbb:cccc:dddd:eeee')).toBe('2001:db8:1:2::/64');
  });

  it('không đọc được IP thì gộp vào một nhóm chung', () => {
    expect(ipOf(undefined, undefined)).toBe('unknown');
    expect(ipOf('khong-phai-ip')).toBe('unknown');
    expect(ipOf(undefined, '198.51.100.7')).toBe('198.51.100.7');
  });
});
