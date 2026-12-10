import { BillingModule } from 'src/billing/billing.module';
import { ChargeTypesModule } from 'src/charge-types/charge-types.module';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = { owner: '00000000-0000-4000-8000-000000000101', manager: '00000000-0000-4000-8000-000000000102',
  accountant: '00000000-0000-4000-8000-000000000103', tenant: '00000000-0000-4000-8000-000000000104' };
const CT = { electricity: '00000000-0000-4000-8000-000000000501', water: '00000000-0000-4000-8000-000000000502',
  wifi: '00000000-0000-4000-8000-000000000503', cleaning: '00000000-0000-4000-8000-000000000504',
  motorbike: '00000000-0000-4000-8000-000000000505' };
// DG-02: đơn giá điện 3.456 đ từ 01/09/2026, đã dùng ở hóa đơn kỳ 11/2026 (phát hành trong beforeAll)
const DG02 = '00000000-0000-4000-8000-000000000602';
const ROOM = '00000000-0000-4000-8000-000000000201';
const CONTRACT = '00000000-0000-4000-8000-000000000401';
const PERIOD = { nov: '00000000-0000-4000-8000-000000000701', dec: '00000000-0000-4000-8000-000000000702' };

const INVALID_NAME = 'Hãy nhập vào 1 tên khoản thu hợp lệ!';
const INVALID_AMOUNT = 'Hãy nhập vào số tiền hợp lệ!';

