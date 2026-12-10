"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, CalendarClock, Sparkles } from "lucide-react"
import { useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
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
import { DateInput } from "@/components/ui/date-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MonthInput } from "@/components/ui/month-input"
import { useCreateBillingPeriod, useUpdateBillingPeriod } from "@/hooks/use-billing"
import { errorMessage, fieldErrors } from "@/lib/api"
import { formatVnDate } from "@/lib/format"
import {
  currentVnPeriod,
  formatBillingPeriod,
  suggestBillingDates,
  type BillingPeriod,
  type BillingSettings,
} from "@/lib/types/billing"
import {
  createBillingPeriodSchema,
  updateBillingPeriodSchema,
  type CreateBillingPeriodFormValues,
  type UpdateBillingPeriodFormValues,
} from "@/lib/validations/billing.schema"

const CREATE_FIELDS = new Set(["period", "billingDate", "dueDate"])
const EDIT_FIELDS = new Set(["billingDate", "dueDate"])

export function BillingPeriodDialog({
  open,
  onOpenChange,
  period,
  settings,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  period: BillingPeriod | null
  settings?: BillingSettings | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open &&
        (period ? (
          <EditBillingPeriodContent
            key={`edit-${period.id}-${period.billingDate}-${period.dueDate}`}
            period={period}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <CreateBillingPeriodContent
            key={`create-${settings?.defaultBillingDay ?? 1}-${settings?.defaultPaymentTermDays ?? 10}`}
            settings={settings}
            onClose={() => onOpenChange(false)}
          />
        ))}
    </Dialog>
  )
}

