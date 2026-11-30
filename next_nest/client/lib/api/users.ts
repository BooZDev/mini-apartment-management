import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateUserPayload,
  CreateUserResult,
  LockUserPayload,
  ResetPasswordResult,
  UpdateRolesPayload,
  UpdateUserPayload,
  User,
  UsersQueryParams,
} from "@/lib/types/users"

// USR-01
export async function getUsers(params: UsersQueryParams = {}): Promise<Paginated<User>> {
  const res = await api.get<Paginated<User>>("/users", {
    params: { ...params, q: params.q?.trim() || undefined },
  })
  return res.data
}

// USR-02
export async function createUser(payload: CreateUserPayload): Promise<CreateUserResult> {
  const res = await api.post<ApiData<CreateUserResult>>("/users", payload)
  return res.data.data
}

// USR-05: danh sách gửi lên thay thế toàn bộ vai trò hiện có
export async function replaceUserRoles(userId: string, payload: UpdateRolesPayload): Promise<User> {
  const res = await api.put<ApiData<User>>(`/users/${userId}/roles`, payload)
  return res.data.data
}

// USR-03
export async function getUser(userId: string): Promise<User> {
  const res = await api.get<ApiData<User>>(`/users/${userId}`)
  return res.data.data
}

// USR-04
export async function updateUser(userId: string, payload: UpdateUserPayload): Promise<User> {
  const res = await api.patch<ApiData<User>>(`/users/${userId}`, payload)
  return res.data.data
}

// USR-06: khóa thì mọi phiên của tài khoản bị hủy ngay
export async function lockUser(userId: string, payload: LockUserPayload = {}): Promise<User> {
  const res = await api.post<ApiData<User>>(`/users/${userId}/lock`, payload)
  return res.data.data
}

// USR-07
export async function unlockUser(userId: string, payload: LockUserPayload = {}): Promise<User> {
  const res = await api.post<ApiData<User>>(`/users/${userId}/unlock`, payload)
  return res.data.data
}

// USR-08: Quản lý chỉ đặt lại cho tài khoản người thuê
export async function resetUserPassword(userId: string): Promise<ResetPasswordResult> {
  const res = await api.post<ApiData<ResetPasswordResult>>(`/users/${userId}/reset-password`)
  return res.data.data
}
