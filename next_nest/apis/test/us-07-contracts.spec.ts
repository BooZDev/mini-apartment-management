import 'src/config/pg-types';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite, types } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { ArgumentsHost, CanActivate, ExecutionContext, HttpException, INestApplication, Injectable } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Client } from 'pg';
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
import { comparePassword } from 'src/common/utils/password.util';
import { ContractsModule } from 'src/contracts/contracts.module';
import { UserRole } from 'src/entities/user-role.entity';
import { User } from 'src/entities/user.entity';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { RoomsModule } from 'src/rooms/rooms.module';
import { UserStatus } from 'src/users/enums/user-status.enum';

jest.setTimeout(60_000);

const MIGRATIONS = path.resolve(__dirname, '../../supabase/migrations');

// Ngày giả định của đặc tả là 20/11/2026; chỉ giả lập Date, mạng và bộ hẹn giờ vẫn chạy thật
const at = (date: string) => new Date(`${date}T03:00:00Z`); // 10 giờ sáng giờ Việt Nam
const TODAY = '2026-11-20';

const IDS = {
  manager: '07000000-0000-4000-8000-000000000001',
  accountant: '07000000-0000-4000-8000-000000000002',
  owner: '07000000-0000-4000-8000-000000000003',
  admin: '07000000-0000-4000-8000-000000000004',
  tenant101: '07000000-0000-4000-8000-000000000005',
  tenant104: '07000000-0000-4000-8000-000000000006',
  oldTenant: '07000000-0000-4000-8000-000000000007',
  room101: '07000000-0000-4000-8000-000000000101',
  room102: '07000000-0000-4000-8000-000000000102',
  room103: '07000000-0000-4000-8000-000000000103',
  room104: '07000000-0000-4000-8000-000000000104',
  room105: '07000000-0000-4000-8000-000000000105',
  room106: '07000000-0000-4000-8000-000000000106',
  room107: '07000000-0000-4000-8000-000000000107',
  room108: '07000000-0000-4000-8000-000000000108',
  room201: '07000000-0000-4000-8000-000000000201',
  occ101: '07000000-0000-4000-8000-000000000301',
  occ104: '07000000-0000-4000-8000-000000000304',
  occOld: '07000000-0000-4000-8000-000000000307',
  contract101: '07000000-0000-4000-8000-000000000401',
  contract104: '07000000-0000-4000-8000-000000000404',
  contract107: '07000000-0000-4000-8000-000000000407',
  electricity: '07000000-0000-4000-8000-000000000501',
  water: '07000000-0000-4000-8000-000000000502',
  period10: '07000000-0000-4000-8000-000000000610',
  period11: '07000000-0000-4000-8000-000000000611',
};
const UNKNOWN_ID = '07000000-0000-4000-8000-0000000000ff';

// Đăng nhập giả: người thao tác lấy từ header, không qua JWT (giống US-04)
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
      sessionId: '07000000-0000-4000-8000-000000000099',
    };
    req.user = user;
    return true;
  }
}

// Bộ lọc thật chỉ trả 500 chung chung; in lỗi bất ngờ ra console để dễ chẩn đoán
class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-07] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

type Detail = { field: string; code: string; message: string; meterType?: string };

const as = (userId: string, username: string, ...roles: Role[]) => ({
  'x-test-user-id': userId,
  'x-test-username': username,
  'x-test-roles': roles.join(','),
});
const manager = as(IDS.manager, 'quanly01', Role.MANAGER);
const accountant = as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT);

const readings = (electricity: number, water: number) => [
  { meterType: 'ELECTRICITY', reading: electricity },
  { meterType: 'WATER', reading: water },
];

// Hợp đồng TC-07-01: P102, người đứng tên Trần Thị B, tài khoản nguoithue_p102_moi
const contractBody = (over: Record<string, unknown> = {}) => ({
  contractNumber: 'HDG-P102-2026',
  signedOn: '2026-11-18',
  roomId: IDS.room102,
  startDate: '2026-11-20',
  endDate: '2027-11-19',
  deposit: 3000000,
  monthlyRent: 3000000,
  initialReadings: readings(500, 30),
  primaryTenant: {
    fullName: 'Trần Thị B',
    dateOfBirth: '1999-04-12',
    hometown: 'Hà Nam',
    idNumber: '038099001122',
    phone: '0987654321',
  },
  tenantUsername: 'nguoithue_p102_moi',
  ...over,
});

// Người đứng tên khác cho các hợp đồng còn lại, tránh trùng CCCD (I-11)
const person = (fullName: string, idNumber: string, phone: string | null = null) => ({
  fullName,
  dateOfBirth: '1995-06-15',
  hometown: 'Thái Bình',
  idNumber,
  ...(phone && { phone }),
});

