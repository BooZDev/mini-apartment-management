import 'src/config/pg-types';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { ArgumentsHost, CanActivate, ExecutionContext, HttpException, INestApplication, Injectable, Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import request from 'supertest';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import type { CurrentUser } from 'src/auth/types/current-user';
import { AppException } from 'src/common/exceptions/app.exception';
import { mapPgError } from 'src/common/database/pg-error.util';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { requestIdMiddleware } from 'src/common/middleware/request-id.middleware';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { comparePassword } from 'src/common/utils/password.util';
import { UserRole } from 'src/entities/user-role.entity';
import { User } from 'src/entities/user.entity';
import { UserStatus } from 'src/users/enums/user-status.enum';
import { UsersController } from 'src/users/users.controller';
import { UsersService } from 'src/users/users.service';

jest.setTimeout(30_000);

// Đăng nhập giả: người thao tác lấy từ header, không qua JWT (giống US-27)
@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const userId = req.header('x-test-user-id');
    const rolesHeader = req.header('x-test-roles');
    if (!userId || !rolesHeader) {
      throw new AppException('UNAUTHENTICATED');
    }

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

// Chẩn đoán: bộ lọc thật chỉ trả 500 chung chung. In lỗi bất ngờ (không phải lỗi nghiệp vụ đã map) ra console
class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-04] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

const IDS = {
  admin: '00000000-0000-4000-8000-000000000001',
  manager: '00000000-0000-4000-8000-000000000002',
  accountant: '00000000-0000-4000-8000-000000000003',
  owner: '00000000-0000-4000-8000-000000000004',
  ownerManager: '00000000-0000-4000-8000-000000000005',
  tenant101: '00000000-0000-4000-8000-000000000006',
  tenant102: '00000000-0000-4000-8000-000000000007',
  room101: '00000000-0000-4000-8000-000000000011',
  room102: '00000000-0000-4000-8000-000000000012',
  occ101: '00000000-0000-4000-8000-000000000021',
  occ102: '00000000-0000-4000-8000-000000000022',
  contract101: '00000000-0000-4000-8000-000000000031',
  contract102: '00000000-0000-4000-8000-000000000032',
};

// Chỉ nối controller và service của US-04. Không dùng UsersModule thật vì nó còn kéo theo các provider
// cần ConfigService (ví dụ DefaultAccountsWarning), không liên quan đến thao tác quản lý tài khoản.
@Module({
  imports: [TypeOrmModule.forFeature([User, UserRole])],
  controllers: [UsersController],
  providers: [UsersService],
})
class TestUsersModule {}

const HASH = '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe';
const UNKNOWN_ID = '00000000-0000-4000-8000-0000000000ff';

type Detail = { field: string; code: string; message: string };

