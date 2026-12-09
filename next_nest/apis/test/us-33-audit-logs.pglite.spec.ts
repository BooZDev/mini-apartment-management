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
  Logger,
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
import { OccupantsModule } from 'src/occupants/occupants.module';
import { PaymentsModule } from 'src/payments/payments.module';
import { UserRole } from 'src/entities/user-role.entity';
import { User } from 'src/entities/user.entity';
import { UserStatus } from 'src/users/enums/user-status.enum';
import { UsersController } from 'src/users/users.controller';
import { UsersService } from 'src/users/users.service';

// Bản chạy câu SQL thật trên PGlite (file us-33-audit-logs.spec.ts giả lập truy vấn bằng JavaScript)
jest.setTimeout(60_000);

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');

// Ngày xem của đặc tả là 06/12/2026; chỉ giả lập Date, mạng và bộ hẹn giờ vẫn chạy thật
const at = (date: string) => new Date(`${date}T03:00:00Z`); // 10 giờ sáng giờ Việt Nam
const TODAY = '2026-12-06';

const id = (group: number, n: number) =>
  `33000000-0000-4000-8000-${String(group).padStart(4, '0')}${String(n).padStart(8, '0')}`;
const IDS = {
  owner: id(1, 1),
  manager: id(1, 2),
  accountant: id(1, 3),
  tenant: id(1, 4),
  room: id(2, 101),
  occupant: id(3, 1), // NO-01
  anonymizedOccupant: id(3, 2), // NO-02, chỉ dùng làm mã đối tượng
  contract: id(4, 101),
  period: id(5, 11),
  invoice: id(6, 101), // HD-202611-P101
  invoiceP105: id(6, 105), // chỉ dùng làm mã đối tượng
  payment: id(7, 1), // TT-01
  expense: id(8, 1), // CH-01, chỉ dùng làm mã đối tượng
  log: (n: number) => id(9, n),
};
const ID_NUMBER = '001098000101';
const PHONE = '0901234567';

// Nhật ký mục 2 của us-33.md, thời điểm theo giờ Việt Nam
type Actor = 'accountant' | 'manager' | null;
const ACTORS = {
  accountant: {
    id: IDS.accountant,
    username: 'ketoan01',
    fullName: 'Kế toán thử',
  },
  manager: { id: IDS.manager, username: 'quanly01', fullName: 'Quản lý thử' },
};
const LOGS: {
  n: number;
  at: string;
  actor: Actor;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  before?: object;
  after?: object;
}[] = [
  {
    n: 1,
    at: '2026-11-10 09:15',
    actor: 'accountant',
    action: 'PAYMENT_CREATED',
    entityType: 'PAYMENT',
    entityId: IDS.payment,
    summary: 'Ghi nhận 2.000.000 đ cho HD-202611-P101',
    after: {
      receiptNumber: 'BL-202610-0001',
      invoiceCode: 'HD-202611-P101',
      amount: 2_000_000,
      method: 'CASH',
      paidOn: '2026-11-10',
    },
  },
  {
    n: 2,
    at: '2026-11-10 14:30',
    actor: 'accountant',
    action: 'PAYMENT_CANCELLATION_REQUESTED',
    entityType: 'PAYMENT',
    entityId: IDS.payment,
    summary: 'Yêu cầu hủy thanh toán 2.000.000 đ của HD-202611-P101',
  },
  {
    n: 3,
    at: '2026-11-11 08:00',
    actor: 'manager',
    action: 'PERSONAL_DATA_VIEWED',
    entityType: 'OCCUPANT',
    entityId: IDS.occupant,
    summary: 'Xem thông tin cá nhân của Nguyễn Văn An (phòng P101)',
  },
  {
    n: 4,
    at: '2026-11-11 16:45',
    actor: 'manager',
    action: 'PERSONAL_DATA_EXPORTED',
    entityType: 'OCCUPANT',
    entityId: null,
    summary: 'Xuất danh sách người ở',
  },
  {
    n: 5,
    at: '2026-11-12 00:30',
    actor: null,
    action: 'RENT_CYCLE_INVOICE_ISSUED',
    entityType: 'INVOICE',
    entityId: IDS.invoiceP105,
    summary: 'Tự động phát hành hóa đơn tiền phòng cho P105',
  },
  {
    n: 6,
    at: '2026-11-12 23:50',
    actor: 'manager',
    action: 'OCCUPANT_UPDATED',
    entityType: 'OCCUPANT',
    entityId: IDS.occupant,
    summary: 'Cập nhật thông tin người ở Nguyễn Văn An',
    before: { note: null },
    after: { changedFields: ['note', 'idNumber'], note: 'Đổi số điện thoại' },
  },
  {
    n: 7,
    at: '2026-11-13 00:05',
    actor: null,
    action: 'PERSONAL_DATA_ANONYMIZED',
    entityType: 'OCCUPANT',
    entityId: IDS.anonymizedOccupant,
    summary: 'Ẩn dữ liệu cá nhân của người ở đã chuyển đi',
  },
  {
    n: 8,
    at: '2026-11-30 10:00',
    actor: 'accountant',
    action: 'EXPENSE_CREATED',
    entityType: 'EXPENSE',
    entityId: IDS.expense,
    summary: 'Ghi khoản chi 1.500.000 đ (sửa chữa)',
  },
];
const LABEL = new Map(LOGS.map((l) => [IDS.log(l.n), `AL-0${l.n}`]));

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
      sessionId: '33000000-0000-4000-8000-000000000099',
    };
    req.user = user;
    return true;
  }
}

