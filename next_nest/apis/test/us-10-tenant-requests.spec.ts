import { addDays, vnToday } from 'src/common/utils/date.util';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { OccupantsModule } from 'src/occupants/occupants.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = { manager: '00000000-0000-4000-8000-000000000102', accountant: '00000000-0000-4000-8000-000000000103',
  tenant101: '00000000-0000-4000-8000-000000000104' };
const ROOM = '00000000-0000-4000-8000-000000000201';
const CONTRACT = '00000000-0000-4000-8000-000000000401';
const NO = { primary: '00000000-0000-4000-8000-000000000301', roommate: '00000000-0000-4000-8000-000000000302' };
const YC003 = '00000000-0000-4000-8000-000000000703';

// Ngày tính theo hôm nay: hợp đồng P101 đang hiệu lực, YC-003 xin rời đi từ 3 ngày trước
const T = vnToday();
const d = (offset: number) => addDays(T, offset);

const FORBIDDEN = { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' };
const PROPOSED = { fullName: 'Phạm Văn D', dateOfBirth: '2000-02-20', hometown: 'Thái Bình', idNumber: '034200001234', relationshipToPrimary: 'Em trai' };

describe('US-10: yêu cầu thay đổi người ở (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${U.tenant101}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn A', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.manager}', 'MANAGER'), ('${U.accountant}', 'ACCOUNTANT'), ('${U.tenant101}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${ROOM}', 'P101', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${NO.primary}', 'Nguyễn Văn A', '1998-01-01', 'Hà Nội', '001098000001'),
             ('${NO.roommate}', 'Lê Văn C', '1999-03-03', 'Nam Định', '036099000003');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('${CONTRACT}', 'HDG-P101-2026', '${ROOM}', '${NO.primary}', '${U.tenant101}',
              '${d(-90)}', '${d(-80)}', '${d(285)}', 3000000, 3000000, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, relationship_to_primary, move_in_date)
      values ('${CONTRACT}', '${NO.primary}', true, 'Bản thân', '${d(-80)}'),
             ('${CONTRACT}', '${NO.roommate}', false, 'Bạn cùng phòng', '${d(-80)}');
      -- YC-003: người đứng tên xin rời đi
      insert into public.tenant_requests (
        id, type, room_id, contract_id, title, occupant_change_action, target_occupant_id, move_out_date, status, submitted_by
      )
      values ('${YC003}', 'OCCUPANT_CHANGE', '${ROOM}', '${CONTRACT}', 'Tôi chuyển đi', 'MOVE_OUT', '${NO.primary}',
              '${d(-3)}', 'PENDING', '${U.tenant101}');
    `,
      { imports: [IdempotencyModule, TenantPortalModule, OccupantsModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  const requestCount = async () => Number((await t.db.query<{ n: string }>(`select count(*) as n from public.tenant_requests`)).rows[0].n);
  const occupantRows = async () =>
    (await t.db.query<{ occupant_id: string; move_out_date: string | null }>(
      `select occupant_id, move_out_date::text from public.contract_occupants where contract_id = $1 order by occupant_id`,
      [CONTRACT],
    )).rows;

  it('TC-10-01: gửi yêu cầu thêm người ở mà thiếu tiêu đề thì 400, chỉ rõ trường title, không lưu', async () => {
    const before = await requestCount();
    const tenant = await t.login('nguoithue_p101');
    const res = await tenant
      .post('/api/v1/me/requests')
      .send({ type: 'OCCUPANT_CHANGE', title: '', occupantChange: { action: 'ADD', proposedData: PROPOSED } });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'title', message: 'Tiêu đề không được để trống' })]),
    );
    expect(await requestCount()).toBe(before);
  });

  it('TC-10-04: người thuê gọi thẳng chức năng thêm người ở của Quản lý thì 403, người ở không đổi', async () => {
    const before = await occupantRows();
    const tenant = await t.login('nguoithue_p101');
    const res = await tenant.post(`/api/v1/rooms/${ROOM}/occupants`).send({ ...PROPOSED, moveInDate: d(-1) });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject(FORBIDDEN);
    expect(await occupantRows()).toEqual(before);
  });

  it('TC-10-06: Quản lý, Kế toán gọi chức năng gửi yêu cầu của người thuê thì 403, không lưu', async () => {
    const before = await requestCount();
    for (const username of ['quanly01', 'ketoan01']) {
      const res = await (await t.login(username))
        .post('/api/v1/me/requests')
        .send({ type: 'OCCUPANT_CHANGE', title: 'Xin thêm người ở', occupantChange: { action: 'ADD', proposedData: PROPOSED } });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatchObject(FORBIDDEN);
    }
    expect(await requestCount()).toBe(before);
  });

  it('TC-10-08: duyệt yêu cầu người đứng tên rời đi thì 409, không ghi rời đi, yêu cầu vẫn chờ duyệt', async () => {
    const before = await occupantRows();
    const manager = await t.login('quanly01');
    const res = await manager.post(`/api/v1/requests/${YC003}/approve`).send({});
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'PRIMARY_TENANT_CANNOT_MOVE_OUT',
      message: 'Người đứng tên rời đi thì cần kết thúc hợp đồng',
    });
    expect(await occupantRows()).toEqual(before);
    const status = (await t.db.query<{ status: string; handled_by: string | null }>(
      `select status, handled_by from public.tenant_requests where id = $1`,
      [YC003],
    )).rows[0];
    expect(status).toEqual({ status: 'PENDING', handled_by: null });
  });
});