describe('US-04: /api/v1/users (PGlite integration)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  beforeAll(async () => {
    const port = 54344;
    db = await PGlite.create({ extensions: { btree_gist } });
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      grant usage on schema public to anon, authenticated;
    `);

    const migrationsDir = path.resolve(__dirname, '../../supabase/migrations');
    for (const file of fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    }

    // Dữ liệu nền theo mục 1 của tc-04.md; mật khẩu mọi tài khoản mẫu là Abc@12345
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.admin}', 'quantri01', '${HASH}', 'Quản trị hệ thống', 'ACTIVE', false),
        ('${IDS.manager}', 'quanly01', '${HASH}', 'Quản lý', 'ACTIVE', false),
        ('${IDS.accountant}', 'ketoan01', '${HASH}', 'Kế toán', 'ACTIVE', false),
        ('${IDS.owner}', 'chunha01', '${HASH}', 'Chủ nhà', 'ACTIVE', false),
        ('${IDS.ownerManager}', 'chuquanly01', '${HASH}', 'Chủ nhà kiêm quản lý', 'ACTIVE', false),
        ('${IDS.tenant101}', 'nguoithue_p101', '${HASH}', 'Nguyễn Văn Đạt', 'ACTIVE', false),
        ('${IDS.tenant102}', 'nguoithue_p102', '${HASH}', 'Trần Thị Ánh', 'LOCKED', false);

      insert into public.user_roles (user_id, role)
      values
        ('${IDS.admin}', 'SYSTEM_ADMIN'),
        ('${IDS.manager}', 'MANAGER'),
        ('${IDS.accountant}', 'ACCOUNTANT'),
        ('${IDS.owner}', 'OWNER'),
        ('${IDS.ownerManager}', 'OWNER'),
        ('${IDS.ownerManager}', 'MANAGER'),
        ('${IDS.tenant101}', 'TENANT'),
        ('${IDS.tenant102}', 'TENANT');

      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values
        ('${IDS.room101}', 'P101', 1, 25, 3000000, false),
        ('${IDS.room102}', 'P102', 1, 22, 2800000, false);

      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number, is_anonymized, anonymized_at)
      values
        ('${IDS.occ101}', 'Nguyễn Văn Đạt', '0901112233', '1998-01-01', 'Hà Nội', '001098000001', false, null),
        ('${IDS.occ102}', 'Trần Thị Ánh', '0904445566', '1999-02-02', 'Nam Định', '036099000002', false, null);

      -- HDG-P101-2026 còn hiệu lực; HDG-P102-2025 kết thúc 01/10/2025, quá 30 ngày (BR-04)
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, created_by
      )
      values
        ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant101}',
         '2026-09-01', '2026-09-01', '2027-08-31', null, 3000000, 3000000, '${IDS.manager}'),
        ('${IDS.contract102}', 'HDG-P102-2025', '${IDS.room102}', '${IDS.occ102}', '${IDS.tenant102}',
         '2025-01-01', '2025-01-01', '2025-12-31', '2025-10-01', 2800000, 2800000, '${IDS.manager}');

      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values
        ('${IDS.contract101}', '${IDS.occ101}', true, '2026-09-01'),
        ('${IDS.contract102}', '${IDS.occ102}', true, '2025-01-01');
    `);

    socketServer = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 1 });
    await socketServer.start();

    const moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
          autoLoadEntities: true,
          extra: { max: 1 },
        }),
        AuditLogsModule,
        TestUsersModule,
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
  }, 60000);

  afterAll(async () => {
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  // ---------------------------------------------------------------------------
  // Tiện ích
  const http = () => request(app.getHttpServer());

  const as = (userId: string, username: string, ...roles: Role[]) => ({
    'x-test-user-id': userId,
    'x-test-username': username,
    'x-test-roles': roles.join(','),
  });
  const admin = as(IDS.admin, 'quantri01', Role.SYSTEM_ADMIN);

  const details = (res: request.Response) => (res.body.error?.details ?? []) as Detail[];

  const createUser = (body: Record<string, unknown>) => http().post('/api/v1/users').set(admin).send(body);

  const newUser = async (username: string, roles: Role[] = [Role.ACCOUNTANT], extra: Record<string, unknown> = {}) => {
    const res = await createUser({ username, fullName: `Nhân viên ${username}`, roles, ...extra }).expect(201);
    return res.body.data.user as { id: string; username: string; roles: string[]; status: string };
  };

  const userRow = async (id: string) =>
    (
      await db.query<{
        username: string;
        full_name: string;
        phone: string | null;
        email: string | null;
        status: string;
        session_version: number;
        must_change_password: boolean;
        password_hash: string;
      }>(
        `select username, full_name, phone, email, status, session_version, must_change_password, password_hash
           from public.users where id = $1`,
        [id],
      )
    ).rows[0];

  const rolesInDb = async (id: string) =>
    (await db.query<{ role: string }>(`select role from public.user_roles where user_id = $1 order by role`, [id])).rows.map(
      (r) => r.role,
    );

  const countUsers = async (where = 'true', params: unknown[] = []) =>
    Number((await db.query<{ n: string }>(`select count(*) as n from public.users where ${where}`, params)).rows[0].n);

  const auditActions = async (entityId: string) =>
    (
      await db.query<{ action: string; actor_id: string; actor_username: string; summary: string }>(
        `select action, actor_id, actor_username, summary from public.audit_logs where entity_id = $1 order by occurred_at, id`,
        [entityId],
      )
    ).rows;

  // ---------------------------------------------------------------------------
  it('TC-04-20: Chưa đăng nhập bị từ chối (401), không tạo được tài khoản', async () => {
    await http().get('/api/v1/users').expect(401);
    const res = await http()
      .post('/api/v1/users')
      .send({ username: 'ketoan05', fullName: 'Lê Thị Thu', roles: [Role.ACCOUNTANT] })
      .expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(await countUsers('lower(username) = $1', ['ketoan05'])).toBe(0);
  });

  it('TC-04-18, TC-04-19 & TC-04-41: Không có vai trò Quản trị hệ thống thì bị từ chối (403), dữ liệu không đổi', async () => {
    const callers = [
      as(IDS.manager, 'quanly01', Role.MANAGER),
      as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT),
      as(IDS.owner, 'chunha01', Role.OWNER),
      as(IDS.ownerManager, 'chuquanly01', Role.OWNER, Role.MANAGER),
      as(IDS.tenant101, 'nguoithue_p101', Role.TENANT),
    ];
    const before = await countUsers();

    for (const caller of callers) {
      // Mỗi lời gọi là một hàm: supertest mở và đóng cổng theo từng request, không tạo trước cả loạt
      const calls = [
        () => http().get('/api/v1/users').set(caller),
        () =>
          http()
            .post('/api/v1/users')
            .set(caller)
            .send({ username: 'ketoan05', fullName: 'Lê Thị Thu', roles: [Role.ACCOUNTANT] }),
        () => http().get(`/api/v1/users/${IDS.accountant}`).set(caller),
        () => http().patch(`/api/v1/users/${IDS.accountant}`).set(caller).send({ fullName: 'Bị chặn' }),
        () => http().put(`/api/v1/users/${IDS.accountant}/roles`).set(caller).send({ roles: [Role.OWNER] }),
        () => http().post(`/api/v1/users/${IDS.accountant}/lock`).set(caller).send({}),
        () => http().post(`/api/v1/users/${IDS.accountant}/unlock`).set(caller).send({}),
      ];
      for (const call of calls) {
        const res = await call().expect(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toBe('Bạn không có quyền thực hiện thao tác này');
      }
    }

    expect(await countUsers()).toBe(before);
    const accountant = await userRow(IDS.accountant);
    expect(accountant).toMatchObject({ full_name: 'Kế toán', status: 'ACTIVE' });
    expect(await rolesInDb(IDS.accountant)).toEqual(['ACCOUNTANT']);
  });

  // ---------------------------------------------------------------------------
  it('TC-04-01: Tạo tài khoản ketoan02 với hai vai trò Quản lý + Kế toán', async () => {
    const res = await createUser({
      username: 'ketoan02',
      fullName: 'Lê Thị Thu',
      phone: '0912345678',
      email: 'thu.le@example.com',
      roles: [Role.MANAGER, Role.ACCOUNTANT],
    }).expect(201);

    const { user, temporaryPassword } = res.body.data;
    expect(user).toMatchObject({
      username: 'ketoan02',
      fullName: 'Lê Thị Thu',
      phone: '0912345678',
      email: 'thu.le@example.com',
      roles: ['ACCOUNTANT', 'MANAGER'],
      status: 'ACTIVE',
      mustChangePassword: true,
      tenant: null,
    });

    // Mật khẩu tạm: 12 ký tự, có chữ và số, bỏ các ký tự dễ nhầm 0 1 O I l o
    expect(temporaryPassword).toMatch(/^[A-Za-z2-9]{12}$/);
    expect(temporaryPassword).toMatch(/[A-Za-z]/);
    expect(temporaryPassword).toMatch(/[2-9]/);
    expect(temporaryPassword).not.toMatch(/[01OIlo]/);
    expect(JSON.stringify(res.body).toLowerCase()).not.toContain('hash');

    const row = await userRow(user.id);
    expect(row.must_change_password).toBe(true);
    expect(row.password_hash).not.toBe(temporaryPassword);
    expect(await comparePassword(temporaryPassword, row.password_hash)).toBe(true);

    const roles = await db.query<{ role: string; assigned_by: string }>(
      `select role, assigned_by from public.user_roles where user_id = $1 order by role`,
      [user.id],
    );
    expect(roles.rows).toEqual([
      { role: 'ACCOUNTANT', assigned_by: IDS.admin },
      { role: 'MANAGER', assigned_by: IDS.admin },
    ]);

    const logs = await auditActions(user.id);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ action: 'USER_CREATED', actor_id: IDS.admin, actor_username: 'quantri01' });

    // Mật khẩu tạm không lấy lại được: chi tiết và danh sách không trả mật khẩu
    const detail = await http().get(`/api/v1/users/${user.id}`).set(admin).expect(200);
    expect(JSON.stringify(detail.body).toLowerCase()).not.toContain('hash');
    expect(detail.body.data.temporaryPassword).toBeUndefined();
  });

  it('TC-04-02, TC-04-03 & TC-04-04: Chỉ nhập trường bắt buộc; biên tên đăng nhập 3 và 50 ký tự, họ tên 100 ký tự', async () => {
    const onlyRequired = await createUser({
      username: 'ketoan03',
      fullName: 'Phạm Văn Nam',
      roles: [Role.ACCOUNTANT],
    }).expect(201);
    expect(onlyRequired.body.data.user).toMatchObject({ phone: null, email: null });

    // SĐT, email là chuỗi rỗng được coi là không nhập
    const blanks = await createUser({
      username: 'ketoan04',
      fullName: 'Phạm Văn Em',
      phone: '',
      email: '   ',
      roles: [Role.ACCOUNTANT],
    }).expect(201);
    expect(blanks.body.data.user).toMatchObject({ phone: null, email: null });

    const min = await createUser({ username: 'abc', fullName: 'Nguyễn An', roles: [Role.OWNER] }).expect(201);
    expect(min.body.data.user.username).toBe('abc');

    const name50 = 'a'.repeat(50);
    const max = await createUser({ username: name50, fullName: 'Nguyễn Bình', roles: [Role.MANAGER] }).expect(201);
    expect(max.body.data.user.username).toBe(name50);

    const dotUnderscore = await createUser({ username: 'ke.toan_06', fullName: 'Chấm gạch', roles: [Role.ACCOUNTANT] });
    expect(dotUnderscore.status).toBe(201);

    const long = await createUser({ username: 'hoten100', fullName: 'N'.repeat(100), roles: [Role.ACCOUNTANT] });
    expect(long.status).toBe(201);
  });

  it('TC-04-05 & TC-04-06: Tên đăng nhập đã tồn tại, kể cả khác hoa thường (409 USERNAME_TAKEN)', async () => {
    const before = await countUsers();

    for (const username of ['quanly01', 'QuanLy01', 'KETOAN02']) {
      const res = await createUser({ username, fullName: 'Trần Văn Cường', roles: [Role.MANAGER] }).expect(409);
      expect(res.body.error.code).toBe('USERNAME_TAKEN');
      expect(res.body.error.message).toBe('Tên đăng nhập đã tồn tại');
    }

    expect(await countUsers()).toBe(before);
    // quanly01 vẫn là tài khoản mẫu cũ, không bị ghi đè
    expect(await userRow(IDS.manager)).toMatchObject({ full_name: 'Quản lý' });
    expect(await rolesInDb(IDS.manager)).toEqual(['MANAGER']);
  });

  const validBody = { username: 'ketoan05', fullName: 'Lê Thị Thu', roles: [Role.ACCOUNTANT] };

  it.each([
    { tc: 'TC-04-07', name: 'thiếu tên đăng nhập', over: { username: '' }, field: 'username', code: 'REQUIRED' },
    { tc: 'TC-04-08', name: 'thiếu họ tên', over: { fullName: '' }, field: 'fullName', code: 'REQUIRED' },
    { tc: 'TC-04-08', name: 'họ tên chỉ có dấu cách', over: { fullName: '   ' }, field: 'fullName', code: 'REQUIRED' },
    {
      tc: 'TC-04-09',
      name: 'tên đăng nhập 2 ký tự',
      over: { username: 'ab' },
      field: 'username',
      code: 'INVALID_FORMAT',
      message: 'Tên đăng nhập gồm 3 đến 50 ký tự: chữ không dấu, số, dấu chấm, gạch dưới',
    },
    { tc: 'TC-04-10', name: 'tên đăng nhập có dấu cách', over: { username: 'ke toan' }, field: 'username', code: 'INVALID_FORMAT' },
    { tc: 'TC-04-11', name: 'tên đăng nhập có dấu tiếng Việt', over: { username: 'ketoán' }, field: 'username', code: 'INVALID_FORMAT' },
    { tc: 'TC-04-12', name: 'tên đăng nhập 51 ký tự', over: { username: 'a'.repeat(51) }, field: 'username', code: 'INVALID_FORMAT' },
    {
      tc: 'TC-04-13',
      name: 'SĐT 9 chữ số',
      over: { phone: '091234567' },
      field: 'phone',
      code: 'INVALID_FORMAT',
      message: 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0',
    },
    { tc: 'TC-04-14', name: 'SĐT 11 chữ số', over: { phone: '09123456789' }, field: 'phone', code: 'INVALID_FORMAT' },
    { tc: 'TC-04-15', name: 'SĐT không bắt đầu bằng 0', over: { phone: '1912345678' }, field: 'phone', code: 'INVALID_FORMAT' },
    { tc: 'TC-04-15', name: 'SĐT có chữ', over: { phone: '09123abcde' }, field: 'phone', code: 'INVALID_FORMAT' },
    { tc: 'TC-04-16', name: 'email sai định dạng', over: { email: 'thu.le@' }, field: 'email', code: 'INVALID_FORMAT', message: 'Email không hợp lệ' },
    {
      tc: 'TC-04-17',
      name: 'không chọn vai trò',
      over: { roles: [] },
      field: 'roles',
      code: 'TOO_SHORT',
      message: 'Cần ít nhất một vai trò',
    },
    { tc: 'bổ sung', name: 'họ tên 101 ký tự', over: { fullName: 'A'.repeat(101) }, field: 'fullName', code: 'INVALID_FORMAT', message: 'Họ tên tối đa 100 ký tự' },
    { tc: 'bổ sung', name: 'không gán được vai trò người thuê', over: { roles: [Role.TENANT] }, field: 'roles', code: 'INVALID_FORMAT' },
    { tc: 'bổ sung', name: 'vai trò không tồn tại', over: { roles: ['ADMIN'] }, field: 'roles', code: 'INVALID_FORMAT' },
    { tc: 'bổ sung', name: 'vai trò bị trùng', over: { roles: [Role.MANAGER, Role.MANAGER] }, field: 'roles', code: 'DUPLICATE_ITEM' },
    { tc: 'bổ sung', name: 'không cho gửi mật khẩu', over: { password: 'Abc@12345' }, field: 'password', code: 'INVALID_FORMAT' },
    { tc: 'bổ sung', name: 'không cho gửi trạng thái', over: { status: 'ACTIVE' }, field: 'status', code: 'INVALID_FORMAT' },
    { tc: 'bổ sung', name: 'không cho gửi mustChangePassword', over: { mustChangePassword: false }, field: 'mustChangePassword', code: 'INVALID_FORMAT' },
  ])('$tc: Dữ liệu không hợp lệ, $name (400 VALIDATION_ERROR)', async ({ over, field, code, message }) => {
    const before = await countUsers();
    const res = await createUser({ ...validBody, ...over }).expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const hit = details(res).find((d) => d.field === field);
    expect(hit).toBeDefined();
    expect(hit?.code).toBe(code);
    if (message) expect(hit?.message).toBe(message);

    expect(await countUsers()).toBe(before);
    expect(await countUsers('lower(username) = $1', ['ketoan05'])).toBe(0);
  });

  it('TC-04-07, TC-04-08 & TC-04-17: Thân rỗng báo thiếu cả tên đăng nhập, họ tên và vai trò', async () => {
    const res = await createUser({}).expect(400);
    const fields = details(res).map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['username', 'fullName', 'roles']));
  });

  // ---------------------------------------------------------------------------
  it('TC-04-22, TC-04-23 & TC-04-24: Danh sách, tìm kiếm, lọc theo vai trò và tình trạng', async () => {
    const all = await http().get('/api/v1/users').query({ pageSize: 100 }).set(admin).expect(200);
    expect(all.body.meta).toMatchObject({ page: 1, pageSize: 100 });
    const usernames = (all.body.data as { username: string }[]).map((u) => u.username);
    expect(usernames).toEqual(expect.arrayContaining(['quantri01', 'quanly01', 'ketoan01', 'chunha01', 'chuquanly01', 'ketoan02']));
    expect(JSON.stringify(all.body).toLowerCase()).not.toContain('hash');

    const byKeyword = await http().get('/api/v1/users').query({ q: 'ketoan' }).set(admin).expect(200);
    const kw = (byKeyword.body.data as { username: string }[]).map((u) => u.username);
    expect(kw).toEqual(expect.arrayContaining(['ketoan01', 'ketoan02', 'ketoan03']));
    expect(kw.every((n) => n.includes('ketoan') || n.includes('ke.toan'))).toBe(true);

    // Tìm theo họ tên không dấu, không phân biệt hoa thường
    const byFullName = await http().get('/api/v1/users').query({ q: 'le thi thu' }).set(admin).expect(200);
    expect((byFullName.body.data as { username: string }[]).map((u) => u.username)).toContain('ketoan02');

    const byRole = await http().get('/api/v1/users').query({ role: 'ACCOUNTANT', pageSize: 100 }).set(admin).expect(200);
    const accountants = byRole.body.data as { username: string; roles: string[] }[];
    expect(accountants.length).toBeGreaterThan(0);
    expect(accountants.every((u) => u.roles.includes('ACCOUNTANT'))).toBe(true);
    expect(accountants.map((u) => u.username)).toContain('ketoan01');

    const byBoth = await http().get('/api/v1/users').query({ role: 'MANAGER', q: 'chuquanly' }).set(admin).expect(200);
    expect(byBoth.body.data).toHaveLength(1);
    expect(byBoth.body.data[0]).toMatchObject({ username: 'chuquanly01', roles: ['MANAGER', 'OWNER'] });

    // Chưa khóa tài khoản nào bằng API: chỉ có người thuê quá 30 ngày bị khóa (BR-04)
    const locked = await http().get('/api/v1/users').query({ status: 'LOCKED' }).set(admin).expect(200);
    expect((locked.body.data as { username: string; status: string }[]).map((u) => u.username)).toEqual(['nguoithue_p102']);

    const none = await http().get('/api/v1/users').query({ q: 'khongtontai999' }).set(admin).expect(200);
    expect(none.body.data).toEqual([]);
    expect(none.body.meta.totalItems).toBe(0);
  });

  it('TC-04-22: Phân trang, sắp xếp và tham số không hợp lệ', async () => {
    const page1 = await http().get('/api/v1/users').query({ pageSize: 2, page: 1 }).set(admin).expect(200);
    const page2 = await http().get('/api/v1/users').query({ pageSize: 2, page: 2 }).set(admin).expect(200);
    const total = page1.body.meta.totalItems as number;
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta.totalPages).toBe(Math.ceil(total / 2));
    const names1 = (page1.body.data as { username: string }[]).map((u) => u.username);
    const names2 = (page2.body.data as { username: string }[]).map((u) => u.username);
    expect(names2.some((n) => names1.includes(n))).toBe(false);

    const far = await http().get('/api/v1/users').query({ pageSize: 2, page: 999 }).set(admin).expect(200);
    expect(far.body.data).toEqual([]);

    const asc = await http().get('/api/v1/users').query({ sort: 'username', pageSize: 100 }).set(admin).expect(200);
    const desc = await http().get('/api/v1/users').query({ sort: '-username', pageSize: 100 }).set(admin).expect(200);
    const ascNames = (asc.body.data as { username: string }[]).map((u) => u.username);
    const descNames = (desc.body.data as { username: string }[]).map((u) => u.username);
    expect(descNames).toEqual([...ascNames].reverse());

    const tooBig = await http().get('/api/v1/users').query({ pageSize: 101 }).set(admin).expect(400);
    expect(details(tooBig).some((d) => d.field === 'pageSize')).toBe(true);
    const badSort = await http().get('/api/v1/users').query({ sort: 'password_hash' }).set(admin).expect(400);
    expect(details(badSort).find((d) => d.field === 'sort')?.code).toBe('INVALID_FORMAT');
    await http().get('/api/v1/users').query({ role: 'ADMIN' }).set(admin).expect(400);
    await http().get('/api/v1/users').query({ status: 'DELETED' }).set(admin).expect(400);
  });

  it('TC-04-25: Xem chi tiết tài khoản nhân viên và người thuê', async () => {
    const staff = await http().get(`/api/v1/users/${IDS.accountant}`).set(admin).expect(200);
    expect(staff.body.data).toMatchObject({
      id: IDS.accountant,
      username: 'ketoan01',
      fullName: 'Kế toán',
      roles: ['ACCOUNTANT'],
      status: 'ACTIVE',
      mustChangePassword: false,
      tenant: null,
    });
    expect(staff.body.data.createdAt).toBeTruthy();

    const tenant = await http().get(`/api/v1/users/${IDS.tenant101}`).set(admin).expect(200);
    expect(tenant.body.data).toMatchObject({ username: 'nguoithue_p101', roles: ['TENANT'], status: 'ACTIVE' });
    expect(tenant.body.data.tenant).toMatchObject({ roomCode: 'P101', contractId: IDS.contract101 });

    const expired = await http().get(`/api/v1/users/${IDS.tenant102}`).set(admin).expect(200);
    expect(expired.body.data.status).toBe('LOCKED');

    const notFound = await http().get(`/api/v1/users/${UNKNOWN_ID}`).set(admin).expect(404);
    expect(notFound.body.error.code).toBe('RESOURCE_NOT_FOUND');
    const notUuid = await http().get('/api/v1/users/abc').set(admin).expect(404);
    expect(notUuid.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  // ---------------------------------------------------------------------------
  it('TC-04-26, TC-04-28 & TC-04-29: Sửa thông tin, xóa SĐT, họ tên trống; tên đăng nhập và vai trò không đổi', async () => {
    const u = await newUser('nv.sua', [Role.MANAGER, Role.ACCOUNTANT], { phone: '0912345678', email: 'sua@example.com' });
    const patch = (body: Record<string, unknown>) => http().patch(`/api/v1/users/${u.id}`).set(admin).send(body);

    const ok = await patch({ fullName: 'Nguyễn Thị Lan', phone: '0988777666' }).expect(200);
    expect(ok.body.data).toMatchObject({
      username: 'nv.sua',
      fullName: 'Nguyễn Thị Lan',
      phone: '0988777666',
      email: 'sua@example.com',
      roles: ['ACCOUNTANT', 'MANAGER'],
    });

    const empty = await patch({}).expect(200);
    expect(empty.body.data).toMatchObject({ fullName: 'Nguyễn Thị Lan', phone: '0988777666' });

    const clearPhone = await patch({ phone: null }).expect(200);
    expect(clearPhone.body.data).toMatchObject({ phone: null, email: 'sua@example.com' });
    const clearEmail = await patch({ email: '' }).expect(200);
    expect(clearEmail.body.data.email).toBeNull();

    const bad = [
      { body: { username: 'tenmoi' }, field: 'username' },
      { body: { roles: [Role.OWNER] }, field: 'roles' },
      { body: { status: 'LOCKED' }, field: 'status' },
      { body: { fullName: '' }, field: 'fullName', code: 'REQUIRED' },
      { body: { fullName: null }, field: 'fullName' },
      { body: { phone: '123' }, field: 'phone' },
      { body: { email: 'thu.le@' }, field: 'email' },
    ];
    for (const { body, field, code } of bad) {
      const res = await patch(body).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      const hit = details(res).find((d) => d.field === field);
      expect(hit).toBeDefined();
      if (code) expect(hit?.code).toBe(code);
    }

    // Yêu cầu sai không làm đổi dữ liệu
    const row = await userRow(u.id);
    expect(row).toMatchObject({ username: 'nv.sua', full_name: 'Nguyễn Thị Lan', phone: null, email: null, status: 'ACTIVE' });
    expect(await rolesInDb(u.id)).toEqual(['ACCOUNTANT', 'MANAGER']);

    const missing = await http().patch(`/api/v1/users/${UNKNOWN_ID}`).set(admin).send({ fullName: 'Không có' }).expect(404);
    expect(missing.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  // ---------------------------------------------------------------------------
  it('TC-04-30 & TC-04-31: Gán lại vai trò thay thế toàn bộ vai trò cũ; bỏ hết vai trò bị từ chối', async () => {
    const u = await newUser('nv.vaitro', [Role.ACCOUNTANT]);
    const put = (body: Record<string, unknown>) => http().put(`/api/v1/users/${u.id}/roles`).set(admin).send(body);

    const two = await put({ roles: [Role.MANAGER, Role.ACCOUNTANT] }).expect(200);
    expect(two.body.data.roles).toEqual(['ACCOUNTANT', 'MANAGER']);

    const replace = await put({ roles: [Role.OWNER] }).expect(200);
    expect(replace.body.data.roles).toEqual(['OWNER']);
    expect(await rolesInDb(u.id)).toEqual(['OWNER']);

    const again = await put({ roles: [Role.OWNER, Role.ACCOUNTANT] }).expect(200);
    expect(again.body.data.roles).toEqual(['ACCOUNTANT', 'OWNER']);

    const bad = [
      { body: { roles: [] }, code: 'TOO_SHORT', message: 'Cần ít nhất một vai trò' },
      { body: {}, code: undefined, message: undefined },
      { body: { roles: [Role.TENANT] }, code: 'INVALID_FORMAT', message: undefined },
      { body: { roles: ['ADMIN'] }, code: 'INVALID_FORMAT', message: undefined },
      { body: { roles: [Role.MANAGER, Role.MANAGER] }, code: 'DUPLICATE_ITEM', message: undefined },
    ];
    for (const { body, code, message } of bad) {
      const res = await put(body).expect(400);
      const hit = details(res).find((d) => d.field === 'roles');
      expect(hit).toBeDefined();
      if (code) expect(hit?.code).toBe(code);
      if (message) expect(hit?.message).toBe(message);
    }
    expect(await rolesInDb(u.id)).toEqual(['ACCOUNTANT', 'OWNER']);

    const logs = await auditActions(u.id);
    expect(logs.map((l) => l.action)).toEqual(['USER_CREATED', 'USER_ROLES_CHANGED', 'USER_ROLES_CHANGED', 'USER_ROLES_CHANGED']);

    const missing = await http().put(`/api/v1/users/${UNKNOWN_ID}/roles`).set(admin).send({ roles: [Role.MANAGER] }).expect(404);
    expect(missing.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  it('TC-04-32: Không gỡ vai trò của Quản trị hệ thống cuối cùng (409 LAST_SYSTEM_ADMIN); còn người khác thì gỡ được', async () => {
    // Điều kiện: quantri01 là Quản trị hệ thống hoạt động duy nhất
    const active = await db.query<{ n: string }>(
      `select count(*) as n from public.user_roles ur join public.users u on u.id = ur.user_id
        where ur.role = 'SYSTEM_ADMIN' and u.status = 'ACTIVE'`,
    );
    expect(Number(active.rows[0].n)).toBe(1);

    const blocked = await http().put(`/api/v1/users/${IDS.admin}/roles`).set(admin).send({ roles: [Role.MANAGER] }).expect(409);
    expect(blocked.body.error.code).toBe('LAST_SYSTEM_ADMIN');
    expect(blocked.body.error.message).toBe('Hệ thống phải còn ít nhất một Quản trị hệ thống đang hoạt động');
    expect(await rolesInDb(IDS.admin)).toEqual(['SYSTEM_ADMIN']);

    // Đủ 4 vai trò, rồi gỡ Quản trị hệ thống của người này khi quantri01 vẫn còn
    const all = await createUser({
      username: 'dubonvaitro',
      fullName: 'Đủ bốn vai trò',
      roles: [Role.SYSTEM_ADMIN, Role.OWNER, Role.MANAGER, Role.ACCOUNTANT],
    }).expect(201);
    expect(all.body.data.user.roles).toEqual(['ACCOUNTANT', 'MANAGER', 'OWNER', 'SYSTEM_ADMIN']);

    const demote = await http()
      .put(`/api/v1/users/${all.body.data.user.id}/roles`)
      .set(admin)
      .send({ roles: [Role.ACCOUNTANT] })
      .expect(200);
    expect(demote.body.data.roles).toEqual(['ACCOUNTANT']);

    // Tự gỡ vai trò Quản trị hệ thống của mình vẫn bị chặn vì không còn ai khác
    const self = await http().put(`/api/v1/users/${IDS.admin}/roles`).set(admin).send({ roles: [Role.OWNER] }).expect(409);
    expect(self.body.error.code).toBe('LAST_SYSTEM_ADMIN');
  });

  it('TC-04-33: Không đổi vai trò của tài khoản người thuê (409 TENANT_ACCOUNT_NOT_EDITABLE)', async () => {
    const res = await http()
      .put(`/api/v1/users/${IDS.tenant101}/roles`)
      .set(admin)
      .send({ roles: [Role.MANAGER] })
      .expect(409);
    expect(res.body.error.code).toBe('TENANT_ACCOUNT_NOT_EDITABLE');
    expect(res.body.error.message).toBe('Không đổi vai trò của tài khoản người thuê');
    expect(await rolesInDb(IDS.tenant101)).toEqual(['TENANT']);
  });

  // ---------------------------------------------------------------------------
  it('TC-04-34, TC-04-35 & TC-04-39: Khóa tài khoản (kèm lý do hoặc không), hủy phiên ngay, rồi mở khóa', async () => {
    const u = await newUser('nv.khoa', [Role.ACCOUNTANT, Role.MANAGER]);
    const lock = (body: Record<string, unknown> = {}) => http().post(`/api/v1/users/${u.id}/lock`).set(admin).send(body);
    const unlock = (body: Record<string, unknown> = {}) => http().post(`/api/v1/users/${u.id}/unlock`).set(admin).send(body);

    // Nhân viên đang có một phiên đăng nhập ở máy khác
    await db.query(
      `insert into public.user_sessions (user_id, refresh_token_hash, expires_at)
       values ($1, repeat('a', 64), now() + interval '1 day')`,
      [u.id],
    );
    const before = await userRow(u.id);

    const locked = await lock({ reason: 'Nhân viên nghỉ việc' }).expect(200);
    expect(locked.body.data).toMatchObject({ id: u.id, status: 'LOCKED', roles: ['ACCOUNTANT', 'MANAGER'] });

    const afterLock = await userRow(u.id);
    expect(afterLock.status).toBe('LOCKED');
    // Phiên đang mở hết hiệu lực ngay: tăng session_version và hủy mọi phiên
    expect(afterLock.session_version).toBe(before.session_version + 1);
    const sessions = await db.query<{ revoked_at: string | null }>(
      `select revoked_at from public.user_sessions where user_id = $1`,
      [u.id],
    );
    expect(sessions.rows).toHaveLength(1);
    expect(sessions.rows[0].revoked_at).not.toBeNull();

    // Lọc theo tình trạng thấy tài khoản vừa khóa
    const lockedList = await http().get('/api/v1/users').query({ status: 'LOCKED', pageSize: 100 }).set(admin).expect(200);
    expect((lockedList.body.data as { username: string }[]).map((x) => x.username)).toContain('nv.khoa');
    const activeList = await http().get('/api/v1/users').query({ status: 'ACTIVE', pageSize: 100 }).set(admin).expect(200);
    expect((activeList.body.data as { username: string }[]).map((x) => x.username)).not.toContain('nv.khoa');

    // Khóa lại tài khoản đã khóa: vẫn 200, vẫn LOCKED
    const relock = await lock().expect(200);
    expect(relock.body.data.status).toBe('LOCKED');

    const unlocked = await unlock({ reason: 'Nhân viên quay lại' }).expect(200);
    expect(unlocked.body.data.status).toBe('ACTIVE');
    const afterUnlock = await userRow(u.id);
    expect(afterUnlock.status).toBe('ACTIVE');

    const logs = (await auditActions(u.id)).map((l) => l.action);
    expect(logs).toEqual(['USER_CREATED', 'USER_LOCKED', 'USER_LOCKED', 'USER_UNLOCKED']);
    const lockLog = (await auditActions(u.id)).find((l) => l.action === 'USER_LOCKED');
    expect(lockLog?.summary).toContain('Nhân viên nghỉ việc');
    expect(lockLog).toMatchObject({ actor_id: IDS.admin, actor_username: 'quantri01' });

    // Khóa không nhập lý do vẫn được
    const noReason = await lock().expect(200);
    expect(noReason.body.data.status).toBe('LOCKED');
    await unlock().expect(200);
  });

  it('TC-04-36: Lý do khóa tối đa 200 ký tự (201 ký tự bị từ chối)', async () => {
    const u = await newUser('nv.lydo', [Role.ACCOUNTANT]);
    const lock = (body: Record<string, unknown>) => http().post(`/api/v1/users/${u.id}/lock`).set(admin).send(body);
    const unlock = (body: Record<string, unknown>) => http().post(`/api/v1/users/${u.id}/unlock`).set(admin).send(body);

    const tooLong = await lock({ reason: 'x'.repeat(201) }).expect(400);
    const hit = details(tooLong).find((d) => d.field === 'reason');
    expect(hit).toMatchObject({ code: 'TOO_LONG', message: 'Lý do tối đa 200 ký tự' });
    expect((await userRow(u.id)).status).toBe('ACTIVE');

    await lock({ reason: 'x'.repeat(200) }).expect(200);
    await unlock({ reason: 'x'.repeat(201) }).expect(400);
    expect((await userRow(u.id)).status).toBe('LOCKED');
    await unlock({ reason: '' }).expect(200);
    expect((await userRow(u.id)).status).toBe('ACTIVE');
  });

  it('TC-04-37: Không tự khóa chính mình (409 CANNOT_LOCK_SELF)', async () => {
    const before = await userRow(IDS.admin);
    const res = await http().post(`/api/v1/users/${IDS.admin}/lock`).set(admin).send({}).expect(409);
    expect(res.body.error.code).toBe('CANNOT_LOCK_SELF');
    expect(res.body.error.message).toBe('Bạn không thể tự khóa tài khoản của mình');

    const after = await userRow(IDS.admin);
    expect(after.status).toBe('ACTIVE');
    expect(after.session_version).toBe(before.session_version);
  });

  it('TC-04-40: Người thuê quá 30 ngày không mở khóa được (409 TENANT_ACCESS_EXPIRED)', async () => {
    const res = await http().post(`/api/v1/users/${IDS.tenant102}/unlock`).set(admin).send({}).expect(409);
    expect(res.body.error.code).toBe('TENANT_ACCESS_EXPIRED');
    expect(res.body.error.message).toBe('Hợp đồng đã kết thúc quá 30 ngày, không mở khóa được');

    const detail = await http().get(`/api/v1/users/${IDS.tenant102}`).set(admin).expect(200);
    expect(detail.body.data.status).toBe('LOCKED');
  });

  it('TC-04-34 & TC-04-39: Khóa, mở khóa tài khoản không tồn tại (404)', async () => {
    const lock = await http().post(`/api/v1/users/${UNKNOWN_ID}/lock`).set(admin).send({}).expect(404);
    expect(lock.body.error.code).toBe('RESOURCE_NOT_FOUND');
    const unlock = await http().post(`/api/v1/users/${UNKNOWN_ID}/unlock`).set(admin).send({}).expect(404);
    expect(unlock.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });
});
