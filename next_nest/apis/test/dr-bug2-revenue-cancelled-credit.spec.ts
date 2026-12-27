import crypto from 'node:crypto';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { RefundsModule } from 'src/refunds/refunds.module';
import { ReportsModule } from 'src/reports/reports.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = {
  owner: '00000000-0000-4000-8000-000000000101',
  manager: '00000000-0000-4000-8000-000000000102',
  accountant: '00000000-0000-4000-8000-000000000103',
  tenant: '00000000-0000-4000-8000-000000000104',
};
const ROOM = '00000000-0000-4000-8000-000000000201';
const OCC = '00000000-0000-4000-8000-000000000301';
const CONTRACT = '00000000-0000-4000-8000-000000000401';
const PERIOD = {
  nov: '00000000-0000-4000-8000-000000000701',
  dec: '00000000-0000-4000-8000-000000000702',
};
const INV = {
  overpaid: '00000000-0000-4000-8000-000000000801',
  target: '00000000-0000-4000-8000-000000000802',
};

describe('DR-BUG-02 [L3]: Báo cáo doanh thu (RPT-02) không được tính thanh toán CREDIT bị hủy vào cancelledAmount', () => {
  let t: AuthApp;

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
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${ROOM}', 'P101', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number)
      values ('${OCC}', 'Nguyễn Văn An', '0901112233', '1998-01-01', 'Hà Nội', '001098000301');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('${CONTRACT}', 'HDG-P101-2026', '${ROOM}', '${OCC}', '${U.tenant}',
              '2026-10-25', '2026-11-01', '2027-10-31', 3000000, 3000000, '${U.manager}');
      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values ('${PERIOD.nov}', '2026-11', '2026-11-25', '2026-12-05', '${U.accountant}'),
             ('${PERIOD.dec}', '2026-12', '2026-12-25', '2027-01-05', '${U.accountant}');
      -- Hóa đơn 1 (3.000.000) đã thu đủ tiền mặt 3.000.000, sau đó duyệt điều chỉnh giảm -500.000 -> trả thừa 500.000 (OVERPAID)
      insert into public.invoices (
        id, code, invoice_type, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
        subtotal, rounding_amount, total_amount, amount_due, balance, issued_by
      )
      values ('${INV.overpaid}', 'HD-202611-P101', 'MONTHLY', '${PERIOD.nov}', '${ROOM}', '${CONTRACT}', 'Nguyễn Văn An',
              '2026-11-25', '2026-12-05', 3000000, 0, 3000000, 3000000, 3000000, '${U.manager}'),
             ('${INV.target}', 'HD-202612-P101', 'MONTHLY', '${PERIOD.dec}', '${ROOM}', '${CONTRACT}', 'Nguyễn Văn An',
              '2026-12-25', '2027-01-05', 3000000, 0, 3000000, 3000000, 3000000, '${U.manager}');
      insert into public.payments (
        receipt_number, invoice_id, amount, method, paid_on, payer_name, recorded_by, status
      )
      values ('PT-202612-0001', '${INV.overpaid}', 3000000, 'CASH', '2026-12-05', 'Nguyễn Văn An', '${U.accountant}', 'VALID');
      insert into public.invoice_adjustments (
        invoice_id, amount, reason, status, requested_by, decided_by, decided_at
      )
      values ('${INV.overpaid}', -500000, 'Giảm trừ tiền phòng tháng 11 do sửa chữa', 'APPROVED', '${U.accountant}', '${U.owner}', now());
    `,
      { imports: [IdempotencyModule, RefundsModule, ReportsModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  it('Hủy phiếu hoàn tiền cấn trừ (OFFSET) không được làm tăng cancelledAmount trên GET /api/v1/reports/revenue', async () => {
    const accountant = await t.login('ketoan01');
    const owner = await t.login('chunha01');

    // 1. Kế toán lập phiếu hoàn tiền cấn trừ OFFSET 500.000 sang hóa đơn tháng 12 (tạo thanh toán nội bộ CREDIT)
    const refundRes = await accountant
      .post(`/api/v1/invoices/${INV.overpaid}/refunds`)
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        amount: 500000,
        method: 'OFFSET',
        targetInvoiceId: INV.target,
        refundedOn: '2026-12-26',
        note: 'Cấn trừ sang hóa đơn tháng 12',
      })
      .expect(201);
    const refundId = refundRes.body.data.refund.id as string;

    // 2. Kế toán gửi yêu cầu hủy phiếu hoàn tiền OFFSET
    const reqRes = await accountant
      .post(`/api/v1/refunds/${refundId}/cancellation-requests`)
      .send({ reason: 'Lập nhầm hóa đơn cấn trừ' })
      .expect(201);
    const requestId = reqRes.body.data.id as string;

    // 3. Chủ nhà duyệt hủy -> thanh toán CREDIT đi kèm bị đổi sang CANCELLED
    await owner
      .post(`/api/v1/refund-cancellation-requests/${requestId}/approve`)
      .send({ note: 'Đồng ý hủy phiếu cấn trừ' })
      .expect(200);

    // 4. Kiểm tra báo cáo doanh thu tháng 12/2026: không có thanh toán tiền mặt/chuyển khoản nào bị hủy
    const reportRes = await owner
      .get('/api/v1/reports/revenue?fromMonth=2026-12&toMonth=2026-12')
      .expect(200);

    const decRow = reportRes.body.data[0] as {
      month: string;
      totalCollected: number;
      cancelledAmount: number;
      netCollected: number;
    };
    expect(decRow.month).toBe('2026-12');
    expect(decRow.totalCollected).toBe(3000000);
    expect(decRow.netCollected).toBe(3000000);
    expect(decRow.cancelledAmount).toBe(0);
  });
});
