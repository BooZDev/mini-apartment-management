import 'src/config/pg-types';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { ArgumentsHost, CanActivate, ExecutionContext, HttpException, INestApplication, Injectable } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import request from 'supertest';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import type { CurrentUser } from 'src/auth/types/current-user';
import { mapPgError } from 'src/common/database/pg-error.util';
import { AppException } from 'src/common/exceptions/app.exception';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { requestIdMiddleware } from 'src/common/middleware/request-id.middleware';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { UserRole } from 'src/entities/user-role.entity';
import { User } from 'src/entities/user.entity';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
import { UserStatus } from 'src/users/enums/user-status.enum';
import { UsersController } from 'src/users/users.controller';
import { UsersService } from 'src/users/users.service';

// Đăng nhập giả: người thao tác lấy từ header (như US-07, US-21), để giả lập được ngày hệ thống
@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const userId = req.header('x-test-user-id');
    const rolesHeader = req.header('x-test-roles');
    if (!userId || !rolesHeader) throw new AppException('UNAUTHENTICATED');
    const user: CurrentUser = {
      id: userId,
      username: req.header('x-test-username') ?? 'testuser',
      fullName: 'Người dùng thử',
      roles: rolesHeader.split(',').map((r) => r.trim() as Role),
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant: null,
      sessionId: '00000000-0000-4000-8000-000000000099',
    };
    req.user = user;
    return true;
  }
}

class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-09] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

const U = { admin: '00000000-0000-4000-8000-000000000100', owner: '00000000-0000-4000-8000-000000000101',
  manager: '00000000-0000-4000-8000-000000000102', accountant: '00000000-0000-4000-8000-000000000103',
  t101: '00000000-0000-4000-8000-000000000111', t102a: '00000000-0000-4000-8000-000000000112',
  t102b: '00000000-0000-4000-8000-000000000113', t105: '00000000-0000-4000-8000-000000000115' };
const R = { p101: '00000000-0000-4000-8000-000000000201', p102: '00000000-0000-4000-8000-000000000202',
  p105: '00000000-0000-4000-8000-000000000205' };
const C = { p101: '00000000-0000-4000-8000-000000000401', p102a: '00000000-0000-4000-8000-000000000402',
  p102b: '00000000-0000-4000-8000-000000000403', p105: '00000000-0000-4000-8000-000000000405' };
const CT = { electricity: '00000000-0000-4000-8000-000000000501', water: '00000000-0000-4000-8000-000000000502',
  wifi: '00000000-0000-4000-8000-000000000503', cleaning: '00000000-0000-4000-8000-000000000504',
  motorbike: '00000000-0000-4000-8000-000000000505' };
const PERIOD = { oct: '00000000-0000-4000-8000-000000000701', nov: '00000000-0000-4000-8000-000000000702' };

// Ngày giả lập 10/11/2026 (ngày trả phòng của P105, AC-09-04); TC-09-07 đổi sang 28/11/2026
const TODAY = '2026-11-10';
const at = (date: string) => new Date(`${date}T03:00:00Z`);
const as = (userId: string, username: string, ...roles: Role[]) => ({
  'x-test-user-id': userId,
  'x-test-username': username,
  'x-test-roles': roles.join(','),
});
const ADMIN = as(U.admin, 'quantri01', Role.SYSTEM_ADMIN);
const MANAGER = as(U.manager, 'quanly01', Role.MANAGER);
const ACCOUNTANT = as(U.accountant, 'ketoan01', Role.ACCOUNTANT);
const OWNER = as(U.owner, 'chunha01', Role.OWNER);

// Khóa chống gửi lặp của lần kết thúc hợp đồng P105 (TC-09-04, gửi lại ở TC-09-10)
const END_KEY = '9f1c2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b';