function CreateBillingPeriodContent({
  settings,
  onClose,
}: {
  settings?: BillingSettings | null
  onClose: () => void
}) {
  const initialPeriod = currentVnPeriod()
  const initialSuggested = suggestBillingDates(initialPeriod, settings)

  const [serverError, setServerError] = useState<string | null>(null)
  const [datesTouched, setDatesTouched] = useState(false)
  const createMutation = useCreateBillingPeriod()

  const {
    control,
    setValue,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateBillingPeriodFormValues>({
    resolver: zodResolver(createBillingPeriodSchema),
    defaultValues: {
      period: initialPeriod,
      billingDate: initialSuggested?.billingDate ?? "",
      dueDate: initialSuggested?.dueDate ?? "",
    },
  })

  const watchedPeriod = useWatch({ control, name: "period" })
  const suggested = suggestBillingDates(watchedPeriod, settings)

  const handlePeriodChange = (nextPeriod: string) => {
    setServerError(null)
    if (!datesTouched) {
      const next = suggestBillingDates(nextPeriod, settings)
      if (next) {
        setValue("billingDate", next.billingDate, { shouldValidate: true })
        setValue("dueDate", next.dueDate, { shouldValidate: true })
      }
    }
  }

  const applyDefaultDates = () => {
    if (!suggested) return
    setValue("billingDate", suggested.billingDate, { shouldValidate: true })
    setValue("dueDate", suggested.dueDate, { shouldValidate: true })
    setDatesTouched(false)
  }

  const onSubmit = async (values: CreateBillingPeriodFormValues) => {
    setServerError(null)
    try {
      const created = await createMutation.mutateAsync({
        period: values.period.trim(),
        billingDate: values.billingDate.trim() || undefined,
        dueDate: values.dueDate.trim() || undefined,
      })
      toast.success(`Đã lên lịch kỳ thu ${formatBillingPeriod(created.period)}`)
      onClose()
    } catch (err) {
      const details = fieldErrors(err)
      let mappedField = false
      for (const detail of details) {
        if (CREATE_FIELDS.has(detail.field)) {
          setError(detail.field as keyof CreateBillingPeriodFormValues, { message: detail.message })
          mappedField = true
        }
      }
      if (!mappedField) {
        setServerError(errorMessage(err, "Không thể lên lịch kỳ thu"))
      }
    }
  }

  const markDatesTouched = () => {
    setDatesTouched(true)
    setServerError(null)
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" />
          Lên lịch kỳ thu mới
        </DialogTitle>
        <DialogDescription>
          Kế toán đặt tháng thu, ngày thu và hạn thanh toán cho kỳ hóa đơn. Ngày thu không bắt buộc nằm trong tháng thu.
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
          <Label htmlFor="billing-period">
            Tháng thu <span className="text-destructive">*</span>
          </Label>
          <Controller
            control={control}
            name="period"
            render={({ field }) => (
              <MonthInput
                id="billing-period"
                aria-label="Tháng thu"
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  handlePeriodChange(value)
                }}
                aria-invalid={Boolean(errors.period)}
              />
            )}
          />
          {errors.period && <p className="text-xs text-destructive">{errors.period.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="billing-date">Ngày thu</Label>
            <Controller
              control={control}
              name="billingDate"
              render={({ field }) => (
                <DateInput
                  id="billing-date"
                  ref={field.ref}
                  value={field.value}
                  onBlur={field.onBlur}
                  onValueChange={(value) => {
                    field.onChange(value)
                    markDatesTouched()
                  }}
                  aria-invalid={Boolean(errors.billingDate)}
                />
              )}
            />
            {errors.billingDate && <p className="text-xs text-destructive">{errors.billingDate.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="due-date">Hạn thanh toán</Label>
            <Controller
              control={control}
              name="dueDate"
              render={({ field }) => (
                <DateInput
                  id="due-date"
                  ref={field.ref}
                  value={field.value}
                  onBlur={field.onBlur}
                  onValueChange={(value) => {
                    field.onChange(value)
                    markDatesTouched()
                  }}
                  aria-invalid={Boolean(errors.dueDate)}
                />
              )}
            />
            {errors.dueDate && <p className="text-xs text-destructive">{errors.dueDate.message}</p>}
          </div>
        </div>

        {suggested && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <span>
              Gợi ý theo lịch mặc định: ngày thu{" "}
              <strong className="text-foreground">{formatVnDate(suggested.billingDate)}</strong>, hạn{" "}
              <strong className="text-foreground">{formatVnDate(suggested.dueDate)}</strong>.
            </span>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={applyDefaultDates}>
              <Sparkles className="mr-1 size-3.5" />
              Dùng gợi ý
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Nếu để trống ngày thu hoặc hạn thanh toán, máy chủ tự tính theo thiết lập lịch thu mặc định của tòa. Hạn thanh
          toán không được trước ngày thu.
        </p>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={createMutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Đang lưu…" : "Lên lịch kỳ thu"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}

function EditBillingPeriodContent({ period, onClose }: { period: BillingPeriod; onClose: () => void }) {
  const [serverError, setServerError] = useState<string | null>(null)
  const updateMutation = useUpdateBillingPeriod()

  const {
    control,
    setError,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateBillingPeriodFormValues>({
    resolver: zodResolver(updateBillingPeriodSchema),
    defaultValues: {
      billingDate: period.billingDate,
      dueDate: period.dueDate,
    },
  })

  const onSubmit = async (values: UpdateBillingPeriodFormValues) => {
    setServerError(null)
    try {
      const updated = await updateMutation.mutateAsync({
        periodId: period.id,
        payload: {
          billingDate: values.billingDate,
          dueDate: values.dueDate,
        },
      })
      toast.success(`Đã cập nhật lịch thu kỳ ${formatBillingPeriod(updated.period)}`)
      onClose()
    } catch (err) {
      const details = fieldErrors(err)
      let mappedField = false
      for (const detail of details) {
        if (EDIT_FIELDS.has(detail.field)) {
          setError(detail.field as keyof UpdateBillingPeriodFormValues, { message: detail.message })
          mappedField = true
        }
      }
      if (!mappedField) {
        setServerError(errorMessage(err, "Không thể cập nhật lịch thu"))
      }
    }
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" />
          Sửa lịch thu kỳ {formatBillingPeriod(period.period)}
        </DialogTitle>
        <DialogDescription>
          Chỉ sửa được ngày thu và hạn thanh toán khi kỳ chưa có hóa đơn nào được phát hành. Không đổi được tháng thu.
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
          <Label htmlFor="edit-period-readonly">Tháng thu</Label>
          <Input id="edit-period-readonly" value={formatBillingPeriod(period.period)} disabled />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="edit-billing-date">
              Ngày thu <span className="text-destructive">*</span>
            </Label>
            <Controller
              control={control}
              name="billingDate"
              render={({ field }) => (
                <DateInput
                  id="edit-billing-date"
                  ref={field.ref}
                  value={field.value}
                  onBlur={field.onBlur}
                  onValueChange={field.onChange}
                  aria-invalid={Boolean(errors.billingDate)}
                />
              )}
            />
            {errors.billingDate && <p className="text-xs text-destructive">{errors.billingDate.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-due-date">
              Hạn thanh toán <span className="text-destructive">*</span>
            </Label>
            <Controller
              control={control}
              name="dueDate"
              render={({ field }) => (
                <DateInput
                  id="edit-due-date"
                  ref={field.ref}
                  value={field.value}
                  onBlur={field.onBlur}
                  onValueChange={field.onChange}
                  aria-invalid={Boolean(errors.dueDate)}
                />
              )}
            />
            {errors.dueDate && <p className="text-xs text-destructive">{errors.dueDate.message}</p>}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={updateMutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Đang lưu…" : "Lưu thay đổi"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
