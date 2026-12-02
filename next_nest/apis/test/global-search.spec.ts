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
import type { CurrentUser } from 'src/auth/types/current-user';
import { AppException } from 'src/common/exceptions/app.exception';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { SearchModule } from 'src/search/search.module';
import { UserStatus } from 'src/users/enums/user-status.enum';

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

const IDS = {
  manager: '00000000-0000-4000-8000-000000000001',
  accountant: '00000000-0000-4000-8000-000000000002',
  owner: '00000000-0000-4000-8000-000000000003',
  tenant: '00000000-0000-4000-8000-000000000004',
  room101: '00000000-0000-4000-8000-000000000011',
  room102: '00000000-0000-4000-8000-000000000012',
  room202: '00000000-0000-4000-8000-000000000013',
  occ101: '00000000-0000-4000-8000-000000000021',
  occ202: '00000000-0000-4000-8000-000000000022',
  occAnon: '00000000-0000-4000-8000-000000000023',
  contract101: '00000000-0000-4000-8000-000000000031',
  contract202: '00000000-0000-4000-8000-000000000032',
  contract102Old: '00000000-0000-4000-8000-000000000033',
  periodOct: '00000000-0000-4000-8000-000000000041',
  invOct101: '00000000-0000-4000-8000-000000000051',
  invOct202: '00000000-0000-4000-8000-000000000052',
};

