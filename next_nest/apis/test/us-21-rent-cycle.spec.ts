import 'src/config/pg-types';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import {
  ArgumentsHost,
  CanActivate,
  ExecutionContext,
  HttpException,
  INestApplication,
  Injectable,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import type { CurrentUser } from 'src/auth/types/current-user';
import { RentCycleService } from 'src/billing/rent-cycle.service';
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

// Đăng nhập giả: người thao tác lấy từ header (như US-07, US-29), để giả lập được ngày hệ thống
@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const userId = req.header('x-test-user-id');
    const rolesHeader = req.header('x-test-roles');
    if (!userId || !rolesHeader) throw new AppException('UNAUTHENTICATED');
    const contractId = req.header('x-test-contract-id');
    const user: CurrentUser = {
      id: userId,
      username: req.header('x-test-username') ?? 'testuser',
      fullName: 'Người dùng thử',
      roles: rolesHeader.split(',').map((r) => r.trim() as Role),
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant: contractId
        ? {
            contractId,
            roomId: req.header('x-test-room-id') as string,
            roomCode: req.header('x-test-room-code') as string,
            occupantId: req.header('x-test-occupant-id') as string,
            readOnlyUntil: null,
          }
        : null,
      sessionId: '00000000-0000-4000-8000-000000000099',
    };
    req.user = user;
    return true;
  }
}

class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-21] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

const IDS = {
  manager: '00000000-0000-4000-8000-000000000002',
  accountant: '00000000-0000-4000-8000-000000000003',
  room101: '00000000-0000-4000-8000-000000000011',
  room102: '00000000-0000-4000-8000-000000000012',
  room103: '00000000-0000-4000-8000-000000000013',
  room104: '00000000-0000-4000-8000-000000000014',
  wifi: '00000000-0000-4000-8000-000000000051',
};

// Ngày giả lập 25/11/2026: hợp đồng P102 bắt đầu 20/11 được nhập khi kỳ đầu chưa kết thúc
const TODAY = '2026-11-25';
const at = (date: string) => new Date(`${date}T03:00:00Z`);

const as = (userId: string, username: string, ...roles: Role[]) => ({
  'x-test-user-id': userId,
  'x-test-username': username,
  'x-test-roles': roles.join(','),
});
const MANAGER = as(IDS.manager, 'quanly01', Role.MANAGER);
const ACCOUNTANT = as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT);

const contractBody = (over: Record<string, unknown>) => ({
  signedOn: '2026-11-18',
  startDate: '2026-11-20',
  endDate: '2027-11-19',
  deposit: 3000000,
  monthlyRent: 3000000,
  ...over,
});
const person = (fullName: string, idNumber: string) => ({ fullName, dateOfBirth: '1995-06-15', hometown: 'Thái Bình', idNumber });

