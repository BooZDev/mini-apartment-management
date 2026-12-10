import { addDays, vnToday } from 'src/common/utils/date.util';
import { RoomsModule } from 'src/rooms/rooms.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const IDS = {
  manager: '00000000-0000-4000-8000-000000000002',
  accountant: '00000000-0000-4000-8000-000000000003',
  tenant101: '00000000-0000-4000-8000-000000000006',
  tenant102: '00000000-0000-4000-8000-000000000007',
  tenant106: '00000000-0000-4000-8000-000000000009',
  room101: '00000000-0000-4000-8000-000000000011',
  room102: '00000000-0000-4000-8000-000000000012',
  room103: '00000000-0000-4000-8000-000000000013',
  room106: '00000000-0000-4000-8000-000000000016',
};

// Ngày tính theo hôm nay: HĐ P101 đang hiệu lực, HĐ P106 bắt đầu 5 ngày nữa, HĐ P102 đã kết thúc
const TODAY = vnToday();
const day = (offset: number) => addDays(TODAY, offset);
const HAS_CONTRACT = { code: 'ROOM_HAS_ACTIVE_CONTRACT', message: 'Phòng đang có hợp đồng hiệu lực hoặc sắp hiệu lực' };

describe('US-06: quản lý danh sách phòng (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${IDS.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${IDS.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${IDS.tenant101}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false),
             ('${IDS.tenant102}', 'nguoithue_p102_cu', '${DEMO_HASH}', 'Trần Thị Bình', 'LOCKED', false),
             ('${IDS.tenant106}', 'nguoithue_p106', '${DEMO_HASH}', 'Phạm Văn Cường', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${IDS.manager}', 'MANAGER'), ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.tenant101}', 'TENANT'),
             ('${IDS.tenant102}', 'TENANT'), ('${IDS.tenant106}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance, note)
      values ('${IDS.room101}', 'P101', 1, 25, 3000000, false, null),
             ('${IDS.room102}', 'P102', 1, 25, 3000000, false, null),
             ('${IDS.room103}', 'P103', 1, 28, 3200000, true, 'Đang sửa chữa điều hòa'),
             ('${IDS.room106}', 'P106', 1, 25, 3200000, false, null);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('00000000-0000-4000-8000-000000000021', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001'),
             ('00000000-0000-4000-8000-000000000022', 'Trần Thị Bình', '1999-02-02', 'Nam Định', '036099000002'),
             ('00000000-0000-4000-8000-000000000026', 'Phạm Văn Cường', '1996-06-06', 'Huế', '046096000006');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, created_by
      )
      values
        ('00000000-0000-4000-8000-000000000031', 'HDG-P101-2026', '${IDS.room101}', '00000000-0000-4000-8000-000000000021',
         '${IDS.tenant101}', '${day(-31)}', '${day(-30)}', '${day(335)}', null, 3000000, 3000000, '${IDS.manager}'),
        ('00000000-0000-4000-8000-000000000032', 'HDG-P102-2025', '${IDS.room102}', '00000000-0000-4000-8000-000000000022',
         '${IDS.tenant102}', '${day(-400)}', '${day(-400)}', '${day(-36)}', '${day(-36)}', 3000000, 3000000, '${IDS.manager}'),
        ('00000000-0000-4000-8000-000000000036', 'HDG-P106-2026', '${IDS.room106}', '00000000-0000-4000-8000-000000000026',
         '${IDS.tenant106}', '${day(-2)}', '${day(5)}', '${day(369)}', null, 3200000, 3200000, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date, move_out_date)
      values ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000021', true, '${day(-30)}', null),
             ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000022', true, '${day(-400)}', '${day(-36)}'),
             ('00000000-0000-4000-8000-000000000036', '00000000-0000-4000-8000-000000000026', true, '${day(5)}', null);
    `,
      { imports: [RoomsModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  const roomByCode = async (code: string) =>
    (
      await t.db.query<{ floor: number; area_m2: string; listed_price: string; is_under_maintenance: boolean }>(
        `select floor, area_m2, listed_price, is_under_maintenance from public.rooms where code = $1`,
        [code],
      )
    ).rows;
  const roomCount = async () => Number((await t.db.query<{ n: string }>(`select count(*) as n from public.rooms`)).rows[0].n);
  // Nhật ký thao tác phòng (BR-36, E20)
  const roomLogs = async () =>
    (
      await t.db.query<{
        action: string;
        entity_id: string;
        actor_username: string;
        summary: string;
        before_data: Record<string, unknown> | null;
        after_data: Record<string, unknown> | null;
      }>(
        `select action, entity_id, actor_username, summary, before_data, after_data
           from public.audit_logs where entity_type = 'ROOM' order by occurred_at, id`,
      )
    ).rows;

  const expectFieldError = (body: { error: { code: string; details?: unknown[] } }, field: string, message: string) => {
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field, message })]));
  };

  it('Dữ liệu nền: P101 đang thuê, P106 có HĐ sắp hiệu lực vẫn trống, P102 trống, P103 bảo trì', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.get('/api/v1/rooms').expect(200);
    const statusOf = Object.fromEntries((res.body.data as { code: string; status: string }[]).map((r) => [r.code, r.status]));
    expect(statusOf).toEqual({ P101: 'OCCUPIED', P102: 'VACANT', P103: 'MAINTENANCE', P106: 'VACANT' });
  });

  it('TC-06-01: thêm phòng P201 hợp lệ, trạng thái mặc định VACANT', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.post('/api/v1/rooms').send({ code: 'P201', floor: 2, areaM2: 30, listedPrice: 3500000 }).expect(201);

    expect(res.body.data).toMatchObject({ code: 'P201', floor: 2, areaM2: 30, listedPrice: 3500000, status: 'VACANT' });
    expect(await roomByCode('P201')).toHaveLength(1);

    const logs = await roomLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      action: 'ROOM_CREATED',
      entity_id: res.body.data.id,
      actor_username: 'quanly01',
      summary: 'Thêm phòng P201',
      before_data: null,
      after_data: { code: 'P201', floor: 2, areaM2: 30, listedPrice: 3500000 },
    });
  });

  it('TC-06-02: trùng mã P101 thì 409 "Mã phòng đã tồn tại", không thêm phòng', async () => {
    const manager = await t.login('quanly01');
    const before = await roomCount();
    const res = await manager.post('/api/v1/rooms').send({ code: 'P101', floor: 1, areaM2: 25, listedPrice: 3000000 }).expect(409);

    expect(res.body.error).toMatchObject({ code: 'ROOM_CODE_TAKEN', message: 'Mã phòng đã tồn tại' });
    expect(await roomCount()).toBe(before);
    expect(await roomLogs()).toHaveLength(1);
  });

  it('TC-06-03, TC-06-04: thiếu mã, diện tích âm hoặc bằng 0, giá âm hoặc không phải số thì 400, không lưu', async () => {
    const manager = await t.login('quanly01');
    const before = await roomCount();
    const cases: [Record<string, unknown>, string, string][] = [
      [{ code: '', floor: 2, areaM2: 25, listedPrice: 3000000 }, 'code', 'Mã phòng không được để trống'],
      [{ code: 'P203', floor: 2, areaM2: -15, listedPrice: 3000000 }, 'areaM2', 'Diện tích phải lớn hơn 0'],
      [{ code: 'P203', floor: 2, areaM2: 0, listedPrice: 3000000 }, 'areaM2', 'Diện tích phải lớn hơn 0'],
      [{ code: 'P203', floor: 2, areaM2: 25, listedPrice: -3000000 }, 'listedPrice', 'Giá niêm yết không được âm'],
      [{ code: 'P203', floor: 2, areaM2: 25, listedPrice: 'abc' }, 'listedPrice', 'Giá niêm yết phải là số nguyên (đồng)'],
      [{ code: 'P203', floor: 101, areaM2: 25, listedPrice: 3000000 }, 'floor', 'Tầng từ 0 đến 100'],
      // Sai kiểu thì báo sai kiểu, không báo giới hạn (trước đây báo "Tầng từ 0 đến 100")
      [{ code: 'P203', floor: 'hai', areaM2: 25, listedPrice: 3000000 }, 'floor', 'Tầng phải là số nguyên'],
    ];
    for (const [body, field, message] of cases) {
      const res = await manager.post('/api/v1/rooms').send(body).expect(400);
      expectFieldError(res.body, field, message);
    }
    expect(await roomCount()).toBe(before);
    expect(await roomLogs()).toHaveLength(1);
  });

  it('TC-06-05: đặt bảo trì phòng đang có hợp đồng hiệu lực bị chặn 409', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.patch(`/api/v1/rooms/${IDS.room101}`).send({ isUnderMaintenance: true }).expect(409);
    expect(res.body.error).toMatchObject(HAS_CONTRACT);
    expect((await roomByCode('P101'))[0].is_under_maintenance).toBe(false);
    expect((await roomLogs()).filter((l) => l.entity_id === IDS.room101)).toEqual([]);
  });

  it('TC-06-06: phòng trống P102 đổi giá niêm yết và chuyển bảo trì', async () => {
    const manager = await t.login('quanly01');
    const res = await manager
      .patch(`/api/v1/rooms/${IDS.room102}`)
      .send({ listedPrice: 3100000, isUnderMaintenance: true })
      .expect(200);

    expect(res.body.data).toMatchObject({ code: 'P102', listedPrice: 3100000, status: 'MAINTENANCE' });
    expect((await roomByCode('P102'))[0]).toMatchObject({ listed_price: 3100000, is_under_maintenance: true });

    const logs = (await roomLogs()).filter((l) => l.entity_id === IDS.room102);
    expect(logs).toEqual([
      expect.objectContaining({
        action: 'ROOM_UPDATED',
        actor_username: 'quanly01',
        summary: 'Sửa phòng P102',
        before_data: { listedPrice: 3000000, isUnderMaintenance: false },
        after_data: { listedPrice: 3100000, isUnderMaintenance: true },
      }),
    ]);
  });

  it('Gửi lại đúng giá trị đang lưu thì không ghi thêm nhật ký', async () => {
    const manager = await t.login('quanly01');
    const before = (await roomLogs()).length;
    await manager.patch(`/api/v1/rooms/${IDS.room102}`).send({ listedPrice: 3100000, isUnderMaintenance: true }).expect(200);
    expect(await roomLogs()).toHaveLength(before);
  });

  it('TC-06-08: biên hợp lệ tầng 0, giá niêm yết 0', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.post('/api/v1/rooms').send({ code: 'P001', floor: 0, areaM2: 20, listedPrice: 0 }).expect(201);
    expect(res.body.data).toMatchObject({ code: 'P001', floor: 0, listedPrice: 0, status: 'VACANT' });
    expect((await roomLogs()).filter((l) => l.entity_id === res.body.data.id)).toEqual([
      expect.objectContaining({ action: 'ROOM_CREATED', summary: 'Thêm phòng P001' }),
    ]);
  });

  it('TC-06-09: đặt bảo trì phòng có hợp đồng sắp hiệu lực bị chặn 409', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.patch(`/api/v1/rooms/${IDS.room106}`).send({ isUnderMaintenance: true }).expect(409);
    expect(res.body.error).toMatchObject(HAS_CONTRACT);
    expect((await roomByCode('P106'))[0].is_under_maintenance).toBe(false);
    expect((await roomLogs()).filter((l) => l.entity_id === IDS.room106)).toEqual([]);
  });

  it('Trạng thái phòng không sửa trực tiếp được (do hợp đồng quyết định)', async () => {
    const manager = await t.login('quanly01');
    const res = await manager.patch(`/api/v1/rooms/${IDS.room101}`).send({ status: 'VACANT' }).expect(400);
    expect(res.body.error).toMatchObject({ code: 'READ_ONLY_FIELD' });
  });

  it('TC-06-07: Kế toán, người thuê thêm hoặc sửa phòng bị 403; chưa đăng nhập bị 401; dữ liệu không đổi', async () => {
    const before = await roomCount();
    const logsBefore = await roomLogs();
    const p102Before = await roomByCode('P102');
    for (const actor of [await t.login('ketoan01'), await t.login('nguoithue_p101')]) {
      const created = await actor.post('/api/v1/rooms').send({ code: 'P205', floor: 2, areaM2: 25, listedPrice: 3000000 }).expect(403);
      expect(created.body.error).toMatchObject({ code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' });
      await actor.patch(`/api/v1/rooms/${IDS.room102}`).send({ listedPrice: 1 }).expect(403);
    }
    await t.browser().post('/api/v1/rooms').send({ code: 'P205', floor: 2, areaM2: 25, listedPrice: 3000000 }).expect(401);

    expect(await roomCount()).toBe(before);
    expect(await roomByCode('P205')).toHaveLength(0);
    expect(await roomByCode('P102')).toEqual(p102Before);
    expect(await roomLogs()).toEqual(logsBefore);
  });
});
