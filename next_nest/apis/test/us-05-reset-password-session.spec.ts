import { comparePassword } from 'src/common/utils/password.util';
import { DEMO_HASH, DEMO_PASSWORD, startAuthApp, type AuthApp } from './support/auth-app';

const IDS = {
  admin: '00000000-0000-4000-8000-000000000001',
  manager: '00000000-0000-4000-8000-000000000002',
  accountant: '00000000-0000-4000-8000-000000000003',
  owner: '00000000-0000-4000-8000-000000000004',
  tenant101: '00000000-0000-4000-8000-000000000006',
  room101: '00000000-0000-4000-8000-000000000011',
  occ101: '00000000-0000-4000-8000-000000000021',
  missing: '00000000-0000-4000-8000-0000000000ff',
};

const FORBIDDEN = { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' };
const resetPath = (userId: string) => `/api/v1/users/${userId}/reset-password`;

/**
 * TC-05-01 đến TC-05-10 trên phiên đăng nhập thật (cookie, JWT, phiên trong CSDL). TC-05-11 đến TC-05-13 ở
 * us-05-reset-password.spec.ts. Các test chạy theo thứ tự của tc-05: TC-05-10 đếm nhật ký của các test trước.
 */
describe('US-05: đặt lại mật khẩu, đăng nhập và phiên thật (PGlite)', () => {
  let t: AuthApp;
  const temporaryPasswords: string[] = [];

  beforeAll(async () => {
    t = await startAuthApp(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.admin}', 'quantri01', '${DEMO_HASH}', 'Quản trị hệ thống', 'ACTIVE', false),
        ('${IDS.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
        ('${IDS.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
        ('${IDS.owner}', 'chunha01', '${DEMO_HASH}', 'Chủ nhà', 'ACTIVE', false),
        ('${IDS.tenant101}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${IDS.admin}', 'SYSTEM_ADMIN'), ('${IDS.manager}', 'MANAGER'), ('${IDS.accountant}', 'ACCOUNTANT'),
             ('${IDS.owner}', 'OWNER'), ('${IDS.tenant101}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room101}', 'P101', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${IDS.occ101}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('00000000-0000-4000-8000-000000000031', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}',
              '${IDS.tenant101}', '2026-01-01', '2026-01-01', '2027-12-31', 3000000, 3000000, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('00000000-0000-4000-8000-000000000031', '${IDS.occ101}', true, '2026-01-01');
    `);
  });

  afterAll(async () => {
    await t?.close();
  });

  const hashOf = async (id: string) =>
    (await t.db.query<{ password_hash: string }>(`select password_hash from public.users where id = $1`, [id])).rows[0]
      .password_hash;

  const resetBy = async (actor: Awaited<ReturnType<AuthApp['login']>>, userId: string) => {
    const res = await actor.post(resetPath(userId)).send({}).expect(200);
    const temporaryPassword = res.body.data.temporaryPassword as string;
    expect(temporaryPassword).toMatch(/^[A-Za-z0-9]{12}$/);
    temporaryPasswords.push(temporaryPassword);
    return temporaryPassword;
  };

  const expectLoginRejected = async (username: string, password: string) => {
    const res = await t.browser().post('/api/v1/auth/login').send({ username, password });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({ code: 'INVALID_CREDENTIALS', message: 'Tài khoản hoặc mật khẩu không chính xác' });
  };

  it('TC-05-01, TC-05-02: Quản lý đặt lại cho người thuê; phiên cũ, mật khẩu cũ hết hiệu lực; mật khẩu tạm buộc đổi mật khẩu', async () => {
    const tenantOldSession = await t.login('nguoithue_p101');
    const manager = await t.login('quanly01');

    const temporaryPassword = await resetBy(manager, IDS.tenant101);

    // Phiên mở trước khi đặt lại bị đăng xuất; mật khẩu cũ bị từ chối
    const kicked = await tenantOldSession.get('/api/v1/auth/me').expect(401);
    expect(kicked.body.error).toMatchObject({ code: 'UNAUTHENTICATED' });
    await tenantOldSession.post('/api/v1/auth/refresh').expect(401);
    await expectLoginRejected('nguoithue_p101', DEMO_PASSWORD);

    // Mật khẩu tạm đăng nhập được nhưng chỉ xem thông tin mình và đổi mật khẩu
    const tenant = t.browser();
    const login = await tenant
      .post('/api/v1/auth/login')
      .send({ username: 'nguoithue_p101', password: temporaryPassword })
      .expect(200);
    expect(login.body.data).toMatchObject({ username: 'nguoithue_p101', mustChangePassword: true });
    await tenant.get('/api/v1/auth/me').expect(200);
    const blocked = await tenant.patch('/api/v1/me/profile').send({ phone: '0901112244' }).expect(403);
    expect(blocked.body.error).toMatchObject({
      code: 'PASSWORD_CHANGE_REQUIRED',
      message: 'Bạn cần đổi mật khẩu trước khi tiếp tục',
    });

    // Đổi mật khẩu xong thì dùng được chức năng khác
    await tenant
      .post('/api/v1/auth/change-password')
      .send({ currentPassword: temporaryPassword, newPassword: 'MatKhauMoi2026' })
      .expect(204);
    const me = await tenant.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.mustChangePassword).toBe(false);
    await tenant.patch('/api/v1/me/profile').send({ phone: '0901112244' }).expect(200);
  });

  it('TC-05-05: Quản lý đặt lại cho nhân viên bị 403; nhân viên vẫn đăng nhập bằng mật khẩu đang dùng', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.post(resetPath(IDS.accountant)).send({}).expect(403);
    expect(res.body.error).toMatchObject(FORBIDDEN);
    expect(await hashOf(IDS.accountant)).toBe(DEMO_HASH);
    await t.login('ketoan01');
  });

  it('TC-05-06: Kế toán, Chủ nhà, người thuê đặt lại cho người thuê đều bị 403', async () => {
    const before = await hashOf(IDS.tenant101);
    const actors = [await t.login('ketoan01'), await t.login('chunha01'), await t.login('nguoithue_p101', 'MatKhauMoi2026')];
    for (const actor of actors) {
      const res = await actor.post(resetPath(IDS.tenant101)).send({}).expect(403);
      expect(res.body.error).toMatchObject(FORBIDDEN);
    }
    expect(await hashOf(IDS.tenant101)).toBe(before);
  });

  it('TC-05-03: Quản trị hệ thống đặt lại cho nhân viên; mật khẩu cũ bị từ chối, mật khẩu tạm đăng nhập được', async () => {
    const admin = await t.login('quantri01');
    const temporaryPassword = await resetBy(admin, IDS.accountant);

    await expectLoginRejected('ketoan01', DEMO_PASSWORD);
    expect(await comparePassword(temporaryPassword, await hashOf(IDS.accountant))).toBe(true);
    await t.login('ketoan01', temporaryPassword);
  });

  it('TC-05-07: Quản trị hệ thống tự đặt lại cho mình bị 409 "Hãy dùng chức năng đổi mật khẩu"', async () => {
    const admin = await t.login('quantri01');
    const res = await admin.post(resetPath(IDS.admin)).send({}).expect(409);
    expect(res.body.error).toMatchObject({ code: 'CANNOT_RESET_SELF', message: 'Hãy dùng chức năng đổi mật khẩu' });
    expect(await hashOf(IDS.admin)).toBe(DEMO_HASH);
  });

  it('TC-05-08: tài khoản không tồn tại thì 404', async () => {
    const admin = await t.login('quantri01');
    const res = await admin.post(resetPath(IDS.missing)).send({}).expect(404);
    expect(res.body.error).toMatchObject({ code: 'RESOURCE_NOT_FOUND', message: 'Không tìm thấy dữ liệu' });
  });

  it('TC-05-09: chưa đăng nhập thì 401', async () => {
    const res = await t.browser().post(resetPath(IDS.tenant101)).send({}).expect(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
    });
  });

  it('TC-05-10: Chủ nhà xem nhật ký: đúng hai lần đặt lại, không lần nào chứa mật khẩu tạm', async () => {
    const owner = await t.login('chunha01');
    const res = await owner.get('/api/v1/audit-logs').query({ action: 'PASSWORD_RESET' }).expect(200);
    const entries = res.body.data as { actor: { username: string }; summary: string; entityId: string }[];

    expect(entries).toHaveLength(2);
    expect(entries.map((e) => [e.actor.username, e.summary, e.entityId])).toEqual(
      expect.arrayContaining([
        ['quanly01', 'Đặt lại mật khẩu cho nguoithue_p101', IDS.tenant101],
        ['quantri01', 'Đặt lại mật khẩu cho ketoan01', IDS.accountant],
      ]),
    );
    expect(temporaryPasswords).toHaveLength(2);
    const allLogs = JSON.stringify((await t.db.query(`select * from public.audit_logs`)).rows);
    for (const password of temporaryPasswords) expect(allLogs).not.toContain(password);
  });
});
