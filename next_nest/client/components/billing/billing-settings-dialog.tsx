"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, SlidersHorizontal } from "lucide-react"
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
import { useUpdateBillingSettings } from "@/hooks/use-billing"
import { errorMessage, fieldErrors } from "@/lib/api"
import { formatVnDateTime } from "@/lib/format"
import type { BillingSettings } from "@/lib/types/billing"
import { billingSettingsSchema, type BillingSettingsFormValues } from "@/lib/validations/billing.schema"

const SETTING_FIELDS = new Set(["defaultBillingDay", "defaultPaymentTermDays"])

export function BillingSettingsDialog({
  open,
  onOpenChange,
  settings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: BillingSettings | null | undefined
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <BillingSettingsContent
          key={`${settings?.defaultBillingDay ?? 1}-${settings?.defaultPaymentTermDays ?? 10}`}
          settings={settings}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  )
}

function BillingSettingsContent({
  settings,
  onClose,
}: {
  settings: BillingSettings | null | undefined
  onClose: () => void
}) {
  const [serverError, setServerError] = useState<string | null>(null)
  const updateMutation = useUpdateBillingSettings()

  const {
    register,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<BillingSettingsFormValues>({
    resolver: zodResolver(billingSettingsSchema),
    defaultValues: {
      defaultBillingDay: String(settings?.defaultBillingDay ?? 1),
      defaultPaymentTermDays: String(settings?.defaultPaymentTermDays ?? 10),
    },
  })

  const onSubmit = async (values: BillingSettingsFormValues) => {
    setServerError(null)
    try {
      await updateMutation.mutateAsync({
        defaultBillingDay: Number(values.defaultBillingDay),
        defaultPaymentTermDays: Number(values.defaultPaymentTermDays),
      })
      toast.success("Đã cập nhật thiết lập lịch thu mặc định")
      onClose()
    } catch (err) {
      const details = fieldErrors(err)
      let mapped = false
      for (const detail of details) {
        if (SETTING_FIELDS.has(detail.field)) {
          setError(detail.field as keyof BillingSettingsFormValues, { message: detail.message })
          mapped = true
        }
      }
      if (!mapped) {
        setServerError(errorMessage(err, "Không thể cập nhật thiết lập lịch thu"))
      }
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <SlidersHorizontal className="size-5 text-primary" />
          Thiết lập lịch thu mặc định
        </DialogTitle>
        <DialogDescription>
          Giá trị gợi ý khi Kế toán lên lịch kỳ thu mới. Thay đổi thiết lập này không làm thay đổi các kỳ đã tạo trước
          đó.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="default-billing-day">
            Ngày thu gợi ý trong tháng (1 – 31) <span className="text-destructive">*</span>
          </Label>
          <Input
            id="default-billing-day"
            type="number"
            min={1}
            max={31}
            step={1}
            aria-invalid={Boolean(errors.defaultBillingDay)}
            {...register("defaultBillingDay")}
          />
          {errors.defaultBillingDay ? (
            <p className="text-xs text-destructive">{errors.defaultBillingDay.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Tháng không có ngày này sẽ lấy ngày cuối tháng.</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="default-payment-term-days">
            Số ngày đến hạn thanh toán (0 – 60 ngày) <span className="text-destructive">*</span>
          </Label>
          <Input
            id="default-payment-term-days"
            type="number"
            min={0}
            max={60}
            step={1}
            aria-invalid={Boolean(errors.defaultPaymentTermDays)}
            {...register("defaultPaymentTermDays")}
          />
          {errors.defaultPaymentTermDays ? (
            <p className="text-xs text-destructive">{errors.defaultPaymentTermDays.message}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Hạn thanh toán mặc định = Ngày thu + số ngày này.</p>
          )}
        </div>

        {settings?.updatedBy && settings.updatedAt && (
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            Cập nhật gần nhất bởi <strong className="text-foreground">{settings.updatedBy.fullName}</strong> lúc{" "}
            {formatVnDateTime(settings.updatedAt)}.
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={updateMutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Đang lưu..." : "Lưu thiết lập"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
