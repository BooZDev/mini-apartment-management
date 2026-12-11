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
import { ReportsModule } from 'src/reports/reports.module';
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
  owner: '00000000-0000-4000-8000-000000000001',
  tenant: '00000000-0000-4000-8000-000000000002',
  room: '00000000-0000-4000-8000-000000000010',
  occupant: '00000000-0000-4000-8000-000000000020',
  contract: '00000000-0000-4000-8000-000000000030',
  periodOct: '00000000-0000-4000-8000-000000000041',
  periodNov: '00000000-0000-4000-8000-000000000042',
  invOct: '00000000-0000-4000-8000-000000000051',
  invNov: '00000000-0000-4000-8000-000000000052',
  invCreditTarget: '00000000-0000-4000-8000-000000000054',
  creditPayment: '00000000-0000-4000-8000-000000000064',
};

describe('US-23: GET /api/v1/reports/revenue (PGlite integration)', () => {
  let db: PGlite;
  let socketServer: PGLiteSocketServer;
  let app: INestApplication;

  beforeAll(async () => {
    const port = 54339;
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

    // Seed tối thiểu cho báo cáo doanh thu
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.owner}', 'chunha01', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Chủ Nhà Test', 'ACTIVE', false),
        ('${IDS.tenant}', 'nguoithue_p101', '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe', 'Nguyễn Văn A', 'ACTIVE', false);

      insert into public.user_roles (user_id, role)
      values
        ('${IDS.owner}', 'OWNER'),
        ('${IDS.tenant}', 'TENANT');

      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${IDS.room}', 'P101', 1, 25, 3000000, false);

      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${IDS.occupant}', 'Nguyễn Văn A', '1998-01-01', 'Hà Nội', '001098000001');

      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, rent_cycle_months, created_by
      )
      values (
        '${IDS.contract}', 'HDG-P101-2026', '${IDS.room}', '${IDS.occupant}', '${IDS.tenant}',
        '2026-09-01', '2026-09-01', '2027-08-31', 3000000, 3000000, 1, '${IDS.owner}'
      );

      insert into public.billing_periods (id, period, billing_date, due_date, created_by)
      values
        ('${IDS.periodOct}', '2026-10', '2026-10-01', '2026-10-05', '${IDS.owner}'),
        ('${IDS.periodNov}', '2026-11', '2026-11-01', '2026-11-05', '${IDS.owner}');

      -- Hóa đơn 2026-10 (30M), 2026-11 (25M), hóa đơn phụ nhận CREDIT (5M)
      insert into public.invoices (
        id, code, invoice_type, period_id, room_id, contract_id, primary_tenant_name,
        billing_date, due_date, subtotal, rounding_amount, total_amount, amount_due, balance, status, issued_by
      )
      values
        ('${IDS.invOct}', 'HD-202610-P101', 'MONTHLY', '${IDS.periodOct}', '${IDS.room}', '${IDS.contract}', 'Nguyễn Văn A',
         '2026-10-01', '2026-10-05', 30000000, 0, 30000000, 30000000, 30000000, 'UNPAID', '${IDS.owner}'),
        ('${IDS.invNov}', 'HD-202611-P101', 'MONTHLY', '${IDS.periodNov}', '${IDS.room}', '${IDS.contract}', 'Nguyễn Văn A',
         '2026-11-01', '2026-11-05', 25000000, 0, 25000000, 25000000, 25000000, 'UNPAID', '${IDS.owner}'),
        ('${IDS.invCreditTarget}', 'HD-202610-P101-B', 'SETTLEMENT', null, '${IDS.room}', '${IDS.contract}', 'Nguyễn Văn A',
         '2026-10-10', '2026-10-15', 5000000, 0, 5000000, 5000000, 5000000, 'UNPAID', '${IDS.owner}');

      -- Tháng 2026-10:
      --   TT-01: 10M CASH VALID
      --   TT-02: 15M BANK_TRANSFER PENDING_CANCELLATION (vẫn tính vào totalCollected)
      --   TT-03: 2M CASH CANCELLED (không tính vào totalCollected, tách ra cancelledAmount)
      --   TT-04: 1.5M CREDIT VALID (không tính vào totalCollected)
      insert into public.payments (
        id, receipt_number, invoice_id, amount, method, payer_name, paid_on, status, recorded_by
      )
      values
        (gen_random_uuid(), 'PT-202610-001', '${IDS.invOct}', 10000000, 'CASH', 'Nguyễn Văn A', '2026-10-03', 'VALID', '${IDS.owner}'),
        (gen_random_uuid(), 'PT-202610-002', '${IDS.invOct}', 15000000, 'BANK_TRANSFER', 'Nguyễn Văn A', '2026-10-04', 'VALID', '${IDS.owner}'),
        (gen_random_uuid(), 'PT-202610-003', '${IDS.invOct}', 2000000, 'CASH', 'Nguyễn Văn A', '2026-10-05', 'VALID', '${IDS.owner}'),
        ('${IDS.creditPayment}', 'PT-202610-004', '${IDS.invCreditTarget}', 500000, 'CREDIT', 'Nguyễn Văn A', '2026-10-12', 'VALID', '${IDS.owner}');

      update public.payments
         set status = 'PENDING_CANCELLATION'
       where receipt_number = 'PT-202610-002';

      update public.payments
         set status = 'CANCELLED',
             cancelled_at = now(),
             cancel_reason = 'Ghi nhầm số tiền'
       where receipt_number = 'PT-202610-003';

      -- Tháng 2026-11:
      --   TT-05: 20M BANK_TRANSFER VALID
      --   TT-06: 3M DEPOSIT VALID (cấn trừ cọc, cộng vào totalCollected & depositAmount)
      insert into public.payments (
        receipt_number, invoice_id, amount, method, payer_name, paid_on, status, recorded_by
      )
      values
        ('PT-202611-001', '${IDS.invNov}', 20000000, 'BANK_TRANSFER', 'Nguyễn Văn A', '2026-11-02', 'VALID', '${IDS.owner}'),
        ('PT-202611-002', '${IDS.invNov}', 3000000, 'DEPOSIT', 'Nguyễn Văn A', '2026-11-25', 'VALID', '${IDS.owner}');

      -- Giảm invNov và invOct bằng adjustment để phát sinh refund_due hợp lệ cho phiếu hoàn tiền
      insert into public.invoice_adjustments (
        invoice_id, amount, reason, status, requested_by, decided_by, decided_at
      )
      values
        ('${IDS.invNov}', -24500000, 'Giảm trừ kiểm thử hoàn tiền', 'APPROVED', '${IDS.tenant}', '${IDS.owner}', now()),
        ('${IDS.invOct}', -7500000, 'Giảm trừ hoàn tiền tháng 12', 'APPROVED', '${IDS.tenant}', '${IDS.owner}', now());

      insert into public.invoice_refunds (
        refund_number, invoice_id, amount, method, target_invoice_id, credit_payment_id, recipient_name, refunded_on, note, recorded_by
      )
      values
        ('HT-202611-001', '${IDS.invNov}', 1000000, 'CASH', null, null, 'Nguyễn Văn A', '2026-11-28', 'Hoàn tiền mặt', '${IDS.owner}'),
        ('HT-202611-002', '${IDS.invNov}', 500000, 'OFFSET', '${IDS.invCreditTarget}', '${IDS.creditPayment}', null, '2026-11-28', 'Cấn trừ sang hóa đơn khác', '${IDS.owner}'),
        ('HT-202612-001', '${IDS.invOct}', 2500000, 'BANK_TRANSFER', null, null, 'Nguyễn Văn A', '2026-12-02', 'Hoàn chuyển khoản tháng 12', '${IDS.owner}');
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
        ReportsModule,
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

  const asRole = (role: Role) => ({
    'x-test-user-id': IDS.owner,
    'x-test-username': 'testuser',
    'x-test-roles': role,
  });

  it('TC-23-09: Chưa đăng nhập trả về 401 UNAUTHENTICATED', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .query({ fromMonth: '2026-10', toMonth: '2026-10' })
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it.each([Role.MANAGER, Role.ACCOUNTANT, Role.TENANT, Role.SYSTEM_ADMIN])(
    'TC-23-08: Vai trò %s không phải OWNER bị từ chối 403 FORBIDDEN',
    async (role) => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/reports/revenue')
        .set(asRole(role))
        .query({ fromMonth: '2026-10', toMonth: '2026-10' })
        .expect(403);

      expect(res.body.error.code).toBe('FORBIDDEN');
    },
  );

  it('TC-23-01, TC-23-02, TC-23-03: Tính đúng thực thu (VALID + PENDING_CANCELLATION + DEPOSIT), loại CANCELLED/CREDIT/OFFSET, tháng trống = 0 và doanh thu âm khi chỉ có hoàn tiền', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .set(asRole(Role.OWNER))
      .query({ fromMonth: '2026-09', toMonth: '2026-12' })
      .expect(200);

    expect(res.body.data).toEqual([
      {
        month: '2026-09',
        totalCollected: 0,
        paymentCount: 0,
        cashAmount: 0,
        bankTransferAmount: 0,
        depositAmount: 0,
        cancelledAmount: 0,
        refundedAmount: 0,
        netCollected: 0,
      },
      {
        month: '2026-10',
        totalCollected: 25_000_000,
        paymentCount: 2,
        cashAmount: 10_000_000,
        bankTransferAmount: 15_000_000,
        depositAmount: 0,
        cancelledAmount: 2_000_000,
        refundedAmount: 0,
        netCollected: 25_000_000,
      },
      {
        month: '2026-11',
        totalCollected: 23_000_000,
        paymentCount: 2,
        cashAmount: 0,
        bankTransferAmount: 20_000_000,
        depositAmount: 3_000_000,
        cancelledAmount: 0,
        refundedAmount: 1_000_000,
        netCollected: 22_000_000,
      },
      {
        month: '2026-12',
        totalCollected: 0,
        paymentCount: 0,
        cashAmount: 0,
        bankTransferAmount: 0,
        depositAmount: 0,
        cancelledAmount: 0,
        refundedAmount: 2_500_000,
        netCollected: -2_500_000,
      },
    ]);
  });

  it('TC-23-06: Biên hợp lệ đúng 12 tháng trả về đủ 12 phần tử', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .set(asRole(Role.OWNER))
      .query({ fromMonth: '2026-01', toMonth: '2026-12' })
      .expect(200);

    expect(res.body.data).toHaveLength(12);
    expect(res.body.data[0].month).toBe('2026-01');
    expect(res.body.data[11].month).toBe('2026-12');
  });

  it('TC-23-04: toMonth < fromMonth bị từ chối 400 OUT_OF_RANGE', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .set(asRole(Role.OWNER))
      .query({ fromMonth: '2026-12', toMonth: '2026-10' })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('toMonth');
  });

  it('TC-23-05: Khoảng 13 tháng (vượt tối đa 12 tháng) bị từ chối 400', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .set(asRole(Role.OWNER))
      .query({ fromMonth: '2026-01', toMonth: '2027-01' })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('TC-23-07: Sai định dạng YYYY-MM hoặc thiếu tham số bị từ chối 400 VALIDATION_ERROR', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .set(asRole(Role.OWNER))
      .query({ fromMonth: '2026/10', toMonth: '2026-10' })
      .expect(400);

    await request(app.getHttpServer())
      .get('/api/v1/reports/revenue')
      .set(asRole(Role.OWNER))
      .query({ toMonth: '2026-10' })
      .expect(400);
  });
});
