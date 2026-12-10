import 'src/config/pg-types';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import pg from 'pg';
import { DataSource } from 'typeorm';
import { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import { RentCycleService } from 'src/billing/rent-cycle.service';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { MeterType } from 'src/contracts/enums/contract.enum';
import { loadInvoice } from 'src/invoices/invoice-view';
import { MeterReadingsService } from 'src/meter-readings/meter-readings.service';
import { NotificationsService } from 'src/notifications/notifications.service';

/**
 * Trong giao dịch, mọi câu lệnh đi trên cùng một kết nối. pg 8 xếp hàng câu gửi chồng lên nhau và chỉ cảnh báo
 * (một lần mỗi tiến trình), pg 9 sẽ báo lỗi. Test bắt mọi lần client.query() được gọi khi kết nối còn bận.
 */
type BusyClient = pg.Client & { _getActiveQuery?: () => unknown; _queryQueue?: unknown[] };

const IDS = {
  manager: '00000000-0000-4000-8000-000000000002',
  tenant: '00000000-0000-4000-8000-000000000006',
  room: '00000000-0000-4000-8000-000000000011',
  occupant: '00000000-0000-4000-8000-000000000021',
  contract: '00000000-0000-4000-8000-000000000031',
  period09: '00000000-0000-4000-8000-000000000041',
  period10: '00000000-0000-4000-8000-000000000042',
  invoice: '00000000-0000-4000-8000-000000000051',
};

describe('Câu lệnh trong giao dịch chạy lần lượt trên một kết nối (chuẩn bị lên pg 9)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let dataSource: DataSource;
  let meterReadings: MeterReadingsService;
  // Lấy hàm gốc qua descriptor để trả lại nguyên trạng sau khi test
  const originalQuery = Object.getOwnPropertyDescriptor(pg.Client.prototype, 'query')!;
  let overlaps: string[] = [];

  beforeAll(async () => {
    db = await PGlite.create({ extensions: { btree_gist } });
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      grant usage on schema public to anon, authenticated;
    `);
    const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
    for (const file of fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort()) {
      await db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }

    // Phòng P101 thuê từ 01/09/2026 có công tơ điện, nước; kỳ 2026-09 chưa ghi chỉ số, kỳ 2026-10 có một hóa đơn
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${IDS.manager}', 'quanly01', 'fixture', 'Quản lý', 'ACTIVE', false),
             ('${IDS.tenant}', 'nguoithue_p101', 'fixture', 'Nguyễn Văn An', 'ACTIVE', false);
      insert into public.user_roles (user_id, role) values ('${IDS.manager}', 'MANAGER'), ('${IDS.tenant}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room}', 'P101', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${IDS.occupant}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, initial_electricity_reading, initial_water_reading, created_by
      )
      values ('${IDS.contract}', 'HDG-P101-2026', '${IDS.room}', '${IDS.occupant}', '${IDS.tenant}',
              '2026-08-25', '2026-09-01', '2027-08-31', 3000000, 3000000, 1000, 20, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('${IDS.contract}', '${IDS.occupant}', true, '2026-09-01');
      insert into public.charge_types (name, calculation_method, meter_type, unit, is_mandatory)
      values ('Điện', 'METER', 'ELECTRICITY', 'kWh', true), ('Nước', 'METER', 'WATER', 'm³', true);
      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values ('${IDS.period09}', '2026-09', '2026-09-25', '2026-10-05', '${IDS.manager}'),
             ('${IDS.period10}', '2026-10', '2026-10-25', '2026-11-05', '${IDS.manager}');
      insert into public.invoices (
        id, code, invoice_type, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
        subtotal, rounding_amount, total_amount, amount_due, balance, issued_by
      )
      values ('${IDS.invoice}', 'HD-202610-P101', 'MONTHLY', '${IDS.period10}', '${IDS.room}', '${IDS.contract}',
              'Nguyễn Văn An', '2026-10-25', '2026-11-05', 3000000, 0, 3000000, 3000000, 3000000, '${IDS.manager}');
    `);

    socketServer = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1', maxConnections: 1 });
    await socketServer.start();
    dataSource = new DataSource({
      type: 'postgres',
      driver: pg,
      url: `postgresql://postgres:postgres@${socketServer.getServerConn()}/postgres`,
      extra: { max: 1 },
    });
    await dataSource.initialize();

    const audit = new AuditLogsService(dataSource);
    const notifications = new NotificationsService(dataSource);
    meterReadings = new MeterReadingsService(
      dataSource,
      new BillingCalculatorService(new RentCycleService(dataSource, audit, notifications)),
    );

    const query = originalQuery.value as (this: BusyClient, ...args: unknown[]) => unknown;
    Object.defineProperty(pg.Client.prototype, 'query', {
      ...originalQuery,
      value: function (this: BusyClient, ...args: unknown[]) {
        if (this._getActiveQuery?.() || (this._queryQueue?.length ?? 0) > 0) {
          const first = args[0] as string | { text?: string };
          overlaps.push((typeof first === 'string' ? first : (first?.text ?? '')).replace(/\s+/g, ' ').slice(0, 80));
        }
        return query.apply(this, args);
      },
    });
  });

  afterAll(async () => {
    Object.defineProperty(pg.Client.prototype, 'query', originalQuery);
    await dataSource?.destroy();
    await socketServer?.stop();
    await db?.close();
  });

  beforeEach(() => {
    overlaps = [];
  });

  it('MTR-02 ghi chỉ số: các câu đọc chỉ số cũ, hóa đơn, phiếu thay công tơ không gửi chồng lên nhau', async () => {
    const rows = await meterReadings.save(
      {
        period: '2026-09',
        items: [
          { roomId: IDS.room, meterType: MeterType.ELECTRICITY, currentReading: 1150 },
          { roomId: IDS.room, meterType: MeterType.WATER, currentReading: 26 },
        ],
      },
      IDS.manager,
    );

    expect(rows.length).toBeGreaterThan(0);
    expect(overlaps).toEqual([]);
  });

  it('Đọc hóa đơn trong giao dịch (dùng khi thanh lý hợp đồng): dòng, điều chỉnh, thanh toán, hoàn tiền đọc lần lượt', async () => {
    const invoice = await dataSource.transaction((manager) => loadInvoice(manager, IDS.invoice));

    expect(invoice).toMatchObject({ code: 'HD-202610-P101', lines: [], adjustments: [], payments: [], refunds: [] });
    expect(overlaps).toEqual([]);
  });
});
