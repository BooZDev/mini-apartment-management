"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createUser, getUsers, replaceUserRoles } from "@/lib/api/users"
import type { CreateUserPayload, UpdateRolesPayload, UsersQueryParams } from "@/lib/types/users"

export const userKeys = {
  all: ["users"] as const,
  list: (params: UsersQueryParams) => ["users", "list", params] as const,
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
