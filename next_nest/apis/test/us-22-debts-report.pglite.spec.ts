import 'src/config/pg-types';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite, types } from '@electric-sql/pglite';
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
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { PaymentsModule } from 'src/payments/payments.module';
import { ReportsModule } from 'src/reports/reports.module';
import { UserStatus } from 'src/users/enums/user-status.enum';

// Bản chạy câu SQL thật trên PGlite (file us-22-debts-report.spec.ts giả lập truy vấn bằng JavaScript)
jest.setTimeout(60_000);

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');

// Ngày xem mặc định của đặc tả là 11/11/2026; chỉ giả lập Date, mạng và bộ hẹn giờ vẫn chạy thật
const at = (date: string) => new Date(`${date}T03:00:00Z`); // 10 giờ sáng giờ Việt Nam
const TODAY = '2026-11-11';

const ROOMS = ['101', '102', '103', '104', '105', '106', '107', '108'] as const;
type RoomNo = (typeof ROOMS)[number];
const id = (group: number, n: number | string) =>
  `22000000-0000-4000-8000-${String(group).padStart(4, '0')}${String(n).padStart(8, '0')}`;
const IDS = {
  accountant: id(1, 1),
  owner: id(1, 2),
  manager: id(1, 3),
  tenant: (room: RoomNo) => id(2, room),
  room: (room: RoomNo) => id(3, room),
  occupant: (room: RoomNo) => id(4, room),
  contract: (room: RoomNo) => id(5, room),
  period09: id(6, 9),
  period10: id(6, 10),
  invoice: (code: string) => id(7, code.replace(/\D/g, '')),
  payment: (n: number) => id(8, n),
};

// Dữ liệu mục 2 của us-22.md: phòng, người đứng tên, hợp đồng đã kết thúc hay chưa
const CONTRACTS: Record<RoomNo, { name: string; endedOn: string | null }> = {
  '101': { name: 'Nguyễn Văn An', endedOn: null },
  '102': { name: 'Phạm Thị Dung', endedOn: '2026-10-31' },
  '103': { name: 'Lê Văn Cường', endedOn: null },
  '104': { name: 'Hoàng Văn Em', endedOn: null },
  '105': { name: 'Trần Thị Bình', endedOn: null },
  '106': { name: 'Vũ Thị Giang', endedOn: null },
  '107': { name: 'Đặng Văn Hải', endedOn: null },
  '108': { name: 'Bùi Thị Khánh', endedOn: null },
};

// Hóa đơn: mã, phòng, kỳ, hạn, tổng tiền
const INVOICES: {
  code: string;
  room: RoomNo;
  period: 'p09' | 'p10';
  due: string;
  total: number;
}[] = [
  {
    code: 'HDN-101-10',
    room: '101',
    period: 'p10',
    due: '2026-11-20',
    total: 3_978_000,
  },
  {
    code: 'HDN-103-09',
    room: '103',
    period: 'p09',
    due: '2026-10-10',
    total: 3_500_000,
  },
  {
    code: 'HDN-103-10',
    room: '103',
    period: 'p10',
    due: '2026-11-20',
    total: 3_600_000,
  },
  {
    code: 'HDN-105-10',
    room: '105',
    period: 'p10',
    due: '2026-11-10',
    total: 4_100_000,
  },
  {
    code: 'HDN-102-10',
    room: '102',
    period: 'p10',
    due: '2026-11-05',
    total: 1_200_000,
  },
  {
    code: 'HDN-104-10',
    room: '104',
    period: 'p10',
    due: '2026-11-20',
    total: 3_200_000,
  },
  {
    code: 'HDN-106-10',
    room: '106',
    period: 'p10',
    due: '2026-11-20',
    total: 3_978_000,
  },
  {
    code: 'HDN-107-10',
    room: '107',
    period: 'p10',
    due: '2026-11-20',
    total: 2_000_000,
  },
  {
    code: 'HDN-108-10',
    room: '108',
    period: 'p10',
    due: '2026-11-20',
    total: 3_000_000,
  },
];

