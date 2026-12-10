import { DEMO_HASH, DEMO_PASSWORD, startAuthApp, type AuthApp } from './support/auth-app';

const U = { admin: '00000000-0000-4000-8000-000000000101', accountant: '00000000-0000-4000-8000-000000000103' };

/**
 * TC-04-21, TC-04-38 cần đăng nhập thật (cookie, phiên trong CSDL): tài khoản mới phải đổi mật khẩu tạm,
 * tài khoản bị khóa không đăng nhập được. Các ca còn lại của US-04 ở us-04-users.spec.ts.
 */
describe('US-04: đăng nhập tài khoản nhân viên mới và tài khoản bị khóa (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.admin}', 'quantri01', '${DEMO_HASH}', 'Quản trị hệ thống', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false);
      insert into public.user_roles (user_id, role) values ('${U.admin}', 'SYSTEM_ADMIN'), ('${U.accountant}', 'ACCOUNTANT');
    `);
  });

  afterAll(async () => {
    await t?.close();
  });

  it('TC-04-21: tài khoản mới đăng nhập bằng mật khẩu tạm bị buộc đổi mật khẩu; đổi xong thì có vai trò Quản lý và Kế toán', async () => {
    const admin = await t.login('quantri01');
    const created = await admin
      .post('/api/v1/users')
      .send({ username: 'ketoan02', fullName: 'Lê Thị Thu', roles: ['MANAGER', 'ACCOUNTANT'] })
      .expect(201);
    const temporaryPassword = created.body.data.temporaryPassword as string;

    const staff = t.browser();
    const login = await staff.post('/api/v1/auth/login').send({ username: 'ketoan02', password: temporaryPassword }).expect(200);
    expect(login.body.data).toMatchObject({ username: 'ketoan02', mustChangePassword: true });

    const blocked = await staff.patch('/api/v1/me/profile').send({ phone: '0912345678' }).expect(403);
    expect(blocked.body.error).toMatchObject({ code: 'PASSWORD_CHANGE_REQUIRED', message: 'Bạn cần đổi mật khẩu trước khi tiếp tục' });

    await staff.post('/api/v1/auth/change-password').send({ currentPassword: temporaryPassword, newPassword: 'MatKhauMoi2026' }).expect(204);
    const me = await staff.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.mustChangePassword).toBe(false);
    expect([...(me.body.data.roles as string[])].sort((a, b) => a.localeCompare(b))).toEqual(['ACCOUNTANT', 'MANAGER']);
    await staff.patch('/api/v1/me/profile').send({ phone: '0912345678' }).expect(200);
  });

  it('TC-04-38: tài khoản đã bị Quản trị hệ thống khóa không đăng nhập được, báo "Tài khoản đã bị khóa"', async () => {
    const admin = await t.login('quantri01');
    await admin.post(`/api/v1/users/${U.accountant}/lock`).send({ reason: 'Nghỉ việc' }).expect(200);

    const res = await t.browser().post('/api/v1/auth/login').send({ username: 'ketoan01', password: DEMO_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa' });
  });
});
