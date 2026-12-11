import 'src/config/pg-types';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { ArgumentsHost, HttpException, INestApplication, ModuleMetadata } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuditLogsModule } from 'src/audit-logs/audit-logs.module';
import { AuthModule } from 'src/auth/auth.module';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth/jwt-auth.guard';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import { mapPgError } from 'src/common/database/pg-error.util';
import { HttpExceptionFilter } from 'src/common/filters/http-exception.filter';
import { TransformInterceptor } from 'src/common/interceptors/transform.interceptor';
import { requestIdMiddleware } from 'src/common/middleware/request-id.middleware';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';

/**
 * App thử dùng đúng cơ chế đăng nhập của API: đăng nhập đặt cookie, JwtAuthGuard đọc cookie và kiểm phiên trong CSDL,
 * RoleGuard kiểm vai trò. CSDL là PGlite trong bộ nhớ, chạy đủ migration. Không đọc file .env (không chạm CSDL thật).
 */

/** Mật khẩu của các tài khoản mẫu; `DEMO_HASH` là bcrypt của mật khẩu này (giống supabase/seed.sql). */
export const DEMO_PASSWORD = 'Abc@12345';
export const DEMO_HASH = '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe';

// In lỗi bất ngờ (không phải lỗi nghiệp vụ đã map) để dễ tìm nguyên nhân; bộ lọc thật chỉ trả 500 chung chung
class DiagnosticFilter extends HttpExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost) {
    if (!(exception instanceof HttpException) && !mapPgError(exception)) {
      console.error('[auth-app] Lỗi bất ngờ ở máy chủ thử:', exception);
    }
    super.catch(exception, host);
  }
}

export type AuthApp = {
  app: INestApplication;
  db: PGlite;
  /** Phiên mới (một "trình duyệt"): giữ cookie giữa các lần gọi. */
  browser: () => ReturnType<typeof request.agent>;
  /** Đăng nhập trên một phiên mới, báo lỗi nếu không được 200. */
  login: (username: string, password?: string) => Promise<ReturnType<typeof request.agent>>;
  close: () => Promise<void>;
};

/**
 * Dựng CSDL, nạp `fixtureSql` sau migration, rồi khởi động app.
 * `imports`: module nghiệp vụ cần thử thêm (ví dụ RoomsModule), ngoài AuthModule và AuditLogsModule.
 */
export async function startAuthApp(
  fixtureSql: string,
  options: { imports?: ModuleMetadata['imports'] } = {},
): Promise<AuthApp> {
  const db = await PGlite.create({ extensions: { btree_gist } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    grant usage on schema public to anon, authenticated;
  `);
  const migrationsDir = path.resolve(__dirname, '../../../supabase/migrations');
  for (const file of fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
  }
  await db.exec(fixtureSql);

  const socketServer = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1', maxConnections: 1 });
  await socketServer.start();

  // jwt.config, session.config đọc biến môi trường khi khởi tạo module
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.COOKIE_SECURE = 'false';

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      TypeOrmModule.forRoot({
        type: 'postgres',
        url: `postgresql://postgres:postgres@${socketServer.getServerConn()}/postgres`,
        autoLoadEntities: true,
        extra: { max: 1 },
      }),
      AuditLogsModule,
      AuthModule,
      ...(options.imports ?? []),
    ],
    providers: [
      { provide: APP_GUARD, useExisting: JwtAuthGuard },
      { provide: APP_GUARD, useExisting: RoleGuard },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.use(requestIdMiddleware);
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new DiagnosticFilter());
  app.useGlobalInterceptors(new TransformInterceptor());
  await app.init();

  const browser = () => request.agent(app.getHttpServer());
  const login = async (username: string, password = DEMO_PASSWORD) => {
    const agent = browser();
    await agent.post('/api/v1/auth/login').send({ username, password }).expect(200);
    return agent;
  };

  return {
    app,
    db,
    browser,
    login,
    close: async () => {
      await app.close();
      await socketServer.stop();
      await db.close();
    },
  };
}
