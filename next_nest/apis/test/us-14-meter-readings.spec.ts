import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { MeterReadingsModule } from 'src/meter-readings/meter-readings.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = { owner: '00000000-0000-4000-8000-000000000101', manager: '00000000-0000-4000-8000-000000000102',
  accountant: '00000000-0000-4000-8000-000000000103', tenant101: '00000000-0000-4000-8000-000000000104',
  tenant202: '00000000-0000-4000-8000-000000000105' };
const R = { p101: '00000000-0000-4000-8000-000000000201', p202: '00000000-0000-4000-8000-000000000202',
  p103: '00000000-0000-4000-8000-000000000203' };

const PUT = '/api/v1/meter-readings';
const NOT_OCCUPIED = { code: 'ROOM_NOT_OCCUPIED', message: 'Phòng không có hợp đồng hiệu lực hoặc sắp hiệu lực' };

describe('US-14: ghi chỉ số điện, nước qua API (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.owner}', 'chunha01', '${DEMO_HASH}', 'Chủ nhà', 'ACTIVE', false),
             ('${U.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${U.tenant101}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false),
             ('${U.tenant202}', 'nguoithue_p202', '${DEMO_HASH}', 'Phạm Thị Hà', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.owner}', 'OWNER'), ('${U.manager}', 'MANAGER'), ('${U.accountant}', 'ACCOUNTANT'),
             ('${U.tenant101}', 'TENANT'), ('${U.tenant202}', 'TENANT');
      insert into public.charge_types (name, calculation_method, meter_type, unit, is_mandatory)
      values ('Điện', 'METER', 'ELECTRICITY', 'kWh', true), ('Nước', 'METER', 'WATER', 'm³', true);
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${R.p101}', 'P101', 1, 25, 3000000, false), ('${R.p202}', 'P202', 2, 28, 3500000, false),
             ('${R.p103}', 'P103', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('00000000-0000-4000-8000-000000000301', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001'),
             ('00000000-0000-4000-8000-000000000302', 'Phạm Thị Hà', '1997-02-02', 'Nam Định', '036097000002');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, initial_electricity_reading, initial_water_reading, created_by
      )
      values ('00000000-0000-4000-8000-000000000401', 'HDG-P101-2026', '${R.p101}', '00000000-0000-4000-8000-000000000301',
              '${U.tenant101}', '2026-08-25', '2026-09-01', '2027-08-31', 3000000, 3000000, 1000, 40, '${U.manager}'),
             ('00000000-0000-4000-8000-000000000402', 'HDG-P202-2026', '${R.p202}', '00000000-0000-4000-8000-000000000302',
              '${U.tenant202}', '2026-08-25', '2026-09-01', '2027-08-31', 3500000, 3500000, 1300, 60, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000301', true, '2026-09-01'),
             ('00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000302', true, '2026-09-01');
      insert into public.billing_periods (period, billing_date, due_date, created_by)
      values ('2026-10', '2026-10-25', '2026-11-05', '${U.accountant}'), ('2026-11', '2026-11-25', '2026-12-05', '${U.accountant}');
      -- Chỉ số kỳ 10 đã chốt (hóa đơn kỳ 10 đã phát hành)
      insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, is_locked, recorded_by)
      values ('${R.p101}', 'ELECTRICITY', '2026-10', 1080, 1200, true, '${U.manager}'),
             ('${R.p101}', 'WATER', '2026-10', 45, 50, true, '${U.manager}'),
             ('${R.p202}', 'ELECTRICITY', '2026-10', 1350, 1500, true, '${U.manager}'),
             ('${R.p202}', 'WATER', '2026-10', 70, 80, true, '${U.manager}');
    `,
      { imports: [IdempotencyModule, MeterReadingsModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  const novemberRows = async () =>
    Number((await t.db.query<{ n: string }>(`select count(*) as n from public.meter_readings where period = '2026-11'`)).rows[0].n);
  const save = async (agent: Awaited<ReturnType<AuthApp['login']>>, items: Record<string, unknown>[]) =>
    agent.put(PUT).send({ period: '2026-11', items });
  const expectFieldError = (body: { error: { code: string; details?: unknown[] } }, field: string, message: string) => {
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field, message })]));
  };

  it('TC-14-01: bỏ trống chỉ số điện mới thì 400, không lưu dòng nào kể cả chỉ số nước hợp lệ', async () => {
    const manager = await t.login('quanly01');
    const res = await save(manager, [
      { roomId: R.p101, meterType: 'ELECTRICITY' },
      { roomId: R.p101, meterType: 'WATER', currentReading: 56 },
    ]);
    expect(res.status).toBe(400);
    expectFieldError(res.body, 'items[0].currentReading', 'Chỉ số mới không được để trống');
    expect(await novemberRows()).toBe(0);
  });

  it('TC-14-02: chỉ số "1250abc", -10, 1250.5 đều bị từ chối, không lưu', async () => {
    const manager = await t.login('quanly01');
    const cases: [unknown, string][] = [
      ['1250abc', 'Chỉ số phải là số nguyên'],
      [-10, 'Chỉ số không được âm'],
      [1250.5, 'Chỉ số phải là số nguyên'],
    ];
    for (const [currentReading, message] of cases) {
      const res = await save(manager, [
        { roomId: R.p101, meterType: 'ELECTRICITY', currentReading },
        { roomId: R.p101, meterType: 'WATER', currentReading: 56 },
      ]);
      expect(res.status).toBe(400);
      expectFieldError(res.body, 'items[0].currentReading', message);
    }
    expect(await novemberRows()).toBe(0);
  });

  it('TC-14-07: phòng trống không ghi được chỉ số, cả lô không lưu', async () => {
    const manager = await t.login('quanly01');
    const res = await save(manager, [
      { roomId: R.p101, meterType: 'ELECTRICITY', currentReading: 1320 },
      { roomId: R.p103, meterType: 'ELECTRICITY', currentReading: 100 },
      { roomId: R.p103, meterType: 'WATER', currentReading: 10 },
    ]);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject(NOT_OCCUPIED);
    expect(await novemberRows()).toBe(0);
  });

  it('TC-14-08: người thuê, Kế toán, Chủ nhà ghi chỉ số bị 403; chưa đăng nhập bị 401; không lưu', async () => {
    const items = [{ roomId: R.p101, meterType: 'ELECTRICITY', currentReading: 1320 }, { roomId: R.p101, meterType: 'WATER', currentReading: 56 }];
    for (const username of ['nguoithue_p101', 'ketoan01', 'chunha01']) {
      const res = await save(await t.login(username), items);
      expect(res.status).toBe(403);
      expect(res.body.error).toMatchObject({ code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' });
    }
    expect((await t.browser().put(PUT).send({ period: '2026-11', items })).status).toBe(401);
    expect(await novemberRows()).toBe(0);
  });

  it('Đối chứng: Quản lý ghi chỉ số hợp lệ cho P101 thì lưu, chỉ số cũ lấy từ kỳ 10', async () => {
    const manager = await t.login('quanly01');
    const res = await save(manager, [
      { roomId: R.p101, meterType: 'ELECTRICITY', currentReading: 1320 },
      { roomId: R.p101, meterType: 'WATER', currentReading: 56 },
    ]);
    expect(res.status).toBe(200);
    const rows = (await t.db.query<{ meter_type: string; previous_reading: number; current_reading: number }>(
      `select meter_type, previous_reading, current_reading from public.meter_readings
        where period = '2026-11' and room_id = $1 order by meter_type`,
      [R.p101],
    )).rows;
    expect(rows).toEqual([
      { meter_type: 'ELECTRICITY', previous_reading: 1200, current_reading: 1320 },
      { meter_type: 'WATER', previous_reading: 50, current_reading: 56 },
    ]);
  });
});
