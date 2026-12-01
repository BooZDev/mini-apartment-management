import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { DevLoginPage } from "@/components/dev/dev-login-page"

export const metadata: Metadata = {
  title: "Đăng nhập nhanh",
  robots: { index: false, follow: false },
}

// Mật khẩu chung của tài khoản thử (supabase/seed.sql, pnpm db:demo); đổi bằng DEV_LOGIN_PASSWORD.
// Chỉ nằm ở phía server, không đóng gói vào mã giao diện.
const DEV_PASSWORD = process.env.DEV_LOGIN_PASSWORD ?? "Abc@12345"

/** Đăng nhập nhanh tài khoản thử: chỉ có khi chạy next dev, bản build production trả 404. */
export default function DevLogin() {
  if (process.env.NODE_ENV !== "development") notFound()
  return <DevLoginPage password={DEV_PASSWORD} />
}
