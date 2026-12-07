import 'src/config/pg-types';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { CanActivate, ExecutionContext, INestApplication, Injectable } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import request from 'supertest';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import { AppException } from 'src/common/exceptions/app.exception';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { addDays, vnToday } from 'src/common/utils/date.util';
import { ExpensesModule } from 'src/expenses/expenses.module';
import { UserStatus } from 'src/users/enums/user-status.enum';

const EXPENSES = '/api/v1/expenses';
const CATEGORIES = '/api/v1/expense-categories';
const REQUEST_ID = 'us-24-test-request';
const IDS = {
  accountant: '24000000-0000-4000-8000-000000000001',
  owner: '24000000-0000-4000-8000-000000000002',
  repair: '24000000-0000-4000-8000-000000000010',
  maintenance: '24000000-0000-4000-8000-000000000011',
  inactive: '24000000-0000-4000-8000-000000000012',
  missing: '24000000-0000-4000-8000-000000000013',
};

const VALID_EXPENSE = {
  spentOn: '2026-11-15',
  categoryId: IDS.repair,
  amount: 500_000,
  description: '  Thay khóa cửa  ',
};

function asRole(...roles: Role[]) {
  return { 'x-test-roles': roles.join(',') };
}

@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const rolesHeader = req.header('x-test-roles');
    if (!rolesHeader) throw new AppException('UNAUTHENTICATED');

    const roles = rolesHeader.split(',') as Role[];
    const isAccountant = roles.includes(Role.ACCOUNTANT);
    req.user = {
      id: isAccountant ? IDS.accountant : IDS.owner,
      username: isAccountant ? 'ketoan24' : 'chunha24',
      fullName: isAccountant ? 'Kế toán US-24' : 'Chủ nhà US-24',
      roles,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant: null,
      sessionId: IDS.missing,
    };
    req.requestId = REQUEST_ID;
    return true;
  }
}

