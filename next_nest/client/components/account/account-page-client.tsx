"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, CalendarClock, DoorOpen, FileText, Info, KeyRound, LogIn, Mail, Phone, Save, Undo2, UserRound } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { UserStatusBadge } from "@/components/users/user-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useUpdateProfile } from "@/hooks/use-auth"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import { formatVnDate, formatVnDateTime } from "@/lib/format"
import { isTenant, ROLE_LABELS, type User } from "@/lib/types/auth"
import { profileFormSchema, type ProfileFormInput, type ProfileFormValues } from "@/lib/validations/profile.schema"

const BREADCRUMBS = [{ label: "Tài khoản & Hệ thống" }, { label: "Thông tin tài khoản" }]

export function AccountPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS}>
      {(user) => <AccountContent user={user} />}
    </AuthGate>
  )
}

function initialsOf(fullName: string) {
  return fullName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  )
}

function AccountContent({ user }: { user: User }) {
  const tenant = isTenant(user.roles) ? user.tenant : null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Thông tin tài khoản</h1>
        <p className="mt-1 text-sm text-muted-foreground">Thông tin đăng nhập, vai trò và cách liên hệ với bạn.</p>
      </div>

      <section className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-xs sm:flex-row sm:items-center">
        <Avatar className="size-16 shrink-0">
          <AvatarFallback className="bg-primary text-xl font-semibold text-primary-foreground">
            {initialsOf(user.fullName)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold">{user.fullName}</h2>
            <UserStatusBadge status={user.status} />
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">@{user.username}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {user.roles.map((role) => (
              <Badge key={role} variant="secondary" className="h-6 rounded-md px-2.5 text-xs font-medium text-primary">
                {ROLE_LABELS[role]}
              </Badge>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ProfileForm key={user.id} user={user} />
        </div>

        <div className="space-y-6">
          <Card className="gap-3 rounded-2xl shadow-xs">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="size-4 text-primary" />
                Đăng nhập và bảo mật
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="divide-y">
                <InfoRow icon={UserRound} label="Tên đăng nhập" value={user.username} />
                <InfoRow icon={LogIn} label="Lần đăng nhập gần nhất" value={formatVnDateTime(user.lastLoginAt)} />
                <InfoRow icon={CalendarClock} label="Ngày tạo tài khoản" value={formatVnDateTime(user.createdAt)} />
              </div>
              <Button asChild variant="outline" className="mt-3 h-9 w-full">
                <Link href="/change-password">
                  <KeyRound className="size-4" />
                  Đổi mật khẩu
                </Link>
              </Button>
            </CardContent>
          </Card>

          {tenant && (
            <Card className="gap-3 rounded-2xl shadow-xs">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <DoorOpen className="size-4 text-primary" />
                  Phòng đang thuê
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold tracking-tight text-primary">{tenant.roomCode}</p>
                {tenant.readOnlyUntil && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Chỉ xem được đến hết ngày {formatVnDate(tenant.readOnlyUntil)}
                  </p>
                )}
                <Button asChild variant="outline" className="mt-4 h-9 w-full">
                  <Link href="/contracts">
                    <FileText className="size-4" />
                    Xem hợp đồng thuê
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

/** USR-09: tự cập nhật số điện thoại và email; họ tên do người quản lý tài khoản sửa. */
function ProfileForm({ user }: { user: User }) {
  const readOnly = user.status === "READ_ONLY"
  const [serverError, setServerError] = useState<string | null>(null)
  const updateMutation = useUpdateProfile()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { phone: user.phone ?? "", email: user.email ?? "" },
  })

  const onSubmit = (values: ProfileFormValues) => {
    setServerError(null)
    const payload: { phone?: string | null; email?: string | null } = {}
    if (values.phone !== (user.phone ?? "")) payload.phone = values.phone || null
    if (values.email !== (user.email ?? "")) payload.email = values.email || null
    if (Object.keys(payload).length === 0) {
      toast.info("Thông tin chưa thay đổi")
      return
    }

    updateMutation.mutate(payload, {
      onSuccess: (updated) => {
        // Giá trị đã lưu thành mốc mới để nút Lưu, Hoàn tác tắt lại
        reset({ phone: updated.phone ?? "", email: updated.email ?? "" })
        toast.success("Cập nhật thông tin liên hệ thành công!")
      },
      onError: (err) => {
        const fields = fieldErrors(err).filter((d) => d.field === "phone" || d.field === "email")
        for (const detail of fields) setError(detail.field as keyof ProfileFormInput, { message: detail.message })
        if (fields.length === 0 || errorCode(err) !== "VALIDATION_ERROR") {
          setServerError(errorMessage(err, "Không cập nhật được thông tin, vui lòng thử lại"))
        }
      },
    })
  }

  const pending = updateMutation.isPending

  return (
    <Card className="gap-4 rounded-2xl shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserRound className="size-4 text-primary" />
          Thông tin liên hệ
        </CardTitle>
        <CardDescription>Số điện thoại và email dùng để liên hệ và gửi thông báo cho bạn.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {readOnly && (
            <Alert>
              <Info className="size-4" />
              <AlertDescription>
                Hợp đồng đã kết thúc nên tài khoản chỉ còn quyền xem, không sửa được thông tin liên hệ.
              </AlertDescription>
            </Alert>
          )}
          {serverError && (
            <Alert variant="destructive" role="alert">
              <AlertCircle className="size-4" />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="profile-full-name">Họ tên</Label>
            <Input id="profile-full-name" value={user.fullName} disabled readOnly className="h-10" />
            <p className="text-xs text-muted-foreground">
              {isTenant(user.roles)
                ? "Họ tên theo hợp đồng thuê. Liên hệ ban quản lý nếu cần sửa."
                : "Liên hệ Quản trị hệ thống nếu cần sửa họ tên."}
            </p>
          </div>

          <fieldset disabled={readOnly || pending} className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">Số điện thoại</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="profile-phone"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="Ví dụ: 0912345678"
                  aria-invalid={Boolean(errors.phone)}
                  className="h-10 pl-9"
                  {...register("phone")}
                />
              </div>
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="profile-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Ví dụ: ten@example.com"
                  aria-invalid={Boolean(errors.email)}
                  className="h-10 pl-9"
                  {...register("email")}
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
          </fieldset>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={!isDirty || pending} className="h-9">
                <Save className="size-4" />
                {pending ? "Đang lưu..." : "Lưu thay đổi"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!isDirty || pending}
                className="h-9"
                onClick={() => {
                  reset()
                  setServerError(null)
                }}
              >
                <Undo2 className="size-4" />
                Hoàn tác
              </Button>
              <p className="text-xs text-muted-foreground">Để trống một ô để xóa thông tin đó.</p>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
