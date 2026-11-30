"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useUpdateUser } from "@/hooks/use-users"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import type { UpdateUserPayload, User } from "@/lib/types/users"
import { userEditSchema, type UserEditInput, type UserEditValues } from "@/lib/validations/user.schema"

const EDIT_FIELDS = new Set(["fullName", "phone", "email"])

/** USR-04: sửa họ tên, SĐT, email. Tên đăng nhập và vai trò không đổi ở đây. */
export function UserEditDialog({
  user,
  onOpenChange,
}: {
  user: User | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      {user && <UserEditContent key={user.id} user={user} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function UserEditContent({ user, onClose }: { user: User; onClose: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null)
  const mutation = useUpdateUser()

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UserEditInput, unknown, UserEditValues>({
    resolver: zodResolver(userEditSchema),
    defaultValues: { fullName: user.fullName, phone: user.phone ?? "", email: user.email ?? "" },
  })

  const onValidSubmit = (values: UserEditValues) => {
    setServerError(null)

    // Chỉ gửi trường thật sự đổi (USR-04); xóa trống SĐT hoặc email thì gửi null
    const payload: UpdateUserPayload = {}
    if (values.fullName !== user.fullName) payload.fullName = values.fullName
    if (values.phone !== (user.phone ?? "")) payload.phone = values.phone || null
    if (values.email !== (user.email ?? "")) payload.email = values.email || null

    if (Object.keys(payload).length === 0) {
      toast.info("Không có thay đổi nào để lưu")
      onClose()
      return
    }

    mutation.mutate(
      { userId: user.id, payload },
      {
        onSuccess: () => {
          toast.success("Cập nhật thông tin tài khoản thành công!")
          onClose()
        },
        onError: (err) => {
          const msg = errorMessage(err, "Không thể cập nhật tài khoản")
          if (errorCode(err) === "VALIDATION_ERROR") {
            for (const detail of fieldErrors(err)) {
              if (EDIT_FIELDS.has(detail.field)) {
                setError(detail.field as keyof UserEditInput, { message: detail.message })
              }
            }
          }
          setServerError(msg)
        },
      },
    )
  }

  const isPending = mutation.isPending

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">Sửa thông tin tài khoản</DialogTitle>
        <DialogDescription>
          Tài khoản <strong>{user.username}</strong>. Tên đăng nhập không đổi được; vai trò chỉnh ở mục "Gán lại vai
          trò".
        </DialogDescription>
      </DialogHeader>

      {serverError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <form noValidate onSubmit={handleSubmit(onValidSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="edit-fullname">
            Họ tên <span className="text-destructive">*</span>
          </Label>
          <Input id="edit-fullname" aria-invalid={Boolean(errors.fullName)} {...register("fullName")} />
          {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-phone">Số điện thoại</Label>
          <Input
            id="edit-phone"
            inputMode="numeric"
            placeholder="VD: 0912345678"
            aria-invalid={Boolean(errors.phone)}
            {...register("phone")}
          />
          {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit-email">Email</Label>
          <Input
            id="edit-email"
            type="email"
            placeholder="VD: thu.le@example.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
