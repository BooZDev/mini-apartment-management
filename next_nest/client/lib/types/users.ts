import type { Role, User } from "@/lib/types/auth"

// User dùng chung khuôn với thông tin người dùng hiện tại
export type { User }

/** Vai trò nhân viên gán được khi tạo tài khoản hoặc gán lại vai trò (không có TENANT). */
export type StaffRole = Exclude<Role, "TENANT">

export const STAFF_ROLES = ["SYSTEM_ADMIN", "OWNER", "MANAGER", "ACCOUNTANT"] as const satisfies readonly StaffRole[]

export type UsersQueryParams = {
  q?: string
  role?: Role
  status?: User["status"]
  page?: number
  pageSize?: number
  sort?: string
}

export type UserSortField = "username" | "fullName" | "createdAt" | "lastLoginAt"

export type CreateUserPayload = {
  username: string
  fullName: string
  phone?: string | null
  email?: string | null
  roles: StaffRole[]
}

// Mật khẩu tạm chỉ trả một lần
export type CreateUserResult = {
  user: User
  temporaryPassword: string
}

// Chỉ gửi trường cần đổi, null để xóa SĐT hoặc email
export type UpdateUserPayload = {
  fullName?: string
  phone?: string | null
  email?: string | null
}

export type LockUserPayload = {
  reason?: string | null
}

export type UpdateRolesPayload = {
  roles: StaffRole[]
}

export const USER_STATUS_LABELS: Record<User["status"], string> = {
  ACTIVE: "Hoạt động",
  READ_ONLY: "Chỉ đọc",
  LOCKED: "Đã khóa",
}

export const USER_STATUS_OPTIONS = (Object.keys(USER_STATUS_LABELS) as User["status"][]).map((value) => ({
  value,
  label: USER_STATUS_LABELS[value],
}))

// Mật khẩu tạm chỉ trả một lần
export type ResetPasswordResult = {
  temporaryPassword: string
}
