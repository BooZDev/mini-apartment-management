import type { Metadata } from "next"
import { LoginPage } from "@/components/auth/login-page"

export const metadata: Metadata = {
  title: "Đăng nhập",
  description: "Đăng nhập vào phần mềm quản lý chung cư mini ASHES.",
}

export default function Login() {
  return <LoginPage />
}
