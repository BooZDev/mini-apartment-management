import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EnvironmentVariables } from 'src/config/env.validation';
import { findDefaultPasswordAccounts } from './first-admin';

/** Production: báo lỗi khi khởi động nếu còn tài khoản dùng mật khẩu mẫu của seed.sql (ai cũng biết mật khẩu). */
@Injectable()
export class DefaultAccountsWarning implements OnApplicationBootstrap {
  private readonly logger = new Logger('DefaultAccounts');
  private readonly production: boolean;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  async onApplicationBootstrap() {
    if (!this.production) return;
    try {
      const usernames = await findDefaultPasswordAccounts(this.dataSource.manager);
      if (usernames.length > 0) {
        this.logger.error(
          `Tài khoản còn mật khẩu mẫu của seed.sql: ${usernames.join(', ')}. Khóa (USR-06) hoặc đặt lại mật khẩu (USR-08) ngay`,
        );
      }
    } catch (error) {
      this.logger.warn(`Không kiểm tra được tài khoản mẫu: ${(error as Error).message}`);
    }
  }
}
