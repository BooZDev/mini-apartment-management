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
import { mapPgError } from 'src/common/database/pg-error.util';
import { AppException } from 'src/common/exceptions/app.exception';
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
      console.error('[us-05] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

const IDS = {
  admin: '00000000-0000-4000-8000-000000000001',
  manager: '00000000-0000-4000-8000-000000000002',
  accountant: '00000000-0000-4000-8000-000000000003',
  tenant101: '00000000-0000-4000-8000-000000000006',
  tenant102: '00000000-0000-4000-8000-000000000007',
  tenant103: '00000000-0000-4000-8000-000000000008',
  room101: '00000000-0000-4000-8000-000000000011',
  room102: '00000000-0000-4000-8000-000000000012',
  room103: '00000000-0000-4000-8000-000000000013',
  occ101: '00000000-0000-4000-8000-000000000021',
  occ102: '00000000-0000-4000-8000-000000000022',
  occ103: '00000000-0000-4000-8000-000000000023',
  contract101: '00000000-0000-4000-8000-000000000031',
  contract102: '00000000-0000-4000-8000-000000000032',
  contract103: '00000000-0000-4000-8000-000000000033',
};

const HASH = '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe';

// Ngày thử là 25/11/2026; chỉ giả lập Date, mạng và bộ hẹn giờ vẫn chạy thật
const TODAY = '2026-11-25';
const at = (date: string) => new Date(`${date}T03:00:00Z`); // 10 giờ sáng giờ Việt Nam

const LOCKED_ERROR = {
  code: 'CANNOT_RESET_LOCKED',
  message: 'Tài khoản đang bị khóa. Hãy mở khóa trước khi đặt lại mật khẩu',
};

describe('US-05: đặt lại mật khẩu, chạy câu SQL thật (PGlite)', () => {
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

    // ketoan01 và nguoithue_p101 bị Quản trị hệ thống khóa tay. HDG-P102-2025 kết thúc 01/10/2025, đã quá 30 ngày
    // (trạng thái lưu vẫn ACTIVE); HDG-P103-2026 kết thúc 10/11/2026 nên nguoithue_p103 chỉ còn quyền xem đến hết 10/12/2026
    await db.exec(`
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${IDS.admin}', 'quantri01', '${HASH}', 'Quản trị hệ thống', 'ACTIVE', false),
        ('${IDS.manager}', 'quanly01', '${HASH}', 'Quản lý', 'ACTIVE', false),
        ('${IDS.accountant}', 'ketoan01', '${HASH}', 'Kế toán', 'LOCKED', false),
        ('${IDS.tenant101}', 'nguoithue_p101', '${HASH}', 'Nguyễn Văn An', 'LOCKED', false),
        ('${IDS.tenant102}', 'nguoithue_p102', '${HASH}', 'Trần Thị Bình', 'ACTIVE', false),
        ('${IDS.tenant103}', 'nguoithue_p103', '${HASH}', 'Lê Văn Cường', 'ACTIVE', false);

      insert into public.user_roles (user_id, role)
      values
        ('${IDS.admin}', 'SYSTEM_ADMIN'),
        ('${IDS.manager}', 'MANAGER'),
        ('${IDS.accountant}', 'ACCOUNTANT'),
        ('${IDS.tenant101}', 'TENANT'),
        ('${IDS.tenant102}', 'TENANT'),
        ('${IDS.tenant103}', 'TENANT');

      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values
        ('${IDS.room101}', 'P101', 1, 25, 3000000, false),
        ('${IDS.room102}', 'P102', 1, 22, 2800000, false),
        ('${IDS.room103}', 'P103', 1, 22, 2800000, false);

      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number, is_anonymized, anonymized_at)
      values
        ('${IDS.occ101}', 'Nguyễn Văn An', '0901112233', '1998-01-01', 'Hà Nội', '001098000001', false, null),
        ('${IDS.occ102}', 'Trần Thị Bình', '0904445566', '1999-02-02', 'Nam Định', '036099000002', false, null),
        ('${IDS.occ103}', 'Lê Văn Cường', '0907778899', '1997-03-03', 'Hải Phòng', '031097000003', false, null);

      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, created_by
      )
      values
        ('${IDS.contract101}', 'HDG-P101-2026', '${IDS.room101}', '${IDS.occ101}', '${IDS.tenant101}',
         '2026-09-01', '2026-09-01', '2027-08-31', null, 3000000, 3000000, '${IDS.manager}'),
        ('${IDS.contract102}', 'HDG-P102-2025', '${IDS.room102}', '${IDS.occ102}', '${IDS.tenant102}',
         '2025-01-01', '2025-01-01', '2025-12-31', '2025-10-01', 2800000, 2800000, '${IDS.manager}'),
        ('${IDS.contract103}', 'HDG-P103-2026', '${IDS.room103}', '${IDS.occ103}', '${IDS.tenant103}',
         '2026-01-01', '2026-01-01', '2026-12-31', '2026-11-10', 2800000, 2800000, '${IDS.manager}');

      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values
        ('${IDS.contract101}', '${IDS.occ101}', true, '2026-09-01'),
        ('${IDS.contract102}', '${IDS.occ102}', true, '2025-01-01'),
        ('${IDS.contract103}', '${IDS.occ103}', true, '2026-01-01');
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
        // Chỉ lấy controller và service tài khoản; UsersModule còn cần ConfigModule cho cảnh báo tài khoản mẫu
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

  const as = (userId: string, username: string, ...roles: Role[]) => ({
    'x-test-user-id': userId,
    'x-test-username': username,
    'x-test-roles': roles.join(','),
  });
  const admin = as(IDS.admin, 'quantri01', Role.SYSTEM_ADMIN);
  const manager = as(IDS.manager, 'quanly01', Role.MANAGER);

  const reset = (userId: string, actor: Record<string, string>) =>
    http().post(`/api/v1/users/${userId}/reset-password`).set(actor);

  const credentials = async (userId: string) =>
    (
      await db.query<{
        status: string;
        password_hash: string;
        must_change_password: boolean;
        session_version: number;
      }>(
        `select status, password_hash, must_change_password, session_version from public.users where id = $1`,
        [userId],
      )
    ).rows[0];

  const resetLogCount = async (userId: string) =>
    Number(
      (
        await db.query<{ n: string }>(
          `select count(*) as n from public.audit_logs where entity_id = $1 and action = 'PASSWORD_RESET'`,
          [userId],
        )
      ).rows[0].n,
    );

  // Bị từ chối vì đang khóa: 409, không trả mật khẩu tạm, mật khẩu và phiên không đổi, không ghi nhật ký
  const expectRejectedAsLocked = async (userId: string, actor: Record<string, string>) => {
    const before = await credentials(userId);
    const logsBefore = await resetLogCount(userId);

    const res = await reset(userId, actor).expect(409);
    expect(res.body.error).toMatchObject(LOCKED_ERROR);
    expect(res.body.data).toBeUndefined();

    expect(await credentials(userId)).toEqual(before);
    expect(await resetLogCount(userId)).toBe(logsBefore);
  };

  // Đặt lại thành công: mật khẩu tạm 12 ký tự dùng được, buộc đổi mật khẩu, phiên cũ hết hiệu lực, có nhật ký
  const expectResetDone = async (userId: string, actor: Record<string, string>) => {
    const before = await credentials(userId);
    const logsBefore = await resetLogCount(userId);

    const res = await reset(userId, actor).expect(200);
    const temporaryPassword = res.body.data.temporaryPassword as string;
    expect(temporaryPassword).toMatch(/^[A-Za-z0-9]{12}$/);

    const after = await credentials(userId);
    expect(await comparePassword(temporaryPassword, after.password_hash)).toBe(true);
    expect(after.must_change_password).toBe(true);
    expect(after.session_version).toBe(before.session_version + 1);
    expect(await resetLogCount(userId)).toBe(logsBefore + 1);
  };

  // ---------------------------------------------------------------------------
  it('TC-05-11: Quản trị hệ thống không đặt lại được mật khẩu nhân viên đang bị khóa (409 CANNOT_RESET_LOCKED)', async () => {
    await expectRejectedAsLocked(IDS.accountant, admin);
  });

  it('TC-05-12: Người thuê bị khóa tay thì Quản lý và Quản trị đều bị từ chối; mở khóa xong thì đặt lại được', async () => {
    await expectRejectedAsLocked(IDS.tenant101, manager);
    await expectRejectedAsLocked(IDS.tenant101, admin);

    await http().post(`/api/v1/users/${IDS.tenant101}/unlock`).set(admin).send({}).expect(200);
    await expectResetDone(IDS.tenant101, manager);
  });

  it('Quản lý đặt lại cho nhân viên đang khóa vẫn nhận 403 như nhân viên đang hoạt động, không lộ tình trạng khóa', async () => {
    const before = await credentials(IDS.accountant);
    const res = await reset(IDS.accountant, manager).expect(403);
    expect(res.body.error).toMatchObject({
      code: 'FORBIDDEN',
      message: 'Bạn không có quyền thực hiện thao tác này',
    });
    expect(await credentials(IDS.accountant)).toEqual(before);
  });

  it('TC-05-13: Người thuê có hợp đồng kết thúc quá 30 ngày bị coi là đang khóa (409), dù trạng thái lưu vẫn là ACTIVE', async () => {
    expect((await credentials(IDS.tenant102)).status).toBe('ACTIVE');
    await expectRejectedAsLocked(IDS.tenant102, manager);
    await expectRejectedAsLocked(IDS.tenant102, admin);
  });

  it('Người thuê trong 30 ngày chỉ xem vẫn đặt lại được; từ ngày thứ 31 thì bị từ chối', async () => {
    try {
      // 25/11 và 10/12/2026 (ngày cuối của 30 ngày chỉ xem) đều đặt lại được
      await expectResetDone(IDS.tenant103, manager);
      jest.setSystemTime(at('2026-12-10'));
      await expectResetDone(IDS.tenant103, manager);

      // 11/12/2026 tài khoản đã khóa
      jest.setSystemTime(at('2026-12-11'));
      await expectRejectedAsLocked(IDS.tenant103, manager);
    } finally {
      jest.setSystemTime(at(TODAY));
    }
  });
});
