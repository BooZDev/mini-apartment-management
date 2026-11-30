import type { Role, User } from "@/lib/types/auth"

// USR-01..USR-05: User dùng chung khuôn với AUTH-03
export type { User }

/** Vai trò nhân viên gán được ở USR-02, USR-05 (không có TENANT). */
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

// USR-02
export type CreateUserPayload = {
  username: string
  fullName: string
  phone?: string | null
  email?: string | null
  roles: StaffRole[]
}

// USR-02: mật khẩu tạm chỉ trả một lần
export type CreateUserResult = {
  user: User
  temporaryPassword: string
}

// USR-04: chỉ gửi trường cần đổi, null để xóa SĐT hoặc email
export type UpdateUserPayload = {
  fullName?: string
  phone?: string | null
  email?: string | null
}

// USR-06, USR-07
export type LockUserPayload = {
  reason?: string | null
}

// USR-05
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

// USR-08: mật khẩu tạm chỉ trả một lần
export type ResetPasswordResult = {
  temporaryPassword: string
}
