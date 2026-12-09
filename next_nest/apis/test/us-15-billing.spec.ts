import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite, types } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { DataSource } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import { BillingPeriodsController } from 'src/billing/billing-periods.controller';
import { BillingPeriodsService } from 'src/billing/billing-periods.service';
import { CreateBillingPeriodDto, IssueInvoicesDto, UpdateBillingPeriodDto } from 'src/billing/dto/billing-period.dto';
import { RentCycleService } from 'src/billing/rent-cycle.service';
import { BillingSettingsController } from 'src/billing-settings/billing-settings.controller';
import { UpdateBillingSettingsDto } from 'src/billing-settings/dto/update-billing-settings.dto';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { mapPgError } from 'src/common/database/pg-error.util';
import type { AppException } from 'src/common/exceptions/app.exception';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { IdempotencyService } from 'src/idempotency/idempotency.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { UserStatus } from 'src/users/enums/user-status.enum';

jest.setTimeout(60_000);

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');
const IDS = {
  accountant: '15000000-0000-4000-8000-000000000001',
  manager: '15000000-0000-4000-8000-000000000002',
  owner: '15000000-0000-4000-8000-000000000003',
  tenant101: '15000000-0000-4000-8000-000000000011',
  tenant102: '15000000-0000-4000-8000-000000000012',
  tenant104: '15000000-0000-4000-8000-000000000014',
  tenant105: '15000000-0000-4000-8000-000000000015',
  room101: '15000000-0000-4000-8000-000000000101',
  room102: '15000000-0000-4000-8000-000000000102',
  room103: '15000000-0000-4000-8000-000000000103',
  room104: '15000000-0000-4000-8000-000000000104',
  room105: '15000000-0000-4000-8000-000000000105',
  room106: '15000000-0000-4000-8000-000000000106',
  contract101: '15000000-0000-4000-8000-000000000301',
  contract102: '15000000-0000-4000-8000-000000000302',
  contract104: '15000000-0000-4000-8000-000000000304',
  contract105: '15000000-0000-4000-8000-000000000305',
  electricity: '15000000-0000-4000-8000-000000000401',
  water: '15000000-0000-4000-8000-000000000402',
  wifi: '15000000-0000-4000-8000-000000000403',
  cleaning: '15000000-0000-4000-8000-000000000404',
  motorbike: '15000000-0000-4000-8000-000000000405',
};

function contextOf(id: string, username: string, roles: Role[]): RequestContext {
  return {
    user: {
      id,
      username,
      fullName: username,
      roles,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant: null,
      sessionId: `session-${username}`,
    },
    requestId: `request-${username}`,
  };
}

const managerCtx = contextOf(IDS.manager, 'quanly01', [Role.MANAGER]);
const otherManagerCtx = contextOf(IDS.owner, 'quanly02', [Role.MANAGER]);

type PreviewRoom = {
  roomId: string;
  roomCode: string;
  status: string;
  skipReasons: string[];
  missingItems: string[];
  lines: {
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
    daysCharged: number | null;
    daysInPeriod: number | null;
  }[];
  subtotal: number;
  roundingAmount: number;
  totalAmount: number;
  invoiceId?: string;
};

// Dòng hóa đơn gọn để so: mô tả, số lượng, đơn giá, thành tiền
const brief = (lines: PreviewRoom['lines']) => lines.map((l) => [l.description, l.quantity, l.unitPrice, l.amount]);