describe('US-07: nhập hợp đồng đã ký giấy và cấp tài khoản người thuê (PGlite)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  beforeAll(async () => {
    db = await PGlite.create({
      extensions: { btree_gist },
      parsers: { [types.INT8]: (value: string) => Number(value), [types.DATE]: (value: string) => value },
    });
    await db.exec('create role anon nologin; create role authenticated nologin');
    for (const file of fs.readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort()) {
      await db.exec(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
    }

    // Dữ liệu nền mục 2 của us-07.md. Thêm để các tình huống không giẫm lên nhau:
    // P103, P105, P106, P201 trống; P107 từng cho người thuê cũ (tài khoản 0912345678 đã khóa); P108 bảo trì.
    await db.exec(`
      insert into public.users (id, username, full_name, password_hash, status) values
        ('${IDS.manager}', 'quanly01', 'Quản lý thử', 'fixture', 'ACTIVE'),
        ('${IDS.accountant}', 'ketoan01', 'Kế toán thử', 'fixture', 'ACTIVE'),
        ('${IDS.owner}', 'chunha01', 'Chủ nhà thử', 'fixture', 'ACTIVE'),
        ('${IDS.admin}', 'quantri01', 'Quản trị thử', 'fixture', 'ACTIVE'),
        ('${IDS.tenant101}', 'nguoithue_p101', 'Nguyễn Văn A', 'fixture', 'ACTIVE'),
        ('${IDS.tenant104}', 'nguoithue_p104', 'Lê Văn C', 'fixture', 'ACTIVE'),
        ('${IDS.oldTenant}', '0912345678', 'Phạm Văn Cũ', 'fixture', 'LOCKED');
      insert into public.user_roles (user_id, role) values
        ('${IDS.manager}', 'MANAGER'), ('${IDS.accountant}', 'ACCOUNTANT'), ('${IDS.owner}', 'OWNER'),
        ('${IDS.admin}', 'SYSTEM_ADMIN'), ('${IDS.tenant101}', 'TENANT'), ('${IDS.tenant104}', 'TENANT'),
        ('${IDS.oldTenant}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance) values
        ('${IDS.room101}', 'P101', 1, 25, 3000000, false),
        ('${IDS.room102}', 'P102', 1, 25, 3000000, false),
        ('${IDS.room103}', 'P103', 1, 25, 3000000, false),
        ('${IDS.room104}', 'P104', 1, 25, 3200000, false),
        ('${IDS.room105}', 'P105', 1, 25, 3000000, false),
        ('${IDS.room106}', 'P106', 1, 25, 3000000, false),
        ('${IDS.room107}', 'P107', 1, 25, 3000000, false),
        ('${IDS.room108}', 'P108', 1, 25, 3000000, true),
        ('${IDS.room201}', 'P201', 2, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number, phone, user_id) values
        ('${IDS.occ101}', 'Nguyễn Văn A', '1998-01-01', 'Hà Nội', '001098000001', null, '${IDS.tenant101}'),
        ('${IDS.occ104}', 'Lê Văn C', '1997-01-01', 'Huế', '046097000004', null, '${IDS.tenant104}'),
        ('${IDS.occOld}', 'Phạm Văn Cũ', '1990-03-03', 'Nghệ An', '040090000007', '0912345678', '${IDS.oldTenant}');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, initial_electricity_reading, initial_water_reading, created_by
      ) values
        ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant101}',
         '2026-08-25', '2026-09-01', '2026-11-30', null, 3000000, 3000000, 1000, 20, '${IDS.manager}'),
        ('${IDS.contract104}', 'HDG-P104-2026', '${IDS.room104}', '${IDS.occ104}', '${IDS.tenant104}',
         '2026-11-10', '2026-11-15', '2027-05-15', null, 3200000, 3200000, 100, 10, '${IDS.manager}'),
        ('${IDS.contract107}', 'HDG-P107-2025', '${IDS.room107}', '${IDS.occOld}', '${IDS.oldTenant}',
         '2025-06-25', '2025-07-01', '2026-06-30', '2026-06-30', 3000000, 3000000, 0, 0, '${IDS.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date, move_out_date) values
        ('${IDS.contract101}', '${IDS.occ101}', true, '2026-09-01', null),
        ('${IDS.contract104}', '${IDS.occ104}', true, '2026-11-15', null),
        ('${IDS.contract107}', '${IDS.occOld}', true, '2025-07-01', '2026-06-30');
      insert into public.charge_types (id, name, calculation_method, meter_type, unit, is_mandatory) values
        ('${IDS.electricity}', 'Điện', 'METER', 'ELECTRICITY', 'kWh', true),
        ('${IDS.water}', 'Nước', 'METER', 'WATER', 'm³', true);
      insert into public.charge_prices (charge_type_id, unit_price, effective_from, created_by) values
        ('${IDS.electricity}', 3456, '2026-01-01', '${IDS.owner}'),
        ('${IDS.water}', 25000, '2026-01-01', '${IDS.owner}');
      -- HD-202610-P101: hợp đồng P101 đã có hóa đơn (AC-07-07)
      insert into public.billing_periods (id, period, billing_date, due_date, created_by) values
        ('${IDS.period10}', '2026-10', '2026-10-25', '2026-11-05', '${IDS.accountant}');
      insert into public.invoices (code, period_id, room_id, contract_id, primary_tenant_name, billing_date, due_date,
                                   subtotal, rounding_amount, total_amount, amount_due, balance, issued_by)
      values ('HD-202610-P101', '${IDS.period10}', '${IDS.room101}', '${IDS.contract101}', 'Nguyễn Văn A',
              '2026-10-25', '2026-11-05', 3000000, 0, 3000000, 3000000, 3000000, '${IDS.manager}');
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
        // Tài khoản người thuê ghi qua repository User, UserRole; trong ứng dụng thật do UsersModule khai báo
        TypeOrmModule.forFeature([User, UserRole]),
        AuditLogsModule,
        IdempotencyModule,
        ContractsModule,
        RoomsModule,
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

    jest.useFakeTimers({
      now: at(TODAY),
      advanceTimers: true,
      doNotFake: [
        'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
        'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
      ],
    });
  });

  // Tình huống nào đổi ngày thì trả lại 20/11/2026 cho tình huống sau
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
  const createContract = (body: Record<string, unknown>, caller: Record<string, string> = manager) =>
    http().post('/api/v1/contracts').set(caller).send(body);
  const updateContract = (id: string, body: Record<string, unknown>, caller: Record<string, string> = manager) =>
    http().patch(`/api/v1/contracts/${id}`).set(caller).send(body);
  const roomOf = async (roomId: string) => (await http().get(`/api/v1/rooms/${roomId}`).set(manager).expect(200)).body.data;
  const contractOf = async (id: string) => (await http().get(`/api/v1/contracts/${id}`).set(manager).expect(200)).body.data;
  const details = (res: request.Response) => (res.body.error?.details ?? []) as Detail[];

  const select = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    (await db.query<T>(sql, params)).rows;
  // Số dòng của các bảng US-07 ghi vào: so trước và sau để chắc lời gọi bị từ chối không lưu gì
  const counts = async () =>
    (
      await select(`
        select (select count(*)::int from public.contracts) as contracts,
               (select count(*)::int from public.occupants) as occupants,
               (select count(*)::int from public.contract_occupants) as stays,
               (select count(*)::int from public.users) as users,
               (select count(*)::int from public.user_roles) as roles,
               (select count(*)::int from public.audit_logs) as audits`)
    )[0];
  const contractRow = async (id: string) =>
    (
      await select<{
        start_date: string;
        end_date: string;
        monthly_rent: number;
        rent_cycle_months: number;
        initial_electricity_reading: number;
        initial_water_reading: number;
        contract_number: string;
        note: string | null;
      }>(
        `select start_date, end_date, monthly_rent, rent_cycle_months, initial_electricity_reading,
                initial_water_reading, contract_number, note
           from public.contracts where id = $1`,
        [id],
      )
    )[0];
  const auditsOf = (entityId: string) =>
    select<{ action: string; actor_username: string; summary: string; before_data: unknown; after_data: unknown }>(
      `select action, actor_username, summary, before_data, after_data
         from public.audit_logs where entity_id = $1 order by occurred_at, id`,
      [entityId],
    );

  // ---------------------------------------------------------------------------
  describe('AC-07-08: phân quyền', () => {
    it('TC-07-09: chưa đăng nhập thì bị từ chối (401), không tạo gì', async () => {
      const before = await counts();
      const res = await http().post('/api/v1/contracts').send(contractBody()).expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
      expect(await counts()).toEqual(before);
    });

    it.each([
      ['ketoan01 (KT)', accountant],
      ['nguoithue_p101 (NT)', as(IDS.tenant101, 'nguoithue_p101', Role.TENANT)],
      ['chunha01 (CN)', as(IDS.owner, 'chunha01', Role.OWNER)],
      ['quantri01 (QT)', as(IDS.admin, 'quantri01', Role.SYSTEM_ADMIN)],
      ['người giữ hai vai trò KT và CN', as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT, Role.OWNER)],
    ])('TC-07-09: %s không tạo, không sửa được hợp đồng (403)', async (_name, caller) => {
      const before = await counts();
      const calls = [
        () => createContract(contractBody(), caller),
        () => updateContract(IDS.contract104, { monthlyRent: 3300000 }, caller),
        () => http().get('/api/v1/contracts/tenant-username?phone=0912345678').set(caller),
      ];
      for (const call of calls) {
        const res = await call().expect(403);
        expect(res.body.error).toMatchObject({ code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' });
      }
      expect(await counts()).toEqual(before);
      expect((await contractRow(IDS.contract104)).monthly_rent).toBe(3200000);
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-03, AC-07-04: dữ liệu sai thì không lưu gì', () => {
    it('TC-07-04: ngày kết thúc trước ngày bắt đầu bị từ chối', async () => {
      const before = await counts();
      const res = await createContract(contractBody({ startDate: '2026-12-01', endDate: '2026-11-30' })).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(details(res)).toEqual([
        { field: 'endDate', code: 'END_BEFORE_START', message: 'Ngày kết thúc phải sau ngày bắt đầu' },
      ]);

      // "Sau" là sau hẳn: kết thúc cùng ngày bắt đầu cũng bị từ chối (I-04)
      const sameDay = await createContract(contractBody({ startDate: '2026-12-01', endDate: '2026-12-01' })).expect(400);
      expect(details(sameDay)).toEqual([expect.objectContaining({ field: 'endDate', code: 'END_BEFORE_START' })]);
      expect(await counts()).toEqual(before);
    });

    it('TC-07-05: người đứng tên thiếu CCCD và quê quán, báo rõ hai trường thiếu', async () => {
      const before = await counts();
      const { idNumber: _id, hometown: _home, ...missing } = contractBody().primaryTenant;
      const res = await createContract(contractBody({ primaryTenant: missing })).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(details(res)).toEqual(
        expect.arrayContaining([
          { field: 'primaryTenant.hometown', code: 'REQUIRED', message: 'Quê quán không được để trống' },
          { field: 'primaryTenant.idNumber', code: 'REQUIRED', message: 'Số CCCD không được để trống' },
        ]),
      );
      expect(details(res)).toHaveLength(2);
      expect(await counts()).toEqual(before);
    });

    it.each([
      ['fullName', 'Họ tên không được để trống'],
      ['dateOfBirth', 'Ngày sinh không được để trống'],
      ['hometown', 'Quê quán không được để trống'],
      ['idNumber', 'Số CCCD không được để trống'],
    ])('TC-07-05: thiếu %s của người đứng tên thì báo đúng trường đó', async (field, message) => {
      const tenant: Record<string, unknown> = { ...contractBody().primaryTenant };
      delete tenant[field];
      const res = await createContract(contractBody({ primaryTenant: tenant })).expect(400);
      expect(details(res)).toEqual([{ field: `primaryTenant.${field}`, code: 'REQUIRED', message }]);
    });

    it('AC-07-04: thiếu cả người đứng tên hoặc tên đăng nhập thì báo đúng trường thiếu', async () => {
      const before = await counts();
      const { primaryTenant: _p, ...noTenant } = contractBody();
      const res1 = await createContract(noTenant).expect(400);
      expect(details(res1)).toEqual([
        expect.objectContaining({ field: 'primaryTenant', code: 'REQUIRED', message: 'Thiếu thông tin người đứng tên' }),
      ]);

      const res2 = await createContract(contractBody({ tenantUsername: '   ' })).expect(400);
      expect(details(res2)).toEqual([
        { field: 'tenantUsername', code: 'REQUIRED', message: 'Tên đăng nhập không được để trống' },
      ]);
      expect(await counts()).toEqual(before);
    });

    it('TC-07-10: thiếu chỉ số điện bàn giao thì báo rõ, không tạo hợp đồng, người ở, tài khoản', async () => {
      const before = await counts();
      const res = await createContract(contractBody({ initialReadings: [{ meterType: 'WATER', reading: 30 }] })).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(details(res)).toEqual([
        { field: 'initialReadings', code: 'REQUIRED', message: 'Thiếu chỉ số bàn giao điện', meterType: 'ELECTRICITY' },
      ]);

      // Không gửi chỉ số nào: báo thiếu cả điện và nước
      const { initialReadings: _r, ...noReadings } = contractBody();
      const res2 = await createContract(noReadings).expect(400);
      expect(details(res2).map((d) => d.message).sort()).toEqual([
        'Thiếu chỉ số bàn giao nước',
        'Thiếu chỉ số bàn giao điện',
      ]);
      expect(await counts()).toEqual(before);
      expect(await select(`select 1 from public.users where username = 'nguoithue_p102_moi'`)).toHaveLength(0);
    });

    it.each([
      ['giá thuê bằng 0', { monthlyRent: 0 }, 'monthlyRent', 'Giá thuê phải lớn hơn 0'],
      ['tiền cọc âm', { deposit: -1 }, 'deposit', 'Tiền cọc không được âm'],
      ['ngày ký sau hôm nay', { signedOn: '2026-11-21' }, 'signedOn', 'Ngày ký không được sau hôm nay'],
      ['chỉ số bàn giao âm', { initialReadings: readings(-1, 30) }, 'initialReadings[0].reading', 'Chỉ số không được âm'],
      [
        'CCCD không đủ 12 chữ số',
        { primaryTenant: { ...contractBody().primaryTenant, idNumber: '03809900112' } },
        'primaryTenant.idNumber',
        'Số CCCD gồm đúng 12 chữ số',
      ],
      [
        'tên đăng nhập có dấu cách',
        { tenantUsername: 'nguoi thue' },
        'tenantUsername',
        'Tên đăng nhập gồm 3 đến 50 ký tự: chữ không dấu, số, dấu chấm, gạch dưới',
      ],
    ])('I-04, BR-14: %s bị từ chối', async (_name, over, field, message) => {
      const before = await counts();
      const res = await createContract(contractBody(over)).expect(400);
      expect(details(res)).toEqual([expect.objectContaining({ field, message })]);
      expect(await counts()).toEqual(before);
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-01: nhập hợp đồng hiệu lực ngay và cấp tài khoản', () => {
    let contractId: string;
    let tenantUserId: string;
    let temporaryPassword: string;

    it('TC-07-01: lưu hợp đồng, người đứng tên, tài khoản NT; trả mật khẩu tạm một lần', async () => {
      expect((await roomOf(IDS.room102)).status).toBe('VACANT');

      const res = await createContract(contractBody()).expect(201);
      const { contract, tenantAccount, rentCycleInvoice } = res.body.data;
      contractId = contract.id;
      tenantUserId = tenantAccount.userId;
      temporaryPassword = tenantAccount.temporaryPassword;

      expect(contract).toMatchObject({
        roomId: IDS.room102,
        roomCode: 'P102',
        contractNumber: 'HDG-P102-2026',
        signedOn: '2026-11-18',
        startDate: '2026-11-20',
        endDate: '2027-11-19',
        monthlyRent: 3000000,
        deposit: 3000000,
        rentCycleMonths: 1,
        initialReadings: readings(500, 30),
        status: 'ACTIVE',
        endedOn: null,
        primaryTenant: { fullName: 'Trần Thị B' },
        tenantUserId,
      });
      expect(contract.occupants).toEqual([
        expect.objectContaining({
          fullName: 'Trần Thị B',
          isPrimary: true,
          relationshipToPrimary: null,
          phone: '0987654321',
          moveInDate: '2026-11-20',
          moveOutDate: null,
          roomCode: 'P102',
          contractId,
        }),
      ]);
      expect(tenantAccount.username).toBe('nguoithue_p102_moi');
      expect(temporaryPassword).toMatch(/^[A-Za-z2-9]{12}$/);
      expect(rentCycleInvoice).toBeNull();
    });

    it('TC-07-01: tài khoản mới có vai trò NT, đang hoạt động, buộc đổi mật khẩu', async () => {
      const [user] = await select<{
        username: string;
        full_name: string;
        phone: string;
        status: string;
        must_change_password: boolean;
        password_hash: string;
      }>(`select username, full_name, phone, status, must_change_password, password_hash from public.users where id = $1`, [
        tenantUserId,
      ]);
      expect(user).toMatchObject({
        username: 'nguoithue_p102_moi',
        full_name: 'Trần Thị B',
        phone: '0987654321',
        status: 'ACTIVE',
        must_change_password: true,
      });
      // Chỉ lưu bản băm, mật khẩu tạm khớp với bản băm
      expect(user.password_hash).not.toContain(temporaryPassword);
      await expect(comparePassword(temporaryPassword, user.password_hash)).resolves.toBe(true);

      expect(await select(`select role, assigned_by from public.user_roles where user_id = $1`, [tenantUserId])).toEqual([
        { role: 'TENANT', assigned_by: IDS.manager },
      ]);
    });

    it('TC-07-01: người đứng tên vào E05 (gắn với tài khoản) và E07 (là người đứng tên, vào ở từ ngày bắt đầu)', async () => {
      const [occupant] = await select<{ id: string }>(
        `select o.id, o.full_name, o.date_of_birth, o.hometown, o.id_number, o.user_id, c.primary_occupant_id,
                c.tenant_user_id, c.created_by
           from public.occupants o join public.contracts c on c.primary_occupant_id = o.id
          where c.id = $1`,
        [contractId],
      );
      expect(occupant).toMatchObject({
        full_name: 'Trần Thị B',
        date_of_birth: '1999-04-12',
        hometown: 'Hà Nam',
        id_number: '038099001122',
        user_id: tenantUserId,
        tenant_user_id: tenantUserId,
        created_by: IDS.manager,
      });
      expect(
        await select(
          `select occupant_id, is_primary, relationship_to_primary, move_in_date, move_out_date
             from public.contract_occupants where contract_id = $1`,
          [contractId],
        ),
      ).toEqual([
        {
          occupant_id: occupant.id,
          is_primary: true,
          relationship_to_primary: null,
          move_in_date: '2026-11-20',
          move_out_date: null,
        },
      ]);
    });

    it('TC-07-01: phòng P102 chuyển sang OCCUPIED ngay, có 1 người ở', async () => {
      expect(await roomOf(IDS.room102)).toMatchObject({
        status: 'OCCUPIED',
        activeContract: { id: contractId, primaryTenantName: 'Trần Thị B', startDate: '2026-11-20' },
        upcomingContract: null,
        occupantCount: 1,
      });
    });

    it('TC-07-01: ghi nhật ký E20, không ghi mật khẩu tạm', async () => {
      const logs = await auditsOf(contractId);
      expect(logs).toEqual([
        expect.objectContaining({
          action: 'CONTRACT_CREATED',
          actor_username: 'quanly01',
          summary: 'Nhập hợp đồng phòng P102: 20/11/2026 đến 19/11/2027',
          after_data: expect.objectContaining({
            roomCode: 'P102',
            startDate: '2026-11-20',
            endDate: '2027-11-19',
            monthlyRent: 3000000,
            deposit: 3000000,
            tenantUsername: 'nguoithue_p102_moi',
            occupantCount: 1,
          }),
        }),
      ]);
      expect(JSON.stringify(logs)).not.toContain(temporaryPassword);
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-02: thời gian hợp đồng của một phòng không giao nhau', () => {
    const overlapBody = (over: Record<string, unknown> = {}) =>
      contractBody({
        contractNumber: null,
        roomId: IDS.room101,
        startDate: '2026-11-15',
        endDate: '2027-05-15',
        primaryTenant: person('Đỗ Văn D', '001099000011'),
        tenantUsername: 'nguoithue_p101_moi',
        ...over,
      });

    it('TC-07-02: hợp đồng mới của P101 bắt đầu 15/11 giao với HDG-P101-2026 thì bị từ chối', async () => {
      const before = await counts();
      const res = await createContract(overlapBody()).expect(409);
      expect(res.body.error).toMatchObject({
        code: 'CONTRACT_PERIOD_OVERLAP',
        message: 'Thời gian hợp đồng trùng với hợp đồng khác của phòng',
      });

      // Biên: bắt đầu đúng ngày kết thúc 30/11 của hợp đồng cũ vẫn là giao nhau
      await createContract(overlapBody({ startDate: '2026-11-30' })).expect(409);

      expect(await counts()).toEqual(before);
      expect(await select(`select 1 from public.users where username = 'nguoithue_p101_moi'`)).toHaveLength(0);
      expect(await select(`select 1 from public.contracts where room_id = $1`, [IDS.room101])).toHaveLength(1);
    });

    it('TC-07-03: hợp đồng kế tiếp bắt đầu 01/12/2026 (sau ngày kết thúc 30/11) thì lưu được', async () => {
      const res = await createContract(
        overlapBody({ startDate: '2026-12-01', endDate: '2027-11-30', monthlyRent: 3100000, deposit: 3100000 }),
      ).expect(201);
      expect(res.body.data.contract).toMatchObject({ roomCode: 'P101', startDate: '2026-12-01', status: 'UPCOMING' });

      // Phòng vẫn do hợp đồng cũ đang thuê; hợp đồng mới là hợp đồng sắp tới
      expect(await roomOf(IDS.room101)).toMatchObject({
        status: 'OCCUPIED',
        activeContract: { id: IDS.contract101 },
        upcomingContract: { id: res.body.data.contract.id, startDate: '2026-12-01' },
      });
    });

    it('AC-07-02: hai quản lý cùng nhập cho một phòng trống thì chỉ một hợp đồng được lưu', async () => {
      const body = (name: string, idNumber: string, username: string) =>
        contractBody({
          contractNumber: null,
          roomId: IDS.room201,
          primaryTenant: person(name, idNumber),
          tenantUsername: username,
        });
      const responses = await Promise.all([
        createContract(body('Vũ Văn E', '001099000021', 'nguoithue_p201_a')),
        createContract(body('Hồ Thị G', '001099000022', 'nguoithue_p201_b')),
      ]);

      expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
      const loser = responses.find((r) => r.status === 409);
      expect(loser?.body.error.code).toBe('CONTRACT_PERIOD_OVERLAP');
      expect(await select(`select 1 from public.contracts where room_id = $1`, [IDS.room201])).toHaveLength(1);
      // Tài khoản của bên thua không bị tạo dở
      expect(
        await select(`select 1 from public.users where username in ('nguoithue_p201_a', 'nguoithue_p201_b')`),
      ).toHaveLength(1);
    });

    it('Phòng đang bảo trì không nhận hợp đồng mới', async () => {
      const before = await counts();
      const res = await createContract(
        contractBody({
          contractNumber: null,
          roomId: IDS.room108,
          primaryTenant: person('Mai Văn H', '001099000031'),
          tenantUsername: 'nguoithue_p108',
        }),
      ).expect(409);
      expect(res.body.error).toMatchObject({ code: 'ROOM_UNDER_MAINTENANCE', message: 'Phòng đang bảo trì' });
      expect(await counts()).toEqual(before);
    });

    it('Phòng không tồn tại thì báo không tìm thấy', async () => {
      const res = await createContract(
        contractBody({ contractNumber: null, roomId: UNKNOWN_ID, tenantUsername: 'nguoithue_khong_co' }),
      ).expect(404);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });

    it('I-11: CCCD trùng người đang ở phòng khác thì không lưu, tài khoản vừa tạo trong giao dịch cũng không còn', async () => {
      const before = await counts();
      const res = await createContract(
        contractBody({
          contractNumber: null,
          roomId: IDS.room103,
          startDate: '2026-12-01',
          endDate: '2027-11-30',
          primaryTenant: person('Nguyễn Văn A', '001098000001'),
          tenantUsername: 'nguoithue_trung_cccd',
        }),
      ).expect(409);
      expect(res.body.error.code).toBe('ID_NUMBER_TAKEN');
      expect(await counts()).toEqual(before);
      expect(await select(`select 1 from public.users where username = 'nguoithue_trung_cccd'`)).toHaveLength(0);
    });

    it('Số hợp đồng giấy trùng thì bị từ chối', async () => {
      const before = await counts();
      const res = await createContract(
        contractBody({
          contractNumber: 'HDG-P104-2026',
          roomId: IDS.room103,
          startDate: '2026-12-01',
          endDate: '2027-11-30',
          primaryTenant: person('Lý Văn K', '001099000041'),
          tenantUsername: 'nguoithue_trung_so_hd',
        }),
      ).expect(409);
      expect(res.body.error).toMatchObject({ code: 'CONTRACT_NUMBER_TAKEN', message: 'Số hợp đồng đã tồn tại' });
      expect(await counts()).toEqual(before);
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-09: người thuê cũ quay lại, tên đăng nhập gợi ý', () => {
    const suggest = (phone: string) => http().get(`/api/v1/contracts/tenant-username?phone=${phone}`).set(manager);
    const returningBody = (username: string) =>
      contractBody({
        contractNumber: 'HDG-P103-2026',
        roomId: IDS.room103,
        startDate: '2026-12-01',
        endDate: '2027-11-30',
        primaryTenant: person('Phạm Văn Cũ', '040090000007', '0912345678'),
        tenantUsername: username,
      });
    const KEY = '07000000-0000-4000-8000-00000000ab01';
    let created: { contract: { id: string }; tenantAccount: { userId: string; username: string } };

    it('TC-07-11: SĐT chưa dùng thì gợi ý chính SĐT; SĐT đã có tài khoản thì gợi ý thêm hậu tố .2', async () => {
      expect((await suggest('0987000111').expect(200)).body.data).toEqual({ username: '0987000111' });
      expect((await suggest('0912345678').expect(200)).body.data).toEqual({ username: '0912345678.2' });

      const bad = await suggest('12345').expect(400);
      expect(details(bad)).toEqual([expect.objectContaining({ field: 'phone', code: 'INVALID_FORMAT' })]);
    });

    it('TC-07-11: vẫn nhập tên đăng nhập 0912345678 đã tồn tại thì không lưu', async () => {
      const before = await counts();
      const res = await createContract(returningBody('0912345678')).expect(409);
      expect(res.body.error).toMatchObject({ code: 'USERNAME_TAKEN', message: 'Tên đăng nhập đã tồn tại' });
      expect(await counts()).toEqual(before);
      expect(await select(`select 1 from public.contracts where room_id = $1`, [IDS.room103])).toHaveLength(0);
    });

    it('TC-07-11: lưu với 0912345678.2 thì tạo tài khoản và hồ sơ người ở mới, tài khoản cũ giữ nguyên', async () => {
      const res = await createContract(returningBody('0912345678.2')).set('Idempotency-Key', KEY).expect(201);
      created = res.body.data;
      expect(created.tenantAccount.username).toBe('0912345678.2');
      expect(created.tenantAccount.userId).not.toBe(IDS.oldTenant);

      // Cùng CCCD với hồ sơ cũ nhưng thời gian ở không giao nhau (I-11): hai hồ sơ người ở riêng
      const occupants = await select<{ id: string; user_id: string }>(
        `select id, user_id from public.occupants where id_number = '040090000007' order by created_at, id`,
      );
      expect(occupants).toHaveLength(2);
      expect(occupants.map((o) => o.user_id).sort()).toEqual([IDS.oldTenant, created.tenantAccount.userId].sort());

      expect(await select(`select username, status from public.users where id = $1`, [IDS.oldTenant])).toEqual([
        { username: '0912345678', status: 'LOCKED' },
      ]);
      expect((await suggest('0912345678').expect(200)).body.data).toEqual({ username: '0912345678.3' });
    });

    it('Gửi lặp cùng mã chống gửi lặp thì trả lại kết quả lần đầu, không tạo thêm, không trả lại mật khẩu tạm', async () => {
      const before = await counts();
      const replay = await createContract(returningBody('0912345678.2')).set('Idempotency-Key', KEY).expect(201);
      expect(replay.body.data.contract.id).toBe(created.contract.id);
      expect(replay.body.data.tenantAccount).toEqual({
        userId: created.tenantAccount.userId,
        username: '0912345678.2',
        temporaryPassword: null,
      });
      expect(await counts()).toEqual(before);

      // Cùng mã nhưng nội dung khác thì bị từ chối
      const reused = await createContract(returningBody('0912345678.3')).set('Idempotency-Key', KEY).expect(409);
      expect(reused.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
      expect(await counts()).toEqual(before);
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-05: hợp đồng có ngày bắt đầu trong tương lai', () => {
    let contractId: string;

    it('TC-07-06: lưu ở trạng thái chưa tới ngày hiệu lực, phòng P105 vẫn trống', async () => {
      const res = await createContract(
        contractBody({
          contractNumber: 'HDG-P105-2026',
          roomId: IDS.room105,
          startDate: '2026-12-01',
          endDate: '2027-11-30',
          primaryTenant: person('Đặng Thị L', '001099000051'),
          tenantUsername: 'nguoithue_p105',
        }),
      ).expect(201);
      contractId = res.body.data.contract.id;
      expect(res.body.data.contract.status).toBe('UPCOMING');

      expect(await roomOf(IDS.room105)).toMatchObject({
        status: 'VACANT',
        activeContract: null,
        upcomingContract: { id: contractId, startDate: '2026-12-01' },
        occupantCount: 0,
      });
    });

    it('TC-07-06: hết ngày 30/11 phòng vẫn trống, từ 01/12/2026 phòng chuyển OCCUPIED', async () => {
      jest.setSystemTime(new Date('2026-11-30T16:59:00Z')); // 23:59 ngày 30/11 giờ Việt Nam
      expect((await roomOf(IDS.room105)).status).toBe('VACANT');
      expect((await contractOf(contractId)).status).toBe('UPCOMING');

      jest.setSystemTime(at('2026-12-01'));
      expect(await roomOf(IDS.room105)).toMatchObject({
        status: 'OCCUPIED',
        activeContract: { id: contractId },
        upcomingContract: null,
        occupantCount: 1,
      });
      expect((await contractOf(contractId)).status).toBe('ACTIVE');
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-06: nhập bù hợp đồng đã ký và bắt đầu trong quá khứ', () => {
    let contractId: string;

    it('TC-07-07: ngày 10/11 nhập hợp đồng bắt đầu 05/11, phòng P106 chuyển OCCUPIED ngay', async () => {
      jest.setSystemTime(at('2026-11-10'));
      const res = await createContract(
        contractBody({
          contractNumber: 'HDG-P106-2026',
          signedOn: '2026-11-04',
          roomId: IDS.room106,
          startDate: '2026-11-05',
          endDate: '2027-11-04',
          initialReadings: readings(300, 5),
          primaryTenant: person('Bùi Văn M', '001099000061'),
          tenantUsername: 'nguoithue_p106',
        }),
      ).expect(201);
      contractId = res.body.data.contract.id;
      expect(res.body.data.contract.status).toBe('ACTIVE');
      expect(await roomOf(IDS.room106)).toMatchObject({
        status: 'OCCUPIED',
        activeContract: { id: contractId, startDate: '2026-11-05' },
        occupantCount: 1,
      });
    });

    it('TC-07-07: kỳ 11 đã phát hành cho phòng khác thì vẫn lập được hóa đơn kỳ 11 cho P106', async () => {
      jest.setSystemTime(at('2026-11-25'));
      await db.exec(`
        insert into public.billing_periods (id, period, billing_date, due_date, created_by) values
          ('${IDS.period11}', '2026-11', '2026-11-25', '2026-12-05', '${IDS.accountant}');
        insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by) values
          ('${IDS.room101}', 'ELECTRICITY', '2026-11', 1200, 1300, '${IDS.manager}'),
          ('${IDS.room101}', 'WATER', '2026-11', 40, 45, '${IDS.manager}');
      `);
      const issue = (roomIds: string[]) =>
        http().post(`/api/v1/billing-periods/${IDS.period11}/issue`).set(manager).send({ roomIds }).expect(200);

      await issue([IDS.room101]);
      expect(await select(`select code from public.invoices where period_id = $1`, [IDS.period11])).toEqual([
        { code: 'HD-202611-P101' },
      ]);

      // Chỉ số tháng 11 của P106 ghi sau khi kỳ đã phát hành cho P101
      await db.exec(`
        insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by) values
          ('${IDS.room106}', 'ELECTRICITY', '2026-11', 300, 350, '${IDS.manager}'),
          ('${IDS.room106}', 'WATER', '2026-11', 5, 8, '${IDS.manager}');
      `);
      await issue([IDS.room106]);

      const [invoice] = await select<{ id: string }>(
        `select id, code, contract_id from public.invoices where period_id = $1 and room_id = $2`,
        [IDS.period11, IDS.room106],
      );
      expect(invoice).toMatchObject({ code: 'HD-202611-P106', contract_id: contractId });
      // Tiền phòng tính từ ngày bắt đầu 05/11: 26/30 ngày
      expect(
        await select(
          `select amount, days_charged, days_in_period from public.invoice_lines
            where invoice_id = $1 and calculation_method = 'CONTRACT_RENT'`,
          [invoice.id],
        ),
      ).toEqual([{ amount: 2600000, days_charged: 26, days_in_period: 30 }]);
    });
  });

  // ---------------------------------------------------------------------------
  describe('AC-07-07: sửa hợp đồng nhập sai trước và sau khi có hóa đơn', () => {
    it('TC-07-08: HDG-P104-2026 chưa có hóa đơn thì sửa được ngày bắt đầu, giá thuê, chỉ số bàn giao', async () => {
      const res = await updateContract(IDS.contract104, {
        startDate: '2026-11-16',
        monthlyRent: 3300000,
        initialReadings: [{ meterType: 'ELECTRICITY', reading: 105 }],
      }).expect(200);
      // Chỉ số nước không gửi thì giữ nguyên
      expect(res.body.data).toMatchObject({
        startDate: '2026-11-16',
        endDate: '2027-05-15',
        monthlyRent: 3300000,
        initialReadings: readings(105, 10),
      });
      expect(await contractRow(IDS.contract104)).toMatchObject({
        start_date: '2026-11-16',
        monthly_rent: 3300000,
        initial_electricity_reading: 105,
        initial_water_reading: 10,
      });
      // Người đứng tên vào ở từ ngày bắt đầu mới
      expect(
        await select(`select move_in_date from public.contract_occupants where contract_id = $1`, [IDS.contract104]),
      ).toEqual([{ move_in_date: '2026-11-16' }]);
    });

    it('TC-07-08: lần sửa được ghi nhật ký E20 kèm giá trị trước và sau', async () => {
      expect(await auditsOf(IDS.contract104)).toEqual([
        {
          action: 'CONTRACT_UPDATED',
          actor_username: 'quanly01',
          summary: 'Sửa thông tin hợp đồng nhập sai (startDate, monthlyRent, initialElectricityReading)',
          before_data: { startDate: '2026-11-15', monthlyRent: 3200000, initialElectricityReading: 100 },
          after_data: { startDate: '2026-11-16', monthlyRent: 3300000, initialElectricityReading: 105 },
        },
      ]);
    });

    it.each([
      ['ngày bắt đầu', { startDate: '2026-09-02' }],
      ['giá thuê', { monthlyRent: 3300000 }],
      ['chỉ số bàn giao', { initialReadings: [{ meterType: 'WATER', reading: 21 }] }],
      ['chu kỳ thu tiền phòng', { rentCycleMonths: 3 }],
    ])('TC-07-08: HDG-P101-2026 đã có hóa đơn thì chặn sửa %s', async (_name, body) => {
      const before = await contractRow(IDS.contract101);
      const audits = (await auditsOf(IDS.contract101)).length;
      const res = await updateContract(IDS.contract101, body).expect(409);
      expect(res.body.error.code).toBe('CONTRACT_HAS_INVOICE');
      expect(res.body.error.message).toMatch(/^Hợp đồng đã có hóa đơn, không đổi được ngày bắt đầu/);
      expect(res.body.error.message).toContain('giá thuê');
      expect(res.body.error.message).toContain('chỉ số bàn giao');
      expect(await contractRow(IDS.contract101)).toEqual(before);
      expect(await auditsOf(IDS.contract101)).toHaveLength(audits);
    });

    it('TC-07-08: HDG-P101-2026 đã có hóa đơn vẫn sửa được số hợp đồng và ghi chú', async () => {
      const res = await updateContract(IDS.contract101, {
        contractNumber: 'HDG-P101-2026-A',
        note: 'Sửa số hợp đồng nhập nhầm',
        monthlyRent: 3000000, // Gửi lại đúng giá cũ không tính là đổi
      }).expect(200);
      expect(res.body.data).toMatchObject({ contractNumber: 'HDG-P101-2026-A', note: 'Sửa số hợp đồng nhập nhầm' });
      expect(await auditsOf(IDS.contract101)).toEqual([
        expect.objectContaining({ action: 'CONTRACT_UPDATED', actor_username: 'quanly01' }),
      ]);
    });

    it('I-03: sửa ngày kết thúc chồng lên hợp đồng kế tiếp của phòng thì bị từ chối', async () => {
      const res = await updateContract(IDS.contract101, { endDate: '2026-12-15' }).expect(409);
      expect(res.body.error.code).toBe('CONTRACT_PERIOD_OVERLAP');
      expect((await contractRow(IDS.contract101)).end_date).toBe('2026-11-30');
    });

    it('I-04: sửa để ngày kết thúc không sau ngày bắt đầu thì báo đúng trường vừa sửa', async () => {
      const byEnd = await updateContract(IDS.contract104, { endDate: '2026-11-16' }).expect(400);
      expect(details(byEnd)).toEqual([
        { field: 'endDate', code: 'END_BEFORE_START', message: 'Ngày kết thúc phải sau ngày bắt đầu' },
      ]);
      const byStart = await updateContract(IDS.contract104, { startDate: '2027-06-01' }).expect(400);
      expect(details(byStart)).toEqual([expect.objectContaining({ field: 'startDate', code: 'END_BEFORE_START' })]);
      expect(await contractRow(IDS.contract104)).toMatchObject({ start_date: '2026-11-16', end_date: '2027-05-15' });
    });

    it('Q-53: không sửa phòng của hợp đồng (chuyển phòng là kết thúc hợp đồng cũ, tạo hợp đồng mới)', async () => {
      const res = await updateContract(IDS.contract104, { roomId: IDS.room102 }).expect(400);
      expect(details(res)).toEqual([
        { field: 'roomId', code: 'INVALID_FORMAT', message: 'Trường này không được phép gửi' },
      ]);
    });

    it('Hợp đồng đã kết thúc hoặc không tồn tại thì không sửa được', async () => {
      const ended = await updateContract(IDS.contract107, { note: 'Thử sửa' }).expect(409);
      expect(ended.body.error).toMatchObject({ code: 'CONTRACT_ALREADY_ENDED', message: 'Hợp đồng đã kết thúc' });
      const missing = await updateContract(UNKNOWN_ID, { note: 'Thử sửa' }).expect(404);
      expect(missing.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });
  });

  describe('Truy vấn trong một giao dịch chạy lần lượt', () => {
    // pg 8 tự xếp hàng truy vấn gửi chồng trên một kết nối và chỉ cảnh báo; pg 9 sẽ báo lỗi
    it('sửa hợp đồng rồi trả chi tiết trong giao dịch không gửi truy vấn khi kết nối còn truy vấn chưa xong', async () => {
      type Query = (this: Client, ...args: unknown[]) => unknown;
      const original = Object.getOwnPropertyDescriptor(Client.prototype, 'query')?.value as Query;
      const running = new WeakMap<Client, number>();
      let overlaps = 0;
      const watched: Query = function (this: Client, ...args: unknown[]) {
        const count = running.get(this) ?? 0;
        if (count > 0) overlaps++;
        running.set(this, count + 1);
        const settle = () => running.set(this, (running.get(this) ?? 1) - 1);
        const result = original.apply(this, args);
        if (typeof (result as PromiseLike<unknown> | undefined)?.then === 'function') {
          (result as PromiseLike<unknown>).then(settle, settle);
        } else {
          settle();
        }
        return result;
      };
      Object.defineProperty(Client.prototype, 'query', { value: watched, configurable: true, writable: true });
      try {
        const res = await updateContract(IDS.contract101, { note: 'Kiểm tra truy vấn chạy lần lượt' }).expect(200);
        expect(res.body.data.occupants.length).toBeGreaterThan(0);
      } finally {
        Object.defineProperty(Client.prototype, 'query', { value: original, configurable: true, writable: true });
      }
      expect(overlaps).toBe(0);
    });
  });
});
