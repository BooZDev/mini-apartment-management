"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import type { z } from "zod"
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
import { errorMessage, fieldErrors } from "@/lib/api"
import type { UpdateUserPayload, User } from "@/lib/types/users"
import { userFormSchema } from "@/lib/validations/user.schema"

// USR-04: ràng buộc như USR-02, không đổi được tên đăng nhập
const editSchema = userFormSchema.pick({ fullName: true, phone: true, email: true })
type EditInput = z.input<typeof editSchema>
type EditValues = z.output<typeof editSchema>
const FIELDS = ["fullName", "phone", "email"] as const

export function UserEditDialog({ user, onOpenChange }: { user: User | null; onOpenChange: (open: boolean) => void }) {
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
  } = useForm<EditInput, unknown, EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: { fullName: user.fullName, phone: user.phone ?? "", email: user.email ?? "" },
  })

  const onSubmit = (values: EditValues) => {
    setServerError(null)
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
          const details = fieldErrors(err).filter((d) => (FIELDS as readonly string[]).includes(d.field))
          for (const d of details) setError(d.field as (typeof FIELDS)[number], { message: d.message })
          if (details.length === 0) setServerError(errorMessage(err, "Không cập nhật được tài khoản"))
        },
      },
    )
  }

  const field = (name: (typeof FIELDS)[number], label: string, props: React.ComponentProps<"input"> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`edit-${name}`}>{label}</Label>
      <Input id={`edit-${name}`} aria-invalid={Boolean(errors[name])} className="h-10" {...props} {...register(name)} />
      {errors[name] && <p className="text-xs text-destructive">{errors[name]?.message}</p>}
    </div>
  )

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">Sửa thông tin tài khoản</DialogTitle>
        <DialogDescription>
          Tên đăng nhập <strong>{user.username}</strong> không đổi được. Để trống số điện thoại hoặc email là xóa thông
          tin đó.
        </DialogDescription>
      </DialogHeader>

      {serverError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <form id="user-edit-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <fieldset disabled={mutation.isPending} className="space-y-4">
          {field("fullName", "Họ tên *", { maxLength: 100, autoComplete: "off" })}
          {field("phone", "Số điện thoại", { inputMode: "tel", placeholder: "Ví dụ: 0912345678" })}
          {field("email", "Email", { type: "email", placeholder: "Ví dụ: ten@example.com" })}
        </fieldset>
      </form>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          Hủy
        </Button>
        <Button type="submit" form="user-edit-form" disabled={mutation.isPending}>
          {mutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
