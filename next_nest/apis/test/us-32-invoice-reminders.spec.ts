import fs from 'node:fs';
import path from 'node:path';
import { PGlite, types } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type { RentCycleService } from 'src/billing/rent-cycle.service';
import type { OccupantRetentionService } from 'src/occupants/occupant-retention.service';
import { SchedulerService } from 'src/scheduler/scheduler.service';

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');
const U = { manager: '32000000-0000-4000-8000-000000000001', tenant: '32000000-0000-4000-8000-000000000002' };
const ROOM = '32000000-0000-4000-8000-000000000011';
const CONTRACT = '32000000-0000-4000-8000-000000000021';
const OCCUPANT = '32000000-0000-4000-8000-000000000031';

// Ngày chạy tác vụ: 27/11/2026
const TODAY = '2026-11-27';
const INVOICES = [
  // [mã, hạn thanh toán, đã trả]
  ['HD-DUE3', '2026-11-30', 0], // còn đúng 3 ngày, còn nợ: nhắc sắp đến hạn
  ['HD-DUE4', '2026-12-01', 0], // còn 4 ngày: chưa nhắc
  ['HD-DUE3-PAID', '2026-11-30', 500000], // còn 3 ngày nhưng đã trả đủ: không nhắc
  ['HD-OVERDUE1', '2026-11-26', 0], // ngày đầu quá hạn, còn nợ: báo quá hạn
  ['HD-OVERDUE-PAID', '2026-11-26', 500000], // quá hạn nhưng đã trả đủ: không báo
] as const;

describe('US-32: tác vụ nhắc nợ hằng ngày (SQL thật trên PGlite)', () => {
  let db: PGlite;
  let scheduler: SchedulerService;

  beforeAll(async () => {
    db = await PGlite.create({ extensions: { btree_gist }, parsers: { [types.INT8]: (v: string) => Number(v), [types.DATE]: (v: string) => v } });
    await db.exec('create role anon nologin; create role authenticated nologin');
    for (const file of fs.readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
    }
    await db.exec(`
      insert into public.users (id, username, full_name, password_hash, status)
      values ('${U.manager}', 'quanly01', 'Quản lý', 'fixture', 'ACTIVE'), ('${U.tenant}', 'nguoithue_p101', 'Nguyễn Văn A', 'fixture', 'ACTIVE');
      insert into public.user_roles (user_id, role) values ('${U.manager}', 'MANAGER'), ('${U.tenant}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance) values ('${ROOM}', 'P101', 1, 25, 500000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number) values ('${OCCUPANT}', 'Nguyễn Văn A', '1998-01-01', 'Hà Nội', '001098000032');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date, monthly_rent, deposit, created_by
      )
      values ('${CONTRACT}', 'HDG-P101-2026', '${ROOM}', '${OCCUPANT}', '${U.tenant}', '2026-08-25', '2026-09-01', '2027-08-31', 500000, 0, '${U.manager}');
      ${INVOICES.map(
        ([code, due], i) => `
      insert into public.invoices (
        code, invoice_type, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
        subtotal, rounding_amount, total_amount, amount_due, balance, issued_by, coverage_from, coverage_to
      )
      values ('${code}', 'RENT_CYCLE', null, '${ROOM}', '${CONTRACT}', 'Nguyễn Văn A', '2026-11-20', '${due}',
              500000, 0, 500000, 500000, 500000, '${U.manager}', '2027-0${i + 1}-01', '2027-0${i + 1}-28');`,
      ).join('')}
    `);
    for (const [code, , paid] of INVOICES) {
      if (paid > 0) {
        await db.query(
          `insert into public.payments (receipt_number, invoice_id, amount, method, payer_name, paid_on, status, recorded_by)
           select 'TT-' || code, id, $2, 'CASH', 'Nguyễn Văn A', '2026-11-21', 'VALID', $3 from public.invoices where code = $1`,
          [code, paid, U.manager],
        );
      }
    }

    const query = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;
    const source = { query } as unknown as DataSource;
    const config = { get: () => 'false' } as unknown as ConfigService<never, true>;
    scheduler = new SchedulerService(source, config as never, {} as RentCycleService, {} as OccupantRetentionService);
  });

  afterAll(async () => {
    await db.close();
  });

  const notifications = async () =>
    (await db.query<{ code: string; type: string; user_id: string; title: string }>(
      `select i.code, n.type, n.user_id, n.title from public.notifications n join public.invoices i on i.id = n.related_id
        order by i.code, n.type`,
    )).rows;

  it('TC-32-05: hóa đơn còn nợ đúng 3 ngày đến hạn được nhắc, hóa đơn sang ngày đầu quá hạn được báo; chạy lại cùng ngày không tạo trùng', async () => {
    const balances = Object.fromEntries((await db.query<{ code: string; balance: number }>(`select code, balance from public.invoices`)).rows.map((r) => [r.code, r.balance]));
    expect(balances).toMatchObject({ 'HD-DUE3-PAID': 0, 'HD-OVERDUE-PAID': 0, 'HD-DUE3': 500000 });

    expect(await scheduler.notifyInvoices(TODAY)).toBe(2);
    const first = await notifications();
    expect(first).toEqual([
      { code: 'HD-DUE3', type: 'INVOICE_DUE_SOON', user_id: U.tenant, title: 'Hóa đơn sắp đến hạn HD-DUE3' },
      { code: 'HD-OVERDUE1', type: 'INVOICE_OVERDUE', user_id: U.tenant, title: 'Hóa đơn quá hạn HD-OVERDUE1' },
    ]);

    // Chạy lại cùng ngày: không thêm thông báo nào
    expect(await scheduler.notifyInvoices(TODAY)).toBe(0);
    expect(await notifications()).toEqual(first);
  });
});
