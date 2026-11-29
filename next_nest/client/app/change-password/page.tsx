import type { Metadata } from "next"
import { ChangePasswordPage } from "@/components/auth/change-password-page"

export const metadata: Metadata = { title: "Đổi mật khẩu" }

export default function Page() {
  return <ChangePasswordPage />
}
