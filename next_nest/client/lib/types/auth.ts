export type Role = "SYSTEM_ADMIN" | "OWNER" | "MANAGER" | "ACCOUNTANT" | "TENANT"

export type UserStatus = "ACTIVE" | "READ_ONLY" | "LOCKED"

export type TenantInfo = {
  roomId: string
  roomCode: string
  contractId: string
  occupantId: string
  readOnlyUntil: string | null
}

/** User trả về khi đăng nhập và khi lấy thông tin người dùng hiện tại. */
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

export const canViewOccupancyReport = (roles?: Role[]) => hasAnyRole(roles, ["OWNER", "MANAGER"])
export const canViewRooms = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER", "ACCOUNTANT"])

export const canManageRooms = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER"])

export const canViewContracts = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER", "ACCOUNTANT"])

export const isTenant = (roles?: Role[]) => hasAnyRole(roles, ["TENANT"])

export const canManageUsers = (roles?: Role[]) => hasAnyRole(roles, ["SYSTEM_ADMIN"])

export const canViewPayments = (roles?: Role[]) => hasAnyRole(roles, ["ACCOUNTANT", "MANAGER", "OWNER"])

export const canRecordPayments = (roles?: Role[]) => hasAnyRole(roles, ["ACCOUNTANT"])

export const canDecidePaymentCancellations = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER"])

export const canViewBilling = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER", "OWNER", "ACCOUNTANT"])

export const canScheduleBilling = (roles?: Role[]) => hasAnyRole(roles, ["ACCOUNTANT"])

export const canIssueInvoices = (roles?: Role[]) => hasAnyRole(roles, ["MANAGER"])

/** Vai trò hiển thị dưới tên người dùng; tài khoản nhiều vai trò lấy vai trò vận hành chính. */
export function formatPrimaryRole(roles: Role[] | undefined): string {
  const priority: Role[] = ["MANAGER", "OWNER", "ACCOUNTANT", "SYSTEM_ADMIN", "TENANT"]
  const primary = priority.find((role) => roles?.includes(role))
  return primary ? ROLE_LABELS[primary] : "Người dùng"
}

/** Trang đầu tiên sau khi đăng nhập, theo vai trò. */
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
