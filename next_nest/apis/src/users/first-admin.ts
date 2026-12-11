import { parseArgs } from 'node:util';
import { EntityManager } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role, ROLE_LABELS } from 'src/auth/enums/role.enum';
import { selectOne, selectRows } from 'src/common/database/query.util';
import { generateTemporaryPassword, hashPassword } from 'src/common/utils/password.util';
import { USERNAME_PATTERN } from './dto/create-user.dto';

// Mật khẩu băm của mọi tài khoản mẫu trong supabase/seed.sql (ashes1234), đổi seed thì thêm vào đây.
// Giữ cả mật khẩu mẫu cũ (Abc@12345): CSDL đã dựng từ seed cũ vẫn phải bị cảnh báo.
const SEED_PASSWORD_HASHES = [
  '$2b$10$rf74jJ5z697FTFJwItlQS.JSw.9StmWZyVLTWvjOTdhqJYRsHG70W',
  '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe',
];

const USAGE = 'Cách dùng: node dist/cli/create-admin.js --username <tên đăng nhập> --full-name "<họ tên>"';

export type FirstAdminInput = { username: string; fullName: string };

/** Tham số dòng lệnh. Không nhận mật khẩu: mật khẩu gõ ở dòng lệnh nằm lại trong lịch sử shell. */
export function parseFirstAdminArgs(argv: string[]): FirstAdminInput {
  let values: { username?: string; 'full-name'?: string };
  try {
    ({ values } = parseArgs({
      args: argv,
      options: { username: { type: 'string' }, 'full-name': { type: 'string' } },
      strict: true,
      allowPositionals: false,
    }));
  } catch {
    throw new Error(`Chỉ nhận --username và --full-name; mật khẩu tạm do hệ thống sinh. ${USAGE}`);
  }
  if (!values.username) throw new Error(`Thiếu --username. ${USAGE}`);
  if (values['full-name'] === undefined) throw new Error(`Thiếu --full-name. ${USAGE}`);
  if (!USERNAME_PATTERN.test(values.username)) {
    throw new Error('Tên đăng nhập gồm 3 đến 50 ký tự: chữ không dấu, số, dấu chấm, gạch dưới');
  }
  const fullName = values['full-name'].trim();
  if (fullName.length < 1 || fullName.length > 100) throw new Error('Họ tên từ 1 đến 100 ký tự');
  return { username: values.username, fullName };
}

export function isSeedPasswordHash(hash: string) {
  return SEED_PASSWORD_HASHES.includes(hash);
}

/** Tài khoản đang hoạt động còn dùng mật khẩu mẫu của seed.sql. */
export async function findDefaultPasswordAccounts(manager: EntityManager) {
  const rows = await selectRows<{ username: string }>(
    manager,
    `select username from public.users where password_hash = any($1) and status = 'ACTIVE' order by username`,
    [SEED_PASSWORD_HASHES],
  );
  return rows.map((r) => r.username);
}

/**
 * Tạo quản trị viên đầu tiên khi dựng hệ thống mới (`supabase db push` không chạy seed.sql nên CSDL
 * chưa có tài khoản nào). Mật khẩu tạm ngẫu nhiên, bắt đổi ở lần đăng nhập đầu như mọi tài khoản mới.
 * Gọi trong một giao dịch.
 */
export async function createFirstAdmin(manager: EntityManager, auditLogs: AuditLogsService, input: FirstAdminInput) {
  // Còn quản trị viên hoạt động thì tạo thêm bằng chức năng tạo tài khoản, không dùng lối tắt này
  const active = await selectOne<{ username: string }>(
    manager,
    `select u.username from public.users u join public.user_roles r on r.user_id = u.id
      where r.role = 'SYSTEM_ADMIN' and u.status = 'ACTIVE'
      order by u.created_at limit 1`,
  );
  if (active) {
    throw new Error(`Đã có quản trị viên đang hoạt động (${active.username}). Tạo thêm tài khoản quản trị trong ứng dụng (USR-02)`);
  }
  const taken = await selectOne(manager, `select 1 from public.users where lower(username) = lower($1)`, [input.username]);
  if (taken) throw new Error('Tên đăng nhập đã tồn tại, chọn tên khác');

  const temporaryPassword = generateTemporaryPassword();
  const user = await selectOne<{ id: string }>(
    manager,
    `insert into public.users (username, password_hash, full_name, must_change_password)
     values ($1, $2, $3, true) returning id`,
    [input.username, await hashPassword(temporaryPassword), input.fullName],
  );
  const userId = user!.id;
  await manager.query(`insert into public.user_roles (user_id, role, assigned_by) values ($1, 'SYSTEM_ADMIN', null)`, [
    userId,
  ]);
  await auditLogs.logSystem(manager, {
    action: 'USER_CREATED',
    entityType: 'USER',
    entityId: userId,
    summary: `Tạo tài khoản quản trị đầu tiên ${input.username} (${ROLE_LABELS[Role.SYSTEM_ADMIN]})`,
    after: { username: input.username, fullName: input.fullName, roles: ['SYSTEM_ADMIN'] },
  });
  return { userId, username: input.username, temporaryPassword };
}
