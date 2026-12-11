import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite, types } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import type { DataSource } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { ROLE_KEY } from 'src/auth/decorators/role.decorator';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import type { AppException } from 'src/common/exceptions/app.exception';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { addDays, compactDate, vnToday } from 'src/common/utils/date.util';
import { IdempotencyService } from 'src/idempotency/idempotency.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { CreatePaymentDto, PaymentMethod } from 'src/payments/dto/payment.dto';
import { PaymentsController } from 'src/payments/payments.controller';
import { PaymentsService } from 'src/payments/payments.service';
import { UserStatus } from 'src/users/enums/user-status.enum';

jest.setTimeout(60_000);

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');
const IDS = {
  accountant: '18000000-0000-4000-8000-000000000001',
  manager: '18000000-0000-4000-8000-000000000002',
  tenant: '18000000-0000-4000-8000-000000000003',
  room101: '18000000-0000-4000-8000-000000000101',
  occupantAn: '18000000-0000-4000-8000-000000000201',
  occupantOther: '18000000-0000-4000-8000-000000000202',
  contract101: '18000000-0000-4000-8000-000000000301',
};
const TODAY = vnToday();
const RECEIPT_PREFIX = `BL-${compactDate(TODAY).slice(0, 6)}-`;

const ctx: RequestContext = {
  user: {
    id: IDS.accountant,
    username: 'ketoan01',
    fullName: 'Kế toán thử',
    roles: [Role.ACCOUNTANT],
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    tenant: null,
    sessionId: 'session-us18',
  },
  requestId: 'request-us18',
};

