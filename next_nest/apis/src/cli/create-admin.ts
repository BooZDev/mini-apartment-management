// Tạo quản trị viên đầu tiên cho CSDL mới. Chạy một lần sau khi đẩy migration:
//   pnpm build && pnpm admin:create --username <tên đăng nhập> --full-name "<họ tên>"
// Dùng cùng biến môi trường với API (DATABASE_URL, DATABASE_SSL...). Mật khẩu tạm chỉ in một lần ra màn hình.
import '../config/pg-types';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { typeOrmConfig } from 'src/config/database.config';
import { validateEnv } from 'src/config/env.validation';
import { createFirstAdmin, findDefaultPasswordAccounts, FirstAdminInput, parseFirstAdminArgs } from 'src/users/first-admin';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env.local', '.env'], validate: validateEnv, cache: true }),
    TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory: typeOrmConfig }),
  ],
  providers: [AuditLogsService],
})
class CreateAdminModule {}

async function main() {
  let input: FirstAdminInput;
  try {
    input = parseFirstAdminArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`LỖI: ${(error as Error).message}`);
    process.exitCode = 1;
    return;
  }

  const app = await NestFactory.createApplicationContext(CreateAdminModule, { logger: ['error', 'warn'] });
  try {
    const dataSource = app.get(DataSource);
    const auditLogs = app.get(AuditLogsService);
    const result = await dataSource.transaction((manager) => createFirstAdmin(manager, auditLogs, input));
    console.log(`OK: đã tạo quản trị viên ${result.username}`);
    console.log(`Mật khẩu tạm (chỉ hiện lần này): ${result.temporaryPassword}`);
    console.log('Đăng nhập bằng mật khẩu tạm; hệ thống bắt đổi mật khẩu ngay ở lần đầu.');

    const defaults = await findDefaultPasswordAccounts(dataSource.manager);
    if (defaults.length > 0) {
      console.warn(
        `CẢNH BÁO: tài khoản còn mật khẩu mẫu của seed.sql: ${defaults.join(', ')}. ` +
          'Khóa (USR-06) hoặc đặt lại mật khẩu (USR-08) ngay.',
      );
    }
  } catch (error) {
    console.error(`LỖI: ${(error as Error).message}`);
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

void main();
