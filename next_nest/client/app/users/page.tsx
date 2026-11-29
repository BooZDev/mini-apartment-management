import type { Metadata } from "next"
import { UsersPageClient } from "@/components/users/users-page-client"

export const metadata: Metadata = {
  title: "Tài khoản nhân viên",
  description: "Tạo tài khoản nhân viên và gán vai trò.",
}

export default function UsersPage() {
  return <UsersPageClient />
}