describe('US-24: Khoản chi và loại chi (PGlite integration)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    db = await PGlite.create({ extensions: { btree_gist } });
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      grant usage on schema public to anon, authenticated;
    `);
    const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
    for (const file of fs.readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }

    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.accountant}', 'ketoan24', 'test-hash', 'Kế toán US-24', 'ACTIVE', false),
        ('${IDS.owner}', 'chunha24', 'test-hash', 'Chủ nhà US-24', 'ACTIVE', false);

      insert into public.user_roles (user_id, role)
      values ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.owner}', 'OWNER');

      insert into public.expense_categories (id, name, is_active)
      values
        ('${IDS.repair}', 'Sửa chữa', true),
        ('${IDS.maintenance}', 'Bảo trì', true),
        ('${IDS.inactive}', 'Vệ sinh cũ', false);

      insert into public.expenses (category_id, spent_on, amount, recorded_by, recorded_at)
      values
        ('${IDS.repair}', '2026-10-01', 100000, '${IDS.accountant}', '2026-10-01T08:00:00+07:00'),
        ('${IDS.repair}', '2026-10-31', 200000, '${IDS.accountant}', '2026-10-31T08:00:00+07:00'),
        ('${IDS.repair}', '2026-10-31', 300000, '${IDS.accountant}', '2026-10-31T09:00:00+07:00'),
        ('${IDS.maintenance}', '2026-10-31', 400000, '${IDS.accountant}', '2026-10-31T10:00:00+07:00'),
        ('${IDS.inactive}', '2026-09-30', 50000, '${IDS.accountant}', '2026-09-30T08:00:00+07:00');
    `);

    socketServer = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1', maxConnections: 1 });
    await socketServer.start();

    const moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: `postgresql://postgres:postgres@${socketServer.getServerConn()}/postgres`,
          extra: { max: 1 },
        }),
        AuditLogsModule,
        ExpensesModule,
      ],
      providers: [
        { provide: APP_GUARD, useClass: TestAuthGuard },
        { provide: APP_GUARD, useFactory: (reflector: Reflector) => new RoleGuard(reflector), inject: [Reflector] },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  it('TC-24-01: Chưa đăng nhập bị từ chối ở cả bốn endpoint', async () => {
    const responses = [
      await http().get(EXPENSES).expect(401),
      await http().get(CATEGORIES).expect(401),
      await http().post(EXPENSES).send(VALID_EXPENSE).expect(401),
      await http().post(CATEGORIES).send({ name: 'Chi phí vận hành' }).expect(401),
    ];
    for (const { body } of responses) expect(body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each([Role.SYSTEM_ADMIN, Role.MANAGER, Role.TENANT])(
    'TC-24-02: Vai trò %s bị từ chối ở cả bốn endpoint',
    async (role) => {
      const headers = asRole(role);
      const responses = [
        await http().get(EXPENSES).set(headers).expect(403),
        await http().get(CATEGORIES).set(headers).expect(403),
        await http().post(EXPENSES).set(headers).send(VALID_EXPENSE).expect(403),
        await http().post(CATEGORIES).set(headers).send({ name: 'Chi phí vận hành' }).expect(403),
      ];
      for (const { body } of responses) expect(body.error.code).toBe('FORBIDDEN');
    },
  );

  it.each([Role.OWNER, Role.ACCOUNTANT])('TC-24-03: Vai trò %s xem được hai danh sách', async (role) => {
    const headers = asRole(role);
    const expenses = await http().get(EXPENSES).set(headers).expect(200);
    expect(expenses.body.meta).toMatchObject({ page: 1, pageSize: 20 });
    expect(expenses.body.data).toEqual(expect.arrayContaining([
      expect.objectContaining({ categoryId: IDS.repair, recordedBy: { id: IDS.accountant, fullName: 'Kế toán US-24' } }),
    ]));
    const categories = await http().get(CATEGORIES).set(headers).expect(200);
    expect(categories.body.data).toEqual([
      { id: IDS.maintenance, name: 'Bảo trì', isActive: true },
      { id: IDS.repair, name: 'Sửa chữa', isActive: true },
      { id: IDS.inactive, name: 'Vệ sinh cũ', isActive: false },
    ]);
  });

  it('TC-24-04: OWNER không được ghi khoản chi và ACCOUNTANT không được thêm loại chi', async () => {
    const expense = await http().post(EXPENSES).set(asRole(Role.OWNER)).send(VALID_EXPENSE).expect(403);
    const category = await http().post(CATEGORIES).set(asRole(Role.ACCOUNTANT)).send({ name: 'Bảo hiểm' }).expect(403);
    expect(expense.body.error.code).toBe('FORBIDDEN');
    expect(category.body.error.code).toBe('FORBIDDEN');
  });

  it('TC-24-05, TC-24-06: Ghi khoản chi, trả dữ liệu đã lưu và ghi audit log', async () => {
    const created = await http().post(EXPENSES).set(asRole(Role.ACCOUNTANT)).send(VALID_EXPENSE).expect(201);
    const { id } = created.body.data;
    expect(created.body.data).toEqual({
      id: expect.any(String),
      spentOn: VALID_EXPENSE.spentOn,
      categoryId: IDS.repair,
      categoryName: 'Sửa chữa',
      amount: 500_000,
      description: 'Thay khóa cửa',
      recordedBy: { id: IDS.accountant, fullName: 'Kế toán US-24' },
      recordedAt: expect.stringMatching(/\+07:00$/),
    });
    const list = await http().get(EXPENSES).set(asRole(Role.OWNER)).query({
      fromDate: VALID_EXPENSE.spentOn,
      toDate: VALID_EXPENSE.spentOn,
      categoryId: IDS.repair,
    }).expect(200);
    expect(list.body.data).toEqual([created.body.data]);

    const { rows } = await db.query(
      `select actor_id, actor_username, actor_full_name, action, entity_type, entity_id,
              summary, before_data, after_data, request_id
         from public.audit_logs where entity_id = $1`,
      [id],
    );
    expect(rows).toEqual([{
      actor_id: IDS.accountant,
      actor_username: 'ketoan24',
      actor_full_name: 'Kế toán US-24',
      action: 'EXPENSE_CREATED',
      entity_type: 'EXPENSE',
      entity_id: id,
      summary: expect.stringMatching(/^Ghi khoản chi Sửa chữa .* ngày 15\/11\/2026$/),
      before_data: null,
      after_data: { category: 'Sửa chữa', amount: 500_000, spentOn: VALID_EXPENSE.spentOn },
      request_id: REQUEST_ID,
    }]);
  });

  it.each([
    { amount: 1, description: undefined, expectedDescription: null },
    { amount: 10_000_000_000, description: '   ', expectedDescription: null },
    { amount: 500_000, description: 'a'.repeat(500), expectedDescription: 'a'.repeat(500) },
  ])('TC-24-07: Hôm nay, số tiền $amount và mô tả hợp lệ được chấp nhận', async ({ amount, description, expectedDescription }) => {
    const spentOn = vnToday();
    const { body } = await http().post(EXPENSES).set(asRole(Role.ACCOUNTANT))
      .send({ ...VALID_EXPENSE, spentOn, amount, description }).expect(201);
    expect(body.data).toMatchObject({ amount, spentOn, description: expectedDescription });
  });

  it.each([IDS.inactive, IDS.missing])('TC-24-08: Từ chối loại chi %s và không tạo khoản chi hay audit', async (categoryId) => {
    const before = await db.query('select (select count(*) from public.expenses) as expenses, (select count(*) from public.audit_logs) as logs');
    const { body } = await http().post(EXPENSES).set(asRole(Role.ACCOUNTANT))
      .send({ ...VALID_EXPENSE, categoryId }).expect(400);
    expect(body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'categoryId', code: 'INVALID_FORMAT', message: 'Loại chi không tồn tại' }],
    });
    const after = await db.query('select (select count(*) from public.expenses) as expenses, (select count(*) from public.audit_logs) as logs');
    expect(after.rows).toEqual(before.rows);
  });

  it.each([
    ['amount', undefined],
    ['amount', 0],
    ['amount', -1],
    ['amount', 1.5],
    ['amount', '500000'],
    ['amount', 10_000_000_001],
    ['spentOn', undefined],
    ['spentOn', '2026-02-30'],
    ['spentOn', '15/11/2026'],
    ['categoryId', undefined],
    ['categoryId', 'invalid'],
    ['description', 'a'.repeat(501)],
  ])('TC-24-09, TC-24-10, TC-24-11: Từ chối đầu vào sai ở trường %s', async (field, value) => {
    const { body } = await http().post(EXPENSES).set(asRole(Role.ACCOUNTANT))
      .send({ ...VALID_EXPENSE, [field]: value }).expect(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual([expect.objectContaining({ field })]);
  });

  it('TC-24-10: Từ chối ngày chi sau hôm nay theo giờ Việt Nam', async () => {
    const { body } = await http().post(EXPENSES).set(asRole(Role.ACCOUNTANT))
      .send({ ...VALID_EXPENSE, spentOn: addDays(vnToday(), 1) }).expect(400);
    expect(body.error.details).toEqual([expect.objectContaining({ field: 'spentOn', code: 'DATE_IN_FUTURE' })]);
  });

  it('TC-24-12, TC-24-13: Lọc kết hợp hai đầu mốc và loại chi, sắp xếp và phân trang', async () => {
    const query = { fromDate: '2026-10-01', toDate: '2026-10-31', categoryId: IDS.repair, pageSize: 2 };
    const first = await http().get(EXPENSES).set(asRole(Role.OWNER)).query(query).expect(200);
    expect(first.body.data.map((expense: { amount: number }) => expense.amount)).toEqual([300_000, 200_000]);
    expect(first.body.meta).toEqual({ page: 1, pageSize: 2, totalItems: 3, totalPages: 2 });

    const second = await http().get(EXPENSES).set(asRole(Role.OWNER)).query({ ...query, page: 2 }).expect(200);
    expect(second.body.data).toEqual([expect.objectContaining({ amount: 100_000, spentOn: query.fromDate })]);
    expect(second.body.meta).toEqual({ page: 2, pageSize: 2, totalItems: 3, totalPages: 2 });

    const outside = await http().get(EXPENSES).set(asRole(Role.OWNER)).query({ ...query, page: 3 }).expect(200);
    expect(outside.body).toEqual({ data: [], meta: { page: 3, pageSize: 2, totalItems: 0, totalPages: 0 } });
  });

  it('TC-24-14: Lọc theo loại chi đã ngừng hoạt động và xử lý kết quả trống', async () => {
    const { body } = await http().get(EXPENSES).set(asRole(Role.ACCOUNTANT)).query({ categoryId: IDS.inactive }).expect(200);
    expect(body.data).toEqual([expect.objectContaining({ categoryId: IDS.inactive, amount: 50_000 })]);

    const empty = await http().get(EXPENSES).set(asRole(Role.OWNER)).query({ categoryId: IDS.missing }).expect(200);
    expect(empty.body).toEqual({ data: [], meta: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } });
  });

  it.each([
    [{ fromDate: '2026-10-31', toDate: '2026-10-01' }, 'toDate'],
    [{ fromDate: '2026-02-30' }, 'fromDate'],
    [{ categoryId: 'invalid' }, 'categoryId'],
    [{ page: 0 }, 'page'],
    [{ pageSize: 101 }, 'pageSize'],
  ])('TC-24-15: Từ chối bộ lọc hoặc phân trang sai %j', async (query, field) => {
    const { body } = await http().get(EXPENSES).set(asRole(Role.OWNER)).query(query).expect(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual([expect.objectContaining({ field })]);
  });

  it('TC-24-16: Chủ nhà thêm loại chi, tên được trim và danh mục cập nhật', async () => {
    const { body } = await http().post(CATEGORIES).set(asRole(Role.OWNER)).send({ name: '  Bảo hiểm  ' }).expect(201);
    expect(body.data).toEqual({ id: expect.any(String), name: 'Bảo hiểm', isActive: true });

    const list = await http().get(CATEGORIES).set(asRole(Role.ACCOUNTANT)).expect(200);
    expect(list.body.data).toContainEqual(body.data);
  });

  it('TC-24-17: Trùng tên loại chi không phân biệt hoa thường trả 409', async () => {
    const { body } = await http().post(CATEGORIES).set(asRole(Role.OWNER)).send({ name: '  SỬA CHỮA  ' }).expect(409);
    expect(body.error.code).toBe('CATEGORY_NAME_TAKEN');
  });

  it.each(['   ', 'a'.repeat(51)])('TC-24-18: Từ chối tên loại chi không hợp lệ', async (name) => {
    const { body } = await http().post(CATEGORIES).set(asRole(Role.OWNER)).send({ name }).expect(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details).toEqual([expect.objectContaining({ field: 'name' })]);
  });

  it('TC-24-19: Tài khoản có cả hai vai trò được dùng cả hai thao tác ghi', async () => {
    const headers = asRole(Role.OWNER, Role.ACCOUNTANT);
    const { body } = await http().post(CATEGORIES).set(headers).send({ name: 'Thiết bị' }).expect(201);
    const expense = await http().post(EXPENSES).set(headers).send({
      ...VALID_EXPENSE,
      categoryId: body.data.id,
    }).expect(201);
    expect(expense.body.data).toMatchObject({ categoryId: body.data.id, recordedBy: { id: IDS.accountant } });
  });
});
