"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle } from "lucide-react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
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
import { useCreateUser } from "@/hooks/use-users"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import type { CreateUserResult } from "@/lib/types/users"
import {
  USER_VALIDATION_SUMMARY,
  userFormSchema,
  type UserFormInput,
  type UserFormValues,
} from "@/lib/validations/user.schema"
import { RolesPicker } from "./roles-picker"

const DEFAULT_VALUES: UserFormInput = {
  username: "",
  fullName: "",
  phone: "",
  email: "",
  roles: [],
}

const FORM_FIELDS = new Set(["username", "fullName", "phone", "email", "roles"])

/** US-04: tạo tài khoản nhân viên và gán một hoặc nhiều vai trò (USR-02). */
export function UserFormDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (result: CreateUserResult) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <UserFormDialogContent onClose={() => onOpenChange(false)} onCreated={onCreated} />}
    </Dialog>
  )
}

function UserFormDialogContent({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (result: CreateUserResult) => void
}) {
  const [serverError, setServerError] = useState<string | null>(null)
  const [showValidationSummary, setShowValidationSummary] = useState(false)
  const createMutation = useCreateUser()

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<UserFormInput, unknown, UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: DEFAULT_VALUES,
  })

  const handleApiError = (err: unknown) => {
    const code = errorCode(err)
    const msg = errorMessage(err, "Không thể tạo tài khoản")

    // AC-04-02: tên đăng nhập đã tồn tại
    if (code === "USERNAME_TAKEN") {
      setError("username", { message: msg })
      setServerError(msg)
      return
    }

    if (code === "VALIDATION_ERROR") {
      let mappedAnyField = false
      for (const detail of fieldErrors(err)) {
        const field = detail.field.startsWith("roles") ? "roles" : detail.field
        if (FORM_FIELDS.has(field)) {
          setError(field as keyof UserFormInput, { message: detail.message })
          mappedAnyField = true
        }
      }
      setServerError(mappedAnyField ? USER_VALIDATION_SUMMARY : msg)
      return
    }

    setServerError(msg)
  }

  const onValidSubmit = (values: UserFormValues) => {
    setServerError(null)
    setShowValidationSummary(false)

    createMutation.mutate(
      {
        username: values.username,
        fullName: values.fullName,
        phone: values.phone || undefined,
        email: values.email || undefined,
        roles: values.roles,
      },
      {
        onSuccess: (result) => {
          toast.success("Tạo tài khoản nhân viên thành công!")
          onClose()
          onCreated(result)
        },
        onError: handleApiError,
      },
    )
  }

  const onInvalidSubmit = () => {
    setServerError(null)
    setShowValidationSummary(true)
  }

  const isPending = createMutation.isPending

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">Tạo tài khoản nhân viên</DialogTitle>
        <DialogDescription>
          Nhập thông tin và chọn một hoặc nhiều vai trò. Hệ thống sẽ cấp mật khẩu tạm, nhân viên phải đổi mật khẩu khi
          đăng nhập lần đầu.
        </DialogDescription>
      </DialogHeader>

      {(serverError || showValidationSummary) && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{serverError ?? USER_VALIDATION_SUMMARY}</AlertDescription>
        </Alert>
      )}

      <form noValidate onSubmit={handleSubmit(onValidSubmit, onInvalidSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="user-username">
              Tên đăng nhập <span className="text-destructive">*</span>
            </Label>
            <Input
              id="user-username"
              placeholder="Ví dụ: ketoan02"
              autoComplete="off"
              aria-invalid={Boolean(errors.username)}
              {...register("username")}
            />
            {errors.username ? (
              <p className="text-xs text-destructive">{errors.username.message}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">Chữ không dấu, số, dấu chấm, gạch dưới (3 đến 50 ký tự).</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-fullname">
              Họ tên <span className="text-destructive">*</span>
            </Label>
            <Input
              id="user-fullname"
              placeholder="Ví dụ: Lê Thị Thu"
              aria-invalid={Boolean(errors.fullName)}
              {...register("fullName")}
            />
            {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-phone">Số điện thoại</Label>
            <Input
              id="user-phone"
              inputMode="numeric"
              placeholder="Ví dụ: 0912345678"
              aria-invalid={Boolean(errors.phone)}
              {...register("phone")}
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="user-email">Email</Label>
            <Input
              id="user-email"
              type="email"
              placeholder="Ví dụ: thu.le@example.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>
            Vai trò <span className="text-destructive">*</span>
          </Label>
          <Controller
            control={control}
            name="roles"
            render={({ field }) => (
              <RolesPicker
                idPrefix="create-role"
                value={field.value}
                onChange={field.onChange}
                invalid={Boolean(errors.roles)}
                disabled={isPending}
              />
            )}
          />
          {errors.roles && <p className="text-xs text-destructive">{errors.roles.message}</p>}
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Đang tạo..." : "Tạo tài khoản"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