// Thanh toán có sẵn (TT-01 đến TT-06); trigger CSDL tự tính lại số còn nợ của hóa đơn
const PAYMENTS: { n: number; invoice: string; amount: number }[] = [
  { n: 1, invoice: 'HDN-101-10', amount: 2_000_000 },
  { n: 2, invoice: 'HDN-103-09', amount: 1_000_000 },
  { n: 3, invoice: 'HDN-104-10', amount: 3_200_000 },
  { n: 4, invoice: 'HDN-106-10', amount: 3_978_000 },
  { n: 5, invoice: 'HDN-107-10', amount: 2_000_000 },
  { n: 6, invoice: 'HDN-108-10', amount: 3_000_000 },
];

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
      sessionId: '22000000-0000-4000-8000-000000000099',
    };
    req.user = user;
    return true;
  }
}

// Bộ lọc thật chỉ trả 500 chung chung; in lỗi bất ngờ ra console để dễ chẩn đoán
class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-22] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

type DebtRow = {
  roomCode: string;
  primaryTenantName: string;
  contractStatus: string;
  unpaidInvoiceCount: number;
  totalBalance: number;
  overdueBalance: number;
  hasOverdue: boolean;
  oldestDueDate: string;
};
type Totals = {
  rowCount: number;
  totalBalance: number;
  overdueBalance: number;
};

const as = (userId: string, username: string, ...roles: Role[]) => ({
  'x-test-user-id': userId,
  'x-test-username': username,
  'x-test-roles': roles.join(','),
});
const accountant = as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT);
const owner = as(IDS.owner, 'chunha01', Role.OWNER);
const manager = as(IDS.manager, 'quanly01', Role.MANAGER);

