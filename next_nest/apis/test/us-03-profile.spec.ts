import { addDays, vnToday } from 'src/common/utils/date.util';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const IDS = {
  accountant: '00000000-0000-4000-8000-000000000003',
  manager: '00000000-0000-4000-8000-000000000002',
  accountant2: '00000000-0000-4000-8000-000000000005',
  tenant101: '00000000-0000-4000-8000-000000000006',
  tenant103: '00000000-0000-4000-8000-000000000008',
  room101: '00000000-0000-4000-8000-000000000011',
  room103: '00000000-0000-4000-8000-000000000013',
  occ101: '00000000-0000-4000-8000-000000000021',
  occ103: '00000000-0000-4000-8000-000000000023',
};

const PROFILE = '/api/v1/me/profile';
// Hợp đồng P103 kết thúc 10 ngày trước hôm nay: người thuê còn trong 30 ngày chỉ đọc (BR-04)
const P103_ENDED_ON = addDays(vnToday(), -10);

// Email đúng 150 và 151 ký tự (phần trước @ tối đa 64 ký tự, mỗi nhãn tên miền tối đa 63)
const EMAIL_150 = `${'a'.repeat(64)}@${'b'.repeat(60)}.${'c'.repeat(20)}.com`;
const EMAIL_151 = `${'a'.repeat(64)}@${'b'.repeat(61)}.${'c'.repeat(20)}.com`;

