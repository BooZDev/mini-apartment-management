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
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import type { CurrentUser } from 'src/auth/types/current-user';
import { AppException } from 'src/common/exceptions/app.exception';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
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

    const contractId = req.header('x-test-contract-id');
    const roomId = req.header('x-test-room-id');
    const roomCode = req.header('x-test-room-code');
    const occupantId = req.header('x-test-occupant-id');

    const user: CurrentUser = {
      id: userId,
      username: req.header('x-test-username') ?? 'testuser',
      fullName: 'Người dùng thử',
      roles: rolesHeader.split(',').map((r) => r.trim() as Role),
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant:
        contractId && roomId && roomCode && occupantId
          ? {
              contractId,
              roomId,
              roomCode,
              occupantId,
              readOnlyUntil: null,
            }
          : null,
      sessionId: '00000000-0000-4000-8000-000000000099',
    };
    req.user = user;
    return true;
  }
}

const IDS = {
  manager: '00000000-0000-4000-8000-000000000001',
  tenant101: '00000000-0000-4000-8000-000000000002',
  tenant202: '00000000-0000-4000-8000-000000000003',
  tenant103: '00000000-0000-4000-8000-000000000004',
  room101: '00000000-0000-4000-8000-000000000011',
  room202: '00000000-0000-4000-8000-000000000012',
  room103: '00000000-0000-4000-8000-000000000013',
  occ101: '00000000-0000-4000-8000-000000000021',
  occ202: '00000000-0000-4000-8000-000000000022',
  occ103: '00000000-0000-4000-8000-000000000023',
  contract101: '00000000-0000-4000-8000-000000000031',
  contract202: '00000000-0000-4000-8000-000000000032',
  contract103: '00000000-0000-4000-8000-000000000033',
  periodSep: '00000000-0000-4000-8000-000000000041',
  periodOct: '00000000-0000-4000-8000-000000000042',
  chargeElec: '00000000-0000-4000-8000-000000000049',
  invSep101: '00000000-0000-4000-8000-000000000051',
  invOct101: '00000000-0000-4000-8000-000000000052',
  invOct202: '00000000-0000-4000-8000-000000000053',
  pay01: '00000000-0000-4000-8000-000000000061',
  pay02: '00000000-0000-4000-8000-000000000062',
  pay03Cancelled: '00000000-0000-4000-8000-000000000063',
  pay04Room202: '00000000-0000-4000-8000-000000000064',
};

