"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { getMe, login, logout, updateProfile } from "@/lib/api/auth"
import type { User } from "@/lib/types/auth"

export const authKeys = {
  me: ["auth", "me"] as const,
}

// ; `null` sau khi đăng xuất
export function useCurrentUser() {
  return useQuery<User | null>({
    queryKey: authKeys.me,
    queryFn: getMe,
    retry: false,
    staleTime: 60_000,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" })
      queryClient.setQueryData(authKeys.me, user)
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: logout,
    onSettled: () => {
      // Không để lại dữ liệu của phiên cũ cho người đăng nhập sau; tải lại hẳn trang đăng nhập
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" })
      window.location.replace("/login")
    },
  })
}

// Giữ nguyên phần `tenant` của thông tin người dùng hiện tại, chỉ thay số điện thoại và email
export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData<User | null>(authKeys.me, (current) =>
        current ? { ...current, phone: updated.phone, email: updated.email } : current,
      )
    },
  })
}
