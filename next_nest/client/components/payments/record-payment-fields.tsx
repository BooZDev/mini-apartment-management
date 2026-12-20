"use client"

import { Banknote, Landmark } from "lucide-react"
import type { ReactNode } from "react"
import { Controller, useWatch, type FieldErrors, type UseFormReturn } from "react-hook-form"
import { DateInput } from "@/components/ui/date-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MoneyInput } from "@/components/ui/money-input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useInvoicePayers } from "@/hooks/use-payments"
import { formatVnd, formatVnDate, todayIsoDate } from "@/lib/format"
import { PAYMENT_METHOD_LABELS } from "@/lib/types/billing"
import type { PaymentInvoiceSummary } from "@/lib/types/payments"
import { cn } from "@/lib/utils"
import { OTHER_PAYER_VALUE, parseMoneyInput, type CreatePaymentFormValues } from "@/lib/validations/payment.schema"

type FieldProps = {
  form: UseFormReturn<CreatePaymentFormValues>
  errors: FieldErrors<CreatePaymentFormValues>
}

/** Bước 2: số tiền, ngày nộp, hình thức, người nộp và ghi chú. */
export function PaymentFields({
  form,
  errors,
  invoice,
  onAmountEdited,
  onPayerEdited,
}: FieldProps & {
  invoice: PaymentInvoiceSummary | null
  onAmountEdited: () => void
  onPayerEdited: () => void
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold">2. Thông tin khoản nộp</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AmountField form={form} errors={errors} balance={invoice?.balance ?? 0} onEdited={onAmountEdited} />
        <PaidOnField form={form} errors={errors} />
      </div>

      <MethodFields form={form} errors={errors} />
      <PayerFields form={form} errors={errors} invoice={invoice} onEdited={onPayerEdited} />

      <div className="space-y-1.5">
        <Label htmlFor="payment-note">Ghi chú</Label>
        <Textarea
          id="payment-note"
          rows={2}
          maxLength={500}
          placeholder="Ghi chú thêm về lần thanh toán (không bắt buộc)…"
          {...form.register("note")}
          aria-invalid={Boolean(errors.note)}
        />
        <FieldMessage error={errors.note?.message} />
      </div>
    </div>
  )
}

/** Dòng chữ dưới ô nhập: có lỗi thì báo lỗi, không thì hiện gợi ý. */
function FieldMessage({
  error,
  hint,
  hintClassName,
}: {
  error?: string
  hint?: ReactNode
  hintClassName?: string
}) {
  const message = error ?? hint
  if (!message) return null
  return (
    <p className={cn("text-xs", error ? "font-medium text-destructive" : ["text-muted-foreground", hintClassName])}>
      {message}
    </p>
  )
}

function AmountField({ form, errors, balance, onEdited }: FieldProps & { balance: number; onEdited: () => void }) {
  const amount = parseMoneyInput(useWatch({ control: form.control, name: "amount" }))
  const isComparable = balance > 0 && Number.isInteger(amount) && amount > 0
  const exceedsBalance = isComparable && amount > balance
  const balanceError = exceedsBalance ? `Số tiền vượt quá số còn nợ (hiện còn nợ ${formatVnd(balance)})` : undefined
  const hint = !isComparable
    ? undefined
    : amount === balance
      ? "Trả đủ: hóa đơn sẽ chuyển sang Đã thanh toán."
      : `Thanh toán một phần, còn nợ sau nộp: ${formatVnd(balance - amount)}`

  const fillBalance = () => {
    form.setValue("amount", String(balance), { shouldValidate: true })
    form.clearErrors("amount")
    onEdited()
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="payment-amount">
          Số tiền nộp (đồng) <span className="text-destructive">*</span>
        </Label>
        {balance > 0 && (
          <button type="button" onClick={fillBalance} className="text-xs font-medium text-primary hover:underline">
            Trả hết ({formatVnd(balance)})
          </button>
        )}
      </div>
      <Controller
        control={form.control}
        name="amount"
        render={({ field }) => (
          <MoneyInput
            id="payment-amount"
            ref={field.ref}
            value={field.value}
            onBlur={field.onBlur}
            onValueChange={(value) => {
              field.onChange(value)
              onEdited()
            }}
            placeholder="Ví dụ: 2000000"
            aria-invalid={Boolean(errors.amount) || exceedsBalance}
          />
        )}
      />
      <FieldMessage error={errors.amount?.message ?? balanceError} hint={hint} hintClassName="tabular-nums" />
    </div>
  )
}

function PaidOnField({ form, errors }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="payment-paid-on">
        Ngày nộp <span className="text-destructive">*</span>
      </Label>
      <Controller
        control={form.control}
        name="paidOn"
        render={({ field }) => (
          <DateInput
            id="payment-paid-on"
            ref={field.ref}
            value={field.value}
            onBlur={field.onBlur}
            onValueChange={field.onChange}
            max={todayIsoDate()}
            aria-invalid={Boolean(errors.paidOn)}
          />
        )}
      />
      <FieldMessage
        error={errors.paidOn?.message}
        hint={<>Không được sau hôm nay ({formatVnDate(todayIsoDate())}).</>}
      />
    </div>
  )
}