describe('US-03: cập nhật thông tin cá nhân (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(`
      insert into public.users (id, username, password_hash, full_name, phone, email, status, must_change_password)
      values
        ('${IDS.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', '0912000111', null, 'ACTIVE', false),
        ('${IDS.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', '0912000222', 'quanly01@example.com', 'ACTIVE', false),
        ('${IDS.accountant2}', 'ketoan02', '${DEMO_HASH}', 'Lê Thị Thu', null, null, 'ACTIVE', true),
        ('${IDS.tenant101}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', '0901112233', 'an.nguyen@example.com', 'ACTIVE', false),
        ('${IDS.tenant103}', 'nguoithue_p103', '${DEMO_HASH}', 'Lê Thị Hoa', '0903334455', null, 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.manager}', 'MANAGER'), ('${IDS.accountant2}', 'ACCOUNTANT'),
             ('${IDS.tenant101}', 'TENANT'), ('${IDS.tenant103}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room101}', 'P101', 1, 25, 3000000, false), ('${IDS.room103}', 'P103', 1, 22, 2800000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${IDS.occ101}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001'),
             ('${IDS.occ103}', 'Lê Thị Hoa', '1997-03-03', 'Hải Phòng', '031097000003');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, created_by
      )
      values
        ('00000000-0000-4000-8000-000000000031', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant101}',
         '2026-01-01', '2026-01-01', '2027-12-31', null, 3000000, 3000000, '${IDS.manager}'),
        ('00000000-0000-4000-8000-000000000033', 'HDG-P103-2026', '${IDS.room103}', '${IDS.occ103}', '${IDS.tenant103}',
         '2026-01-01', '2026-01-01', '2026-12-31', '${P103_ENDED_ON}', 2800000, 2800000, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('00000000-0000-4000-8000-000000000031', '${IDS.occ101}', true, '2026-01-01'),
             ('00000000-0000-4000-8000-000000000033', '${IDS.occ103}', true, '2026-01-01');
    `);
  });

  afterAll(async () => {
    await t?.close();
  });

  const contactOf = async (id: string) =>
    (
      await t.db.query<{ full_name: string; phone: string | null; email: string | null }>(
        `select full_name, phone, email from public.users where id = $1`,
        [id],
      )
    ).rows[0];

  const expectFieldError = (body: { error: { code: string; details?: unknown[] } }, field: string, message: string) => {
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field, message })]));
  };

  it('TC-03-01: nhân viên sửa SĐT, email; họ tên, tên đăng nhập, vai trò không đổi', async () => {
    const agent = await t.login('ketoan01');
    const res = await agent.patch(PROFILE).send({ phone: '0988777666', email: 'lan.nguyen@example.com' }).expect(200);

    expect(res.body.data).toMatchObject({
      username: 'ketoan01',
      fullName: 'Kế toán',
      phone: '0988777666',
      email: 'lan.nguyen@example.com',
      roles: ['ACCOUNTANT'],
    });
    expect(await contactOf(IDS.accountant)).toEqual({
      full_name: 'Kế toán',
      phone: '0988777666',
      email: 'lan.nguyen@example.com',
    });
  });

  it('TC-03-02: người thuê sửa email, SĐT giữ nguyên', async () => {
    const agent = await t.login('nguoithue_p101');
    await agent.patch(PROFILE).send({ email: 'an.nguyen2@example.com' }).expect(200);
    expect(await contactOf(IDS.tenant101)).toMatchObject({ phone: '0901112233', email: 'an.nguyen2@example.com' });
  });

  it('TC-03-03: để trống email là xóa email', async () => {
    const agent = await t.login('ketoan01');
    await agent.patch(PROFILE).send({ phone: '0988777666', email: '' }).expect(200);
    expect(await contactOf(IDS.accountant)).toMatchObject({ phone: '0988777666', email: null });
  });

  it('TC-03-04, TC-03-05: SĐT thiếu chữ số hoặc không bắt đầu bằng 0 thì không lưu', async () => {
    const agent = await t.login('ketoan01');
    const before = await contactOf(IDS.accountant);
    for (const phone of ['091234567', '1912345678']) {
      const res = await agent.patch(PROFILE).send({ phone }).expect(400);
      expectFieldError(res.body, 'phone', 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0');
    }
    expect(await contactOf(IDS.accountant)).toEqual(before);
  });

  it('TC-03-06, TC-03-07: email sai định dạng hoặc 151 ký tự thì không lưu; đúng 150 ký tự thì lưu được', async () => {
    const agent = await t.login('ketoan01');
    const before = await contactOf(IDS.accountant);

    const bad = await agent.patch(PROFILE).send({ email: 'lan.nguyen@' }).expect(400);
    expectFieldError(bad.body, 'email', 'Email không hợp lệ');
    const tooLong = await agent.patch(PROFILE).send({ email: EMAIL_151 }).expect(400);
    expectFieldError(tooLong.body, 'email', 'Email tối đa 150 ký tự');
    expect(await contactOf(IDS.accountant)).toEqual(before);

    expect(EMAIL_150).toHaveLength(150);
    await agent.patch(PROFILE).send({ email: EMAIL_150 }).expect(200);
    expect((await contactOf(IDS.accountant)).email).toBe(EMAIL_150);
  });

  it('TC-03-09: người thuê gửi họ tên thì 400 "Trường này không được phép gửi", họ tên không đổi', async () => {
    const agent = await t.login('nguoithue_p101');
    const res = await agent.patch(PROFILE).send({ fullName: 'Nguyễn An' }).expect(400);
    expectFieldError(res.body, 'fullName', 'Trường này không được phép gửi');
    expect((await contactOf(IDS.tenant101)).full_name).toBe('Nguyễn Văn An');
  });

  it('TC-03-10: gửi kèm mã tài khoản khác thì 400, SĐT của cả hai tài khoản không đổi', async () => {
    const agent = await t.login('nguoithue_p101');
    const accountantBefore = await contactOf(IDS.accountant);
    const tenantBefore = await contactOf(IDS.tenant101);

    const res = await agent.patch(PROFILE).send({ userId: IDS.accountant, phone: '0900000000' }).expect(400);
    expectFieldError(res.body, 'userId', 'Trường này không được phép gửi');
    expect(await contactOf(IDS.accountant)).toEqual(accountantBefore);
    expect(await contactOf(IDS.tenant101)).toEqual(tenantBefore);
  });

  it('TC-03-11: người thuê trong 30 ngày chỉ đọc đăng nhập được nhưng không sửa được (403 TENANT_READ_ONLY)', async () => {
    const agent = await t.login('nguoithue_p103');
    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.status).toBe('READ_ONLY');

    const res = await agent.patch(PROFILE).send({ phone: '0903334466' }).expect(403);
    expect(res.body.error).toMatchObject({
      code: 'TENANT_READ_ONLY',
      message: 'Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem',
    });
    expect((await contactOf(IDS.tenant103)).phone).toBe('0903334455');
  });

  it('TC-03-12: tài khoản chưa đổi mật khẩu tạm bị chặn (403 PASSWORD_CHANGE_REQUIRED)', async () => {
    const agent = await t.login('ketoan02');
    const res = await agent.patch(PROFILE).send({ phone: '0912345678' }).expect(403);
    expect(res.body.error).toMatchObject({
      code: 'PASSWORD_CHANGE_REQUIRED',
      message: 'Bạn cần đổi mật khẩu trước khi tiếp tục',
    });
    expect((await contactOf(IDS.accountant2)).phone).toBeNull();
  });

  it('TC-03-13: chưa đăng nhập thì 401', async () => {
    const res = await t.browser().patch(PROFILE).send({ phone: '0912345678' }).expect(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
    });
  });
});