describe('US-15: lập và phát hành hóa đơn tháng (PGlite)', () => {
  let db: PGlite;
  let service: BillingPeriodsService;
  let period11: string;
  let period12: string;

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
    // Dữ liệu nền mục 2 của us-15.md: P101, P102 sẵn sàng; P104 thiếu chỉ số; P105 có phiếu thay công tơ chờ duyệt;
    // P103 bảo trì, P106 trống. P101 có người thứ ba vào ở 15/11 (sau ngày chốt kỳ 11).
    await db.exec(`
      insert into public.users (id, username, full_name, password_hash, status) values
        ('${IDS.accountant}', 'ketoan01', 'Kế toán thử', 'fixture', 'ACTIVE'),
        ('${IDS.manager}', 'quanly01', 'Quản lý thử', 'fixture', 'ACTIVE'),
        ('${IDS.owner}', 'chunha01', 'Chủ nhà thử', 'fixture', 'ACTIVE'),
        ('${IDS.tenant101}', 'nguoithue_p101', 'Nguyễn Văn An', 'fixture', 'ACTIVE'),
        ('${IDS.tenant102}', 'nguoithue_p102', 'Trần Thị Dung', 'fixture', 'ACTIVE'),
        ('${IDS.tenant104}', 'nguoithue_p104', 'Lê Văn Em', 'fixture', 'ACTIVE'),
        ('${IDS.tenant105}', 'nguoithue_p105', 'Phạm Thị Giang', 'fixture', 'ACTIVE');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance) values
        ('${IDS.room101}', 'P101', 1, 25, 3000000, false),
        ('${IDS.room102}', 'P102', 1, 25, 3000000, false),
        ('${IDS.room103}', 'P103', 1, 25, 3000000, true),
        ('${IDS.room104}', 'P104', 1, 25, 3200000, false),
        ('${IDS.room105}', 'P105', 1, 25, 3500000, false),
        ('${IDS.room106}', 'P106', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number) values
        ('15000000-0000-4000-8000-000000000201', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000151'),
        ('15000000-0000-4000-8000-000000000202', 'Nguyễn Văn Bình', '1998-02-01', 'Hà Nội', '001098000152'),
        ('15000000-0000-4000-8000-000000000203', 'Nguyễn Văn Cường', '1998-03-01', 'Hà Nội', '001098000153'),
        ('15000000-0000-4000-8000-000000000204', 'Trần Thị Dung', '1999-01-01', 'Nam Định', '036099000154'),
        ('15000000-0000-4000-8000-000000000205', 'Lê Văn Em', '1997-01-01', 'Huế', '046097000155'),
        ('15000000-0000-4000-8000-000000000206', 'Phạm Thị Giang', '1996-01-01', 'Vinh', '040096000156');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, rent_cycle_months, initial_electricity_reading, initial_water_reading, created_by
      ) values
        ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '15000000-0000-4000-8000-000000000201', '${IDS.tenant101}',
         '2026-08-25', '2026-09-01', '2027-08-31', 3000000, 3000000, 1, 1000, 20, '${IDS.manager}'),
        ('${IDS.contract102}', 'HDG-P102-2026', '${IDS.room102}', '15000000-0000-4000-8000-000000000204', '${IDS.tenant102}',
         '2026-11-18', '2026-11-20', '2027-11-19', 3000000, 3000000, 1, 500, 30, '${IDS.manager}'),
        ('${IDS.contract104}', 'HDG-P104-2026', '${IDS.room104}', '15000000-0000-4000-8000-000000000205', '${IDS.tenant104}',
         '2026-09-25', '2026-10-01', '2027-09-30', 3200000, 3200000, 1, 100, 10, '${IDS.manager}'),
        ('${IDS.contract105}', 'HDG-P105-2026', '${IDS.room105}', '15000000-0000-4000-8000-000000000206', '${IDS.tenant105}',
         '2026-07-25', '2026-08-01', '2027-07-31', 3500000, 3500000, 1, 800, 15, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date) values
        ('${IDS.contract101}', '15000000-0000-4000-8000-000000000201', true, '2026-09-01'),
        ('${IDS.contract101}', '15000000-0000-4000-8000-000000000202', false, '2026-09-01'),
        ('${IDS.contract101}', '15000000-0000-4000-8000-000000000203', false, '2026-11-15'),
        ('${IDS.contract102}', '15000000-0000-4000-8000-000000000204', true, '2026-11-20'),
        ('${IDS.contract104}', '15000000-0000-4000-8000-000000000205', true, '2026-10-01'),
        ('${IDS.contract105}', '15000000-0000-4000-8000-000000000206', true, '2026-08-01');
      insert into public.charge_types (id, name, calculation_method, meter_type, unit, is_mandatory) values
        ('${IDS.electricity}', 'Điện', 'METER', 'ELECTRICITY', 'kWh', true),
        ('${IDS.water}', 'Nước', 'METER', 'WATER', 'm³', true),
        ('${IDS.wifi}', 'Wifi', 'PER_ROOM', null, 'tháng', false),
        ('${IDS.cleaning}', 'Vệ sinh', 'PER_PERSON', null, 'người', true),
        ('${IDS.motorbike}', 'Gửi xe máy', 'PER_VEHICLE', null, 'xe', false);
      insert into public.charge_prices (charge_type_id, unit_price, effective_from, created_by) values
        ('${IDS.electricity}', 3456, '2026-01-01', '${IDS.owner}'),
        ('${IDS.water}', 25000, '2026-01-01', '${IDS.owner}'),
        ('${IDS.wifi}', 100000, '2026-01-01', '${IDS.owner}'),
        ('${IDS.cleaning}', 30000, '2026-01-01', '${IDS.owner}'),
        ('${IDS.motorbike}', 100000, '2026-01-01', '${IDS.owner}');
      insert into public.contract_services (contract_id, charge_type_id, quantity, from_period) values
        ('${IDS.contract101}', '${IDS.wifi}', 1, '2026-09'),
        ('${IDS.contract101}', '${IDS.motorbike}', 1, '2026-09'),
        ('${IDS.contract102}', '${IDS.wifi}', 1, '2026-11');
      insert into public.meter_replacements (room_id, meter_type, replaced_on, period, old_final_reading, new_start_reading,
                                             reason, requested_by)
      values ('${IDS.room105}', 'ELECTRICITY', '2026-11-10', '2026-11', 900, 0, 'Công tơ điện hỏng', '${IDS.manager}');
      insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by) values
        ('${IDS.room101}', 'ELECTRICITY', '2026-11', 1200, 1350, '${IDS.manager}'),
        ('${IDS.room101}', 'WATER', '2026-11', 40, 48, '${IDS.manager}'),
        ('${IDS.room102}', 'ELECTRICITY', '2026-11', 500, 560, '${IDS.manager}'),
        ('${IDS.room102}', 'WATER', '2026-11', 30, 33, '${IDS.manager}'),
        ('${IDS.room105}', 'WATER', '2026-11', 20, 25, '${IDS.manager}');
    `);
    const rows = async (runner: Pick<PGlite, 'query'>, sql: string, params: unknown[] = []) =>
      (await runner.query(sql, params)).rows;
    const source = {
      query: (sql: string, params?: unknown[]) => rows(db, sql, params),
      manager: { query: (sql: string, params?: unknown[]) => rows(db, sql, params) },
      transaction: (work: (manager: unknown) => Promise<unknown>) =>
        db.transaction((tx) => work({ query: (sql: string, params?: unknown[]) => rows(tx, sql, params) })),
    } as unknown as DataSource;
    const audit = new AuditLogsService(source);
    const notifications = new NotificationsService(source);
    const calculator = new BillingCalculatorService(new RentCycleService(source, audit, notifications));
    service = new BillingPeriodsService(source, calculator, audit, notifications, new IdempotencyService(source));
  });

  afterAll(async () => {
    await db.close();
  });

  const select = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
  const roomOf = (rooms: PreviewRoom[], code: string) => rooms.find((r) => r.roomCode === code) as PreviewRoom;
  const preview = async (periodId: string) => {
    const result = await service.preview(periodId);
    return { ...result, rooms: result.rooms as unknown as PreviewRoom[] };
  };
  const invoicesOf = (periodId: string) =>
    select<{ code: string; room_id: string }>(
      `select code, room_id from public.invoices where period_id = $1 order by code`,
      [periodId],
    );

  it('AC-15-10: Kế toán lên lịch kỳ 11 với ngày thu, hạn đã chọn', async () => {
    const period = await service.create(
      { period: '2026-11', billingDate: '2026-11-25', dueDate: '2026-12-05' },
      IDS.accountant,
    );
    period11 = period.id;

    expect(period).toMatchObject({
      period: '2026-11',
      billingDate: '2026-11-25',
      dueDate: '2026-12-05',
      eligibleRoomCount: 4,
      issuedInvoiceCount: 0,
      createdBy: { id: IDS.accountant, fullName: 'Kế toán thử' },
    });
  });

  describe('xem trước kỳ 11 (BIL-04)', () => {
    it('AC-15-03: chỉ có phòng đang thuê; phòng bảo trì P103, phòng trống P106 không xuất hiện', async () => {
      const result = await preview(period11);

      expect(result.rooms.map((r) => r.roomCode)).toEqual(['P101', 'P102', 'P104', 'P105']);
    });

    it('AC-15-02: P101 tròn tháng 3.978.400 làm tròn 3.978.000; AC-15-08: vệ sinh tính 2 người tại ngày chốt 01/11', async () => {
      const p101 = roomOf((await preview(period11)).rooms, 'P101');

      expect(p101.status).toBe('READY');
      expect(brief(p101.lines)).toEqual([
        ['Tiền phòng', 1, 3_000_000, 3_000_000],
        ['Điện', 150, 3_456, 518_400],
        ['Nước', 8, 25_000, 200_000],
        ['Wifi', 1, 100_000, 100_000],
        ['Vệ sinh', 2, 30_000, 60_000],
        ['Gửi xe máy', 1, 100_000, 100_000],
      ]);
      expect(p101.lines.every((l) => l.daysCharged === null && l.daysInPeriod === null)).toBe(true);
      expect(p101).toMatchObject({ subtotal: 3_978_400, roundingAmount: -400, totalAmount: 3_978_000 });
    });

    it('AC-15-13: P102 vào ở 20/11 tính 11/30 ngày, điện nước không chia ngày, tổng 1.430.000', async () => {
      const p102 = roomOf((await preview(period11)).rooms, 'P102');

      expect(p102.status).toBe('READY');
      expect(p102.lines.map((l) => [l.description, l.amount, l.daysCharged, l.daysInPeriod])).toEqual([
        ['Tiền phòng', 1_100_000, 11, 30],
        ['Điện', 207_360, null, null],
        ['Nước', 75_000, null, null],
        ['Wifi', 36_667, 11, 30],
        ['Vệ sinh', 11_000, 11, 30],
      ]);
      expect(p102).toMatchObject({ subtotal: 1_430_027, roundingAmount: -27, totalAmount: 1_430_000 });
    });

    it('AC-15-04: P104 chưa có chỉ số thì "Thiếu dữ liệu" MISSING_METER_READING', async () => {
      const p104 = roomOf((await preview(period11)).rooms, 'P104');

      expect(p104).toMatchObject({
        status: 'SKIPPED',
        skipReasons: ['MISSING_METER_READING'],
        missingItems: ['Chỉ số điện', 'Chỉ số nước'],
      });
    });

    it('AC-15-14 (a): P105 có phiếu thay công tơ điện chờ duyệt thì METER_REPLACEMENT_PENDING', async () => {
      const p105 = roomOf((await preview(period11)).rooms, 'P105');

      expect(p105).toMatchObject({
        status: 'SKIPPED',
        skipReasons: ['METER_REPLACEMENT_PENDING'],
        missingItems: ['Phiếu thay công tơ điện chờ duyệt'],
      });
    });

    it('tổng hợp: 2 phòng sẵn sàng, 2 phòng thiếu dữ liệu, tổng tiền sẵn sàng 5.408.000', async () => {
      const result = await preview(period11);

      expect(result).toMatchObject({ period: '2026-11', dueDate: '2026-12-05' });
      expect(result.summary).toEqual({
        readyCount: 2,
        skippedCount: 2,
        alreadyIssuedCount: 0,
        readyTotalAmount: 5_408_000,
      });
    });

    it('AC-15-06: xem trước không lưu gì (không hóa đơn, thông báo, nhật ký; chỉ số, đơn giá chưa khóa)', async () => {
      await preview(period11);

      const [counts] = await select<Record<string, number>>(`
        select (select count(*)::int from public.invoices) as invoices,
               (select count(*)::int from public.notifications) as notifications,
               (select count(*)::int from public.audit_logs) as audits,
               (select count(*)::int from public.meter_readings where is_locked) as locked_readings,
               (select count(*)::int from public.charge_prices where is_used) as used_prices`);
      expect(counts).toEqual({ invoices: 0, notifications: 0, audits: 0, locked_readings: 0, used_prices: 0 });
      expect(await service.findOne(period11)).toMatchObject({ issuedInvoiceCount: 0 });
    });
  });

  describe('phát hành kỳ 11 (BIL-05)', () => {
    it('AC-15-15: bỏ chọn P102, chỉ phát hành P101 (roomIds)', async () => {
      const result = await service.issue(period11, { roomIds: [IDS.room101] }, managerCtx);

      expect(result.issued.map((i) => i.code)).toEqual(['HD-202611-P101']);
      expect(result.skipped).toEqual([]);
      expect(await invoicesOf(period11)).toEqual([{ code: 'HD-202611-P101', room_id: IDS.room101 }]);
    });

    it('AC-15-01, AC-15-02, AC-15-10: hóa đơn P101 UNPAID, ngày thu và hạn theo kỳ, số trùng bản xem trước', async () => {
      const [invoice] = await select<{ id: string; billing_date: string; due_date: string; status: string } & Record<string, number>>(
        `select id, billing_date, due_date, status, subtotal, rounding_amount, total_amount, amount_due, balance
           from public.invoices where code = 'HD-202611-P101'`,
      );
      expect(invoice).toMatchObject({
        billing_date: '2026-11-25',
        due_date: '2026-12-05',
        status: 'UNPAID',
        subtotal: 3_978_400,
        rounding_amount: -400,
        total_amount: 3_978_000,
        amount_due: 3_978_000,
        balance: 3_978_000,
      });
      const lines = await select<{ description: string; quantity: number; unit_price: number; amount: number }>(
        `select description, quantity, unit_price, amount from public.invoice_lines where invoice_id = $1 order by sort_order`,
        [invoice.id],
      );
      expect(lines.map((l) => [l.description, l.quantity, l.unit_price, l.amount])).toEqual([
        ['Tiền phòng', 1, 3_000_000, 3_000_000],
        ['Điện', 150, 3_456, 518_400],
        ['Nước', 8, 25_000, 200_000],
        ['Wifi', 1, 100_000, 100_000],
        ['Vệ sinh', 2, 30_000, 60_000],
        ['Gửi xe máy', 1, 100_000, 100_000],
      ]);
    });

    it('AC-15-19: người thuê P101 nhận thông báo INVOICE_ISSUED, nhật ký ghi INVOICES_ISSUED của Quản lý', async () => {
      const [invoice] = await select<{ id: string }>(`select id from public.invoices where code = 'HD-202611-P101'`);

      const notifications = await select(
        `select user_id, type, title, message, related_type, related_id from public.notifications`,
      );
      expect(notifications).toEqual([
        {
          user_id: IDS.tenant101,
          type: 'INVOICE_ISSUED',
          title: 'Hóa đơn mới HD-202611-P101',
          message: 'Hóa đơn kỳ 11/2026 phòng P101: 3.978.000 đ, hạn thanh toán 05/12/2026',
          related_type: 'INVOICE',
          related_id: invoice.id,
        },
      ]);
      const audits = await select(`select action, actor_id, entity_type, entity_id from public.audit_logs`);
      expect(audits).toEqual([
        { action: 'INVOICES_ISSUED', actor_id: IDS.manager, entity_type: 'INVOICE', entity_id: invoice.id },
      ]);
    });

    it('AC-15-07: phát hành khóa chỉ số kỳ 11 của phòng đó và đánh dấu đơn giá đã dùng', async () => {
      const locked = await select<{ room_id: string; is_locked: boolean }>(
        `select distinct room_id, is_locked from public.meter_readings where period = '2026-11' order by room_id`,
      );
      expect(locked).toEqual([
        { room_id: IDS.room101, is_locked: true },
        { room_id: IDS.room102, is_locked: false },
        { room_id: IDS.room105, is_locked: false },
      ]);
      const used = await select<{ charge_type_id: string }>(
        `select charge_type_id from public.charge_prices where is_used order by charge_type_id`,
      );
      expect(used.map((p) => p.charge_type_id)).toEqual([
        IDS.electricity,
        IDS.water,
        IDS.wifi,
        IDS.cleaning,
        IDS.motorbike,
      ]);
    });

    it('AC-15-15 (tiếp), AC-15-03, AC-15-04: phát hành tất cả thì ra P102, bỏ qua P101 đã có và phòng thiếu dữ liệu', async () => {
      const result = await service.issue(period11, {}, managerCtx);

      expect(result.issued.map((i) => i.code)).toEqual(['HD-202611-P102']);
      expect(result.issued[0]).toMatchObject({ totalAmount: 1_430_000, billingDate: '2026-11-25', dueDate: '2026-12-05' });
      expect(result.skipped).toEqual([
        { roomId: IDS.room101, roomCode: 'P101', reason: 'ALREADY_ISSUED' },
        { roomId: IDS.room104, roomCode: 'P104', reason: 'MISSING_METER_READING' },
        { roomId: IDS.room105, roomCode: 'P105', reason: 'METER_REPLACEMENT_PENDING' },
      ]);
      expect((await invoicesOf(period11)).map((i) => i.code)).toEqual(['HD-202611-P101', 'HD-202611-P102']);
      expect(await service.findOne(period11)).toMatchObject({ eligibleRoomCount: 4, issuedInvoiceCount: 2 });
    });

    it('AC-15-05: phát hành lại đúng P101 thì không tạo hóa đơn thứ hai, P101 trong skipped ALREADY_ISSUED', async () => {
      const result = await service.issue(period11, { roomIds: [IDS.room101] }, managerCtx);

      expect(result).toEqual({
        issued: [],
        skipped: [{ roomId: IDS.room101, roomCode: 'P101', reason: 'ALREADY_ISSUED' }],
      });
      const [{ n }] = await select<{ n: number }>(
        `select count(*)::int as n from public.invoices where period_id = $1 and room_id = $2`,
        [period11, IDS.room101],
      );
      expect(n).toBe(1);
    });

    it('AC-15-05: bản xem trước hiện P101, P102 "Đã phát hành" kèm hóa đơn', async () => {
      const result = await preview(period11);
      const [{ id }] = await select<{ id: string }>(`select id from public.invoices where code = 'HD-202611-P101'`);

      expect(roomOf(result.rooms, 'P101')).toMatchObject({ status: 'ALREADY_ISSUED', invoiceId: id, totalAmount: 3_978_000 });
      expect(brief(roomOf(result.rooms, 'P101').lines)).toHaveLength(6);
      expect(roomOf(result.rooms, 'P102').status).toBe('ALREADY_ISSUED');
      expect(result.summary).toEqual({ readyCount: 0, skippedCount: 2, alreadyIssuedCount: 2, readyTotalAmount: 0 });
    });

    it('roomIds có phòng không được lập hóa đơn trong kỳ (P106 trống) thì báo lỗi, không phát hành gì', async () => {
      await expect(service.issue(period11, { roomIds: [IDS.room106, IDS.room101] }, managerCtx)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [expect.objectContaining({ field: 'roomIds[0]', code: 'INVALID_FORMAT' })],
      });
      expect(await invoicesOf(period11)).toHaveLength(2);
    });

    it('AC-15-17: sửa lịch kỳ đã phát hành thì PERIOD_ALREADY_ISSUED, lịch giữ nguyên', async () => {
      await expect(service.update(period11, { dueDate: '2026-12-10' })).rejects.toMatchObject({
        code: 'PERIOD_ALREADY_ISSUED',
      });
      expect(await service.findOne(period11)).toMatchObject({ billingDate: '2026-11-25', dueDate: '2026-12-05' });
    });

    it('AC-15-04 (tiếp), AC-15-16 (a): ghi đủ chỉ số P104 rồi phát hành bổ sung; gửi lặp cùng khóa trả lại kết quả lần đầu', async () => {
      await db.query(
        `insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by)
         values ($1, 'ELECTRICITY', '2026-11', 100, 180, $2), ($1, 'WATER', '2026-11', 10, 15, $2)`,
        [IDS.room104, IDS.manager],
      );
      expect(roomOf((await preview(period11)).rooms, 'P104').status).toBe('READY');
      const key = randomUUID();

      const first = await service.issue(period11, { roomIds: [IDS.room104] }, managerCtx, key);
      const again = await service.issue(period11, { roomIds: [IDS.room104] }, managerCtx, key);

      expect(first.issued.map((i) => i.code)).toEqual(['HD-202611-P104']);
      expect(again).toEqual(first);
      expect((await invoicesOf(period11)).map((i) => i.code)).toEqual(['HD-202611-P101', 'HD-202611-P102', 'HD-202611-P104']);
      await expect(service.issue(period11, { roomIds: [IDS.room105] }, managerCtx, key)).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED',
      });
    });
  });

  describe('lên lịch, sửa lịch kỳ thu (BIL-02, BIL-08)', () => {
    it('AC-15-11: hạn trước ngày thu thì DUE_BEFORE_BILLING, không tạo kỳ; hạn bằng ngày thu thì lưu được', async () => {
      await expect(
        service.create({ period: '2026-12', billingDate: '2026-12-25', dueDate: '2026-12-20' }, IDS.accountant),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [
          expect.objectContaining({
            field: 'dueDate',
            code: 'DUE_BEFORE_BILLING',
            message: 'Hạn thanh toán không được trước ngày thu',
          }),
        ],
      });
      expect(await select(`select 1 from public.billing_periods where period = '2026-12'`)).toHaveLength(0);

      const period = await service.create(
        { period: '2026-12', billingDate: '2026-12-25', dueDate: '2026-12-25' },
        IDS.accountant,
      );
      period12 = period.id;
      expect(period).toMatchObject({ billingDate: '2026-12-25', dueDate: '2026-12-25' });
    });

    it('AC-15-17: sửa lịch trước khi phát hành thì lưu được; sửa thành hạn trước ngày thu thì từ chối', async () => {
      await expect(service.update(period12, { dueDate: '2027-01-05' })).resolves.toMatchObject({
        billingDate: '2026-12-25',
        dueDate: '2027-01-05',
      });
      await expect(service.update(period12, { billingDate: '2027-01-06' })).rejects.toMatchObject({
        details: [expect.objectContaining({ field: 'dueDate', code: 'DUE_BEFORE_BILLING' })],
      });
      expect(await service.findOne(period12)).toMatchObject({ billingDate: '2026-12-25', dueDate: '2027-01-05' });
    });

    it('sửa lịch kỳ không tồn tại thì PERIOD_NOT_FOUND', async () => {
      await expect(service.update(randomUUID(), { dueDate: '2027-01-05' })).rejects.toMatchObject({
        code: 'PERIOD_NOT_FOUND',
      });
    });

    it('AC-15-18: không nhập ngày thì lấy theo thiết lập (mặc định ngày 1, hạn sau 10 ngày)', async () => {
      await expect(service.create({ period: '2027-01' }, IDS.accountant)).resolves.toMatchObject({
        billingDate: '2027-01-01',
        dueDate: '2027-01-11',
      });
    });

    it('AC-15-18 (a): thiết lập ngày thu 31 thì tháng 2/2027 lấy ngày 28, hạn 10/03; kỳ đã tạo không đổi', async () => {
      // SET-02 lưu thiết lập; ở đây ghi thẳng vào bảng
      await db.query(
        `update public.building_settings set default_billing_day = 31, default_payment_term_days = 10, updated_by = $1`,
        [IDS.accountant],
      );

      await expect(service.create({ period: '2027-02' }, IDS.accountant)).resolves.toMatchObject({
        billingDate: '2027-02-28',
        dueDate: '2027-03-10',
      });
      expect(await service.findOne(period11)).toMatchObject({ billingDate: '2026-11-25', dueDate: '2026-12-05' });
      expect(await service.findOne(period12)).toMatchObject({ billingDate: '2026-12-25', dueDate: '2027-01-05' });
    });

    it('chỉ nhập hạn mà hạn trước ngày thu mặc định thì DUE_BEFORE_BILLING', async () => {
      // Ngày thu mặc định của 2027-03 là 31/03
      await expect(service.create({ period: '2027-03', dueDate: '2027-03-15' }, IDS.accountant)).rejects.toMatchObject({
        details: [expect.objectContaining({ field: 'dueDate', code: 'DUE_BEFORE_BILLING' })],
      });
      expect(await select(`select 1 from public.billing_periods where period = '2027-03'`)).toHaveLength(0);
    });

    it('AC-15-18 (b): lên lịch lại kỳ 2026-11 thì PERIOD_ALREADY_EXISTS "Kỳ hóa đơn đã tồn tại"', async () => {
      const error = await service.create({ period: '2026-11' }, IDS.accountant).catch((e: unknown) => e);

      expect(mapPgError(error)).toMatchObject({ code: 'PERIOD_ALREADY_EXISTS', message: 'Kỳ hóa đơn đã tồn tại' });
      expect(await select(`select 1 from public.billing_periods where period = '2026-11'`)).toHaveLength(1);
    });
  });

  describe('kỳ 12: giá mới, số người mới, phát hành đồng thời', () => {
    beforeAll(async () => {
      // Chủ nhà thêm giá điện mới từ 01/12; chỉ số kỳ 12 của P101, P102
      await db.query(
        `insert into public.charge_prices (charge_type_id, unit_price, effective_from, created_by)
         values ($1, 3800, '2026-12-01', $2)`,
        [IDS.electricity, IDS.owner],
      );
      await db.query(
        `insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by)
         values ($1, 'ELECTRICITY', '2026-12', 1350, 1450, $3), ($1, 'WATER', '2026-12', 48, 55, $3),
                ($2, 'ELECTRICITY', '2026-12', 560, 600, $3), ($2, 'WATER', '2026-12', 33, 36, $3)`,
        [IDS.room101, IDS.room102, IDS.manager],
      );
    });

    it('AC-15-07, AC-15-08: kỳ 12 dùng giá điện 3.800 và tính vệ sinh 3 người; hóa đơn kỳ 11 giữ nguyên', async () => {
      const p101 = roomOf((await preview(period12)).rooms, 'P101');

      expect(p101.status).toBe('READY');
      expect(p101.lines.find((l) => l.description === 'Điện')).toMatchObject({ quantity: 100, unitPrice: 3_800, amount: 380_000 });
      expect(p101.lines.find((l) => l.description === 'Vệ sinh')).toMatchObject({ quantity: 3, amount: 90_000 });

      const [old] = await select<{ unit_price: number; total_amount: number }>(
        `select l.unit_price, i.total_amount from public.invoice_lines l join public.invoices i on i.id = l.invoice_id
          where i.code = 'HD-202611-P101' and l.description = 'Điện'`,
      );
      expect(old).toEqual({ unit_price: 3_456, total_amount: 3_978_000 });
      const prices = await select(
        `select unit_price, is_used from public.charge_prices where charge_type_id = $1 order by effective_from`,
        [IDS.electricity],
      );
      expect(prices).toEqual([
        { unit_price: 3_456, is_used: true },
        { unit_price: 3_800, is_used: false },
      ]);
    });

    it('AC-15-14 (b): khoản đăng ký chưa có đơn giá tại ngày chốt thì MISSING_PRICE, phòng khác không ảnh hưởng', async () => {
      // P102 đăng ký gửi ô tô từ kỳ 12, nhưng giá gửi ô tô chỉ hiệu lực từ 01/01/2027 (sau ngày chốt 01/12)
      await db.exec(`
        insert into public.charge_types (id, name, calculation_method, unit, is_mandatory)
        values ('15000000-0000-4000-8000-000000000406', 'Gửi ô tô', 'PER_VEHICLE', 'xe', false);
        insert into public.charge_prices (charge_type_id, unit_price, effective_from, created_by)
        values ('15000000-0000-4000-8000-000000000406', 1000000, '2027-01-01', '${IDS.owner}');
        insert into public.contract_services (contract_id, charge_type_id, quantity, from_period)
        values ('${IDS.contract102}', '15000000-0000-4000-8000-000000000406', 1, '2026-12');`);

      const rooms = (await preview(period12)).rooms;

      expect(roomOf(rooms, 'P102')).toMatchObject({
        status: 'SKIPPED',
        skipReasons: ['MISSING_PRICE'],
        missingItems: ['Đơn giá Gửi ô tô'],
      });
      expect(roomOf(rooms, 'P101').status).toBe('READY');
      await expect(service.issue(period12, { roomIds: [IDS.room102] }, managerCtx)).resolves.toEqual({
        issued: [],
        skipped: [{ roomId: IDS.room102, roomCode: 'P102', reason: 'MISSING_PRICE' }],
      });
    });

    it('AC-15-16 (b): hai quản lý phát hành P101 cùng lúc thì chỉ một hóa đơn, người sau nhận ALREADY_ISSUED', async () => {
      const results = await Promise.all([
        service.issue(period12, { roomIds: [IDS.room101] }, managerCtx),
        service.issue(period12, { roomIds: [IDS.room101] }, otherManagerCtx),
      ]);

      expect(results.flatMap((r) => r.issued.map((i) => i.code))).toEqual(['HD-202612-P101']);
      expect(results.flatMap((r) => r.skipped)).toEqual([{ roomId: IDS.room101, roomCode: 'P101', reason: 'ALREADY_ISSUED' }]);
      expect((await invoicesOf(period12)).map((i) => i.code)).toEqual(['HD-202612-P101']);
    });

    it('AC-15-17: hóa đơn kỳ 12 dùng lịch đã sửa trước khi phát hành (hạn 05/01/2027)', async () => {
      const [invoice] = await select(`select billing_date, due_date from public.invoices where code = 'HD-202612-P101'`);

      expect(invoice).toEqual({ billing_date: '2026-12-25', due_date: '2027-01-05' });
    });
  });

  it('AC-15-22: hợp đồng P101 thanh lý sau khi phát hành vẫn tính vào số phòng của kỳ 11', async () => {
    await db.query(`update public.contracts set ended_on = '2026-12-05' where id = $1`, [IDS.contract101]);

    const period = await service.findOne(period11);
    const result = await preview(period11);

    expect(result.rooms.map((r) => [r.roomCode, r.status])).toEqual([
      ['P101', 'ALREADY_ISSUED'],
      ['P102', 'ALREADY_ISSUED'],
      ['P104', 'ALREADY_ISSUED'],
      ['P105', 'SKIPPED'],
    ]);
    expect(period).toMatchObject({ eligibleRoomCount: result.rooms.length, issuedInvoiceCount: 3 });
  });

  it('kỳ không tồn tại thì PERIOD_NOT_FOUND khi xem trước và phát hành', async () => {
    await expect(service.preview(randomUUID())).rejects.toMatchObject({ code: 'PERIOD_NOT_FOUND' });
    await expect(service.issue(randomUUID(), {}, managerCtx)).rejects.toMatchObject({ code: 'PERIOD_NOT_FOUND' });
  });
});