/** Hình thức thanh toán; chuyển khoản thì hỏi thêm mã giao dịch. */
function MethodFields({ form, errors }: FieldProps) {
  const method = useWatch({ control: form.control, name: "method" })

  return (
    <>
      <div className="space-y-1.5">
        <Label>
          Hình thức thanh toán <span className="text-destructive">*</span>
        </Label>
        <div className="grid grid-cols-2 gap-2.5">
          {(["CASH", "BANK_TRANSFER"] as const).map((opt) => {
            const Icon = opt === "CASH" ? Banknote : Landmark
            return (
              <button
                key={opt}
                type="button"
                onClick={() => form.setValue("method", opt, { shouldValidate: true })}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                  method === opt
                    ? "border-primary bg-primary/10 text-primary"
                    : "bg-background text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                <span>{PAYMENT_METHOD_LABELS[opt]}</span>
              </button>
            )
          })}
        </div>
        <FieldMessage error={errors.method?.message} />
      </div>

      {method === "BANK_TRANSFER" && (
        <div className="space-y-1.5">
          <Label htmlFor="payment-ref-code">Mã giao dịch chuyển khoản</Label>
          <Input
            id="payment-ref-code"
            placeholder="Ví dụ: FT26338012345 (không bắt buộc)"
            maxLength={50}
            {...form.register("referenceCode")}
            aria-invalid={Boolean(errors.referenceCode)}
          />
          <FieldMessage error={errors.referenceCode?.message} />
        </div>
      )}
    </>
  )
}

/** Người nộp là người ở của hợp đồng, hoặc "Khác" thì nhập tên. */
function PayerFields({
  form,
  errors,
  invoice,
  onEdited,
}: FieldProps & { invoice: PaymentInvoiceSummary | null; onEdited: () => void }) {
  const payerSelection = useWatch({ control: form.control, name: "payerSelection" })
  const isOther = payerSelection === OTHER_PAYER_VALUE
  const payersQuery = useInvoicePayers(invoice?.roomId ?? null, invoice?.contractId ?? null, Boolean(invoice))
  const payers = payersQuery.data?.occupants ?? []
  const includesMovedOut = payersQuery.data?.includesMovedOut ?? false

  const selectPayer = (value: string) => {
    form.setValue("payerSelection", value, { shouldValidate: true })
    if (value !== OTHER_PAYER_VALUE) {
      form.setValue("payerName", "", { shouldValidate: false })
      form.clearErrors("payerName")
    }
    onEdited()
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className={cn("space-y-1.5", !isOther && "sm:col-span-2")}>
        <Label htmlFor="payment-payer">
          Người nộp <span className="text-destructive">*</span>
        </Label>
        <Select value={payerSelection} onValueChange={selectPayer}>
          <SelectTrigger id="payment-payer" className="w-full" aria-invalid={Boolean(errors.payerSelection)}>
            <SelectValue
              placeholder={invoice && payersQuery.isPending ? "Đang tải danh sách người ở…" : "Chọn người nộp tiền"}
            />
          </SelectTrigger>
          <SelectContent>
            {payers.map((occupant) => (
              <SelectItem key={occupant.id} value={occupant.id}>
                {occupant.fullName}
                {occupant.isPrimary ? " (Người đứng tên)" : ""}
                {includesMovedOut ? " · Đã trả phòng" : ""}
              </SelectItem>
            ))}
            <SelectItem value={OTHER_PAYER_VALUE}>Khác (nhập tên người nộp)</SelectItem>
          </SelectContent>
        </Select>
        <FieldMessage
          error={errors.payerSelection?.message}
          hint={
            !invoice && !isOther ? "Chọn hóa đơn để tải danh sách người ở, hoặc chọn Khác để nhập tên." : undefined
          }
        />
        {invoice && payersQuery.isError && (
          <p className="text-xs text-muted-foreground">
            Không tải được danh sách người ở của phòng; bạn vẫn có thể chọn &quot;Khác&quot; để nhập tên.
          </p>
        )}
      </div>

      {isOther && (
        <div className="space-y-1.5">
          <Label htmlFor="payment-payer-name">
            Tên người nộp <span className="text-destructive">*</span>
          </Label>
          <Input
            id="payment-payer-name"
            placeholder="Nhập họ tên người nộp…"
            maxLength={100}
            {...form.register("payerName", { onChange: onEdited })}
            aria-invalid={Boolean(errors.payerName)}
          />
          <FieldMessage error={errors.payerName?.message} />
        </div>
      )}
    </div>
  )
}