describe('US-29: Tenant Billing /api/v1/me/invoices & /payments (PGlite integration)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  beforeAll(async () => {
    const port = 54341;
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
        ('${IDS.tenant101}', 'nguoithue_p101', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Nguyễn Văn A', 'ACTIVE', false),
        ('${IDS.tenant202}', 'nguoithue_p202', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Trần Thị B', 'ACTIVE', false),
        ('${IDS.tenant103}', 'nguoithue_p103', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Lê Văn C', 'ACTIVE', false);

      insert into public.user_roles (user_id, role)
      values
        ('${IDS.manager}', 'MANAGER'),
        ('${IDS.tenant101}', 'TENANT'),
        ('${IDS.tenant202}', 'TENANT'),
        ('${IDS.tenant103}', 'TENANT');

      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values
        ('${IDS.room101}', 'P101', 1, 25, 3000000, false),
        ('${IDS.room202}', 'P202', 2, 28, 3500000, false),
        ('${IDS.room103}', 'P103', 1, 22, 2800000, false);

      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values
        ('${IDS.occ101}', 'Nguyễn Văn A', '1998-01-01', 'Hà Nội', '001098000001'),
        ('${IDS.occ202}', 'Trần Thị B', '1999-02-02', 'Nam Định', '036099000002'),
        ('${IDS.occ103}', 'Lê Văn C', '2000-03-03', 'Hải Phòng', '031200000003');

      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, rent_cycle_months, created_by
      )
      values
        ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant101}',
         '2026-09-01', '2026-09-01', '2027-08-31', 3000000, 3000000, 1, '${IDS.manager}'),
        ('${IDS.contract202}', 'HDG-P202-2026', '${IDS.room202}', '${IDS.occ202}', '${IDS.tenant202}',
         '2026-09-01', '2026-09-01', '2027-08-31', 3500000, 3500000, 1, '${IDS.manager}'),
        ('${IDS.contract103}', 'HDG-P103-2026', '${IDS.room103}', '${IDS.occ103}', '${IDS.tenant103}',
         '2026-11-01', '2026-11-01', '2027-10-31', 2800000, 2800000, 1, '${IDS.manager}');

      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values
        ('${IDS.periodSep}', '2026-09', '2026-09-01', '2026-09-05', '${IDS.manager}'),
        ('${IDS.periodOct}', '2026-10', '2026-10-01', '2026-10-05', '${IDS.manager}');

      insert into public.invoices (
        id, code, invoice_type, period_id, room_id, contract_id, primary_tenant_name,
        billing_date, due_date, subtotal, rounding_amount, total_amount, amount_due, balance, status, issued_by
      )
      values
        ('${IDS.invSep101}', 'HD-202609-P101', 'MONTHLY', '${IDS.periodSep}', '${IDS.room101}', '${IDS.contract101}', 'Nguyễn Văn A',
         '2026-09-01', '2026-09-05', 3530000, 0, 3530000, 3530000, 3530000, 'UNPAID', '${IDS.manager}'),
        ('${IDS.invOct101}', 'HD-202610-P101', 'MONTHLY', '${IDS.periodOct}', '${IDS.room101}', '${IDS.contract101}', 'Nguyễn Văn A',
         '2026-10-01', '2026-10-05', 3900000, 0, 3900000, 3900000, 3900000, 'UNPAID', '${IDS.manager}'),
        ('${IDS.invOct202}', 'HD-202610-P202', 'MONTHLY', '${IDS.periodOct}', '${IDS.room202}', '${IDS.contract202}', 'Trần Thị B',
         '2026-10-01', '2026-10-05', 4250000, 0, 4250000, 4250000, 4250000, 'UNPAID', '${IDS.manager}');

      insert into public.charge_types (id, name, calculation_method, meter_type, unit)
      values ('${IDS.chargeElec}', 'Tiền điện sinh hoạt', 'METER', 'ELECTRICITY', 'kWh');

      insert into public.invoice_lines (
        invoice_id, sort_order, charge_type_id, description, calculation_method, quantity, unit, unit_price, amount, previous_reading, current_reading
      )
      values
        ('${IDS.invOct101}', 1, null, 'Tiền phòng tháng 10/2026', 'MANUAL', 1, 'Tháng', 3000000, 3000000, null, null),
        ('${IDS.invOct101}', 2, '${IDS.chargeElec}', 'Tiền điện sinh hoạt', 'METER', 120, 'kWh', 3500, 420000, 1080, 1200);

      -- 1 phiếu điều chỉnh APPROVED (-100.000 => amountDue = 3.800.000) và 1 phiếu PENDING (không được hiển thị cho người thuê)
      insert into public.invoice_adjustments (
        invoice_id, amount, reason, status, requested_by, decided_by, decided_at
      )
      values
        ('${IDS.invOct101}', -100000, 'Giảm trừ đã duyệt', 'APPROVED', '${IDS.tenant101}', '${IDS.manager}', now()),
        ('${IDS.invOct101}', -50000, 'Phiếu chờ duyệt nội bộ', 'PENDING', '${IDS.manager}', null, null);

      insert into public.payments (
        id, receipt_number, invoice_id, amount, method, payer_name, paid_on, status, recorded_by
      )
      values
        ('${IDS.pay01}', 'TT-01', '${IDS.invSep101}', 3530000, 'BANK_TRANSFER', 'Nguyễn Văn A', '2026-09-03', 'VALID', '${IDS.manager}'),
        ('${IDS.pay02}', 'TT-02', '${IDS.invOct101}', 2000000, 'BANK_TRANSFER', 'Nguyễn Văn A', '2026-10-02', 'VALID', '${IDS.manager}'),
        ('${IDS.pay03Cancelled}', 'TT-03', '${IDS.invOct101}', 500000, 'CASH', 'Nguyễn Văn A', '2026-10-03', 'VALID', '${IDS.manager}'),
        ('${IDS.pay04Room202}', 'TT-04', '${IDS.invOct202}', 1000000, 'CASH', 'Trần Thị B', '2026-10-04', 'VALID', '${IDS.manager}');

      update public.payments
         set status = 'CANCELLED',
             cancelled_at = now(),
             cancel_reason = 'Ghi nhầm số tiền'
       where id = '${IDS.pay03Cancelled}';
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
        TenantPortalModule,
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

  const asTenant101 = () => ({
    'x-test-user-id': IDS.tenant101,
    'x-test-username': 'nguoithue_p101',
    'x-test-roles': Role.TENANT,
    'x-test-contract-id': IDS.contract101,
    'x-test-room-id': IDS.room101,
    'x-test-room-code': 'P101',
    'x-test-occupant-id': IDS.occ101,
  });

  const asTenant103 = () => ({
    'x-test-user-id': IDS.tenant103,
    'x-test-username': 'nguoithue_p103',
    'x-test-roles': Role.TENANT,
    'x-test-contract-id': IDS.contract103,
    'x-test-room-id': IDS.room103,
    'x-test-room-code': 'P103',
    'x-test-occupant-id': IDS.occ103,
  });

  const asManager = () => ({
    'x-test-user-id': IDS.manager,
    'x-test-username': 'quanly01',
    'x-test-roles': Role.MANAGER,
  });

  it('TC-29-08: Chưa đăng nhập (401) và vai trò không phải TENANT (403) bị từ chối', async () => {
    await request(app.getHttpServer()).get('/api/v1/me/invoices').expect(401);
    await request(app.getHttpServer()).get('/api/v1/me/invoices').set(asManager()).expect(403);
    await request(app.getHttpServer()).get('/api/v1/me/payments').set(asManager()).expect(403);
  });

  it('TC-29-01: TEN-02 chỉ trả về hóa đơn của phòng P101, sắp xếp mới nhất lên đầu và tính đúng balance', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/me/invoices').set(asTenant101()).expect(200);

    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].code).toBe('HD-202610-P101');
    expect(res.body.data[1].code).toBe('HD-202609-P101');
    expect(res.body.data.some((i: { code: string }) => i.code === 'HD-202610-P202')).toBe(false);

    const totalBalance = res.body.data.reduce((sum: number, i: { balance: number }) => sum + i.balance, 0);
    expect(totalBalance).toBe(1800000);
    expect(res.body.data[0].paidAmount).toBe(2000000);
    expect(res.body.data[0].balance).toBe(1800000);
  });

  it('TC-29-02: TEN-03 trả về chi tiết dòng hóa đơn, chỉ điều chỉnh APPROVED và ẩn recordedBy', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/me/invoices/${IDS.invOct101}`)
      .set(asTenant101())
      .expect(200);

    const inv = res.body.data;
    expect(inv.code).toBe('HD-202610-P101');
    expect(inv.amountDue).toBe(3800000);
    expect(inv.paidAmount).toBe(2000000);
    expect(inv.balance).toBe(1800000);
    expect(inv.lines).toHaveLength(2);
    expect(inv.lines[1].previousReading).toBe(1080);
    expect(inv.lines[1].currentReading).toBe(1200);

    expect(inv.adjustments).toHaveLength(1);
    expect(inv.adjustments[0].status).toBe('APPROVED');
    expect(inv.payments).toHaveLength(2);
    for (const p of inv.payments) {
      expect(p.recordedBy).toBeUndefined();
    }
  });

  it('TC-29-03: TEN-04 trả về lịch sử thanh toán phòng P101 (kèm CANCELLED, ẩn recordedBy) và TEN-05 trả về biên lai', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/me/payments').set(asTenant101()).expect(200);

    expect(res.body.data).toHaveLength(3);
    for (const p of res.body.data) {
      expect(p.recordedBy).toBeUndefined();
      expect(p.roomCode).toBe('P101');
    }
    const cancelled = res.body.data.find((p: { receiptNumber: string }) => p.receiptNumber === 'TT-03');
    expect(cancelled.status).toBe('CANCELLED');

    const receiptRes = await request(app.getHttpServer())
      .get(`/api/v1/me/payments/${IDS.pay02}/receipt`)
      .set(asTenant101())
      .expect(200);

    expect(receiptRes.body.data.receiptNumber).toBe('TT-02');
    expect(receiptRes.body.data.invoiceCode).toBe('HD-202610-P101');
    expect(receiptRes.body.data.amount).toBe(2000000);
  });

  it('TC-29-04: Chặn truy cập hóa đơn và biên lai của phòng khác (404 RESOURCE_NOT_FOUND)', async () => {
    const invRes = await request(app.getHttpServer())
      .get(`/api/v1/me/invoices/${IDS.invOct202}`)
      .set(asTenant101())
      .expect(404);
    expect(invRes.body.error.code).toBe('RESOURCE_NOT_FOUND');

    const receiptRes = await request(app.getHttpServer())
      .get(`/api/v1/me/payments/${IDS.pay04Room202}/receipt`)
      .set(asTenant101())
      .expect(404);
    expect(receiptRes.body.error.code).toBe('RESOURCE_NOT_FOUND');
  });

  it('TC-29-06: Người thuê chỉ có quyền đọc, không thể PUT/DELETE hóa đơn', async () => {
    await request(app.getHttpServer())
      .put(`/api/v1/me/invoices/${IDS.invOct101}`)
      .set(asTenant101())
      .send({ note: 'hack' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/me/invoices/${IDS.invOct101}`)
      .set(asTenant101())
      .expect(404);
  });

  it('TC-29-07: Phòng mới chưa có hóa đơn trả về danh sách rỗng', async () => {
    const invRes = await request(app.getHttpServer()).get('/api/v1/me/invoices').set(asTenant103()).expect(200);
    expect(invRes.body.data).toEqual([]);

    const payRes = await request(app.getHttpServer()).get('/api/v1/me/payments').set(asTenant103()).expect(200);
    expect(payRes.body.data).toEqual([]);
  });

  it('TC-29-09: Lọc hóa đơn theo trạng thái PAID chỉ trả về HD-202609-P101; trạng thái sai báo đủ các trạng thái hợp lệ', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/me/invoices')
      .set(asTenant101())
      .query({ status: 'PAID' })
      .expect(200);

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].code).toBe('HD-202609-P101');

    const invalid = await request(app.getHttpServer())
      .get('/api/v1/me/invoices')
      .set(asTenant101())
      .query({ status: 'ABC' })
      .expect(400);
    expect(invalid.body.error.details[0].message).toBe('Trạng thái chỉ gồm UNPAID, PARTIALLY_PAID, PAID, OVERDUE, OVERPAID');
  });
});
