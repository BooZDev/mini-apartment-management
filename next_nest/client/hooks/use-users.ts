"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createUser, getUser, getUsers, lockUser, replaceUserRoles, unlockUser, updateUser } from "@/lib/api/users"
import type {
  CreateUserPayload,
  LockUserPayload,
  UpdateRolesPayload,
  UpdateUserPayload,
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

// USR-03
export function useUser(userId: string | null) {
  return useQuery({
    queryKey: userKeys.detail(userId ?? ""),
    queryFn: () => getUser(userId as string),
    enabled: Boolean(userId),
  })
}

// Mọi mutation làm mới cả danh sách lẫn chi tiết (cùng tiền tố ["users"])
function useUserMutation<TVars, TData>(fn: (vars: TVars) => Promise<TData>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useCreateUser() {
  return useUserMutation((payload: CreateUserPayload) => createUser(payload))
}

export function useUpdateUser() {
  return useUserMutation(({ userId, payload }: { userId: string; payload: UpdateUserPayload }) =>
    updateUser(userId, payload),
  )
}

export function useReplaceUserRoles() {
  return useUserMutation(({ userId, payload }: { userId: string; payload: UpdateRolesPayload }) =>
    replaceUserRoles(userId, payload),
  )
}

export function useLockUser() {
  return useUserMutation(({ userId, payload }: { userId: string; payload: LockUserPayload }) =>
    lockUser(userId, payload),
  )
}

export function useUnlockUser() {
  return useUserMutation(({ userId, payload }: { userId: string; payload: LockUserPayload }) =>
    unlockUser(userId, payload),
  )
}
