import { api, type ApiData } from "@/lib/api"
import type { User } from "@/lib/types/auth"

export async function getMe(): Promise<User> {
  const res = await api.get<ApiData<User>>("/auth/me")
  return res.data.data
}

export async function login(payload: { username: string; password: string }): Promise<User> {
  const res = await api.post<ApiData<User>>("/auth/login", payload)
  return res.data.data
}

export async function logout(): Promise<void> {
  await api.post("/auth/logout")
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api.post("/auth/change-password", { currentPassword, newPassword })
}

// Chỉ gửi trường cần đổi; `null` là xóa
export async function updateProfile(payload: { phone?: string | null; email?: string | null }): Promise<User> {
  const res = await api.patch<ApiData<User>>("/me/profile", payload)
  return res.data.data
}
