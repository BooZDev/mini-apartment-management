import type { Metadata } from "next"
import { AccountPageClient } from "@/components/account/account-page-client"

export const metadata: Metadata = {
  title: "Thông tin tài khoản",
  description: "Thông tin tài khoản đang đăng nhập, cập nhật số điện thoại và email.",
}

export default function AccountPage() {
  return <AccountPageClient />
}
