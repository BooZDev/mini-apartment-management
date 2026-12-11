"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { authKeys } from "@/hooks/use-auth"
import {
  createUser,
  getUser,
  getUsers,
  lockUser,
  replaceUserRoles,
  resetUserPassword,
  unlockUser,
  updateUser,
} from "@/lib/api/users"
import type {
  CreateUserPayload,
  LockUserPayload,
  UpdateRolesPayload,
  UpdateUserPayload,
  User,
  UsersQueryParams,
} from "@/lib/types/users"

export const userKeys = {
  all: ["users"] as const,
  list: (params: UsersQueryParams) => ["users", "list", params] as const,
  detail: (userId: string) => ["users", "detail", userId] as const,
}

export function useUsers(params: UsersQueryParams, enabled = true) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: () => getUsers(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateUserPayload) => createUser(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useReplaceUserRoles() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, payload }: { userId: string; payload: UpdateRolesPayload }) =>
      replaceUserRoles(userId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useUser(userId: string | null) {
  return useQuery({
    queryKey: userKeys.detail(userId ?? ""),
    queryFn: () => getUser(userId!),
    enabled: Boolean(userId),
  })
}

/** Cập nhật xong thì làm mới danh sách; sửa chính mình thì làm mới cả thông tin người dùng hiện tại. */
function useUserMutation<TVars>(mutationFn: (vars: TVars) => Promise<User>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (user) => {
      queryClient.setQueryData(userKeys.detail(user.id), user)
      const me = queryClient.getQueryData<User | null>(authKeys.me)
      if (me?.id === user.id) void queryClient.invalidateQueries({ queryKey: authKeys.me })
      return queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  })
}

export function useUpdateUser() {
  return useUserMutation(({ userId, payload }: { userId: string; payload: UpdateUserPayload }) =>
    updateUser(userId, payload),
  )
}

export function useSetUserLocked() {
  return useUserMutation(({ userId, locked, payload }: { userId: string; locked: boolean; payload: LockUserPayload }) =>
    locked ? lockUser(userId, payload) : unlockUser(userId, payload),
  )
}

export function useResetUserPassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => resetUserPassword(userId),
    // Tài khoản chuyển sang phải đổi mật khẩu
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}
