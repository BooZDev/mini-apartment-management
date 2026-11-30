import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateUserPayload,
  CreateUserResult,
  UpdateRolesPayload,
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