// Thanh lý P105 theo ví dụ CTR-04 của đặc tả: trả phòng 10/11/2026, điện 1.400, nước 50, phát sinh sửa vòi nước
const P105_END = {
  endedOn: '2026-11-10',
  finalReadings: [
    { meterType: 'ELECTRICITY', reading: 1400 },
    { meterType: 'WATER', reading: 50 },
  ],
  extraCharges: [{ description: 'Sửa vòi nước', amount: 150000 }],
};

describe('US-09: kết thúc, thanh lý, gia hạn hợp đồng qua API (PGlite)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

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
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.admin}', 'quantri01', 'fixture', 'Quản trị', 'ACTIVE', false),
             ('${U.owner}', 'chunha01', 'fixture', 'Chủ nhà', 'ACTIVE', false),
             ('${U.manager}', 'quanly01', 'fixture', 'Quản lý', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', 'fixture', 'Kế toán', 'ACTIVE', false),
             ('${U.t101}', 'nguoithue_p101', 'fixture', 'Nguyễn Văn An', 'ACTIVE', false),
             ('${U.t102a}', 'nguoithue_p102', 'fixture', 'Trần Thị Dung', 'ACTIVE', false),
             ('${U.t102b}', 'nguoithue_p102_moi', 'fixture', 'Lê Văn Mới', 'ACTIVE', false),
             ('${U.t105}', 'nguoithue_p105', 'fixture', 'Phạm Văn Hùng', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.admin}', 'SYSTEM_ADMIN'), ('${U.owner}', 'OWNER'), ('${U.manager}', 'MANAGER'), ('${U.accountant}', 'ACCOUNTANT'),
             ('${U.t101}', 'TENANT'), ('${U.t102a}', 'TENANT'), ('${U.t102b}', 'TENANT'), ('${U.t105}', 'TENANT');
      insert into public.charge_types (id, name, calculation_method, meter_type, unit, is_mandatory)
      values ('${CT.electricity}', 'Điện', 'METER', 'ELECTRICITY', 'kWh', true),
             ('${CT.water}', 'Nước', 'METER', 'WATER', 'm³', true),
             ('${CT.wifi}', 'Wifi', 'PER_ROOM', null, 'tháng', false),
             ('${CT.cleaning}', 'Vệ sinh', 'PER_PERSON', null, 'người', true),
             ('${CT.motorbike}', 'Gửi xe máy', 'PER_VEHICLE', null, 'xe', false);
      insert into public.charge_prices (charge_type_id, unit_price, effective_from, created_by)
      values ('${CT.electricity}', 3456, '2026-01-01', '${U.owner}'), ('${CT.water}', 25000, '2026-01-01', '${U.owner}'),
             ('${CT.wifi}', 100000, '2026-01-01', '${U.owner}'), ('${CT.cleaning}', 30000, '2026-01-01', '${U.owner}'),
             ('${CT.motorbike}', 100000, '2026-01-01', '${U.owner}');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${R.p101}', 'P101', 1, 25, 3000000, false), ('${R.p102}', 'P102', 1, 25, 3000000, false),
             ('${R.p105}', 'P105', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('00000000-0000-4000-8000-000000000301', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001'),
             ('00000000-0000-4000-8000-000000000302', 'Trần Thị Dung', '1999-01-01', 'Nam Định', '036099000002'),
             ('00000000-0000-4000-8000-000000000303', 'Lê Văn Mới', '1996-01-01', 'Huế', '046096000003'),
             ('00000000-0000-4000-8000-000000000305', 'Phạm Văn Hùng', '1995-01-01', 'Vinh', '040095000005'),
             ('00000000-0000-4000-8000-000000000306', 'Phạm Thị Hồng', '1995-02-01', 'Vinh', '040095000006');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, initial_electricity_reading, initial_water_reading, created_by
      )
      values
        -- P105: thuê từ 01/10/2026, cọc 3.000.000, 2 người, Wifi và 1 xe máy
        ('${C.p105}', 'HDG-P105-2026', '${R.p105}', '00000000-0000-4000-8000-000000000305', '${U.t105}',
         '2026-09-25', '2026-10-01', '2027-09-30', 3000000, 3000000, 1300, 45, '${U.manager}'),
        -- P101: thuê từ 01/11/2026, hóa đơn kỳ 11 sẽ phát hành trước khi thanh lý (AC-09-07)
        ('${C.p101}', 'HDG-P101-2026', '${R.p101}', '00000000-0000-4000-8000-000000000301', '${U.t101}',
         '2026-10-25', '2026-11-01', '2027-10-31', 3000000, 3000000, 1300, 45, '${U.manager}'),
        -- P102: hợp đồng cũ đến 30/11/2026, hợp đồng mới của phòng bắt đầu 01/12/2026 (AC-09-02)
        ('${C.p102a}', 'HDG-P102-2025', '${R.p102}', '00000000-0000-4000-8000-000000000302', '${U.t102a}',
         '2025-11-25', '2025-12-01', '2026-11-30', 3000000, 3000000, 500, 30, '${U.manager}'),
        ('${C.p102b}', 'HDG-P102-2026', '${R.p102}', '00000000-0000-4000-8000-000000000303', '${U.t102b}',
         '2026-11-05', '2026-12-01', '2027-11-30', 3200000, 3200000, 900, 60, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('${C.p105}', '00000000-0000-4000-8000-000000000305', true, '2026-10-01'),
             ('${C.p105}', '00000000-0000-4000-8000-000000000306', false, '2026-10-01'),
             ('${C.p101}', '00000000-0000-4000-8000-000000000301', true, '2026-11-01'),
             ('${C.p102a}', '00000000-0000-4000-8000-000000000302', true, '2025-12-01'),
             ('${C.p102b}', '00000000-0000-4000-8000-000000000303', true, '2026-12-01');
      insert into public.contract_services (contract_id, charge_type_id, quantity, from_period)
      values ('${C.p105}', '${CT.wifi}', 1, '2026-10'), ('${C.p105}', '${CT.motorbike}', 1, '2026-10');
      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values ('${PERIOD.oct}', '2026-10', '2026-10-25', '2026-11-05', '${U.accountant}'),
             ('${PERIOD.nov}', '2026-11', '2026-11-25', '2026-12-05', '${U.accountant}');
      insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by)
      values ('${R.p105}', 'ELECTRICITY', '2026-10', 1300, 1350, '${U.manager}'),
             ('${R.p105}', 'WATER', '2026-10', 45, 48, '${U.manager}'),
             ('${R.p101}', 'ELECTRICITY', '2026-11', 1300, 1420, '${U.manager}'),
             ('${R.p101}', 'WATER', '2026-11', 45, 50, '${U.manager}');
    `);

    socketServer = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1', maxConnections: 1 });
    await socketServer.start();
    const moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: `postgresql://postgres:postgres@${socketServer.getServerConn()}/postgres`,
          autoLoadEntities: true,
          extra: { max: 1 },
        }),
        TypeOrmModule.forFeature([User, UserRole]),
        AuditLogsModule,
        IdempotencyModule,
        // Kéo theo ContractsModule (gồm BillingModule), InvoicesModule, PaymentsModule
        TenantPortalModule,
      ],
      controllers: [UsersController],
      providers: [
        UsersService,
        { provide: APP_GUARD, useClass: TestAuthGuard },
        { provide: APP_GUARD, useFactory: (reflector: Reflector) => new RoleGuard(reflector), inject: [Reflector] },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(requestIdMiddleware);
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalFilters(new DiagnosticFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();

    jest.useFakeTimers({
      now: at(TODAY),
      advanceTimers: true,
      doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
        'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    });

    // Kỳ 10 của P105 đã lập hóa đơn và trả đủ (AC-09-04: "kỳ trước đã trả đủ")
    const issued = await http().post(`/api/v1/billing-periods/${PERIOD.oct}/issue`).set(MANAGER).send({ roomIds: [R.p105] }).expect(200);
    const october = issued.body.data.issued[0] as { id: string; totalAmount: number };
    await http()
      .post('/api/v1/payments')
      .set(ACCOUNTANT)
      .set('Idempotency-Key', randomUUID())
      .send({ invoiceId: october.id, amount: october.totalAmount, method: 'CASH', payerName: 'Phạm Văn Hùng', paidOn: '2026-11-05' })
      .expect(201);
  });

  afterEach(() => jest.setSystemTime(at(TODAY)));

  afterAll(async () => {
    jest.useRealTimers();
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  const http = () => request(app.getHttpServer());
  const contractRow = async (id: string) =>
    (await db.query<{ end_date: string; ended_on: string | null; deposit_refund_amount: number | null }>(
      `select end_date::text, ended_on::text, deposit_refund_amount::int from public.contracts where id = $1`,
      [id],
    )).rows[0];
  const settlementCount = async () =>
    Number((await db.query<{ n: string }>(`select count(*) as n from public.invoices where invoice_type = 'SETTLEMENT'`)).rows[0].n);
  const depositPayments = async () =>
    Number((await db.query<{ n: string }>(`select count(*) as n from public.payments where method = 'DEPOSIT'`)).rows[0].n);

  it('TC-09-06: P105 dùng công tơ nước, bỏ trống chỉ số nước khi xem trước thì 400 FINAL_READING_REQUIRED, hợp đồng còn hiệu lực', async () => {
    const res = await http()
      .post(`/api/v1/contracts/${C.p105}/settlement-preview`)
      .set(MANAGER)
      .send({ ...P105_END, finalReadings: [{ meterType: 'ELECTRICITY', reading: 1400 }] })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'FINAL_READING_REQUIRED' })]));
    expect((await contractRow(C.p105)).ended_on).toBeNull();
  });

  it('TC-09-04: xem trước không đổi hợp đồng; xác nhận thì hóa đơn 1.459.000, cấn đúng số đó, hoàn cọc 1.541.000, phòng trống, người thuê chỉ đọc', async () => {
    const preview = await http().post(`/api/v1/contracts/${C.p105}/settlement-preview`).set(MANAGER).send(P105_END).expect(200);
    type Line = { description: string; quantity: number; amount: number };
    const amounts = Object.fromEntries((preview.body.data.lines as Line[]).map((l) => [l.description, l.amount]));
    expect(amounts).toMatchObject({ 'Điện': 172800, 'Nước': 50000, 'Sửa vòi nước': 150000 });
    expect(preview.body.data).toMatchObject({
      subtotal: 1459466,
      roundingAmount: -466,
      totalAmount: 1459000,
      deposit: { amount: 3000000, applied: 1459000, refund: 1541000 },
    });
    expect((await contractRow(C.p105)).ended_on).toBeNull();
    expect(await settlementCount()).toBe(0);

    const ended = await http()
      .post(`/api/v1/contracts/${C.p105}/end`)
      .set(MANAGER)
      .set('Idempotency-Key', END_KEY)
      .send(P105_END);
    expect(ended.status).toBe(200);
    expect(ended.body.data.settlementInvoice).toMatchObject({ invoiceType: 'SETTLEMENT', totalAmount: 1459000, balance: 0, status: 'PAID' });
    expect(ended.body.data.deposit).toEqual({ amount: 3000000, applied: 1459000, refund: 1541000 });
    expect(await contractRow(C.p105)).toMatchObject({ ended_on: '2026-11-10', deposit_refund_amount: 1541000 });

    // Phòng không còn hợp đồng chưa kết thúc; người thuê chỉ còn quyền xem đến 10/12/2026
    const open = Number((await db.query<{ n: string }>(`select count(*) as n from public.contracts where room_id = $1 and ended_on is null`, [R.p105])).rows[0].n);
    expect(open).toBe(0);
    const tenant = await http().get(`/api/v1/users/${U.t105}`).set(ADMIN).expect(200);
    expect(tenant.body.data).toMatchObject({ status: 'READ_ONLY', tenant: { readOnlyUntil: '2026-12-10' } });
  });

  it('TC-09-10: gửi lại CTR-04 cùng khóa và cùng dữ liệu trả lại kết quả cũ, không sinh thêm hóa đơn hay giao dịch cấn cọc', async () => {
    const [invoices, deposits] = [await settlementCount(), await depositPayments()];
    const replay = await http()
      .post(`/api/v1/contracts/${C.p105}/end`)
      .set(MANAGER)
      .set('Idempotency-Key', END_KEY)
      .send(P105_END)
      .expect(200);
    expect(replay.body.data.settlementInvoice).toMatchObject({ totalAmount: 1459000 });
    expect(replay.body.data.deposit).toEqual({ amount: 3000000, applied: 1459000, refund: 1541000 });
    expect([await settlementCount(), await depositPayments()]).toEqual([invoices, deposits]);
  });

  it('TC-09-07: kỳ 11 đã phát hành; thanh lý 28/11/2026 chỉ tính điện 10 kWh = 34.560, không tính lại tiền phòng, khoản cố định; tổng 35.000', async () => {
    await http().post(`/api/v1/billing-periods/${PERIOD.nov}/issue`).set(MANAGER).send({ roomIds: [R.p101] }).expect(200);
    jest.setSystemTime(at('2026-11-28'));

    const body = { endedOn: '2026-11-28', finalReadings: [{ meterType: 'ELECTRICITY', reading: 1430 }, { meterType: 'WATER', reading: 50 }] };
    const preview = await http().post(`/api/v1/contracts/${C.p101}/settlement-preview`).set(MANAGER).send(body).expect(200);
    type Line = { description: string; calculationMethod: string; quantity: number; amount: number };
    const lines = (preview.body.data.lines as Line[]).filter((l) => l.amount > 0);
    expect(lines.map((l) => [l.description, l.quantity, l.amount])).toEqual([['Điện', 10, 34560]]);
    expect((preview.body.data.lines as Line[]).some((l) => ['CONTRACT_RENT', 'PER_PERSON', 'PER_ROOM', 'PER_VEHICLE'].includes(l.calculationMethod))).toBe(false);
    expect(preview.body.data).toMatchObject({ subtotal: 34560, roundingAmount: 440, totalAmount: 35000 });
  });

  it('TC-09-02: gia hạn hợp đồng cũ đến 31/12/2026 trùng hợp đồng mới bắt đầu 01/12/2026 thì 409, hợp đồng cũ giữ nguyên', async () => {
    const res = await http()
      .post(`/api/v1/contracts/${C.p102a}/renew`)
      .set(MANAGER)
      .send({ newEndDate: '2026-12-31', signedOn: TODAY })
      .expect(409);
    expect(res.body.error).toMatchObject({ code: 'CONTRACT_PERIOD_OVERLAP', message: 'Thời gian hợp đồng trùng với hợp đồng khác của phòng' });
    expect((await contractRow(C.p102a)).end_date).toBe('2026-11-30');
    const renewals = Number((await db.query<{ n: string }>(`select count(*) as n from public.contract_renewals where contract_id = $1`, [C.p102a])).rows[0].n);
    expect(renewals).toBe(0);
  });

  it('TC-09-09: Kế toán, Chủ nhà gọi gia hạn (CTR-07) hoặc kết thúc (CTR-04) đều bị 403, hợp đồng không đổi', async () => {
    const before = await contractRow(C.p102a);
    for (const actor of [ACCOUNTANT, OWNER]) {
      const renew = await http().post(`/api/v1/contracts/${C.p102a}/renew`).set(actor).send({ newEndDate: '2026-11-30', signedOn: TODAY });
      expect(renew.status).toBe(403);
      expect(renew.body.error).toMatchObject({ code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' });
      const end = await http().post(`/api/v1/contracts/${C.p102a}/end`).set(actor).send({ endedOn: TODAY });
      expect(end.status).toBe(403);
    }
    expect(await contractRow(C.p102a)).toEqual(before);
  });
});