describe('US-13: bảng giá khoản thu có ngày hiệu lực (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;
  let owner: Awaited<ReturnType<AuthApp['login']>>;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.owner}', 'chunha01', '${DEMO_HASH}', 'Chủ nhà', 'ACTIVE', false),
             ('${U.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${U.tenant}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.owner}', 'OWNER'), ('${U.manager}', 'MANAGER'), ('${U.accountant}', 'ACCOUNTANT'), ('${U.tenant}', 'TENANT');
      -- Bảng giá mục 1 của tc-13 (Tiền phòng có sẵn từ migration, lấy giá theo hợp đồng)
      insert into public.charge_types (id, name, calculation_method, meter_type, unit, is_mandatory)
      values ('${CT.electricity}', 'Điện', 'METER', 'ELECTRICITY', 'kWh', true),
             ('${CT.water}', 'Nước', 'METER', 'WATER', 'm³', true),
             ('${CT.wifi}', 'Wifi', 'PER_ROOM', null, 'tháng', false),
             ('${CT.cleaning}', 'Tiền vệ sinh', 'PER_PERSON', null, 'người', true),
             ('${CT.motorbike}', 'Gửi xe máy', 'PER_VEHICLE', null, 'xe', false);
      insert into public.charge_prices (id, charge_type_id, unit_price, effective_from, created_by)
      values ('${DG02}', '${CT.electricity}', 3456, '2026-09-01', '${U.owner}'),
             (default, '${CT.water}', 25000, '2026-09-01', '${U.owner}'),
             (default, '${CT.wifi}', 100000, '2026-09-01', '${U.owner}'),
             (default, '${CT.cleaning}', 30000, '2026-11-01', '${U.owner}'),
             (default, '${CT.motorbike}', 100000, '2026-09-01', '${U.owner}');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${ROOM}', 'P101', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('00000000-0000-4000-8000-000000000301', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, initial_electricity_reading, initial_water_reading, created_by
      )
      values ('${CONTRACT}', 'HDG-P101-2026', '${ROOM}', '00000000-0000-4000-8000-000000000301', '${U.tenant}',
              '2026-08-25', '2026-09-01', '2027-08-31', 3000000, 3000000, 1000, 20, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('${CONTRACT}', '00000000-0000-4000-8000-000000000301', true, '2026-09-01');
      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values ('${PERIOD.nov}', '2026-11', '2026-11-25', '2026-12-05', '${U.accountant}'),
             ('${PERIOD.dec}', '2026-12', '2026-12-25', '2027-01-05', '${U.accountant}');
      insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by)
      values ('${ROOM}', 'ELECTRICITY', '2026-11', 1200, 1350, '${U.manager}'),
             ('${ROOM}', 'WATER', '2026-11', 40, 48, '${U.manager}'),
             ('${ROOM}', 'ELECTRICITY', '2026-12', 1350, 1500, '${U.manager}'),
             ('${ROOM}', 'WATER', '2026-12', 48, 55, '${U.manager}');
    `,
      { imports: [IdempotencyModule, ChargeTypesModule, BillingModule] },
    );

    // Hóa đơn kỳ 11 lập với giá điện 3.456 (DG-02 trở thành đơn giá đã dùng)
    const manager = await t.login('quanly01');
    const issued = await manager.post(`/api/v1/billing-periods/${PERIOD.nov}/issue`).send({}).expect(200);
    expect(issued.body.data.issued).toHaveLength(1);
    owner = await t.login('chunha01');
  });

  afterAll(async () => {
    await t?.close();
  });

  const typeCount = async () => Number((await t.db.query<{ n: string }>(`select count(*) as n from public.charge_types`)).rows[0].n);
  const priceCount = async () => Number((await t.db.query<{ n: string }>(`select count(*) as n from public.charge_prices`)).rows[0].n);
  const create = (body: Record<string, unknown>, agent = owner) => agent.post('/api/v1/charge-types').send(body);
  const body = (name: unknown, calculationMethod: string, unitPrice: unknown, effectiveFrom = '2026-12-01') => ({
    name,
    calculationMethod,
    initialPrice: { unitPrice, effectiveFrom },
  });

  // Bị từ chối: không thêm khoản thu, không thêm đơn giá
  const expectRejected = async (res: { status: number; body: { error: { code: string; message: string } } }, status: number, error: object) => {
    expect(res.status).toBe(status);
    expect(res.body.error).toMatchObject(error);
  };

  it('Dữ liệu nền: đơn giá điện 3.456 đã dùng ở hóa đơn kỳ 11/2026', async () => {
    const price = (await t.db.query<{ is_used: boolean }>(`select is_used from public.charge_prices where id = $1`, [DG02])).rows[0];
    expect(price.is_used).toBe(true);
  });

  it('TC-13-01: tên khoản thu trống hoặc quá 50 ký tự thì không lưu, báo "Hãy nhập vào 1 tên khoản thu hợp lệ!"', async () => {
    const [types, prices] = [await typeCount(), await priceCount()];
    for (const name of ['', '   ', 'a'.repeat(51)]) {
      await expectRejected(await create(body(name, 'PER_PERSON', 50000)), 400, { code: 'VALIDATION_ERROR', message: INVALID_NAME });
    }
    expect([await typeCount(), await priceCount()]).toEqual([types, prices]);
  });

  it('TC-13-02: trùng tên khoản thu đã có thì 409 "Tên khoản thu đã tồn tại"', async () => {
    const [types, prices] = [await typeCount(), await priceCount()];
    for (const name of ['Tiền vệ sinh', 'tiền vệ sinh']) {
      await expectRejected(await create(body(name, 'PER_PERSON', 50000, '2026-11-01')), 409, {
        code: 'CHARGE_NAME_TAKEN',
        message: 'Tên khoản thu đã tồn tại',
      });
    }
    expect([await typeCount(), await priceCount()]).toEqual([types, prices]);
  });

  it('TC-13-03, TC-13-04: đơn giá trống, âm hoặc không phải số thì không lưu, báo "Hãy nhập vào số tiền hợp lệ!"', async () => {
    const [types, prices] = [await typeCount(), await priceCount()];
    const cases: Record<string, unknown>[] = [
      { name: 'Gửi xe đạp điện', calculationMethod: 'PER_VEHICLE' },
      { name: 'Gửi xe đạp điện', calculationMethod: 'PER_VEHICLE', initialPrice: { effectiveFrom: '2026-12-01' } },
      body('Gửi xe đạp điện', 'PER_VEHICLE', -50000),
      body('Gửi xe đạp điện', 'PER_VEHICLE', 'abc'),
      body('Gửi xe đạp điện', 'PER_VEHICLE', 1500.5),
    ];
    for (const payload of cases) {
      await expectRejected(await create(payload), 400, { code: 'VALIDATION_ERROR', message: INVALID_AMOUNT });
    }
    expect([await typeCount(), await priceCount()]).toEqual([types, prices]);
  });

  it('TC-13-05: Kế toán, Quản lý, người thuê thêm khoản thu bị 403, không lưu', async () => {
    const [types, prices] = [await typeCount(), await priceCount()];
    for (const username of ['ketoan01', 'quanly01', 'nguoithue_p101']) {
      const agent = await t.login(username);
      await expectRejected(await create(body('Gửi xe đạp điện', 'PER_VEHICLE', 50000), agent), 403, {
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền thực hiện thao tác này',
      });
      expect((await agent.post(`/api/v1/charge-types/${CT.electricity}/prices`).send({ unitPrice: 3500, effectiveFrom: '2026-12-01' })).status).toBe(403);
    }
    expect([await typeCount(), await priceCount()]).toEqual([types, prices]);
  });

  it('TC-13-06: Chủ nhà thêm "Gửi xe đạp điện" 50.000 từ 01/12/2026, khoản thu đang áp dụng, có nhật ký', async () => {
    const res = await create(body('Gửi xe đạp điện', 'PER_VEHICLE', 50000));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Gửi xe đạp điện', calculationMethod: 'PER_VEHICLE', isActive: true });
    const id = res.body.data.id as string;

    const prices = (await owner.get(`/api/v1/charge-types/${id}/prices`).expect(200)).body.data as { unitPrice: number; effectiveFrom: string; isUsed: boolean }[];
    expect(prices.map((p) => [p.unitPrice, p.effectiveFrom, p.isUsed])).toEqual([[50000, '2026-12-01', false]]);

    const logs = (await t.db.query<{ action: string; actor_username: string }>(
      `select action, actor_username from public.audit_logs where action in ('CHARGE_TYPE_CREATED', 'PRICE_CREATED') order by action`,
    )).rows;
    expect(logs).toEqual([
      { action: 'CHARGE_TYPE_CREATED', actor_username: 'chunha01' },
      { action: 'PRICE_CREATED', actor_username: 'chunha01' },
    ]);
  });

  it('TC-13-07: đơn giá điện đã dùng không xóa, không sửa được; thêm giá 3.500 từ 01/12/2026: kỳ 11 giữ 3.456, kỳ 12 tính 3.500', async () => {
    const deleted = await owner.delete(`/api/v1/charge-types/${CT.electricity}/prices/${DG02}`);
    await expectRejected(deleted, 409, { code: 'PRICE_IN_USE', message: 'Đơn giá đã được dùng, không xóa được' });
    // Không có thao tác sửa đơn giá: đổi giá bằng cách thêm đơn giá mới
    expect((await owner.patch(`/api/v1/charge-types/${CT.electricity}/prices/${DG02}`).send({ unitPrice: 3500 })).status).toBe(404);
    expect((await t.db.query<{ unit_price: number }>(`select unit_price::int from public.charge_prices where id = $1`, [DG02])).rows[0].unit_price).toBe(3456);

    const added = await owner.post(`/api/v1/charge-types/${CT.electricity}/prices`).send({ unitPrice: 3500, effectiveFrom: '2026-12-01' });
    expect(added.status).toBe(201);
    expect(added.body.data).toMatchObject({ unitPrice: 3500, effectiveFrom: '2026-12-01', isUsed: false });

    // Đã có đơn giá khác mà DG-02 vẫn không xóa được vì đã dùng trên hóa đơn
    const deletedAgain = await owner.delete(`/api/v1/charge-types/${CT.electricity}/prices/${DG02}`);
    await expectRejected(deletedAgain, 409, { code: 'PRICE_IN_USE', message: 'Đơn giá đã được dùng, không xóa được' });

    // Hóa đơn kỳ 11 đã phát hành giữ đơn giá cũ
    const novLine = (await t.db.query<{ unit_price: number }>(
      `select l.unit_price::int from public.invoice_lines l join public.invoices i on i.id = l.invoice_id
        where i.period_id = $1 and l.charge_type_id = $2`,
      [PERIOD.nov, CT.electricity],
    )).rows;
    expect(novLine).toEqual([{ unit_price: 3456 }]);

    // Xem trước kỳ 12 dùng đơn giá mới
    const manager = await t.login('quanly01');
    const preview = await manager.get(`/api/v1/billing-periods/${PERIOD.dec}/preview`).expect(200);
    const lines = preview.body.data.rooms[0].lines as { description: string; unitPrice: number; quantity: number; amount: number }[];
    expect(lines.find((l) => l.description === 'Điện')).toMatchObject({ unitPrice: 3500, quantity: 150, amount: 525000 });
  });

  it('TC-13-08: thêm đơn giá trùng ngày hiệu lực đã có thì 409 "Đã có đơn giá với ngày hiệu lực này"', async () => {
    const prices = await priceCount();
    const res = await owner.post(`/api/v1/charge-types/${CT.cleaning}/prices`).send({ unitPrice: 35000, effectiveFrom: '2026-11-01' });
    await expectRejected(res, 409, { code: 'PRICE_EFFECTIVE_DATE_TAKEN', message: 'Đã có đơn giá với ngày hiệu lực này' });
    expect(await priceCount()).toBe(prices);
  });

  it('TC-13-09: đơn giá 0 lưu được; 1.000.000.000 lưu được; 1.000.000.001 bị từ chối', async () => {
    expect((await create(body('Wifi miễn phí', 'PER_ROOM', 0))).status).toBe(201);
    expect((await create(body('Phí trông xe tối đa', 'PER_VEHICLE', 1000000000))).status).toBe(201);
    const types = await typeCount();
    await expectRejected(await create(body('Phí trông xe đặc biệt', 'PER_VEHICLE', 1000000001)), 400, {
      code: 'VALIDATION_ERROR',
      message: INVALID_AMOUNT,
    });
    expect(await typeCount()).toBe(types);
  });
});