describe('US-22: công nợ theo phòng, chạy câu SQL thật (PGlite)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  beforeAll(async () => {
    db = await PGlite.create({
      extensions: { btree_gist },
      parsers: {
        [types.INT8]: (value: string) => Number(value),
        [types.DATE]: (value: string) => value,
      },
    });
    await db.exec(
      'create role anon nologin; create role authenticated nologin',
    );
    for (const file of fs
      .readdirSync(MIGRATIONS)
      .filter((name) => name.endsWith('.sql'))
      .sort()) {
      await db.exec(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
    }

    const values = (rows: string[]) => rows.join(',\n');
    await db.exec(`
      insert into public.users (id, username, full_name, password_hash, status) values
        ('${IDS.accountant}', 'ketoan01', 'Kế toán thử', 'fixture', 'ACTIVE'),
        ('${IDS.owner}', 'chunha01', 'Chủ nhà thử', 'fixture', 'ACTIVE'),
        ('${IDS.manager}', 'quanly01', 'Quản lý thử', 'fixture', 'ACTIVE'),
        ${values(ROOMS.map((r) => `('${IDS.tenant(r)}', 'nguoithue_p${r}', '${CONTRACTS[r].name}', 'fixture', 'ACTIVE')`))};
      insert into public.user_roles (user_id, role) values
        ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.owner}', 'OWNER'), ('${IDS.manager}', 'MANAGER'),
        ${values(ROOMS.map((r) => `('${IDS.tenant(r)}', 'TENANT')`))};
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance) values
        ${values(ROOMS.map((r) => `('${IDS.room(r)}', 'P${r}', 1, 25, 3000000, false)`))};
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number, user_id) values
        ${values(ROOMS.map((r) => `('${IDS.occupant(r)}', '${CONTRACTS[r].name}', '1998-01-01', 'Hà Nội', '001098000${r}', '${IDS.tenant(r)}')`))};
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, created_by
      ) values
        ${values(
          ROOMS.map((r) => {
            const endedOn = CONTRACTS[r].endedOn;
            return `('${IDS.contract(r)}', 'HD-${r}', '${IDS.room(r)}', '${IDS.occupant(r)}', '${IDS.tenant(r)}',
                     '2025-12-25', '2026-01-01', '2026-12-31', ${endedOn ? `'${endedOn}'` : 'null'}, 3000000, 0, '${IDS.manager}')`;
          }),
        )};
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date, move_out_date) values
        ${values(
          ROOMS.map((r) => {
            const endedOn = CONTRACTS[r].endedOn;
            return `('${IDS.contract(r)}', '${IDS.occupant(r)}', true, '2026-01-01', ${endedOn ? `'${endedOn}'` : 'null'})`;
          }),
        )};
      insert into public.billing_periods (id, period, billing_date, due_date, created_by) values
        ('${IDS.period09}', '2026-09', '2026-09-30', '2026-10-10', '${IDS.accountant}'),
        ('${IDS.period10}', '2026-10', '2026-10-31', '2026-11-20', '${IDS.accountant}');
      insert into public.invoices (id, code, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
                                   subtotal, rounding_amount, total_amount, amount_due, balance, issued_by) values
        ${values(
          INVOICES.map((inv) => {
            const [periodId, billingDate] =
              inv.period === 'p09'
                ? [IDS.period09, '2026-09-30']
                : [IDS.period10, '2026-10-31'];
            return `('${IDS.invoice(inv.code)}', '${inv.code}', '${periodId}', '${IDS.room(inv.room)}', '${IDS.contract(inv.room)}',
                     '${CONTRACTS[inv.room].name}', '${billingDate}', '${inv.due}', ${inv.total}, 0, ${inv.total}, ${inv.total}, ${inv.total},
                     '${IDS.accountant}')`;
          }),
        )};
      insert into public.payments (id, receipt_number, invoice_id, amount, method, payer_name, paid_on, recorded_by) values
        ${values(
          PAYMENTS.map(
            (p) =>
              `('${IDS.payment(p.n)}', 'BL-202610-000${p.n}', '${IDS.invoice(p.invoice)}', ${p.amount}, 'CASH', 'Người nộp thử',
                '2026-10-31', '${IDS.accountant}')`,
          ),
        )};
      -- P106: điều chỉnh giảm 150.000 đã duyệt sau khi trả đủ, thành trả thừa (OVERPAID)
      insert into public.invoice_adjustments (invoice_id, amount, reason, status, requested_by, decided_by, decided_at) values
        ('${IDS.invoice('HDN-106-10')}', -150000, 'Giảm phí dịch vụ tháng 10', 'APPROVED', '${IDS.accountant}', '${IDS.manager}', now());
      -- P108: TT-06 đang chờ duyệt hủy, vẫn được tính là đã trả
      insert into public.payment_cancellation_requests (payment_id, reason, requested_by) values
        ('${IDS.payment(6)}', 'Ghi nhầm hóa đơn', '${IDS.accountant}');
      update public.payments set status = 'PENDING_CANCELLATION' where id = '${IDS.payment(6)}';
    `);

    socketServer = new PGLiteSocketServer({
      db,
      port: 0,
      host: '127.0.0.1',
      maxConnections: 1,
    });
    await socketServer.start();

    const moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: `postgresql://postgres:postgres@${socketServer.getServerConn()}/postgres`,
          autoLoadEntities: true,
          extra: { max: 1 },
        }),
        AuditLogsModule,
        IdempotencyModule,
        PaymentsModule,
        ReportsModule,
      ],
      providers: [
        { provide: APP_GUARD, useClass: TestAuthGuard },
        {
          provide: APP_GUARD,
          useFactory: (reflector: Reflector) => new RoleGuard(reflector),
          inject: [Reflector],
        },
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
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
  });

  // Tình huống nào đổi ngày thì trả lại 11/11/2026 cho tình huống sau
  afterEach(() => jest.setSystemTime(at(TODAY)));

  afterAll(async () => {
    jest.useRealTimers();
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  // ---------------------------------------------------------------------------
  // Tiện ích
  const http = () => request(app.getHttpServer());
  const debts = async (
    query: Record<string, string | number | boolean> = {},
    caller = accountant,
  ) => {
    const res = await http()
      .get('/api/v1/reports/debts')
      .query(query)
      .set(caller)
      .expect(200);
    return {
      data: res.body.data as DebtRow[],
      meta: res.body.meta as { totals: Totals } & Record<string, number>,
    };
  };
  const rooms = (rows: DebtRow[]) => rows.map((r) => r.roomCode);
  const row = (rows: DebtRow[], roomCode: string) =>
    rows.find((r) => r.roomCode === roomCode);
  const select = async <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => (await db.query<T>(sql, params)).rows;
  const pay = (invoiceCode: string, amount: number) =>
    http()
      .post('/api/v1/payments')
      .set(accountant)
      .set('Idempotency-Key', randomUUID())
      .send({
        invoiceId: IDS.invoice(invoiceCode),
        amount,
        method: 'CASH',
        payerName: 'Người nộp thử',
        paidOn: TODAY,
      });

  // ---------------------------------------------------------------------------
  it('Dữ liệu nền: trigger CSDL tính đúng trạng thái các hóa đơn của mục 2', async () => {
    const invoices = await select<{
      code: string;
      status: string;
      balance: number;
      refund_due: number;
    }>(
      `select code, status, balance, refund_due from public.invoices order by code`,
    );
    expect(invoices).toEqual([
      {
        code: 'HDN-101-10',
        status: 'PARTIALLY_PAID',
        balance: 1_978_000,
        refund_due: 0,
      },
      {
        code: 'HDN-102-10',
        status: 'UNPAID',
        balance: 1_200_000,
        refund_due: 0,
      },
      {
        code: 'HDN-103-09',
        status: 'PARTIALLY_PAID',
        balance: 2_500_000,
        refund_due: 0,
      },
      {
        code: 'HDN-103-10',
        status: 'UNPAID',
        balance: 3_600_000,
        refund_due: 0,
      },
      { code: 'HDN-104-10', status: 'PAID', balance: 0, refund_due: 0 },
      {
        code: 'HDN-105-10',
        status: 'UNPAID',
        balance: 4_100_000,
        refund_due: 0,
      },
      {
        code: 'HDN-106-10',
        status: 'OVERPAID',
        balance: 0,
        refund_due: 150_000,
      },
      { code: 'HDN-107-10', status: 'PAID', balance: 0, refund_due: 0 },
      { code: 'HDN-108-10', status: 'PAID', balance: 0, refund_due: 0 },
    ]);
  });

  it('AC-22-01: danh sách công nợ ngày 11/11/2026 sắp giảm dần theo tổng nợ, kèm tổng', async () => {
    const { data, meta } = await debts();

    expect(data).toEqual([
      expect.objectContaining({
        roomCode: 'P103',
        primaryTenantName: 'Lê Văn Cường',
        contractStatus: 'ACTIVE',
        unpaidInvoiceCount: 2,
        totalBalance: 6_100_000,
        overdueBalance: 2_500_000,
        hasOverdue: true,
        oldestDueDate: '2026-10-10',
      }),
      expect.objectContaining({
        roomCode: 'P105',
        primaryTenantName: 'Trần Thị Bình',
        contractStatus: 'ACTIVE',
        unpaidInvoiceCount: 1,
        totalBalance: 4_100_000,
        overdueBalance: 4_100_000,
        hasOverdue: true,
        oldestDueDate: '2026-11-10',
      }),
      expect.objectContaining({
        roomCode: 'P101',
        primaryTenantName: 'Nguyễn Văn An',
        contractStatus: 'ACTIVE',
        unpaidInvoiceCount: 1,
        totalBalance: 1_978_000,
        overdueBalance: 0,
        hasOverdue: false,
        oldestDueDate: '2026-11-20',
      }),
      expect.objectContaining({
        roomCode: 'P102',
        primaryTenantName: 'Phạm Thị Dung',
        contractStatus: 'ENDED',
        unpaidInvoiceCount: 1,
        totalBalance: 1_200_000,
        overdueBalance: 1_200_000,
        hasOverdue: true,
        oldestDueDate: '2026-11-05',
      }),
    ]);
    expect(meta).toMatchObject({
      page: 1,
      pageSize: 20,
      totalItems: 4,
      totalPages: 1,
      totals: {
        rowCount: 4,
        totalBalance: 13_378_000,
        overdueBalance: 7_800_000,
      },
    });
  });

  it('AC-22-02: chỉ quá hạn giữ P103, P105, P102 và giữ nguyên tổng nợ của dòng; tắt lọc thì đủ 4 phòng', async () => {
    const filtered = await debts({ overdueOnly: true });
    expect(rooms(filtered.data)).toEqual(['P103', 'P105', 'P102']);
    // P103 vẫn tính cả hóa đơn chưa đến hạn vào tổng nợ (điểm 2 mục 4 của us-22.md)
    expect(row(filtered.data, 'P103')?.totalBalance).toBe(6_100_000);
    expect(filtered.meta.totals).toEqual({
      rowCount: 3,
      totalBalance: 11_400_000,
      overdueBalance: 7_800_000,
    });

    expect(rooms((await debts({ overdueOnly: false })).data)).toEqual([
      'P103',
      'P105',
      'P101',
      'P102',
    ]);
  });

  it('AC-22-04: quá hạn tính theo ngày xem; đúng ngày đến hạn thì chưa quá hạn', async () => {
    // 10/11/2026 là ngày đến hạn của HDN-105-10
    jest.setSystemTime(at('2026-11-10'));
    const onDue = await debts();
    expect(row(onDue.data, 'P105')).toMatchObject({
      overdueBalance: 0,
      hasOverdue: false,
    });
    expect(row(onDue.data, 'P103')).toMatchObject({
      overdueBalance: 2_500_000,
      hasOverdue: true,
    });
    expect(onDue.meta.totals).toEqual({
      rowCount: 4,
      totalBalance: 13_378_000,
      overdueBalance: 3_700_000,
    });
    expect(rooms((await debts({ overdueOnly: true })).data)).toEqual([
      'P103',
      'P102',
    ]);

    jest.setSystemTime(at('2026-11-11'));
    expect(row((await debts()).data, 'P105')).toMatchObject({
      overdueBalance: 4_100_000,
      hasOverdue: true,
    });

    // Biên thứ hai: HDN-101-10 và HDN-103-10 đến hạn 20/11/2026
    jest.setSystemTime(at('2026-11-20'));
    const nov20 = await debts();
    expect(row(nov20.data, 'P101')).toMatchObject({
      overdueBalance: 0,
      hasOverdue: false,
    });
    expect(row(nov20.data, 'P103')?.overdueBalance).toBe(2_500_000);

    jest.setSystemTime(at('2026-11-21'));
    const nov21 = await debts();
    expect(row(nov21.data, 'P101')).toMatchObject({
      overdueBalance: 1_978_000,
      hasOverdue: true,
    });
    expect(row(nov21.data, 'P103')?.overdueBalance).toBe(6_100_000);
    expect(nov21.meta.totals.overdueBalance).toBe(13_378_000);
  });

  it('AC-22-07: hợp đồng đã kết thúc vẫn còn nợ thì vẫn có trong danh sách', async () => {
    expect(row((await debts()).data, 'P102')).toMatchObject({
      contractStatus: 'ENDED',
      primaryTenantName: 'Phạm Thị Dung',
      totalBalance: 1_200_000,
      hasOverdue: true,
    });
  });

  it('AC-22-08: phòng nhiều hóa đơn cộng tổng nợ, chỉ cộng phần quá hạn vào nợ quá hạn', async () => {
    expect(row((await debts()).data, 'P103')).toMatchObject({
      unpaidInvoiceCount: 2,
      totalBalance: 6_100_000,
      overdueBalance: 2_500_000,
      hasOverdue: true,
      oldestDueDate: '2026-10-10',
    });
  });

  it('AC-22-09: hóa đơn đã trả đủ, trả thừa, hay đang chờ duyệt hủy đủ tiền không tạo công nợ', async () => {
    const { data } = await debts();
    for (const roomCode of ['P104', 'P106', 'P107', 'P108'])
      expect(row(data, roomCode)).toBeUndefined();
    // Trả thừa không bị tính ngược thành nợ âm
    expect(data.every((r) => r.totalBalance > 0)).toBe(true);
  });

  it('AC-22-10: tìm không dấu, không phân biệt hoa thường; sắp xếp; phân trang; tổng tính trên toàn bộ kết quả', async () => {
    expect(rooms((await debts({ q: 'binh' })).data)).toEqual(['P105']);
    expect(rooms((await debts({ q: 'TRẦN THỊ BÌNH' })).data)).toEqual(['P105']);
    expect(rooms((await debts({ q: 'P103' })).data)).toEqual(['P103']);
    expect(rooms((await debts({ q: 'p103' })).data)).toEqual(['P103']);
    expect(rooms((await debts({ q: 'dung' })).data)).toEqual(['P102']);
    const none = await debts({ q: 'zzz' });
    expect(none.data).toEqual([]);
    expect(none.meta.totals).toEqual({
      rowCount: 0,
      totalBalance: 0,
      overdueBalance: 0,
    });

    expect(rooms((await debts({ sort: 'oldestDueDate' })).data)).toEqual([
      'P103',
      'P102',
      'P105',
      'P101',
    ]);
    expect(rooms((await debts({ sort: 'totalBalance' })).data)).toEqual([
      'P102',
      'P101',
      'P105',
      'P103',
    ]);
    expect(rooms((await debts({ sort: '-overdueBalance' })).data)).toEqual([
      'P105',
      'P103',
      'P102',
      'P101',
    ]);
    expect(rooms((await debts({ sort: 'roomCode' })).data)).toEqual([
      'P101',
      'P102',
      'P103',
      'P105',
    ]);

    const page2 = await debts({ pageSize: 2, page: 2 });
    expect(rooms(page2.data)).toEqual(['P101', 'P102']);
    expect(page2.meta).toMatchObject({
      page: 2,
      pageSize: 2,
      totalItems: 4,
      totalPages: 2,
      totals: {
        rowCount: 4,
        totalBalance: 13_378_000,
        overdueBalance: 7_800_000,
      },
    });
    // Biên trên hợp lệ của pageSize
    expect((await debts({ pageSize: 100 })).data).toHaveLength(4);
  });

  it('AC-22-10: tham số sai bị 400 và chỉ ra trường sai', async () => {
    const bad = async (query: Record<string, string | number>) =>
      (
        await http()
          .get('/api/v1/reports/debts')
          .query(query)
          .set(accountant)
          .expect(400)
      ).body.error;

    expect((await bad({ pageSize: 101 })).details).toEqual([
      expect.objectContaining({ field: 'pageSize' }),
    ]);
    expect((await bad({ page: 0 })).details).toEqual([
      expect.objectContaining({ field: 'page' }),
    ]);
    expect((await bad({ overdueOnly: 'abc' })).details).toEqual([
      expect.objectContaining({ field: 'overdueOnly' }),
    ]);
    expect((await bad({ foo: 1 })).details).toEqual([
      expect.objectContaining({ field: 'foo' }),
    ]);
    expect((await bad({ sort: 'hasOverdue' })).code).toBe('VALIDATION_ERROR');
  });

  it('AC-22-06, AC-22-12: KT và CN xem được; QL, NT bị 403; chưa đăng nhập bị 401', async () => {
    const asAccountant = await debts();
    const asOwner = await debts({}, owner);
    expect(asOwner).toEqual(asAccountant);
    // Nhiều vai trò, chỉ cần một vai trò hợp lệ
    expect(
      rooms(
        (await debts({}, as(IDS.manager, 'quanly01', Role.MANAGER, Role.OWNER)))
          .data,
      ),
    ).toHaveLength(4);

    const forbidden = await http()
      .get('/api/v1/reports/debts')
      .set(manager)
      .expect(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
    await http()
      .get('/api/v1/reports/debts')
      .set(as(IDS.tenant('101'), 'nguoithue_p101', Role.TENANT))
      .expect(403);
    await http().get('/api/v1/reports/debts').expect(401);
  });

  // Các tình huống dưới đây đổi dữ liệu qua API thanh toán thật nên chạy sau cùng, theo thứ tự
  it('AC-22-05: thanh toán chờ duyệt hủy vẫn được tính; duyệt hủy thì công nợ xuất hiện lại', async () => {
    const before = await debts();

    const requested = await http()
      .post(`/api/v1/payments/${IDS.payment(5)}/cancellation-requests`)
      .set(accountant)
      .send({ reason: 'Ghi nhầm số tiền' })
      .expect(201);
    const pending = await debts();
    expect(row(pending.data, 'P107')).toBeUndefined();
    expect(pending.meta.totals).toEqual(before.meta.totals);

    await http()
      .post(
        `/api/v1/cancellation-requests/${requested.body.data.id as string}/approve`,
      )
      .set(manager)
      .send({})
      .expect(200);
    const after = await debts();
    expect(row(after.data, 'P107')).toMatchObject({
      unpaidInvoiceCount: 1,
      totalBalance: 2_000_000,
      hasOverdue: false,
    });
    expect(after.meta.totals).toEqual({
      rowCount: before.meta.totals.rowCount + 1,
      totalBalance: before.meta.totals.totalBalance + 2_000_000,
      overdueBalance: before.meta.totals.overdueBalance,
    });
  });

  it('AC-22-11: ghi nhận thanh toán cập nhật công nợ ngay', async () => {
    const before = await debts();

    // (a) P101 nộp đủ thì biến mất
    await pay('HDN-101-10', 1_978_000).expect(201);
    const afterP101 = await debts();
    expect(row(afterP101.data, 'P101')).toBeUndefined();
    expect(afterP101.meta.totals).toEqual({
      rowCount: before.meta.totals.rowCount - 1,
      totalBalance: before.meta.totals.totalBalance - 1_978_000,
      overdueBalance: before.meta.totals.overdueBalance,
    });

    // (b) P105 nộp một phần thì vẫn quá hạn
    await pay('HDN-105-10', 1_000_000).expect(201);
    const afterP105 = await debts();
    expect(row(afterP105.data, 'P105')).toMatchObject({
      totalBalance: 3_100_000,
      overdueBalance: 3_100_000,
      hasOverdue: true,
    });
    expect(afterP105.meta.totals).toEqual({
      rowCount: afterP101.meta.totals.rowCount,
      totalBalance: afterP101.meta.totals.totalBalance - 1_000_000,
      overdueBalance: afterP101.meta.totals.overdueBalance - 1_000_000,
    });
  });

  it('AC-22-03: trả hết mọi hóa đơn thì danh sách rỗng, tổng bằng 0', async () => {
    const unpaid = await select<{ code: string; balance: number }>(
      `select code, balance from public.invoices where balance > 0 order by code`,
    );
    expect(unpaid.length).toBeGreaterThan(0);
    for (const inv of unpaid) await pay(inv.code, inv.balance).expect(201);

    const { data, meta } = await debts();
    expect(data).toEqual([]);
    expect(meta).toMatchObject({
      totalItems: 0,
      totals: { rowCount: 0, totalBalance: 0, overdueBalance: 0 },
    });
  });
});
