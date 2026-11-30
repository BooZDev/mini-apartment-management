"use client"

import { useQueryClient } from "@tanstack/react-query"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { PasswordInput } from "@/components/password-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { authKeys } from "@/hooks/use-auth"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import { changePassword } from "@/lib/api/auth"
import { homePathFor, type User } from "@/lib/types/auth"

const breadcrumbs = [{ label: "Tài khoản & Hệ thống" }, { label: "Đổi mật khẩu" }]
const strengthMessage = "Mật khẩu mới cần ít nhất 8 ký tự, gồm cả chữ và số, khác mật khẩu cũ"

export function ChangePasswordPage() {
  return (
    <AuthGate breadcrumbs={breadcrumbs} allowPasswordChange>
      {(user) => <ChangePasswordForm key={user.id} user={user} />}
    </AuthGate>
  )
}

function ChangePasswordForm({ user }: { user: User }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const submitting = useRef(false)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState("")
  const [formVersion, setFormVersion] = useState(0)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return

    const data = new FormData(event.currentTarget)
    const currentPassword = String(data.get("currentPassword") ?? "")
    const newPassword = String(data.get("newPassword") ?? "")
    const confirmation = String(data.get("confirmation") ?? "")
    setErrors({})
    setMessage("")

    if (!currentPassword || !newPassword || !confirmation) {
      setMessage("Vui lòng nhập đầy đủ mật khẩu hiện tại, mật khẩu mới và xác nhận!")
      return
    }
    if (newPassword !== confirmation) {
      setErrors({ confirmation: "Xác nhận mật khẩu không khớp!" })
      return
    }
    if (newPassword === currentPassword || newPassword.length < 8 || !/\p{L}/u.test(newPassword) || !/\p{N}/u.test(newPassword)) {
      setErrors({ newPassword: strengthMessage })
      return
    }
    if (new TextEncoder().encode(newPassword).length > 72) {
      setErrors({ newPassword: "Mật khẩu mới không được vượt quá 72 byte." })
      return
    }

    submitting.current = true
    setPending(true)
    try {
      await changePassword(currentPassword, newPassword)
      await queryClient.cancelQueries({ queryKey: authKeys.me })
      queryClient.setQueryData<User | null>(authKeys.me, (current) =>
        current?.id === user.id ? { ...current, mustChangePassword: false } : current,
      )
      void queryClient.invalidateQueries({ queryKey: authKeys.me })
      setFormVersion((value) => value + 1)
      toast.success("Đổi mật khẩu thành công!")
      // Lần đầu đăng nhập bằng mật khẩu tạm: đổi xong thì vào trang chính của vai trò
      if (user.mustChangePassword) router.replace(homePathFor({ ...user, mustChangePassword: false }))
    } catch (error) {
      const code = errorCode(error)
      const fields = Object.fromEntries(fieldErrors(error).map(({ field, message }) => [field, message]))
      if (code === "WRONG_CURRENT_PASSWORD") fields.currentPassword = errorMessage(error)
      if (code === "WEAK_PASSWORD") fields.newPassword = errorMessage(error)
      if (fields.currentPassword || fields.newPassword) setErrors(fields)
      else setMessage(errorMessage(error, "Không đổi được mật khẩu. Vui lòng thử lại."))
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <div className="w-full max-w-xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Đổi mật khẩu</h1>
        <p className="text-sm text-muted-foreground">
          {user.mustChangePassword ? "Thiết lập mật khẩu mới để tiếp tục sử dụng hệ thống." : "Cập nhật mật khẩu cho tài khoản của bạn."}
        </p>
      </div>
      <Card>
        <CardContent>
          <form key={formVersion} onSubmit={submit} noValidate className="space-y-4">
            {user.mustChangePassword && (
              <Alert>
                <AlertDescription>
                  Bạn đang dùng mật khẩu tạm được cấp. Hãy nhập mật khẩu đó và thiết lập mật khẩu mới.
                </AlertDescription>
              </Alert>
            )}
            {message && <Alert variant="destructive" role="alert"><AlertDescription>{message}</AlertDescription></Alert>}
            <fieldset disabled={pending} className="space-y-4">
              <PasswordField id="currentPassword" label={user.mustChangePassword ? "Mật khẩu tạm hiện tại" : "Mật khẩu hiện tại"} autoComplete="current-password" error={errors.currentPassword} />
              <PasswordField id="newPassword" label="Mật khẩu mới" autoComplete="new-password" error={errors.newPassword}
                hint="Ít nhất 8 ký tự, gồm chữ và số, khác mật khẩu hiện tại." />
              <PasswordField id="confirmation" label="Xác nhận mật khẩu mới" autoComplete="new-password" error={errors.confirmation} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit">{pending ? "Đang lưu…" : user.mustChangePassword ? "Kích hoạt tài khoản" : "Lưu mật khẩu"}</Button>
                {!user.mustChangePassword && <Button variant="outline" asChild><Link href="/">Hủy bỏ</Link></Button>}
              </div>
            </fieldset>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function PasswordField({ id, label, autoComplete, error, hint }: {
  id: string
  label: string
  autoComplete: "current-password" | "new-password"
  error?: string
  hint?: string
}) {
  const descriptionId = error || hint ? `${id}-description` : undefined
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label} *</Label>
      <PasswordInput id={id} name={id} autoComplete={autoComplete} maxLength={200}
        required aria-invalid={Boolean(error)} aria-describedby={descriptionId} />
      {(error || hint) && (
        <p id={descriptionId} role={error ? "alert" : undefined}
          className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {error || hint}
        </p>
      )}
    </div>
  )
}