// Bộ lọc thật chỉ trả 500 chung chung; in lỗi bất ngờ ra console để dễ chẩn đoán
class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-33] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

type LogItem = {
  id: string;
  occurredAt: string;
  actor: { id: string | null; username: string; fullName: string };
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  requestId: string | null;
};

const as = (userId: string, username: string, ...roles: Role[]) => ({
  'x-test-user-id': userId,
  'x-test-username': username,
  'x-test-roles': roles.join(','),
});
const owner = as(IDS.owner, 'chunha01', Role.OWNER);
const manager = as(IDS.manager, 'quanly01', Role.MANAGER);
const accountant = as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT);

describe('US-33: nhật ký thao tác, chạy câu SQL thật (PGlite)', () => {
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

    await db.exec(`
      insert into public.users (id, username, full_name, password_hash, status) values
        ('${IDS.owner}', 'chunha01', 'Chủ nhà thử', 'fixture', 'ACTIVE'),
        ('${IDS.manager}', 'quanly01', '${ACTORS.manager.fullName}', 'fixture', 'ACTIVE'),
        ('${IDS.accountant}', 'ketoan01', '${ACTORS.accountant.fullName}', 'fixture', 'ACTIVE'),
        ('${IDS.tenant}', 'nguoithue_p101', 'Nguyễn Văn An', 'fixture', 'ACTIVE');
      insert into public.user_roles (user_id, role) values
        ('${IDS.owner}', 'OWNER'), ('${IDS.manager}', 'MANAGER'), ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.tenant}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price) values ('${IDS.room}', 'P101', 1, 25, 3000000);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number, phone, user_id) values
        ('${IDS.occupant}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '${ID_NUMBER}', '${PHONE}', '${IDS.tenant}');
      insert into public.contracts (id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date,
                                    end_date, monthly_rent, deposit, created_by) values
        ('${IDS.contract}', 'HD-101', '${IDS.room}', '${IDS.occupant}', '${IDS.tenant}', '2025-12-25', '2026-01-01',
         '2026-12-31', 3000000, 0, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date) values
        ('${IDS.contract}', '${IDS.occupant}', true, '2026-01-01');
      insert into public.billing_periods (id, period, billing_date, due_date, created_by) values
        ('${IDS.period}', '2026-11', '2026-11-01', '2026-11-10', '${IDS.accountant}');
      insert into public.invoices (id, code, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
                                   subtotal, rounding_amount, total_amount, amount_due, balance, issued_by) values
        ('${IDS.invoice}', 'HD-202611-P101', '${IDS.period}', '${IDS.room}', '${IDS.contract}', 'Nguyễn Văn An',
         '2026-11-01', '2026-11-10', 5000000, 0, 5000000, 5000000, 5000000, '${IDS.accountant}');
      insert into public.payments (id, receipt_number, invoice_id, amount, method, payer_name, paid_on, recorded_by) values
        ('${IDS.payment}', 'BL-202610-0001', '${IDS.invoice}', 2000000, 'CASH', 'Nguyễn Văn An', '2026-11-10', '${IDS.accountant}');
    `);
    for (const l of LOGS) {
      const actor = l.actor
        ? ACTORS[l.actor]
        : { id: null, username: 'he-thong', fullName: 'Hệ thống' };
      await db.query(
        `insert into public.audit_logs (id, occurred_at, actor_id, actor_username, actor_full_name, action, entity_type,
                                        entity_id, summary, before_data, after_data)
         values ($1, $2::timestamptz, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb)`,
        [
          IDS.log(l.n),
          `${l.at}:00+07`,
          actor.id,
          actor.username,
          actor.fullName,
          l.action,
          l.entityType,
          l.entityId,
          l.summary,
          l.before ? JSON.stringify(l.before) : null,
          l.after ? JSON.stringify(l.after) : null,
        ],
      );
    }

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
        OccupantsModule,
        // Chỉ lấy phần đặt lại mật khẩu; UsersModule còn cần ConfigModule cho cảnh báo tài khoản mẫu
        TypeOrmModule.forFeature([User, UserRole]),
      ],
      controllers: [UsersController],
      providers: [
        UsersService,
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

  afterAll(async () => {
    jest.useRealTimers();
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  // ---------------------------------------------------------------------------
  // Tiện ích
  const http = () => request(app.getHttpServer());
  const logs = async (
    query: Record<string, string | number> = {},
    caller = owner,
  ) => {
    const res = await http()
      .get('/api/v1/audit-logs')
      .query(query)
      .set(caller)
      .expect(200);
    return {
      data: res.body.data as LogItem[],
      meta: res.body.meta as Record<string, number>,
    };
  };
  const codes = (items: LogItem[]) =>
    items.map((l) => LABEL.get(l.id) ?? 'MỚI');
  const count = async (sql: string, params: unknown[] = []) =>
    (
      await db.query<{ n: number }>(
        `select count(*)::int as n from ${sql}`,
        params,
      )
    ).rows[0].n;
  // Nội dung chữ của mọi mục nhật ký, để tìm dữ liệu nhạy cảm
  const auditTexts = async () =>
    (
      await db.query<{ text: string }>(
        `select concat_ws(' ', summary, before_data, after_data) as text from public.audit_logs`,
      )
    ).rows.map((r) => r.text);
  const pay = (amount: number, key: string = randomUUID()) =>
    http()
      .post('/api/v1/payments')
      .set(accountant)
      .set('Idempotency-Key', key)
      .send({
        invoiceId: IDS.invoice,
        amount,
        method: 'CASH',
        payerName: 'Nguyễn Văn An',
        paidOn: TODAY,
      });

  // ---------------------------------------------------------------------------
  // Các tình huống chỉ đọc chạy trước, trên đúng 8 mục của mục 2
  it('AC-33-01: 8 mục, mới nhất trước, đủ thông tin người thao tác và đối tượng', async () => {
    const { data, meta } = await logs();

    expect(codes(data)).toEqual([
      'AL-08',
      'AL-07',
      'AL-06',
      'AL-05',
      'AL-04',
      'AL-03',
      'AL-02',
      'AL-01',
    ]);
    expect(meta).toEqual({
      page: 1,
      pageSize: 20,
      totalItems: 8,
      totalPages: 1,
    });
    expect(data[0]).toEqual({
      id: IDS.log(8),
      occurredAt: '2026-11-30T10:00:00.000+07:00',
      actor: {
        id: IDS.accountant,
        username: 'ketoan01',
        fullName: 'Kế toán thử',
      },
      action: 'EXPENSE_CREATED',
      entityType: 'EXPENSE',
      entityId: IDS.expense,
      summary: 'Ghi khoản chi 1.500.000 đ (sửa chữa)',
      before: null,
      after: null,
      requestId: null,
    });
    // AL-01 giữ giá trị sau thao tác ở dạng JSON
    expect(data[7].after).toEqual(
      expect.objectContaining({
        amount: 2_000_000,
        invoiceCode: 'HD-202611-P101',
      }),
    );
  });

  it('AC-33-02: lọc khoảng ngày theo giờ Việt Nam, tính cả ngày cuối', async () => {
    expect(
      codes(
        (await logs({ fromDate: '2026-11-11', toDate: '2026-11-12' })).data,
      ),
    ).toEqual(['AL-06', 'AL-05', 'AL-04', 'AL-03']);
    // AL-07 lúc 00:05 ngày 13/11 giờ Việt Nam (17:05 ngày 12/11 giờ UTC) không thuộc ngày 12/11
    expect(
      codes(
        (await logs({ fromDate: '2026-11-12', toDate: '2026-11-12' })).data,
      ),
    ).toEqual(['AL-06', 'AL-05']);
    expect(
      codes(
        (await logs({ fromDate: '2026-11-13', toDate: '2026-11-13' })).data,
      ),
    ).toEqual(['AL-07']);
    expect(codes((await logs({ fromDate: '2026-11-13' })).data)).toEqual([
      'AL-08',
      'AL-07',
    ]);
    expect(codes((await logs({ toDate: '2026-11-10' })).data)).toEqual([
      'AL-02',
      'AL-01',
    ]);
  });

  it('AC-33-03: lọc theo người, hành động, loại và mã đối tượng; các bộ lọc kết hợp bằng AND', async () => {
    expect(codes((await logs({ actorId: IDS.manager })).data)).toEqual([
      'AL-06',
      'AL-04',
      'AL-03',
    ]);
    expect(codes((await logs({ action: 'PAYMENT_CREATED' })).data)).toEqual([
      'AL-01',
    ]);
    expect(codes((await logs({ entityType: 'OCCUPANT' })).data)).toEqual([
      'AL-07',
      'AL-06',
      'AL-04',
      'AL-03',
    ]);
    expect(codes((await logs({ entityId: IDS.payment })).data)).toEqual([
      'AL-02',
      'AL-01',
    ]);
    expect(
      codes(
        (await logs({ actorId: IDS.accountant, entityType: 'PAYMENT' })).data,
      ),
    ).toEqual(['AL-02', 'AL-01']);
    expect(
      codes(
        (await logs({ actorId: IDS.accountant, entityType: 'OCCUPANT' })).data,
      ),
    ).toEqual([]);
    expect(
      codes(
        (
          await logs({
            action: 'PERSONAL_DATA_VIEWED',
            fromDate: '2026-11-11',
          })
        ).data,
      ),
    ).toEqual(['AL-03']);
  });

  it('AC-33-04: lọc việc xem, xuất dữ liệu cá nhân biết rõ ai, lúc nào', async () => {
    const viewed = (await logs({ action: 'PERSONAL_DATA_VIEWED' })).data;
    expect(codes(viewed)).toEqual(['AL-03']);
    expect(viewed[0]).toMatchObject({
      occurredAt: '2026-11-11T08:00:00.000+07:00',
      actor: { username: 'quanly01' },
      entityId: IDS.occupant,
    });

    const exported = (await logs({ action: 'PERSONAL_DATA_EXPORTED' })).data;
    expect(codes(exported)).toEqual(['AL-04']);
    expect(exported[0]).toMatchObject({
      occurredAt: '2026-11-11T16:45:00.000+07:00',
      actor: { username: 'quanly01' },
      entityId: null,
    });
  });

  it('AC-33-06: mục của tác vụ hệ thống không có tài khoản thực hiện', async () => {
    const system = (await logs()).data.filter((l) => l.actor.id === null);
    expect(codes(system)).toEqual(['AL-07', 'AL-05']);
    for (const l of system)
      expect(l.actor).toEqual({
        id: null,
        username: 'he-thong',
        fullName: 'Hệ thống',
      });
  });

  it('AC-33-07: không có kết quả thì danh sách rỗng, tổng bằng 0', async () => {
    const queries: Record<string, string>[] = [
      { fromDate: '2026-12-01', toDate: '2026-12-06' },
      { action: 'NO_SUCH_ACTION' },
    ];
    for (const query of queries) {
      const { data, meta } = await logs(query);
      expect(data).toEqual([]);
      expect(meta.totalItems).toBe(0);
    }
  });

  it('AC-33-08: phân trang theo thứ tự mới nhất trước; pageSize 100 hợp lệ', async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => logs({ pageSize: 3, page })),
    );
    expect(pages.map((p) => codes(p.data))).toEqual([
      ['AL-08', 'AL-07', 'AL-06'],
      ['AL-05', 'AL-04', 'AL-03'],
      ['AL-02', 'AL-01'],
    ]);
    for (const p of pages)
      expect(p.meta).toMatchObject({
        pageSize: 3,
        totalItems: 8,
        totalPages: 3,
      });

    expect((await logs({ pageSize: 100 })).data).toHaveLength(8);

    // Hiện trạng (us-33.md mục 4 điểm 2): quá trang thì tổng đếm về 0 vì lấy từ dòng dữ liệu
    const beyond = await logs({ pageSize: 3, page: 4 });
    expect(beyond.data).toEqual([]);
    expect(beyond.meta.totalItems).toBe(0);
  });

  it('AC-33-09: tham số sai bị 400 và chỉ ra trường sai', async () => {
    const bad = async (query: Record<string, string | number>) => {
      const res = await http()
        .get('/api/v1/audit-logs')
        .query(query)
        .set(owner)
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      return res.body.error.details as { field: string; code: string }[];
    };

    for (const fromDate of ['2026-13-01', '11/11/2026']) {
      expect(await bad({ fromDate })).toEqual([
        expect.objectContaining({ field: 'fromDate' }),
      ]);
    }
    expect(await bad({ fromDate: '2026-11-12', toDate: '2026-11-11' })).toEqual(
      [expect.objectContaining({ field: 'toDate', code: 'END_BEFORE_START' })],
    );
    expect(await bad({ actorId: 'abc' })).toEqual([
      expect.objectContaining({ field: 'actorId' }),
    ]);
    expect(await bad({ entityId: 'abc' })).toEqual([
      expect.objectContaining({ field: 'entityId' }),
    ]);
    for (const action of ['payment_created', 'A'.repeat(51)]) {
      expect(await bad({ action })).toEqual([
        expect.objectContaining({ field: 'action' }),
      ]);
    }
    expect(await bad({ entityType: 'X'.repeat(31) })).toEqual([
      expect.objectContaining({ field: 'entityType' }),
    ]);
    expect(await bad({ page: 0 })).toEqual([
      expect.objectContaining({ field: 'page' }),
    ]);
    expect(await bad({ pageSize: 101 })).toEqual([
      expect.objectContaining({ field: 'pageSize' }),
    ]);
    expect(await bad({ sort: '-occurredAt' })).toEqual([
      expect.objectContaining({ field: 'sort' }),
    ]);
    expect(await bad({ q: 'abc' })).toEqual([
      expect.objectContaining({ field: 'q' }),
    ]);
    // Biên: đúng 30 ký tự vẫn hợp lệ
    await logs({ entityType: 'X'.repeat(30) });
  });

  it('AC-33-10: chỉ Chủ nhà xem được; QL, KT, NT bị 403; chưa đăng nhập bị 401', async () => {
    for (const caller of [
      manager,
      accountant,
      as(IDS.tenant, 'nguoithue_p101', Role.TENANT),
    ]) {
      const res = await http()
        .get('/api/v1/audit-logs')
        .set(caller)
        .expect(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    const anonymous = await http().get('/api/v1/audit-logs').expect(401);
    expect(anonymous.body.error.code).toBe('UNAUTHENTICATED');

    expect(
      (await logs({}, as(IDS.manager, 'quanly01', Role.MANAGER, Role.OWNER)))
        .data,
    ).toHaveLength(8);
  });

  it('AC-33-11: không có endpoint ghi; CSDL từ chối UPDATE, DELETE trên nhật ký', async () => {
    await http()
      .post('/api/v1/audit-logs')
      .set(owner)
      .send({ action: 'X' })
      .expect(404);
    await http()
      .put(`/api/v1/audit-logs/${IDS.log(1)}`)
      .set(owner)
      .send({ summary: 'X' })
      .expect(404);
    await http()
      .patch(`/api/v1/audit-logs/${IDS.log(1)}`)
      .set(owner)
      .send({ summary: 'X' })
      .expect(404);
    await http()
      .delete(`/api/v1/audit-logs/${IDS.log(1)}`)
      .set(owner)
      .expect(404);

    await expect(
      db.query(
        `update public.audit_logs set summary = 'Đã sửa' where id = $1`,
        [IDS.log(1)],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(`delete from public.audit_logs where id = $1`, [IDS.log(1)]),
    ).rejects.toThrow();
    expect(await count('public.audit_logs')).toBe(8);
    expect((await logs({ action: 'PAYMENT_CREATED' })).data[0].summary).toBe(
      'Ghi nhận 2.000.000 đ cho HD-202611-P101',
    );
  });

  it('AC-33-12: tài khoản đổi họ tên rồi bị khóa, mục cũ vẫn giữ tên lúc thao tác', async () => {
    await db.query(
      `update public.users set full_name = 'Tên mới của quản lý', status = 'LOCKED' where id = $1`,
      [IDS.manager],
    );

    const al03 = (await logs({ action: 'PERSONAL_DATA_VIEWED' })).data[0];
    expect(al03.actor).toEqual({
      id: IDS.manager,
      username: 'quanly01',
      fullName: 'Quản lý thử',
    });

    await db.query(
      `update public.users set full_name = $2, status = 'ACTIVE' where id = $1`,
      [IDS.manager, ACTORS.manager.fullName],
    );
  });

  // ---------------------------------------------------------------------------
  // Các tình huống dưới đây ghi nhật ký qua luồng thật nên chạy sau cùng, theo thứ tự
  it('AC-33-14 (c): mở nhật ký không sinh thêm mục', async () => {
    const before = await count('public.audit_logs');
    await logs();
    await logs({ action: 'PAYMENT_CREATED' });
    expect(await count('public.audit_logs')).toBe(before);
  });

  it('AC-33-04 (luồng thật): Quản lý xem hồ sơ, xuất danh sách thì nhật ký ghi ai, lúc nào', async () => {
    await http()
      .get(`/api/v1/occupants/${IDS.occupant}`)
      .set(manager)
      .expect(200);
    const viewed = (await logs({ action: 'PERSONAL_DATA_VIEWED' })).data;
    expect(codes(viewed)).toEqual(['MỚI', 'AL-03']);
    expect(viewed[0]).toMatchObject({
      actor: { id: IDS.manager, username: 'quanly01' },
      entityType: 'OCCUPANT',
      entityId: IDS.occupant,
      summary: 'Xem thông tin cá nhân của Nguyễn Văn An (phòng P101)',
    });
    // Thời điểm do CSDL ghi, trả về theo giờ Việt Nam
    expect(viewed[0].occurredAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}\+07:00$/,
    );

    await http().get('/api/v1/occupants/export').set(manager).expect(200);
    const exported = (await logs({ action: 'PERSONAL_DATA_EXPORTED' })).data;
    expect(codes(exported)).toEqual(['MỚI', 'AL-04']);
    expect(exported[0]).toMatchObject({
      actor: { username: 'quanly01' },
      entityId: null,
      summary: 'Xuất danh sách 1 người ở',
    });
  });

  it('AC-33-13: sửa CCCD, số điện thoại người ở thì nhật ký không chứa giá trị cá nhân', async () => {
    const newIdNumber = '001098009999';
    const newPhone = '0912345678';
    await http()
      .patch(`/api/v1/occupants/${IDS.occupant}`)
      .set(manager)
      .send({
        idNumber: newIdNumber,
        phone: newPhone,
        note: 'Đổi CCCD gắn chip',
      })
      .expect(200);

    const updated = (await logs({ action: 'OCCUPANT_UPDATED' })).data[0];
    expect(updated).toMatchObject({
      actor: { username: 'quanly01' },
      entityId: IDS.occupant,
    });
    expect(updated.after?.changedFields).toEqual(
      expect.arrayContaining(['idNumber', 'phone', 'note']),
    );
    expect(updated.after).toMatchObject({ note: 'Đổi CCCD gắn chip' });
    expect(updated.after).not.toHaveProperty('idNumber');
    expect(updated.after).not.toHaveProperty('phone');

    // Không mục nào trong bảng nhật ký chứa CCCD hay số điện thoại, cũ hoặc mới
    const all = await auditTexts();
    for (const value of [ID_NUMBER, newIdNumber, PHONE, newPhone]) {
      expect(all.filter((text) => text.includes(value))).toEqual([]);
    }
  });

  it('AC-33-13: đặt lại mật khẩu thì nhật ký không chứa mật khẩu mới hay bản băm', async () => {
    const res = await http()
      .post(`/api/v1/users/${IDS.tenant}/reset-password`)
      .set(manager)
      .expect(200);
    const temporaryPassword = res.body.data.temporaryPassword as string;
    expect(temporaryPassword).toEqual(expect.any(String));

    const reset = (await logs({ action: 'PASSWORD_RESET' })).data;
    expect(reset).toHaveLength(1);
    expect(reset[0]).toMatchObject({
      actor: { id: IDS.manager, username: 'quanly01' },
      entityType: 'USER',
      entityId: IDS.tenant,
      summary: 'Đặt lại mật khẩu cho nguoithue_p101',
      before: null,
      after: null,
    });

    const { password_hash: hash } = (
      await db.query<{ password_hash: string }>(
        'select password_hash from public.users where id = $1',
        [IDS.tenant],
      )
    ).rows[0];
    const all = await auditTexts();
    for (const value of [temporaryPassword, hash]) {
      expect(all.filter((text) => text.includes(value))).toEqual([]);
    }
  });

  it('AC-33-05, AC-33-14 (a): ghi nhận thanh toán thêm đúng một mục ở đầu danh sách, kèm số tiền', async () => {
    const before = await count('public.audit_logs');
    const res = await pay(2_000_000).expect(201);
    const payment = res.body.data.payment as {
      id: string;
      receiptNumber: string;
    };
    const paymentId = payment.id;

    expect(await count('public.audit_logs')).toBe(before + 1);
    expect(
      await count('public.audit_logs where entity_id = $1', [paymentId]),
    ).toBe(1);

    const first = (await logs()).data[0];
    expect(first).toMatchObject({
      actor: { id: IDS.accountant, username: 'ketoan01' },
      action: 'PAYMENT_CREATED',
      entityType: 'PAYMENT',
      entityId: paymentId,
      summary: 'Ghi nhận 2.000.000 đ cho HD-202611-P101',
      after: {
        invoiceCode: 'HD-202611-P101',
        amount: 2_000_000,
        method: 'CASH',
        paidOn: TODAY,
      },
    });
    expect(first.after?.receiptNumber).toBe(payment.receiptNumber);
    // Mã yêu cầu giúp lần ra các thao tác cùng một lần gọi API
    expect(first.requestId).toEqual(expect.any(String));
  });

  it('AC-33-14 (b): thao tác lỗi thì không có mục nhật ký nào', async () => {
    const logsBefore = await count('public.audit_logs');
    const paymentsBefore = await count('public.payments');

    // (b1) Bị từ chối trước khi ghi: số tiền 0 sai dữ liệu; nộp vượt số còn nợ (còn 1.000.000 đ)
    const invalid = await pay(0);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    const rejected = await pay(5_000_000);
    expect(rejected.status).toBe(409);
    expect(rejected.body.error.code).toBe('AMOUNT_EXCEEDS_BALANCE');

    // (b2) Lỗi sau khi đã ghi nhật ký trong giao dịch: bước lưu khóa chống gửi lặp thất bại thì hoàn tác cả giao dịch
    const failingKey = randomUUID();
    await db.exec(`
      create function public.test_fail_idempotency() returns trigger language plpgsql as $$
      begin
        if new.key = '${failingKey}' then raise exception 'Lỗi giả lập sau khi ghi nhật ký'; end if;
        return new;
      end $$;
      create trigger test_fail_idempotency before insert on public.idempotency_keys
        for each row execute function public.test_fail_idempotency();
    `);
    // Lỗi này là cố ý: tắt log lỗi của máy chủ thử để output gọn
    const silence = [
      jest.spyOn(console, 'error').mockImplementation(() => undefined),
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined),
    ];
    try {
      const failed = await pay(100_000, failingKey);
      expect(failed.status).toBeGreaterThanOrEqual(400);
    } finally {
      for (const spy of silence) spy.mockRestore();
      await db.exec(
        `drop trigger test_fail_idempotency on public.idempotency_keys; drop function public.test_fail_idempotency();`,
      );
    }

    expect(await count('public.audit_logs')).toBe(logsBefore);
    expect(await count('public.payments')).toBe(paymentsBefore);

    // Sau khi bỏ lỗi giả lập, thao tác hợp lệ lại ghi đúng một mục
    await pay(100_000).expect(201);
    expect(await count('public.audit_logs')).toBe(logsBefore + 1);
  });
});
