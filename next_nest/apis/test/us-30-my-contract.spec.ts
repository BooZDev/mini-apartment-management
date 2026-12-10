import { addDays, vnToday } from 'src/common/utils/date.util';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

// Mã cố định cho dữ liệu thử: 1x tài khoản, 2x phòng, 3x người ở, 4x hợp đồng, 5x khoản thu
const U = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const R = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
const O = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;
const C = (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`;
const WIFI = '00000000-0000-4000-8000-000000000501';
const MOTORBIKE = '00000000-0000-4000-8000-000000000502';
const SETTLEMENT_INVOICE = '00000000-0000-4000-8000-000000000601';

// Ngày tính theo hôm nay để trạng thái tài khoản, hợp đồng đúng như tc-30 dù chạy ngày nào
const T = vnToday();
const d = (offset: number) => addDays(T, offset);
const period = (date: string) => date.slice(0, 7);

const FORBIDDEN = { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' };

describe('US-30: người thuê xem hợp đồng của mình (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${U(1)}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false),
        ('${U(2)}', 'nguoithue_p102', '${DEMO_HASH}', 'Trần Thị Dung', 'ACTIVE', false),
        ('${U(3)}', 'nguoithue_p103', '${DEMO_HASH}', 'Lê Thị Hoa', 'ACTIVE', false),
        ('${U(4)}', 'nguoithue_p104', '${DEMO_HASH}', 'Đỗ Văn Khoa', 'ACTIVE', false),
        ('${U(5)}', 'nguoithue_p105', '${DEMO_HASH}', 'Phạm Văn Hùng', 'ACTIVE', false),
        ('${U(6)}', 'nguoithue_p106', '${DEMO_HASH}', 'Võ Thị Lan', 'ACTIVE', false),
        ('${U(10)}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
        ('${U(11)}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U(1)}', 'TENANT'), ('${U(2)}', 'TENANT'), ('${U(3)}', 'TENANT'), ('${U(4)}', 'TENANT'),
             ('${U(5)}', 'TENANT'), ('${U(6)}', 'TENANT'), ('${U(10)}', 'MANAGER'), ('${U(11)}', 'ACCOUNTANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${R(1)}', 'P101', 1, 25, 3000000, false), ('${R(2)}', 'P102', 1, 25, 2800000, false),
             ('${R(3)}', 'P103', 1, 25, 2900000, false), ('${R(4)}', 'P104', 1, 25, 2800000, false),
             ('${R(5)}', 'P105', 1, 25, 3000000, false), ('${R(6)}', 'P106', 1, 25, 3200000, false);
      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number)
      values ('${O(1)}', 'Nguyễn Văn An', '0901112233', '1998-01-01', 'Hà Nội', '001098000001'),
             ('${O(11)}', 'Nguyễn Văn Bình', null, '1998-02-01', 'Hà Nội', '001098000011'),
             ('${O(12)}', 'Nguyễn Văn Cường', null, '1998-03-01', 'Hà Nội', '001098000012'),
             ('${O(2)}', 'Trần Thị Dung', null, '1999-01-01', 'Nam Định', '036099000002'),
             ('${O(3)}', 'Lê Thị Hoa', null, '1997-01-01', 'Hải Phòng', '031097000003'),
             ('${O(4)}', 'Đỗ Văn Khoa', null, '1996-01-01', 'Huế', '046096000004'),
             ('${O(5)}', 'Phạm Văn Hùng', null, '1995-01-01', 'Vinh', '040095000005'),
             ('${O(6)}', 'Võ Thị Lan', null, '1994-01-01', 'Đà Nẵng', '048094000006');
      insert into public.charge_types (id, name, calculation_method, unit, is_mandatory)
      values ('${WIFI}', 'Wifi', 'PER_ROOM', 'tháng', false), ('${MOTORBIKE}', 'Gửi xe máy', 'PER_VEHICLE', 'xe', false);
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, initial_electricity_reading, initial_water_reading,
        final_electricity_reading, final_water_reading, deposit_refund_amount, created_by
      )
      values
        ('${C(1)}', 'HDG-P101-2026', '${R(1)}', '${O(1)}', '${U(1)}', '${d(-87)}', '${d(-80)}', '${d(284)}',
         null, 3000000, 3000000, 1000, 40, null, null, null, '${U(10)}'),
        ('${C(2)}', 'HDG-P102-2025', '${R(2)}', '${O(2)}', '${U(2)}', '${d(-360)}', '${d(-355)}', '${d(20)}',
         null, 2800000, 2800000, null, null, null, null, null, '${U(10)}'),
        ('${C(3)}', 'HDG-P103-2026', '${R(3)}', '${O(3)}', '${U(3)}', '${d(-330)}', '${d(-325)}', '${d(40)}',
         '${d(-10)}', 2900000, 2900000, 1500, 70, 1850, 95, 1700000, '${U(10)}'),
        ('${C(4)}', 'HDG-P104-2025', '${R(4)}', '${O(4)}', '${U(4)}', '${d(-400)}', '${d(-395)}', '${d(-60)}',
         '${d(-60)}', 2800000, 2800000, null, null, null, null, 2800000, '${U(10)}'),
        ('${C(5)}', 'HDG-P105-2024', '${R(5)}', '${O(5)}', '${U(5)}', '${d(-560)}', '${d(-555)}', '${d(192)}',
         null, 3000000, 3000000, null, null, null, null, null, '${U(10)}'),
        ('${C(6)}', 'HDG-P106-2026', '${R(6)}', '${O(6)}', '${U(6)}', '${d(-5)}', '${d(11)}', '${d(375)}',
         null, 3200000, 3200000, null, null, null, null, null, '${U(10)}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date, move_out_date)
      values ('${C(1)}', '${O(1)}', true, '${d(-80)}', null), ('${C(1)}', '${O(11)}', false, '${d(-80)}', null),
             ('${C(1)}', '${O(12)}', false, '${d(-80)}', '${d(-5)}'),
             ('${C(2)}', '${O(2)}', true, '${d(-355)}', null), ('${C(3)}', '${O(3)}', true, '${d(-325)}', '${d(-10)}'),
             ('${C(4)}', '${O(4)}', true, '${d(-395)}', '${d(-60)}'), ('${C(5)}', '${O(5)}', true, '${d(-555)}', null),
             ('${C(6)}', '${O(6)}', true, '${d(11)}', null);
      insert into public.contract_services (contract_id, charge_type_id, quantity, from_period)
      values ('${C(1)}', '${WIFI}', 1, '${period(d(-80))}'), ('${C(1)}', '${MOTORBIKE}', 2, '${period(d(-80))}');
      -- Phụ lục PL-01 của P105: gia hạn 365 ngày, giá mới từ ngày sau ngày kết thúc cũ
      insert into public.contract_renewals (
        contract_id, addendum_number, signed_on, previous_end_date, new_end_date, monthly_rent, effective_from, created_by
      )
      values ('${C(5)}', 'PL-01', '${d(-189)}', '${d(-173)}', '${d(192)}', 3300000, '${d(-172)}', '${U(10)}');
      -- Thanh lý P103: hóa đơn thanh lý 1.200.000 cấn trừ vào cọc, trả lại 1.700.000
      insert into public.invoices (
        id, code, invoice_type, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
        subtotal, rounding_amount, total_amount, amount_due, balance, issued_by
      )
      values ('${SETTLEMENT_INVOICE}', 'TL-P103', 'SETTLEMENT', null, '${R(3)}', '${C(3)}', 'Lê Thị Hoa',
              '${d(-10)}', '${d(-10)}', 1200000, 0, 1200000, 1200000, 1200000, '${U(10)}');
      insert into public.payments (receipt_number, invoice_id, amount, method, payer_name, paid_on, status, recorded_by)
      values ('TT-P103', '${SETTLEMENT_INVOICE}', 1200000, 'DEPOSIT', 'Lê Thị Hoa', '${d(-10)}', 'VALID', '${U(10)}');
    `,
      { imports: [IdempotencyModule, TenantPortalModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  const myContract = async (username: string) => (await (await t.login(username)).get('/api/v1/me/contract').expect(200)).body.data;

  it('TC-30-01: hợp đồng đang hiệu lực đủ điều khoản: số, ngày ký, thời hạn, giá, chu kỳ, cọc, chỉ số bàn giao, dịch vụ', async () => {
    const contract = await myContract('nguoithue_p101');
    expect(contract).toMatchObject({
      contractNumber: 'HDG-P101-2026',
      roomCode: 'P101',
      signedOn: d(-87),
      startDate: d(-80),
      endDate: d(284),
      status: 'ACTIVE',
      monthlyRent: 3000000,
      currentMonthlyRent: 3000000,
      rentCycleMonths: 1,
      deposit: 3000000,
      primaryTenant: { fullName: 'Nguyễn Văn An' },
      initialReadings: [
        { meterType: 'ELECTRICITY', reading: 1000 },
        { meterType: 'WATER', reading: 40 },
      ],
      renewals: [],
    });
    const services = (contract.services as { chargeTypeName: string; quantity: number; fromPeriod: string }[]).map((s) => [
      s.chargeTypeName,
      s.quantity,
      s.fromPeriod,
    ]);
    expect(services).toHaveLength(2);
    expect(services).toEqual(
      expect.arrayContaining([
        ['Gửi xe máy', 2, period(d(-80))],
        ['Wifi', 1, period(d(-80))],
      ]),
    );
  });

  it('TC-30-02: người ở chỉ có họ tên và vai trò chủ hợp đồng, không lộ CCCD, ngày sinh, quê quán, SĐT, ngày vào ở', async () => {
    const contract = await myContract('nguoithue_p101');
    const occupants = contract.occupants as Record<string, unknown>[];
    expect(occupants).toHaveLength(3);
    for (const occupant of occupants) expect(Object.keys(occupant).sort()).toEqual(['fullName', 'isPrimary']);
    expect(occupants.map((o) => [o.fullName, o.isPrimary])).toEqual(
      expect.arrayContaining([
        ['Nguyễn Văn An', true],
        ['Nguyễn Văn Bình', false],
        ['Nguyễn Văn Cường', false],
      ]),
    );
    expect(JSON.stringify(contract)).not.toContain('001098000001');
  });

  it('TC-30-03, TC-30-04: hợp đồng còn 20 ngày vẫn đang hiệu lực (nhãn số ngày còn lại do giao diện tính từ ngày kết thúc)', async () => {
    const contract = await myContract('nguoithue_p102');
    expect(contract).toMatchObject({ status: 'ACTIVE', startDate: d(-355), endDate: d(20) });
  });

  it('TC-30-05: hợp đồng đã gia hạn giữ số hợp đồng, ngày kết thúc mới, giá hiện tại theo phụ lục, có mục phụ lục', async () => {
    const contract = await myContract('nguoithue_p105');
    expect(contract).toMatchObject({
      contractNumber: 'HDG-P105-2024',
      startDate: d(-555),
      endDate: d(192),
      monthlyRent: 3000000,
      currentMonthlyRent: 3300000,
      status: 'ACTIVE',
      renewals: [
        {
          addendumNumber: 'PL-01',
          signedOn: d(-189),
          previousEndDate: d(-173),
          newEndDate: d(192),
          monthlyRent: 3300000,
          effectiveFrom: d(-172),
        },
      ],
    });
  });

  it('TC-30-06: hợp đồng chưa tới ngày bắt đầu có trạng thái sắp hiệu lực', async () => {
    const contract = await myContract('nguoithue_p106');
    expect(contract).toMatchObject({ status: 'UPCOMING', startDate: d(11), endDate: d(375) });
  });

  it('TC-30-07: người thuê chỉ đọc vẫn xem được hợp đồng đã kết thúc kèm thông tin thanh lý', async () => {
    const agent = await t.login('nguoithue_p103');
    expect((await agent.get('/api/v1/auth/me').expect(200)).body.data.status).toBe('READ_ONLY');
    const contract = (await agent.get('/api/v1/me/contract').expect(200)).body.data;
    expect(contract).toMatchObject({
      status: 'ENDED',
      endedOn: d(-10),
      settlementInvoiceId: SETTLEMENT_INVOICE,
      depositApplied: 1200000,
      depositRefundAmount: 1700000,
      finalReadings: [
        { meterType: 'ELECTRICITY', reading: 1850 },
        { meterType: 'WATER', reading: 95 },
      ],
    });
  });

  it('TC-30-08: người thuê quá 30 ngày sau khi hợp đồng kết thúc không đăng nhập được, báo "Tài khoản đã bị khóa"', async () => {
    const res = await t.browser().post('/api/v1/auth/login').send({ username: 'nguoithue_p104', password: 'Abc@12345' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa' });
  });

  it('TC-30-09: người thuê mở chi tiết hợp đồng của phòng khác bị 403, không lộ dữ liệu', async () => {
    const agent = await t.login('nguoithue_p101');
    const res = await agent.get(`/api/v1/contracts/${C(2)}`).expect(403);
    expect(res.body.error).toMatchObject(FORBIDDEN);
    expect(JSON.stringify(res.body)).not.toContain('HDG-P102-2025');
  });

  it('TC-30-10: Quản lý, Kế toán gọi hợp đồng của tôi bị 403', async () => {
    for (const username of ['quanly01', 'ketoan01']) {
      const res = await (await t.login(username)).get('/api/v1/me/contract').expect(403);
      expect(res.body.error).toMatchObject(FORBIDDEN);
    }
  });

  it('TC-30-12: chưa đăng nhập thì 401', async () => {
    const res = await t.browser().get('/api/v1/me/contract').expect(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
    });
  });
});
