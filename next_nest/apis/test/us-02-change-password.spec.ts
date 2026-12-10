import { comparePassword } from 'src/common/utils/password.util';
import { DEMO_HASH, DEMO_PASSWORD, startAuthApp, type AuthApp } from './support/auth-app';

const IDS = {
  accountant: '00000000-0000-4000-8000-000000000003',
  manager: '00000000-0000-4000-8000-000000000002',
};

const WEAK = { code: 'WEAK_PASSWORD', message: 'Mật khẩu mới cần ít nhất 8 ký tự, gồm cả chữ và số, khác mật khẩu cũ' };
const CHANGE = '/api/v1/auth/change-password';

describe('US-02: đổi mật khẩu (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${IDS.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${IDS.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.manager}', 'MANAGER');
    `);
  });

  afterAll(async () => {
    await t?.close();
  });

  // Đặt lại mật khẩu ketoan01 về Abc@12345 trước mỗi test case (điều kiện đầu chung của tc-02)
  beforeEach(async () => {
    await t.db.query(`update public.users set password_hash = $2 where id = $1`, [IDS.accountant, DEMO_HASH]);
  });

  const hashOf = async (id: string) =>
    (await t.db.query<{ password_hash: string }>(`select password_hash from public.users where id = $1`, [id])).rows[0]
      .password_hash;

  // Bị từ chối: mật khẩu ketoan01 vẫn là Abc@12345
  const expectUnchanged = async () => {
    expect(await hashOf(IDS.accountant)).toBe(DEMO_HASH);
  };

  it('TC-02-01: đổi thành công; phiên đang dùng giữ nguyên, phiên khác bị đăng xuất; mật khẩu mới đăng nhập được, mật khẩu cũ bị từ chối', async () => {
    const current = await t.login('ketoan01');
    const otherDevice = await t.login('ketoan01');

    await current.post(CHANGE).send({ currentPassword: DEMO_PASSWORD, newPassword: 'Xyz@67890' }).expect(204);

    await current.get('/api/v1/auth/me').expect(200);
    const kicked = await otherDevice.get('/api/v1/auth/me').expect(401);
    expect(kicked.body.error).toMatchObject({ code: 'UNAUTHENTICATED' });
    // Phiên kia bị hủy hẳn: không làm mới lại được bằng refresh token
    await otherDevice.post('/api/v1/auth/refresh').expect(401);
    await otherDevice.get('/api/v1/auth/me').expect(401);

    await t.login('ketoan01', 'Xyz@67890');
    const old = await t.browser().post('/api/v1/auth/login').send({ username: 'ketoan01', password: DEMO_PASSWORD });
    expect(old.status).toBe(401);
    expect(old.body.error).toMatchObject({ code: 'INVALID_CREDENTIALS', message: 'Tài khoản hoặc mật khẩu không chính xác' });
  });

  it('TC-02-02: mật khẩu hiện tại sai thì không đổi, báo "Mật khẩu hiện tại không đúng"', async () => {
    const agent = await t.login('ketoan01');
    const res = await agent.post(CHANGE).send({ currentPassword: 'Sai@12345', newPassword: 'Xyz@67890' }).expect(400);
    expect(res.body.error).toMatchObject({ code: 'WRONG_CURRENT_PASSWORD', message: 'Mật khẩu hiện tại không đúng' });
    await expectUnchanged();
  });

  it('TC-02-03, TC-02-04: thiếu mật khẩu hiện tại hoặc mật khẩu mới thì API trả 400, chỉ rõ trường còn thiếu', async () => {
    const agent = await t.login('ketoan01');

    const noCurrent = await agent.post(CHANGE).send({ currentPassword: '', newPassword: 'Xyz@67890' }).expect(400);
    expect(noCurrent.body.error.code).toBe('VALIDATION_ERROR');
    expect(noCurrent.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'currentPassword', message: 'Mật khẩu hiện tại không được để trống' })]),
    );

    const noNew = await agent.post(CHANGE).send({ currentPassword: DEMO_PASSWORD }).expect(400);
    expect(noNew.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'newPassword', message: 'Mật khẩu mới không được để trống' })]),
    );
    await expectUnchanged();
  });

  it('TC-02-06, TC-02-08, TC-02-11: mật khẩu mới 7 ký tự, trùng mật khẩu cũ hoặc không có chữ số thì báo WEAK_PASSWORD', async () => {
    const agent = await t.login('ketoan01');
    for (const newPassword of ['Ab@1234', DEMO_PASSWORD, 'Abcdefgh']) {
      const res = await agent.post(CHANGE).send({ currentPassword: DEMO_PASSWORD, newPassword }).expect(400);
      expect(res.body.error).toMatchObject(WEAK);
    }
    await expectUnchanged();
  });

  it('TC-02-07: mật khẩu mới đúng 8 ký tự thì đổi được', async () => {
    const agent = await t.login('ketoan01');
    await agent.post(CHANGE).send({ currentPassword: DEMO_PASSWORD, newPassword: 'Ab@12345' }).expect(204);
    expect(await comparePassword('Ab@12345', await hashOf(IDS.accountant))).toBe(true);
  });

  it('TC-02-09: chưa đăng nhập thì 401', async () => {
    const res = await t.browser().post(CHANGE).send({ currentPassword: DEMO_PASSWORD, newPassword: 'Xyz@67890' }).expect(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
    });
    await expectUnchanged();
  });

  it('TC-02-10: gửi kèm mã tài khoản khác thì bị từ chối, mật khẩu của cả hai tài khoản không đổi', async () => {
    const agent = await t.login('ketoan01');
    const res = await agent
      .post(CHANGE)
      .send({ userId: IDS.manager, currentPassword: DEMO_PASSWORD, newPassword: 'Xyz@67890' })
      .expect(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'userId', message: 'Trường này không được phép gửi' })]),
    );
    expect(await hashOf(IDS.manager)).toBe(DEMO_HASH);
    await expectUnchanged();
  });
});
