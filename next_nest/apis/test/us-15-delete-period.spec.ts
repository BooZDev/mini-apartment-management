import 'src/config/pg-types';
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
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import type { CurrentUser } from 'src/auth/types/current-user';
import { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import { BillingPeriodsController } from 'src/billing/billing-periods.controller';
import { BillingPeriodsService } from 'src/billing/billing-periods.service';
import { RentCycleService } from 'src/billing/rent-cycle.service';
import { mapPgError } from 'src/common/database/pg-error.util';
import { AppException } from 'src/common/exceptions/app.exception';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { requestIdMiddleware } from 'src/common/middleware/request-id.middleware';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { IdempotencyService } from 'src/idempotency/idempotency.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { UserStatus } from 'src/users/enums/user-status.enum';

// Đăng nhập giả: người thao tác lấy từ header, không qua JWT (giống US-04, US-05)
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

// Chẩn đoán: bộ lọc thật chỉ trả 500 chung chung. In lỗi bất ngờ (không phải lỗi nghiệp vụ đã map) ra console
class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[us-15 xóa kỳ] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

const IDS = {
  accountant: '00000000-0000-4000-8000-000000000003',
  manager: '00000000-0000-4000-8000-000000000002',
  owner: '00000000-0000-4000-8000-000000000004',
  tenant101: '00000000-0000-4000-8000-000000000006',
  room101: '00000000-0000-4000-8000-000000000011',
  occ101: '00000000-0000-4000-8000-000000000021',
  contract101: '00000000-0000-4000-8000-000000000031',
  missing: '00000000-0000-4000-8000-0000000000ff',
};

const IN_USE_ERROR = {
  code: 'PERIOD_IN_USE',
  message: 'Kỳ đã có chỉ số công tơ hoặc khoản phát sinh nên không xóa được',
};

describe('US-15: xóa kỳ thu chưa dùng (BIL-09), chạy câu SQL thật (PGlite)', () => {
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

    // Một phòng đang thuê từ 01/09/2026, chỉ có khoản Tiền phòng (tạo sẵn ở migration) nên phát hành không cần chỉ số
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.accountant}', 'ketoan01', 'fixture', 'Kế toán thử', 'ACTIVE', false),
        ('${IDS.manager}', 'quanly01', 'fixture', 'Quản lý thử', 'ACTIVE', false),
        ('${IDS.owner}', 'chunha01', 'fixture', 'Chủ nhà thử', 'ACTIVE', false),
        ('${IDS.tenant101}', 'nguoithue_p101', 'fixture', 'Nguyễn Văn An', 'ACTIVE', false);

      insert into public.user_roles (user_id, role)
      values
        ('${IDS.accountant}', 'ACCOUNTANT'),
        ('${IDS.manager}', 'MANAGER'),
        ('${IDS.owner}', 'OWNER'),
        ('${IDS.tenant101}', 'TENANT');

      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room101}', 'P101', 1, 25, 3000000, false);

      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${IDS.occ101}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001');

      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant101}',
              '2026-08-25', '2026-09-01', '2027-08-31', 3000000, 3000000, '${IDS.manager}');

      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('${IDS.contract101}', '${IDS.occ101}', true, '2026-09-01');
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
        AuditLogsModule,
      ],
      controllers: [BillingPeriodsController],
      providers: [
        BillingPeriodsService,
        BillingCalculatorService,
        RentCycleService,
        NotificationsService,
        IdempotencyService,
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
  });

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
  const accountant = as(IDS.accountant, 'ketoan01', Role.ACCOUNTANT);
  const manager = as(IDS.manager, 'quanly01', Role.MANAGER);
  const owner = as(IDS.owner, 'chunha01', Role.OWNER);

  const schedule = async (period: string, body: Record<string, string> = {}) =>
    (await http().post('/api/v1/billing-periods').set(accountant).send({ period, ...body }).expect(201)).body.data
      .id as string;
  const deletePeriod = (periodId: string, actor?: Record<string, string>) => {
    const req = http().delete(`/api/v1/billing-periods/${periodId}`);
    return actor ? req.set(actor) : req;
  };

  const periodRow = async (periodId: string) =>
    (await db.query(`select period, billing_date, due_date from public.billing_periods where id = $1`, [periodId]))
      .rows[0];
  const countOf = async (sql: string, params: unknown[] = []) =>
    Number((await db.query<{ n: string }>(sql, params)).rows[0].n);
  const deleteLogs = (periodId: string) =>
    db.query<{
      actor_id: string;
      actor_username: string;
      entity_type: string;
      before_data: unknown;
      summary: string;
    }>(
      `select actor_id, actor_username, entity_type, before_data, summary
         from public.audit_logs where action = 'BILLING_PERIOD_DELETED' and entity_id = $1`,
      [periodId],
    );

  // Bị từ chối: kỳ còn nguyên, không ghi nhật ký xóa kỳ
  const expectKept = async (periodId: string, before: unknown) => {
    expect(await periodRow(periodId)).toEqual(before);
    expect((await deleteLogs(periodId)).rows).toHaveLength(0);
  };

  // ---------------------------------------------------------------------------
  it('TC-15-40, TC-15-41: Kế toán xóa kỳ tạo nhầm, nhật ký ghi lịch thu của kỳ đã xóa, rồi lên lịch lại được tháng đó', async () => {
    const periodId = await schedule('2027-01', { billingDate: '2027-01-01', dueDate: '2027-01-11' });

    const res = await deletePeriod(periodId, accountant).expect(204);
    expect(res.body).toEqual({});

    expect(await periodRow(periodId)).toBeUndefined();
    const list = await http().get('/api/v1/billing-periods').set(accountant).expect(200);
    expect((list.body.data as { period: string }[]).map((p) => p.period)).not.toContain('2027-01');

    const logs = (await deleteLogs(periodId)).rows;
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      actor_id: IDS.accountant,
      actor_username: 'ketoan01',
      entity_type: 'BILLING_PERIOD',
      before_data: { period: '2027-01', billingDate: '2027-01-01', dueDate: '2027-01-11' },
    });
    expect(logs[0].summary).toContain('2027-01');

    // Tháng đã xóa lên lịch lại được, không còn PERIOD_ALREADY_EXISTS
    const again = await schedule('2027-01');
    expect(again).not.toBe(periodId);
  });

  it('TC-15-42: kỳ đã phát hành hóa đơn không xóa được (409 PERIOD_ALREADY_ISSUED), hóa đơn giữ nguyên', async () => {
    const periodId = await schedule('2026-11', { billingDate: '2026-11-25', dueDate: '2026-12-05' });
    const issued = await http()
      .post(`/api/v1/billing-periods/${periodId}/issue`)
      .set(manager)
      .send({})
      .expect(200);
    expect(issued.body.data.issued).toHaveLength(1);
    const before = await periodRow(periodId);

    const res = await deletePeriod(periodId, accountant).expect(409);
    expect(res.body.error).toMatchObject({
      code: 'PERIOD_ALREADY_ISSUED',
      message: 'Đã có hóa đơn phát hành trong kỳ này',
    });

    await expectKept(periodId, before);
    expect(await countOf(`select count(*) as n from public.invoices where period_id = $1`, [periodId])).toBe(1);
  });

  it('TC-15-43: kỳ chưa phát hành nhưng đã ghi chỉ số công tơ thì không xóa được (409 PERIOD_IN_USE)', async () => {
    const periodId = await schedule('2026-12');
    await db.query(
      `insert into public.meter_readings (room_id, meter_type, period, previous_reading, current_reading, recorded_by)
       values ($1, 'ELECTRICITY', '2026-12', 1000, 1150, $2)`,
      [IDS.room101, IDS.manager],
    );
    const before = await periodRow(periodId);

    const res = await deletePeriod(periodId, accountant).expect(409);
    expect(res.body.error).toMatchObject(IN_USE_ERROR);

    await expectKept(periodId, before);
    expect(await countOf(`select count(*) as n from public.meter_readings where period = '2026-12'`)).toBe(1);
  });

  it('TC-15-44: kỳ có khoản phát sinh thì không xóa được; Quản lý xóa khoản phát sinh xong thì Kế toán xóa được kỳ', async () => {
    const periodId = await schedule('2027-02');
    const extra = await http()
      .post(`/api/v1/billing-periods/${periodId}/extra-charges`)
      .set(manager)
      .send({ roomId: IDS.room101, description: 'Sửa vòi nước', amount: 150000 })
      .expect(201);
    const before = await periodRow(periodId);

    const res = await deletePeriod(periodId, accountant).expect(409);
    expect(res.body.error).toMatchObject(IN_USE_ERROR);
    await expectKept(periodId, before);
    expect(await countOf(`select count(*) as n from public.extra_charges where period_id = $1`, [periodId])).toBe(1);

    await http()
      .delete(`/api/v1/billing-periods/${periodId}/extra-charges/${extra.body.data.id}`)
      .set(manager)
      .expect(204);
    await deletePeriod(periodId, accountant).expect(204);
    expect(await periodRow(periodId)).toBeUndefined();
  });

  it('TC-15-45: Quản lý, Chủ nhà bị chặn (403), chưa đăng nhập bị chặn (401); kỳ giữ nguyên', async () => {
    const periodId = await schedule('2027-03');
    const before = await periodRow(periodId);

    for (const actor of [manager, owner]) {
      const res = await deletePeriod(periodId, actor).expect(403);
      expect(res.body.error).toMatchObject({ code: 'FORBIDDEN' });
    }
    const anonymous = await deletePeriod(periodId).expect(401);
    expect(anonymous.body.error).toMatchObject({ code: 'UNAUTHENTICATED' });

    await expectKept(periodId, before);
  });

  it('TC-15-46: kỳ không tồn tại, kỳ vừa xóa nhận 404 PERIOD_NOT_FOUND; mã không phải UUID nhận 404 RESOURCE_NOT_FOUND', async () => {
    const missing = await deletePeriod(IDS.missing, accountant).expect(404);
    expect(missing.body.error).toMatchObject({ code: 'PERIOD_NOT_FOUND', message: 'Kỳ hóa đơn không tồn tại' });

    const periodId = await schedule('2027-04');
    await deletePeriod(periodId, accountant).expect(204);
    const twice = await deletePeriod(periodId, accountant).expect(404);
    expect(twice.body.error).toMatchObject({ code: 'PERIOD_NOT_FOUND' });
    expect((await deleteLogs(periodId)).rows).toHaveLength(1);

    const notUuid = await deletePeriod('abc', accountant).expect(404);
    expect(notUuid.body.error).toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });
});