describe('US-21: tiền phòng đóng trước nhiều kỳ (PGlite)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;
  let rentCycles: RentCycleService;
  let dataSource: DataSource;
  // Hợp đồng P102 chu kỳ 3 tháng (TC-21-02 đến TC-21-07)
  let p102: { contractId: string; invoiceId: string; tenantUserId: string; occupantId: string };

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
    // Không có công tơ (không cần chỉ số bàn giao); Wifi theo phòng, bắt buộc, để thấy khoản khác vẫn tính
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${IDS.manager}', 'quanly01', 'fixture', 'Quản lý', 'ACTIVE', false),
             ('${IDS.accountant}', 'ketoan01', 'fixture', 'Kế toán', 'ACTIVE', false);
      insert into public.user_roles (user_id, role) values ('${IDS.manager}', 'MANAGER'), ('${IDS.accountant}', 'ACCOUNTANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room101}', 'P101', 1, 25, 3000000, false), ('${IDS.room102}', 'P102', 1, 25, 3000000, false),
             ('${IDS.room103}', 'P103', 1, 25, 3000000, false), ('${IDS.room104}', 'P104', 1, 25, 3000000, false);
      insert into public.charge_types (id, name, calculation_method, unit, is_mandatory)
      values ('${IDS.wifi}', 'Wifi', 'PER_ROOM', 'tháng', true);
      insert into public.charge_prices (charge_type_id, unit_price, effective_from, created_by)
      values ('${IDS.wifi}', 100000, '2026-01-01', '${IDS.manager}');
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
      providers: [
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
    rentCycles = app.get(RentCycleService);
    dataSource = app.get(DataSource);

    jest.useFakeTimers({
      now: at(TODAY),
      advanceTimers: true,
      doNotFake: [
        'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
        'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
      ],
    });
  });

  afterEach(() => jest.setSystemTime(at(TODAY)));

  afterAll(async () => {
    jest.useRealTimers();
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  const http = () => request(app.getHttpServer());
  const createContract = (body: Record<string, unknown>) =>
    http().post('/api/v1/contracts').set(MANAGER).set('Idempotency-Key', randomUUID()).send(body);
  const rentInvoices = async (contractId: string) =>
    (
      await db.query<{
        id: string;
        code: string;
        coverage_from: string;
        coverage_to: string;
        billing_date: string;
        due_date: string;
        total_amount: number;
      }>(
        `select id, code, coverage_from::text, coverage_to::text, billing_date::text, due_date::text, total_amount::int
           from public.invoices where contract_id = $1 and invoice_type = 'RENT_CYCLE' order by coverage_from`,
        [contractId],
      )
    ).rows;

  it('TC-21-01: bỏ trống chu kỳ thì mặc định 1 tháng, không có hóa đơn kỳ thuê; 0, 13, 1.5 bị từ chối', async () => {
    const res = await createContract(
      contractBody({
        contractNumber: 'HDG-P101-2026',
        roomId: IDS.room101,
        primaryTenant: person('Nguyễn Văn An', '001098000001'),
        tenantUsername: 'nguoithue_p101',
      }),
    ).expect(201);
    expect(res.body.data.contract.rentCycleMonths).toBe(1);
    expect(res.body.data.rentCycleInvoice).toBeNull();
    expect(await rentInvoices(res.body.data.contract.id)).toEqual([]);

    const before = Number((await db.query<{ n: string }>(`select count(*) as n from public.contracts`)).rows[0].n);
    const cases: [number, string][] = [
      [0, 'Chu kỳ thu tiền phòng từ 1 đến 12 tháng'],
      [13, 'Chu kỳ thu tiền phòng từ 1 đến 12 tháng'],
      [1.5, 'Chu kỳ thu tiền phòng phải là số nguyên (tháng)'],
    ];
    for (const [rentCycleMonths, message] of cases) {
      const bad = await createContract(
        contractBody({
          roomId: IDS.room104,
          rentCycleMonths,
          primaryTenant: person('Lê Văn Bốn', '001098000004'),
          tenantUsername: 'nguoithue_p104',
        }),
      ).expect(400);
      expect(bad.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'rentCycleMonths', message })]),
      );
    }
    expect(Number((await db.query<{ n: string }>(`select count(*) as n from public.contracts`)).rows[0].n)).toBe(before);
  });

  it('TC-21-02: chu kỳ 3 tháng, nhập trong kỳ đầu: hóa đơn kỳ thuê 20/11/2026 đến 31/01/2027, tổng 7.100.000', async () => {
    const res = await createContract(
      contractBody({
        contractNumber: 'HDG-P102-2026',
        roomId: IDS.room102,
        rentCycleMonths: 3,
        primaryTenant: person('Trần Thị B', '038099001122'),
        tenantUsername: 'nguoithue_p102',
      }),
    ).expect(201);
    const { contract, tenantAccount, rentCycleInvoice } = res.body.data;
    expect(contract.rentCycleMonths).toBe(3);
    expect(rentCycleInvoice).toMatchObject({ totalAmount: 7100000 });

    // Mở theo mã trả về đúng hóa đơn kỳ thuê
    const invoice = await http().get(`/api/v1/invoices/${rentCycleInvoice.id}`).set(ACCOUNTANT).expect(200);
    expect(invoice.body.data).toMatchObject({
      invoiceType: 'RENT_CYCLE',
      coverageFrom: '2026-11-20',
      coverageTo: '2027-01-31',
      totalAmount: 7100000,
      // Ngày lập là ngày bắt đầu chu kỳ; hạn cộng thêm số ngày đến hạn mặc định (10 ngày) như hóa đơn tháng
      billingDate: '2026-11-20',
      dueDate: '2026-11-30',
    });
    const notice = (
      await db.query<{ message: string }>(
        `select message from public.notifications where related_id = $1 and type = 'INVOICE_ISSUED'`,
        [rentCycleInvoice.id],
      )
    ).rows;
    expect(notice).toHaveLength(1);
    expect(notice[0].message).toContain('hạn thanh toán 30/11/2026');
    expect((invoice.body.data.lines as { amount: number; daysCharged: number | null }[]).map((l) => [l.amount, l.daysCharged])).toEqual([
      [1100000, 11],
      [3000000, null],
      [3000000, null],
    ]);

    const occupant = (
      await db.query<{ primary_occupant_id: string }>(`select primary_occupant_id from public.contracts where id = $1`, [contract.id])
    ).rows[0];
    p102 = {
      contractId: contract.id,
      invoiceId: rentCycleInvoice.id,
      tenantUserId: tenantAccount.userId,
      occupantId: occupant.primary_occupant_id,
    };
  });

  it('TC-21-03: ngày 26/01/2027 chưa lập; 27/01 lập đúng một hóa đơn 01/02 đến 30/04/2027; chạy lại không trùng', async () => {
    await rentCycles.issueDue('2027-01-26');
    expect(await rentInvoices(p102.contractId)).toHaveLength(1);

    // Kế toán đổi số ngày đến hạn mặc định sang 7: hóa đơn lập sau đó dùng thiết lập mới
    await db.query(`update public.building_settings set default_payment_term_days = 7 where id = 1`);
    try {
      await rentCycles.issueDue('2027-01-27');
    } finally {
      await db.query(`update public.building_settings set default_payment_term_days = 10 where id = 1`);
    }
    const afterDue = await rentInvoices(p102.contractId);
    expect(afterDue).toHaveLength(2);
    expect(afterDue[1]).toMatchObject({
      coverage_from: '2027-02-01',
      coverage_to: '2027-04-30',
      billing_date: '2027-02-01',
      due_date: '2027-02-08',
      total_amount: 9000000,
    });
    // Hóa đơn đã lập không đổi hạn theo thiết lập mới
    expect(afterDue[0]).toMatchObject({ due_date: '2026-11-30' });

    await rentCycles.issueDue('2027-01-27');
    expect(await rentInvoices(p102.contractId)).toHaveLength(2);
  });

  it('TC-21-04: đã có hóa đơn thì không sửa trực tiếp chu kỳ (409); phụ lục 6 tháng áp dụng từ 20/11/2027', async () => {
    const edit = await http().patch(`/api/v1/contracts/${p102.contractId}`).set(MANAGER).send({ rentCycleMonths: 6 }).expect(409);
    expect(edit.body.error).toMatchObject({ code: 'CONTRACT_HAS_INVOICE' });

    await http()
      .post(`/api/v1/contracts/${p102.contractId}/renew`)
      .set(MANAGER)
      .send({ newEndDate: '2028-11-19', signedOn: TODAY, newRentCycleMonths: 6 })
      .expect(200);

    const segments = await rentCycles.segments(dataSource.manager, p102.contractId);
    expect(segments.map((s) => [s.from, s.to, s.cycleMonths])).toEqual([
      ['2026-11-20', '2027-11-19', 3],
      ['2027-11-20', '2028-11-19', 6],
    ]);
    const stored = (
      await db.query<{ rent_cycle_months: number }>(`select rent_cycle_months from public.contracts where id = $1`, [p102.contractId])
    ).rows[0];
    expect(stored.rent_cycle_months).toBe(3);
  });

  it('TC-21-05: tháng 12 nằm trong hóa đơn kỳ thuê: không tính tiền phòng lần nữa, Wifi vẫn tính', async () => {
    const period = await http()
      .post('/api/v1/billing-periods')
      .set(ACCOUNTANT)
      .send({ period: '2026-12', billingDate: '2026-12-05', dueDate: '2026-12-15' })
      .expect(201);
    const preview = await http().get(`/api/v1/billing-periods/${period.body.data.id}/preview`).set(MANAGER).expect(200);
    type Room = { roomCode: string; status: string; lines: { description: string; calculationMethod: string; amount: number }[] };
    const rooms = preview.body.data.rooms as Room[];
    const p102Room = rooms.find((r) => r.roomCode === 'P102') as Room;
    const p101Room = rooms.find((r) => r.roomCode === 'P101') as Room;

    expect(p102Room.status).toBe('READY');
    expect(p102Room.lines.map((l) => [l.calculationMethod, l.amount])).toEqual([['PER_ROOM', 100000]]);
    // Hợp đồng chu kỳ 1 tháng vẫn có tiền phòng trên hóa đơn tháng
    expect(p101Room.lines.map((l) => [l.calculationMethod, l.amount])).toEqual([
      ['CONTRACT_RENT', 3000000],
      ['PER_ROOM', 100000],
    ]);
  });

  it('TC-21-06: Kế toán lọc hóa đơn kỳ thuê, ghi nhận 100.000; còn 7.000.000, thanh toán một phần; người thuê thấy khoảng ngày', async () => {
    const list = await http()
      .get('/api/v1/invoices')
      .set(ACCOUNTANT)
      .query({ invoiceType: 'RENT_CYCLE', contractId: p102.contractId })
      .expect(200);
    expect((list.body.data as { id: string; invoiceType: string }[]).every((i) => i.invoiceType === 'RENT_CYCLE')).toBe(true);
    expect((list.body.data as { id: string }[]).map((i) => i.id)).toContain(p102.invoiceId);

    await http()
      .post('/api/v1/payments')
      .set(ACCOUNTANT)
      .set('Idempotency-Key', randomUUID())
      .send({ invoiceId: p102.invoiceId, amount: 100000, method: 'CASH', payerName: 'Trần Thị B', paidOn: TODAY })
      .expect(201);
    const invoice = await http().get(`/api/v1/invoices/${p102.invoiceId}`).set(ACCOUNTANT).expect(200);
    expect(invoice.body.data).toMatchObject({ balance: 7000000, status: 'PARTIALLY_PAID' });

    const tenant = await http()
      .get(`/api/v1/me/invoices/${p102.invoiceId}`)
      .set({
        ...as(p102.tenantUserId, 'nguoithue_p102', Role.TENANT),
        'x-test-contract-id': p102.contractId,
        'x-test-room-id': IDS.room102,
        'x-test-room-code': 'P102',
        'x-test-occupant-id': p102.occupantId,
      })
      .expect(200);
    expect(tenant.body.data).toMatchObject({ coverageFrom: '2026-11-20', coverageTo: '2027-01-31', balance: 7000000 });

    // Qua hạn 30/11/2026 mà còn nợ thì quá hạn (đặc tả mục 4.3)
    jest.setSystemTime(at('2026-12-01'));
    const later = await http().get(`/api/v1/invoices/${p102.invoiceId}`).set(ACCOUNTANT).expect(200);
    expect(later.body.data).toMatchObject({ balance: 7000000, status: 'OVERDUE' });
  });

  it('TC-21-07: hóa đơn cuối của đoạn 3 tháng chỉ tính đến 19/11/2027', async () => {
    await rentCycles.issueDue('2027-10-27');
    const invoices = await rentInvoices(p102.contractId);
    expect(invoices.map((i) => [i.coverage_from, i.coverage_to, i.total_amount])).toEqual([
      ['2026-11-20', '2027-01-31', 7100000],
      ['2027-02-01', '2027-04-30', 9000000],
      ['2027-05-01', '2027-07-31', 9000000],
      ['2027-08-01', '2027-10-31', 9000000],
      ['2027-11-01', '2027-11-19', 1900000],
    ]);
  });

  it('TC-21-07: kết thúc sớm (dữ liệu riêng P103): xem trước thanh lý hiện tiền thuê trả trước chưa dùng, không tự hoàn', async () => {
    const res = await createContract(
      contractBody({
        contractNumber: 'HDG-P103-2026',
        roomId: IDS.room103,
        startDate: '2026-11-01',
        endDate: '2027-10-31',
        rentCycleMonths: 3,
        primaryTenant: person('Phạm Văn Ba', '001098000003'),
        tenantUsername: 'nguoithue_p103',
      }),
    ).expect(201);
    expect(res.body.data.rentCycleInvoice).toMatchObject({ totalAmount: 9000000 });
    const contractId = res.body.data.contract.id as string;

    const preview = await http()
      .post(`/api/v1/contracts/${contractId}/settlement-preview`)
      .set(MANAGER)
      .send({ endedOn: TODAY })
      .expect(200);
    // 26/11 đến 30/11 (5/30 của 3.000.000) cộng tháng 12, tháng 1
    expect(preview.body.data.unusedPrepaidRent).toEqual({ from: '2026-11-26', to: '2027-01-31', amount: 6500000 });

    // Chỉ để đối chiếu: không lập phiếu hoàn tiền, hợp đồng chưa kết thúc
    expect(Number((await db.query<{ n: string }>(`select count(*) as n from public.invoice_refunds`)).rows[0].n)).toBe(0);
    const contract = (await db.query<{ ended_on: string | null }>(`select ended_on from public.contracts where id = $1`, [contractId])).rows[0];
    expect(contract.ended_on).toBeNull();
  });
});
