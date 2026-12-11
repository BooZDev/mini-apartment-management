import type { EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { createFirstAdmin, findDefaultPasswordAccounts, isSeedPasswordHash, parseFirstAdminArgs } from '../first-admin';

describe('first-admin', () => {
  it('đọc tên đăng nhập và họ tên, bỏ khoảng trắng hai đầu', () => {
    expect(parseFirstAdminArgs(['--username', 'quantri.chinh', '--full-name', '  Nguyễn Văn Quản Trị  '])).toEqual({
      username: 'quantri.chinh',
      fullName: 'Nguyễn Văn Quản Trị',
    });
    expect(parseFirstAdminArgs(['--username=admin_01', '--full-name=Quản trị'])).toEqual({
      username: 'admin_01',
      fullName: 'Quản trị',
    });
  });

  it('thiếu tham số: báo cách dùng', () => {
    expect(() => parseFirstAdminArgs([])).toThrow(/--username/);
    expect(() => parseFirstAdminArgs(['--username', 'admin01'])).toThrow(/--full-name/);
  });

  it('tên đăng nhập sai định dạng như USR-02', () => {
    expect(() => parseFirstAdminArgs(['--username', 'ab', '--full-name', 'A'])).toThrow(/3 đến 50 ký tự/);
    expect(() => parseFirstAdminArgs(['--username', 'quản.trị', '--full-name', 'A'])).toThrow(/3 đến 50 ký tự/);
  });

  it('họ tên rỗng hoặc quá 100 ký tự', () => {
    expect(() => parseFirstAdminArgs(['--username', 'admin01', '--full-name', '   '])).toThrow(/Họ tên/);
    expect(() => parseFirstAdminArgs(['--username', 'admin01', '--full-name', 'a'.repeat(101)])).toThrow(/Họ tên/);
  });

  it('không nhận mật khẩu qua tham số (lộ trong lịch sử lệnh), không nhận tham số lạ', () => {
    expect(() => parseFirstAdminArgs(['--username', 'admin01', '--full-name', 'A', '--password', 'x'])).toThrow();
  });

  it('nhật ký tạo quản trị viên đầu tiên ghi vai trò bằng tiếng Việt', async () => {
    // Chưa có quản trị viên, tên chưa dùng, thêm tài khoản trả id u1
    const query = jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'u1' }]).mockResolvedValue([]);
    const logSystem = jest.fn();
    await createFirstAdmin({ query } as unknown as EntityManager, { logSystem } as unknown as AuditLogsService, {
      username: 'quantri.chinh',
      fullName: 'Quản trị',
    });
    expect(logSystem).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ summary: 'Tạo tài khoản quản trị đầu tiên quantri.chinh (Quản trị hệ thống)' }),
    );
  });

  // Mật khẩu mẫu hiện tại (ashes1234) và mật khẩu mẫu cũ (Abc@12345): CSDL dựng từ seed cũ vẫn phải bị cảnh báo
  const SEED_HASH = '$2b$10$rf74jJ5z697FTFJwItlQS.JSw.9StmWZyVLTWvjOTdhqJYRsHG70W';
  const OLD_SEED_HASH = '$2a$10$Ygt8Y7ydhzmtkauYOQTof.jJ/GOWBIISkN40WzQzeQV3KoSbamARe';

  it('nhận ra mật khẩu mẫu của seed.sql, kể cả mật khẩu mẫu cũ', () => {
    expect(isSeedPasswordHash(SEED_HASH)).toBe(true);
    expect(isSeedPasswordHash(OLD_SEED_HASH)).toBe(true);
    expect(isSeedPasswordHash('$2a$12$khac')).toBe(false);
  });

  it('tìm tài khoản còn dùng mật khẩu mẫu mới hoặc cũ', async () => {
    const query = jest.fn().mockResolvedValue([{ username: 'quanly01' }]);
    await expect(findDefaultPasswordAccounts({ query } as unknown as EntityManager)).resolves.toEqual(['quanly01']);
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain('password_hash = any($1)');
    expect(params[0]).toEqual(expect.arrayContaining([SEED_HASH, OLD_SEED_HASH]));
  });
});