describe('US-18: ghi nhận thanh toán (PGlite)', () => {
  let db: PGlite;
  let service: PaymentsService;
  let periodMonth = 0;

  beforeAll(async () => {
    db = await PGlite.create({
      extensions: { btree_gist },
      // Giống cấu hình pg-types của API: BIGINT là number, DATE giữ chuỗi YYYY-MM-DD
      parsers: { [types.INT8]: (value: string) => Number(value), [types.DATE]: (value: string) => value },
    });
    await db.exec('create role anon nologin; create role authenticated nologin');
    for (const file of fs.readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
    }
    await db.exec(`
      insert into public.users (id, username, full_name, password_hash, status) values
        ('${IDS.accountant}', 'ketoan01', 'Kế toán thử', 'fixture', 'ACTIVE'),
        ('${IDS.manager}', 'quanly01', 'Quản lý thử', 'fixture', 'ACTIVE'),
        ('${IDS.tenant}', 'nguoithue_p101', 'Nguyễn Văn An', 'fixture', 'ACTIVE');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room101}', 'P101', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number) values
        ('${IDS.occupantAn}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000181'),
        ('${IDS.occupantOther}', 'Người phòng khác', '1999-01-01', 'Nam Định', '036099000182');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, rent_cycle_months, created_by
      ) values ('${IDS.contract101}', 'HDG-P101-2024', '${IDS.room101}', '${IDS.occupantAn}', '${IDS.tenant}',
                '2024-01-01', '2024-01-01', '2028-12-31', 3000000, 3000000, 1, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('${IDS.contract101}', '${IDS.occupantAn}', true, '2024-01-01');
    `);
    const rows = async (runner: Pick<PGlite, 'query'>, sql: string, params: unknown[] = []) =>
      (await runner.query(sql, params)).rows;
    const source = {
      query: (sql: string, params?: unknown[]) => rows(db, sql, params),
      manager: { query: (sql: string, params?: unknown[]) => rows(db, sql, params) },
      transaction: (work: (manager: unknown) => Promise<unknown>) =>
        db.transaction((tx) => work({ query: (sql: string, params?: unknown[]) => rows(tx, sql, params) })),
    } as unknown as DataSource;
    service = new PaymentsService(source, new AuditLogsService(source), new IdempotencyService(source), new NotificationsService(source));
  });

  afterAll(async () => {
    await db.close();
  });

  // Mỗi ca dùng một hóa đơn riêng, mỗi hóa đơn một kỳ (mỗi phòng một hóa đơn tháng mỗi kỳ)
  async function newInvoice(totalAmount: number, options: { overdue?: boolean; adjustment?: number } = {}) {
    periodMonth += 1;
    const year = 2024 + Math.floor((periodMonth - 1) / 12);
    const period = `${year}-${String(((periodMonth - 1) % 12) + 1).padStart(2, '0')}`;
    const billingDate = options.overdue ? `${period}-01` : TODAY;
    const dueDate = options.overdue ? `${period}-05` : addDays(TODAY, 10);
    const code = `HD-${period.replace('-', '')}-P101`;
    const [{ id: periodId }] = (
      await db.query<{ id: string }>(
        `insert into public.billing_periods (period, billing_date, due_date, created_by)
         values ($1, $2, $3, $4) returning id`,
        [period, billingDate, dueDate, IDS.manager],
      )
    ).rows;
    const [{ id }] = (
      await db.query<{ id: string }>(
        `insert into public.invoices (code, invoice_type, period_id, room_id, contract_id, primary_tenant_name,
                                      billing_date, due_date, subtotal, rounding_amount, total_amount, amount_due,
                                      balance, issued_by)
         values ($1, 'MONTHLY', $2, $3, $4, 'Nguyễn Văn An', $5, $6, $7, 0, $7, $7, $7, $8) returning id`,
        [code, periodId, IDS.room101, IDS.contract101, billingDate, dueDate, totalAmount, IDS.manager],
      )
    ).rows;
    if (options.adjustment) {
      await db.query(
        `insert into public.invoice_adjustments (invoice_id, amount, reason, status, requested_by, decided_by, decided_at)
         values ($1, $2, 'Giảm trừ đã duyệt', 'APPROVED', $3, $4, now())`,
        [id, options.adjustment, IDS.accountant, IDS.manager],
      );
    }
    return { id, code };
  }

  // async: create() báo lỗi người nộp ngay khi gọi (đồng bộ), bọc lại để mọi lỗi đều là promise bị từ chối
  const pay = async (invoiceId: string, amount: number, extra: Partial<CreatePaymentDto> = {}, key: string = randomUUID()) =>
    service.create(
      {
        invoiceId,
        amount,
        method: PaymentMethod.CASH,
        payerOccupantId: IDS.occupantAn,
        paidOn: TODAY,
        ...extra,
      } as CreatePaymentDto,
      ctx,
      key,
    );

  const paymentCount = async (invoiceId: string) =>
    (await db.query<{ n: number }>(`select count(*)::int as n from public.payments where invoice_id = $1`, [invoiceId]))
      .rows[0].n;

  it('AC-18-01: trả đủ một lần bằng tiền mặt thì sinh biên lai, hóa đơn PAID và ghi nhật ký', async () => {
    const invoice = await newInvoice(3_978_000);

    const result = await pay(invoice.id, 3_978_000);

    expect(result.payment).toMatchObject({
      amount: 3_978_000,
      method: 'CASH',
      status: 'VALID',
      paidOn: TODAY,
    });
    expect(result.payment.receiptNumber).toMatch(new RegExp(`^${RECEIPT_PREFIX}\\d{4}$`));
    expect(JSON.stringify(result.payment)).toContain('Nguyễn Văn An');
    expect(result.invoice).toEqual({
      id: invoice.id,
      code: invoice.code,
      amountDue: 3_978_000,
      paidAmount: 3_978_000,
      balance: 0,
      status: 'PAID',
    });
    const audit = await db.query<{ action: string; actor_id: string }>(
      `select action, actor_id from public.audit_logs where entity_type = 'PAYMENT' and entity_id = $1`,
      [result.payment.id],
    );
    expect(audit.rows).toEqual([{ action: 'PAYMENT_CREATED', actor_id: IDS.accountant }]);
  });

  it('AC-18-02: trả một phần nhiều lần thì PARTIALLY_PAID rồi PAID, số biên lai tăng dần', async () => {
    const invoice = await newInvoice(3_978_000);

    const first = await pay(invoice.id, 2_000_000);
    expect(first.invoice).toMatchObject({ paidAmount: 2_000_000, balance: 1_978_000, status: 'PARTIALLY_PAID' });

    const second = await pay(invoice.id, 1_978_000);
    expect(second.invoice).toMatchObject({ paidAmount: 3_978_000, balance: 0, status: 'PAID' });
    const number = (receipt: string) => Number(receipt.slice(RECEIPT_PREFIX.length));
    expect(number(second.payment.receiptNumber)).toBe(number(first.payment.receiptNumber) + 1);
  });

  it('AC-18-03: chuyển khoản, người nộp "Khác" thì lưu tên đã nhập và mã giao dịch', async () => {
    const invoice = await newInvoice(1_000_000);

    const result = await pay(invoice.id, 500_000, {
      method: PaymentMethod.BANK_TRANSFER,
      referenceCode: 'FT26324001',
      payerOccupantId: undefined,
      payerName: 'Nguyễn Văn Khác',
    });

    const stored = await db.query(
      `select method, reference_code, payer_occupant_id, payer_name from public.payments where id = $1`,
      [result.payment.id],
    );
    expect(stored.rows).toEqual([
      { method: 'BANK_TRANSFER', reference_code: 'FT26324001', payer_occupant_id: null, payer_name: 'Nguyễn Văn Khác' },
    ]);
  });

  describe('AC-18-04: thiếu hoặc sai người nộp', () => {
    it.each([
      ['không chọn người nộp', { payerOccupantId: undefined }],
      ['chọn cả người ở và tên khác', { payerName: 'Nguyễn Văn Khác' }],
      ['chọn "Khác" nhưng để trống tên', { payerOccupantId: undefined, payerName: '' }],
    ])('%s thì báo "Vui lòng nhập khoản nộp hợp lí!" và không lưu', async (_case, extra) => {
      const invoice = await newInvoice(1_000_000);

      await expect(pay(invoice.id, 100_000, extra)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        message: 'Vui lòng nhập khoản nộp hợp lí!',
        details: [expect.objectContaining({ field: 'payerOccupantId', code: 'REQUIRED' })],
      });
      expect(await paymentCount(invoice.id)).toBe(0);
    });

    it('người nộp không ở phòng của hóa đơn thì từ chối', async () => {
      const invoice = await newInvoice(1_000_000);

      await expect(pay(invoice.id, 100_000, { payerOccupantId: IDS.occupantOther })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [expect.objectContaining({ field: 'payerOccupantId', code: 'INVALID_FORMAT' })],
      });
      expect(await paymentCount(invoice.id)).toBe(0);
    });
  });

  it('AC-18-05: hóa đơn đã trả đủ thì không ghi thêm', async () => {
    const invoice = await newInvoice(1_000_000);
    await pay(invoice.id, 1_000_000);

    await expect(pay(invoice.id, 1)).rejects.toMatchObject({ code: 'INVOICE_ALREADY_PAID' });
    expect(await paymentCount(invoice.id)).toBe(1);
  });

  it('AC-18-06: nộp vượt số còn nợ thì từ chối và trả số còn nợ hiện tại', async () => {
    const invoice = await newInvoice(3_978_000);
    await pay(invoice.id, 2_000_000);

    for (const amount of [1_978_001, 2_500_000]) {
      await expect(pay(invoice.id, amount)).rejects.toMatchObject({
        code: 'AMOUNT_EXCEEDS_BALANCE',
        details: [expect.objectContaining({ field: 'amount', code: 'OUT_OF_RANGE', balance: 1_978_000 })],
      });
    }
    expect(await paymentCount(invoice.id)).toBe(1);
  });

  it('AC-18-08: hóa đơn quá hạn vẫn ghi nhận bình thường, trả đủ thì PAID, không cộng phí phạt', async () => {
    const invoice = await newInvoice(3_000_000, { overdue: true });

    const partial = await pay(invoice.id, 1_000_000);
    expect(partial.invoice).toMatchObject({ amountDue: 3_000_000, balance: 2_000_000, status: 'OVERDUE' });
    const full = await pay(invoice.id, 2_000_000);
    expect(full.invoice).toMatchObject({ amountDue: 3_000_000, balance: 0, status: 'PAID' });
  });

  describe('AC-18-09: ghi đồng thời và chống gửi lặp', () => {
    it('hai kế toán cùng ghi đủ số còn nợ thì chỉ một khoản được lưu', async () => {
      const invoice = await newInvoice(1_978_000);

      const results = await Promise.allSettled([pay(invoice.id, 1_978_000), pay(invoice.id, 1_978_000)]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find((r) => r.status === 'rejected');
      expect(rejected?.reason).toMatchObject({ code: 'INVOICE_ALREADY_PAID' });
      expect(await paymentCount(invoice.id)).toBe(1);
    });

    it('bấm lưu hai lần cùng khóa thì trả lại kết quả lần đầu, không tạo khoản thứ hai', async () => {
      const invoice = await newInvoice(1_000_000);
      const key = randomUUID();

      const first = await pay(invoice.id, 400_000, {}, key);
      const again = await pay(invoice.id, 400_000, {}, key);

      expect(again.payment.receiptNumber).toBe(first.payment.receiptNumber);
      expect(await paymentCount(invoice.id)).toBe(1);
    });

    it('cùng khóa nhưng khác nội dung thì từ chối', async () => {
      const invoice = await newInvoice(1_000_000);
      const key = randomUUID();
      await pay(invoice.id, 400_000, {}, key);

      await expect(pay(invoice.id, 300_000, {}, key)).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
      expect(await paymentCount(invoice.id)).toBe(1);
    });

    it('thiếu khóa chống gửi lặp thì từ chối', async () => {
      const invoice = await newInvoice(1_000_000);

      await expect(
        service.create(
          { invoiceId: invoice.id, amount: 1, method: PaymentMethod.CASH, payerOccupantId: IDS.occupantAn, paidOn: TODAY },
          ctx,
        ),
      ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REQUIRED' });
    });
  });

  it('AC-18-10: hóa đơn có phiếu điều chỉnh đã duyệt thì chỉ cho nộp tối đa số sau điều chỉnh', async () => {
    const invoice = await newInvoice(3_978_000, { adjustment: -200_000 });

    await expect(pay(invoice.id, 3_978_000)).rejects.toMatchObject({
      code: 'AMOUNT_EXCEEDS_BALANCE',
      details: [expect.objectContaining({ balance: 3_778_000 })],
    });
    const result = await pay(invoice.id, 3_778_000);
    expect(result.invoice).toMatchObject({ amountDue: 3_778_000, paidAmount: 3_778_000, balance: 0, status: 'PAID' });
  });

  it('hóa đơn không tồn tại thì báo không tìm thấy', async () => {
    await expect(pay('18000000-0000-4000-8000-00000000ffff', 1)).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });
});