describe('US-15: kiểm tra dữ liệu vào', () => {
  const pipe = createValidationPipe();

  async function detailsOf(metatype: new () => object, body: Record<string, unknown>) {
    try {
      await pipe.transform(body, { type: 'body', metatype });
    } catch (error) {
      return ((error as AppException).getResponse() as { details: { field: string; code: string; message: string }[] })
        .details;
    }
    throw new Error('không có lỗi');
  }
  const passes = (metatype: new () => object, body: Record<string, unknown>) =>
    expect(pipe.transform(body, { type: 'body', metatype })).resolves.toBeInstanceOf(metatype);

  it('AC-15-11: lên lịch với hạn trước ngày thu thì DUE_BEFORE_BILLING; hạn bằng ngày thu thì qua', async () => {
    expect(
      await detailsOf(CreateBillingPeriodDto, { period: '2026-12', billingDate: '2026-12-25', dueDate: '2026-12-20' }),
    ).toEqual([
      expect.objectContaining({
        field: 'dueDate',
        code: 'DUE_BEFORE_BILLING',
        message: 'Hạn thanh toán không được trước ngày thu',
      }),
    ]);
    await passes(CreateBillingPeriodDto, { period: '2026-12', billingDate: '2026-12-25', dueDate: '2026-12-25' });
    await passes(CreateBillingPeriodDto, { period: '2026-12' });
  });

  it.each(['2026-13', '11/2026', '2026-1', ''])('tháng thu "%s" không hợp lệ', async (period) => {
    expect(await detailsOf(CreateBillingPeriodDto, { period })).toEqual([expect.objectContaining({ field: 'period' })]);
  });

  it('AC-15-17: sửa lịch với hạn trước ngày thu thì DUE_BEFORE_BILLING; gửi null thì từ chối', async () => {
    expect(await detailsOf(UpdateBillingPeriodDto, { billingDate: '2026-12-25', dueDate: '2026-12-20' })).toEqual([
      expect.objectContaining({ field: 'dueDate', code: 'DUE_BEFORE_BILLING' }),
    ]);
    expect(await detailsOf(UpdateBillingPeriodDto, { billingDate: null })).toEqual([
      expect.objectContaining({ field: 'billingDate' }),
    ]);
    await passes(UpdateBillingPeriodDto, { dueDate: '2027-01-05' });
  });

  it('phát hành: roomIds phải là danh sách ID hợp lệ; không gửi là mọi phòng sẵn sàng', async () => {
    expect(await detailsOf(IssueInvoicesDto, { roomIds: ['P101'] })).toEqual([expect.objectContaining({ field: 'roomIds' })]);
    expect(await detailsOf(IssueInvoicesDto, { roomIds: 'P101' })).toEqual([expect.objectContaining({ field: 'roomIds' })]);
    await passes(IssueInvoicesDto, {});
    await passes(IssueInvoicesDto, { roomIds: [IDS.room101] });
  });

  it('AC-15-18 (c): thiết lập ngày thu 1 đến 31, số ngày đến hạn 0 đến 60', async () => {
    for (const [day, term] of [
      [1, 0],
      [31, 60],
    ]) {
      await passes(UpdateBillingSettingsDto, { defaultBillingDay: day, defaultPaymentTermDays: term });
    }
    for (const day of [0, 32]) {
      expect(await detailsOf(UpdateBillingSettingsDto, { defaultBillingDay: day, defaultPaymentTermDays: 10 })).toEqual([
        expect.objectContaining({ field: 'defaultBillingDay', message: 'Ngày thu từ 1 đến 31' }),
      ]);
    }
    for (const term of [-1, 61]) {
      expect(await detailsOf(UpdateBillingSettingsDto, { defaultBillingDay: 5, defaultPaymentTermDays: term })).toEqual([
        expect.objectContaining({ field: 'defaultPaymentTermDays', message: 'Số ngày đến hạn từ 0 đến 60' }),
      ]);
    }
  });
});

