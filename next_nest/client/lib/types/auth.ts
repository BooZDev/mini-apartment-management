export type Role = "SYSTEM_ADMIN" | "OWNER" | "MANAGER" | "ACCOUNTANT" | "TENANT"

export type UserStatus = "ACTIVE" | "READ_ONLY" | "LOCKED"

export type TenantInfo = {
  roomId: string
  roomCode: string
  contractId: string
  occupantId: string
  readOnlyUntil: string | null
}

/** User của AUTH-01, AUTH-03. */
export type User = {
  id: string
  username: string
  fullName: string
  phone: string | null
  email: string | null
  roles: Role[]
  status: UserStatus
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
  tenant: TenantInfo | null
}

export const ROLE_LABELS: Record<Role, string> = {
  SYSTEM_ADMIN: "Quản trị hệ thống",
  OWNER: "Chủ nhà",
  MANAGER: "Quản lý",
  ACCOUNTANT: "Kế toán",
  TENANT: "Người thuê",
}

export function hasAnyRole(roles: Role[] | undefined, allowed: Role[]): boolean {
  return Boolean(roles?.some((role) => allowed.includes(role)))
}

// ROOM-01, ROOM-03
export const canViewOccupancyReport = (roles?: Role[]) => hasAnyRole(roles, ["OWNER", "MANAGER"])
export const canViewRooms = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER", "ACCOUNTANT"])

// ROOM-02, ROOM-04
export const canManageRooms = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER"])

// CTR-01, CTR-03
export const canViewContracts = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER", "ACCOUNTANT"])

// TEN-01..TEN-08
export const isTenant = (roles?: Role[]) => hasAnyRole(roles, ["TENANT"])

// USR-01..USR-05 (US-04)
export const canManageUsers = (roles?: Role[]) => hasAnyRole(roles, ["SYSTEM_ADMIN"])

// PAY-02, PAY-03, INV-01, INV-02 (US-18)
export const canViewPayments = (roles?: Role[]) => hasAnyRole(roles, ["ACCOUNTANT", "MANAGER", "OWNER"])

// PAY-01 (US-18: chỉ Kế toán được ghi nhận thanh toán)
export const canRecordPayments = (roles?: Role[]) => hasAnyRole(roles, ["ACCOUNTANT"])

// PAY-07, PAY-08 (US-20: Quản lý hoặc Chủ nhà duyệt, từ chối yêu cầu hủy thanh toán)
export const canDecidePaymentCancellations = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER"])

// BIL-01, BIL-03, SET-01, INV-01, INV-02 (US-15)
export const canViewBilling = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER", "ACCOUNTANT"])

// BIL-02, BIL-08, SET-02 (US-15: Kế toán lên lịch kỳ thu & thiết lập mặc định)
export const canScheduleBilling = (roles?: Role[]) => hasAnyRole(roles, ["ACCOUNTANT"])

// BIL-04, BIL-05 (US-15: Quản lý xem trước & phát hành hóa đơn)
export const canIssueInvoices = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER"])

/** Vai trò hiển thị dưới tên người dùng; tài khoản nhiều vai trò lấy vai trò vận hành chính. */
export function formatPrimaryRole(roles: Role[] | undefined): string {
  const priority: Role[] = ["MANAGER", "OWNER", "ACCOUNTANT", "SYSTEM_ADMIN", "TENANT"]
  const primary = priority.find((role) => roles?.includes(role))
  return primary ? ROLE_LABELS[primary] : "Người dùng"
}

/** Trang đầu tiên sau khi đăng nhập, theo vai trò (AC-01-01, AC-01-06). */
export function homePathFor(user: Pick<User, "roles" | "mustChangePassword">): string {
  if (user.mustChangePassword) return "/change-password"
  if (canViewRooms(user.roles)) return "/rooms"
  if (isTenant(user.roles)) return "/contracts"
  if (canManageUsers(user.roles)) return "/users"
  return "/account"
}

/** Chỉ quay lại đường dẫn nội bộ, tránh chuyển hướng ra trang ngoài qua tham số `next`. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null
  if (next === "/login" || next.startsWith("/login?")) return null
  return next
}
