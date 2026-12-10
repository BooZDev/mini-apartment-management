import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = { manager: '00000000-0000-4000-8000-000000000102', accountant: '00000000-0000-4000-8000-000000000103',
  tenant: '00000000-0000-4000-8000-000000000104' };
const ROOM = '00000000-0000-4000-8000-000000000201';
const CONTRACT = '00000000-0000-4000-8000-000000000401';
const NO = { primary: '00000000-0000-4000-8000-000000000301', roommate: '00000000-0000-4000-8000-000000000302' };
const PERIOD = { oct: '00000000-0000-4000-8000-000000000701', nov: '00000000-0000-4000-8000-000000000702' };
// Thông tin cá nhân của người ở cùng phòng (NO-02): người thuê không được thấy
const ROOMMATE = { idNumber: '036099000302', phone: '0912345602', dateOfBirth: '1999-03-03', hometown: 'Nam Định' };

describe('US-29: người thuê không thấy bản xem trước và dữ liệu cá nhân người cùng phòng (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${U.tenant}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn A', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.manager}', 'MANAGER'), ('${U.accountant}', 'ACCOUNTANT'), ('${U.tenant}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${ROOM}', 'P101', 1, 25, 1800000, false);
      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number)
      values ('${NO.primary}', 'Nguyễn Văn A', '0901112233', '1998-01-01', 'Hà Nội', '001098000301'),
             ('${NO.roommate}', 'Lê Văn C', '${ROOMMATE.phone}', '${ROOMMATE.dateOfBirth}', '${ROOMMATE.hometown}', '${ROOMMATE.idNumber}');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('${CONTRACT}', 'HDG-P101-2026', '${ROOM}', '${NO.primary}', '${U.tenant}',
              '2026-08-25', '2026-09-01', '2027-08-31', 1800000, 1800000, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, relationship_to_primary, move_in_date)
      values ('${CONTRACT}', '${NO.primary}', true, 'Bản thân', '2026-09-01'),
             ('${CONTRACT}', '${NO.roommate}', false, 'Bạn cùng phòng', '2026-09-01');
      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values ('${PERIOD.oct}', '2026-10', '2026-10-25', '2026-11-05', '${U.accountant}'),
             ('${PERIOD.nov}', '2026-11', '2026-11-25', '2026-12-05', '${U.accountant}');
      -- Hóa đơn kỳ 10 còn nợ 1.800.000
      insert into public.invoices (
        code, invoice_type, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
        subtotal, rounding_amount, total_amount, amount_due, balance, issued_by
      )
      values ('HD-202610-P101', 'MONTHLY', '${PERIOD.oct}', '${ROOM}', '${CONTRACT}', 'Nguyễn Văn A',
              '2026-10-25', '2026-11-05', 1800000, 0, 1800000, 1800000, 1800000, '${U.manager}');
    `,
      { imports: [IdempotencyModule, TenantPortalModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  it('TC-29-05: Quản lý xem trước kỳ 11 nhưng chưa phát hành; người thuê chỉ thấy hóa đơn kỳ 10, tổng còn nợ vẫn 1.800.000', async () => {
    const manager = await t.login('quanly01');
    const preview = await manager.get(`/api/v1/billing-periods/${PERIOD.nov}/preview`).expect(200);
    expect((preview.body.data.rooms as { roomCode: string; status: string }[]).map((r) => [r.roomCode, r.status])).toEqual([['P101', 'READY']]);

    const tenant = await t.login('nguoithue_p101');
    const res = await tenant.get('/api/v1/me/invoices').expect(200);
    const invoices = res.body.data as { code: string; period: string | null; balance: number }[];
    expect(invoices.map((i) => i.code)).toEqual(['HD-202610-P101']);
    expect(invoices.reduce((sum, i) => sum + i.balance, 0)).toBe(1800000);
    const novemberInvoices = Number((await t.db.query<{ n: string }>(`select count(*) as n from public.invoices where period_id = $1`, [PERIOD.nov])).rows[0].n);
    expect(novemberInvoices).toBe(0);
  });

  it('TC-29-07: thông tin phòng của người thuê chỉ có họ tên người ở, không có CCCD, ngày sinh, SĐT, quê quán của người cùng phòng', async () => {
    const tenant = await t.login('nguoithue_p101');
    const res = await tenant.get('/api/v1/me/room').expect(200);
    const occupants = res.body.data.occupants as Record<string, unknown>[];
    expect(occupants).toHaveLength(2);
    for (const occupant of occupants) expect(Object.keys(occupant).sort()).toEqual(['fullName', 'isPrimary']);
    expect(occupants).toEqual(expect.arrayContaining([{ fullName: 'Nguyễn Văn A', isPrimary: true }, { fullName: 'Lê Văn C', isPrimary: false }]));
    const body = JSON.stringify(res.body);
    for (const value of Object.values(ROOMMATE)) expect(body).not.toContain(value);
  });
});