describe('US-27: GET /api/v1/search (PGlite integration)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  beforeAll(async () => {
    const port = 54342;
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

    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.manager}', 'quanly01', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Quản Lý Test', 'ACTIVE', false),
        ('${IDS.accountant}', 'ketoan01', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Kế Toán Test', 'ACTIVE', false),
        ('${IDS.owner}', 'chunha01', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Chủ Nhà Test', 'ACTIVE', false),
        ('${IDS.tenant}', 'nguoithue_p101', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Nguyễn Văn Đạt', 'ACTIVE', false);

      insert into public.user_roles (user_id, role)
      values
        ('${IDS.manager}', 'MANAGER'),
        ('${IDS.accountant}', 'ACCOUNTANT'),
        ('${IDS.owner}', 'OWNER'),
        ('${IDS.tenant}', 'TENANT');

      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values
        ('${IDS.room101}', 'P101', 1, 25, 3000000, false),
        ('${IDS.room102}', 'P102', 1, 22, 2800000, false),
        ('${IDS.room202}', 'P202', 2, 28, 3500000, false);

      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number, is_anonymized, anonymized_at)
      values
        ('${IDS.occ101}', 'Nguyễn Văn Đạt', '0901112233', '1998-01-01', 'Hà Nội', '001098000001', false, null),
        ('${IDS.occ202}', 'Trần Thị Ánh', '0904445566', '1999-02-02', 'Nam Định', '036099000002', false, null),
        ('${IDS.occAnon}', 'Lê Văn Ẩn', null, null, null, null, true, now());

      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, rent_cycle_months, created_by
      )
      values
        ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant}',
         '2026-09-01', '2026-09-01', '2027-08-31', null, 3000000, 3000000, 1, '${IDS.manager}'),
        ('${IDS.contract202}', 'HDG-P202-2026', '${IDS.room202}', '${IDS.occ202}', '${IDS.tenant}',
         '2026-09-01', '2026-09-01', '2027-08-31', null, 3500000, 3500000, 1, '${IDS.manager}'),
        ('${IDS.contract102Old}', 'HDG-P102-2025', '${IDS.room102}', '${IDS.occAnon}', '${IDS.tenant}',
         '2025-01-01', '2025-01-01', '2025-12-31', '2025-12-31', 2800000, 2800000, 1, '${IDS.manager}');

      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values
        ('${IDS.contract101}', '${IDS.occ101}', true, '2026-09-01'),
        ('${IDS.contract202}', '${IDS.occ202}', true, '2026-09-01'),
        ('${IDS.contract102Old}', '${IDS.occAnon}', true, '2025-01-01');

      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values ('${IDS.periodOct}', '2026-10', '2026-10-01', '2026-10-05', '${IDS.manager}');

      insert into public.invoices (
        id, code, invoice_type, period_id, room_id, contract_id, primary_tenant_name,
        billing_date, due_date, subtotal, rounding_amount, total_amount, amount_due, balance, status, issued_by
      )
      values
        ('${IDS.invOct101}', 'HD-202610-P101', 'MONTHLY', '${IDS.periodOct}', '${IDS.room101}', '${IDS.contract101}', 'Nguyễn Văn Đạt',
         '2026-10-01', '2026-10-05', 3800000, 0, 3800000, 3800000, 1800000, 'PARTIALLY_PAID', '${IDS.manager}'),
        ('${IDS.invOct202}', 'HD-202610-P202', 'MONTHLY', '${IDS.periodOct}', '${IDS.room202}', '${IDS.contract202}', 'Trần Thị Ánh',
         '2026-10-01', '2026-10-05', 4250000, 0, 4250000, 4250000, 0, 'PAID', '${IDS.manager}');
    `);

    socketServer = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 1 });
    await socketServer.start();

    const moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
          extra: { max: 1 },
        }),
        AuditLogsModule,
        IdempotencyModule,
        SearchModule,
      ],
      providers: [
        { provide: APP_GUARD, useClass: TestAuthGuard },
        { provide: APP_GUARD, useFactory: (reflector: Reflector) => new RoleGuard(reflector), inject: [Reflector] },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new TransformInterceptor());
    await app.init();
  }, 60000);

  afterAll(async () => {
    await app?.close();
    await socketServer?.stop();
    await db?.close();
  });

  const asRole = (userId: string, role: Role) => ({
    'x-test-user-id': userId,
    'x-test-roles': role,
  });

  it('TC-27-06: Chưa đăng nhập (401) và vai trò OWNER/TENANT (403) bị từ chối', async () => {
    await request(app.getHttpServer()).get('/api/v1/search').query({ q: 'P101' }).expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.owner, Role.OWNER))
      .query({ q: 'P101' })
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.tenant, Role.TENANT))
      .query({ q: 'P101' })
      .expect(403);
  });

  it('TC-27-01 & TC-27-02: Quản lý tìm tiếng Việt không dấu (kể cả chữ đ) và có dấu đều khớp người ở', async () => {
    const unaccentRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: 'nguyen van dat' })
      .expect(200);

    expect(unaccentRes.body.data.occupants).toHaveLength(1);
    expect(unaccentRes.body.data.occupants[0]).toMatchObject({
      fullName: 'Nguyễn Văn Đạt',
      roomCode: 'P101',
      phone: '0901112233',
    });

    const accentedRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: 'Trần Thị Ánh' })
      .expect(200);

    expect(accentedRes.body.data.occupants).toHaveLength(1);
    expect(accentedRes.body.data.occupants[0].fullName).toBe('Trần Thị Ánh');
    expect(accentedRes.body.data.occupants[0].roomCode).toBe('P202');
  });

  it('TC-27-03: Tìm theo mã phòng P101 trả về cả phòng và hóa đơn liên quan', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: 'p101' })
      .expect(200);

    expect(res.body.data.rooms).toHaveLength(1);
    expect(res.body.data.rooms[0]).toMatchObject({ code: 'P101', status: 'OCCUPIED' });

    expect(res.body.data.invoices).toHaveLength(1);
    expect(res.body.data.invoices[0]).toMatchObject({
      code: 'HD-202610-P101',
      roomCode: 'P101',
      status: 'OVERDUE',
    });
  });

  it('TC-27-04 & TC-27-05: Kế toán tìm được theo tên không dấu (ẩn phone) và không tìm được theo SĐT', async () => {
    const byName = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.accountant, Role.ACCOUNTANT))
      .query({ q: 'nguyen van dat' })
      .expect(200);

    expect(byName.body.data.occupants).toHaveLength(1);
    expect(byName.body.data.occupants[0].fullName).toBe('Nguyễn Văn Đạt');
    expect(byName.body.data.occupants[0].phone).toBeUndefined();

    const byPhoneAccountant = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.accountant, Role.ACCOUNTANT))
      .query({ q: '0901112233' })
      .expect(200);
    expect(byPhoneAccountant.body.data.occupants).toEqual([]);

    const byPhoneManager = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: '0901112233' })
      .expect(200);
    expect(byPhoneManager.body.data.occupants).toHaveLength(1);
    expect(byPhoneManager.body.data.occupants[0].phone).toBe('0901112233');
  });

  it('TC-27-07 & TC-27-08: Validation từ khóa < 2 ký tự (400) và lọc theo types', async () => {
    const invalidRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: ' a ' })
      .expect(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');

    const filteredRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: 'P101', types: 'rooms,invoices' })
      .expect(200);
    expect(filteredRes.body.data.rooms).toHaveLength(1);
    expect(filteredRes.body.data.invoices).toHaveLength(1);
    expect(filteredRes.body.data.occupants).toBeUndefined();
  });

  it('TC-27-09: Loại bỏ người ở đã ẩn danh (is_anonymized) và trả về mảng rỗng khi không khớp', async () => {
    const anonRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: 'le van an' })
      .expect(200);
    expect(anonRes.body.data.occupants).toEqual([]);

    const emptyRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .set(asRole(IDS.manager, Role.MANAGER))
      .query({ q: 'khongtontai999' })
      .expect(200);
    expect(emptyRes.body.data).toEqual({
      rooms: [],
      occupants: [],
      invoices: [],
    });
  });
});
