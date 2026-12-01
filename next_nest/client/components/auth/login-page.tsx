"use client"

import { Info, LogIn, ShieldCheck } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { AshesMark } from "@/components/brand/ashes-mark"
import { PasswordInput } from "@/components/password-input"
import { ThemeToggle } from "@/components/theme-toggle"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { useCurrentUser, useLogin } from "@/hooks/use-auth"
import { errorMessage } from "@/lib/api"
import { homePathFor, safeNextPath, type User } from "@/lib/types/auth"

/** Trang cần vào sau đăng nhập: trang đang mở dở (tham số `next`) hoặc trang chính của vai trò. */
function targetAfterLogin(user: User): string {
  if (user.mustChangePassword) return "/change-password"
  const next = safeNextPath(new URLSearchParams(window.location.search).get("next"))
  return next ?? homePathFor(user)
}

/** M01: màn đăng nhập (US-01). */
export function LoginPage() {
  const router = useRouter()
  const { data: currentUser, isPending } = useCurrentUser()

  // Đã đăng nhập thì không hiện lại form
  useEffect(() => {
    if (currentUser) router.replace(targetAfterLogin(currentUser))
  }, [currentUser, router])

  return (
    <div className="flex min-h-svh flex-1 flex-col bg-background">
      <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <AshesMark className="size-9" />
          <div className="leading-tight">
            <p className="text-base font-extrabold tracking-[0.18em] text-primary">ASHES</p>
            <p className="text-xs text-muted-foreground">Phần mềm quản lý chung cư mini</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-md border border-primary/20 bg-secondary px-2.5 py-1 text-xs font-medium text-primary sm:inline-flex">
            <ShieldCheck className="size-3.5" />
            Kết nối bảo mật
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {isPending || currentUser ? <Spinner className="size-6 text-primary" /> : <LoginForm />}
      </main>

      <footer className="shrink-0 border-t px-4 py-4 text-xs text-muted-foreground sm:px-8">
        © 2026 ASHES. Thông tin trong hệ thống chỉ dùng nội bộ.
      </footer>
    </div>
  )
}

function LoginForm() {
  const router = useRouter()
  const login = useLogin()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [formError, setFormError] = useState<string | null>(null)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    if (!username.trim() || !password) {
      setFormError("Vui lòng nhập tên đăng nhập và mật khẩu!")
      return
    }
    login.mutate(
      { username: username.trim(), password },
      {
        onSuccess: (user) => {
          toast.success(`Xin chào, ${user.fullName}!`)
          router.replace(targetAfterLogin(user))
        },
        // Sai tài khoản, bị khóa, bị tạm chặn: dùng đúng thông báo của API
        onError: (err) => setFormError(errorMessage(err, "Không đăng nhập được, vui lòng thử lại")),
      },
    )
  }

  return (
    <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <AshesMark className="mb-3 size-14" />
        <p className="text-xs font-semibold tracking-[0.25em] text-primary">ASHES</p>
        <h1 className="mt-1.5 text-2xl font-bold">Đăng nhập</h1>
        <p className="mt-1 text-sm text-muted-foreground">Vui lòng đăng nhập để sử dụng hệ thống.</p>
      </div>

      {formError && (
        <Alert variant="destructive" role="alert" className="mb-4">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="login-username">Tên đăng nhập</Label>
            <span className="text-xs text-muted-foreground">Bắt buộc</span>
          </div>
          <Input
            id="login-username"
            autoComplete="username"
            autoFocus
            placeholder="Nhập tên đăng nhập"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-10"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="login-password">Mật khẩu</Label>
            <span className="text-xs text-muted-foreground">Bắt buộc</span>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-10"
          />
        </div>
        <Button type="submit" disabled={login.isPending} className="h-10 w-full">
          <LogIn className="size-4" />
          {login.isPending ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>
      </form>

      <div className="mt-6 flex gap-2.5 rounded-xl bg-secondary/70 p-3.5 text-xs leading-relaxed text-secondary-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          Quên mật khẩu? Người thuê liên hệ Ban quản lý tòa nhà, nhân viên liên hệ Quản trị hệ thống để được cấp mật
          khẩu tạm. Hệ thống không có chức năng tự đăng ký tài khoản.
        </p>
      </div>

      {/* Chỉ khi chạy next dev; bản build production bỏ hẳn đoạn này */}
      {process.env.NODE_ENV === "development" && (
        <Link
          href="/dev/login"
          className="mt-4 block text-center text-xs font-medium text-primary underline-offset-4 hover:underline"
        >
          Đăng nhập nhanh tài khoản thử (chỉ khi phát triển)
        </Link>
      )}
    </div>
  )
}