describe('US-15: phân quyền theo vai trò (decorator thật và RoleGuard)', () => {
  const guard = new RoleGuard(new Reflector());

  function allowed(controller: new (...args: never[]) => object, method: string, roles: Role[] | null) {
    const handler = Object.getOwnPropertyDescriptor(controller.prototype, method)?.value as object;
    const context = {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user: roles ? { roles } : undefined }) }),
    } as unknown as ExecutionContext;
    try {
      return guard.canActivate(context);
    } catch (error) {
      return (error as AppException).code;
    }
  }

  const ALL = [Role.MANAGER, Role.ACCOUNTANT, Role.OWNER, Role.TENANT];
  const matrix = (controller: new (...args: never[]) => object, method: string) =>
    Object.fromEntries(ALL.map((role) => [role, allowed(controller, method, [role])]));

  it.each(['preview', 'issue'])('AC-15-09, AC-15-20: %s chỉ Quản lý', (method) => {
    expect(matrix(BillingPeriodsController, method)).toEqual({
      MANAGER: true,
      ACCOUNTANT: 'FORBIDDEN',
      OWNER: 'FORBIDDEN',
      TENANT: 'FORBIDDEN',
    });
  });

  it.each(['create', 'update'])('AC-15-12: %s (lên lịch, sửa lịch) chỉ Kế toán', (method) => {
    expect(matrix(BillingPeriodsController, method)).toEqual({
      MANAGER: 'FORBIDDEN',
      ACCOUNTANT: true,
      OWNER: 'FORBIDDEN',
      TENANT: 'FORBIDDEN',
    });
  });

  it('AC-15-12: lưu lịch thu mặc định (SET-02) chỉ Kế toán', () => {
    expect(matrix(BillingSettingsController, 'update')).toEqual({
      MANAGER: 'FORBIDDEN',
      ACCOUNTANT: true,
      OWNER: 'FORBIDDEN',
      TENANT: 'FORBIDDEN',
    });
  });

  it.each(['findAll', 'findOne'])('AC-15-20 (a): %s cho Quản lý, Kế toán, Chủ nhà; người thuê bị chặn', (method) => {
    expect(matrix(BillingPeriodsController, method)).toEqual({
      MANAGER: true,
      ACCOUNTANT: true,
      OWNER: true,
      TENANT: 'FORBIDDEN',
    });
  });

  it('người giữ cả vai trò Kế toán và Quản lý dùng được cả lên lịch và phát hành', () => {
    expect(allowed(BillingPeriodsController, 'create', [Role.ACCOUNTANT, Role.MANAGER])).toBe(true);
    expect(allowed(BillingPeriodsController, 'issue', [Role.ACCOUNTANT, Role.MANAGER])).toBe(true);
  });

  it('AC-15-20 (b): chưa đăng nhập thì UNAUTHENTICATED', () => {
    expect(allowed(BillingPeriodsController, 'findAll', null)).toBe('UNAUTHENTICATED');
    expect(allowed(BillingPeriodsController, 'issue', null)).toBe('UNAUTHENTICATED');
  });
});
