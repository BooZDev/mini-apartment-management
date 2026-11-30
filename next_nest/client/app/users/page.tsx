import type { Metadata } from "next"
import { UsersPageClient } from "@/components/users/users-page-client"

export const metadata: Metadata = {
  title: "Quản lý tài khoản",
  description: "Xem mọi tài khoản, tạo tài khoản nhân viên và gán vai trò.",
}

export default function UsersPage() {
  return <UsersPageClient />
}