describe('US-18: kiểm tra dữ liệu vào', () => {
  const pipe = createValidationPipe();
  const valid = {
    invoiceId: '18000000-0000-4000-8000-000000000401',
    amount: 1_000_000,
    method: 'CASH',
    payerOccupantId: IDS.occupantAn,
    paidOn: vnToday(),
  };

  async function errorOf(body: Record<string, unknown>) {
    try {
      await pipe.transform(body, { type: 'body', metatype: CreatePaymentDto });
    } catch (error) {
      return (error as AppException).getResponse() as {
        code: string;
        message: string;
        details: { field: string; code: string }[];
      };
    }
    throw new Error('không có lỗi');
  }

  it('dữ liệu hợp lệ thì qua', async () => {
    await expect(pipe.transform(valid, { type: 'body', metatype: CreatePaymentDto })).resolves.toBeInstanceOf(
      CreatePaymentDto,
    );
  });

  it('AC-18-04: chưa chọn hóa đơn thì báo "Vui lòng nhập khoản nộp hợp lí!"', async () => {
    const body = await errorOf({ ...valid, invoiceId: undefined });
    expect(body).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Vui lòng nhập khoản nộp hợp lí!' });
    expect(body.details).toEqual([expect.objectContaining({ field: 'invoiceId' })]);
  });

  it('AC-18-07: ngày nộp sau hôm nay thì báo DATE_IN_FUTURE', async () => {
    const body = await errorOf({ ...valid, paidOn: addDays(vnToday(), 1) });
    expect(body.details).toEqual([expect.objectContaining({ field: 'paidOn', code: 'DATE_IN_FUTURE' })]);
  });

  it.each([0, -1, 1.5])('số tiền %p không hợp lệ', async (amount) => {
    const body = await errorOf({ ...valid, amount });
    expect(body.details).toEqual([expect.objectContaining({ field: 'amount' })]);
  });

  it.each(['DEPOSIT', 'CREDIT', 'MOMO'])('hình thức %s không được ghi tay', async (method) => {
    const body = await errorOf({ ...valid, method });
    expect(body.details).toEqual([expect.objectContaining({ field: 'method' })]);
  });

  it('tên người nộp quá 100 ký tự thì từ chối', async () => {
    const body = await errorOf({ ...valid, payerOccupantId: undefined, payerName: 'A'.repeat(101) });
    expect(body.details).toEqual([expect.objectContaining({ field: 'payerName' })]);
  });

  it('AC-18-11: chỉ Kế toán được gọi API ghi nhận thanh toán', () => {
    const create = Object.getOwnPropertyDescriptor(PaymentsController.prototype, 'create')?.value as object;
    expect(Reflect.getMetadata(ROLE_KEY, create)).toEqual([Role.ACCOUNTANT]);
  });
});
