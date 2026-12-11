export enum Role {
  SYSTEM_ADMIN = 'SYSTEM_ADMIN',
  OWNER = 'OWNER',
  MANAGER = 'MANAGER',
  ACCOUNTANT = 'ACCOUNTANT',
  TENANT = 'TENANT',
}

// Vai trò của tài khoản nhân viên, gán được khi tạo tài khoản hoặc gán lại vai trò
export const STAFF_ROLES = [
  Role.SYSTEM_ADMIN,
  Role.OWNER,
  Role.MANAGER,
  Role.ACCOUNTANT,
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

// Tên vai trò bằng tiếng Việt cho nội dung người dùng đọc (tóm tắt nhật ký), trùng nhãn ở client
export const ROLE_LABELS: Record<Role, string> = {
  [Role.SYSTEM_ADMIN]: 'Quản trị hệ thống',
  [Role.OWNER]: 'Chủ nhà',
  [Role.MANAGER]: 'Quản lý',
  [Role.ACCOUNTANT]: 'Kế toán',
  [Role.TENANT]: 'Người thuê',
};

export const roleNames = (roles: readonly Role[]) => roles.map((role) => ROLE_LABELS[role]).join(', ');
