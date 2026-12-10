"use client"

import { AlertCircle } from "lucide-react"
import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DateInput } from "@/components/ui/date-input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MoneyInput } from "@/components/ui/money-input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useInvoices } from "@/hooks/use-invoices"
import { useCreateRefund } from "@/hooks/use-refunds"
import { errorCode, errorMessage, errorStatus, fieldErrors } from "@/lib/api"
import { formatVnd, todayIsoDate } from "@/lib/format"
import { REFUND_METHOD_LABELS, type Invoice, type InvoiceStatus, type RefundMethod } from "@/lib/types/billing"
import { createIdempotencyKey } from "@/lib/types/payments"
import { cn } from "@/lib/utils"
import { parseMoneyInput } from "@/lib/validations/payment.schema"

const METHODS: RefundMethod[] = ["CASH", "BANK_TRANSFER", "OFFSET"]
const DEBT_STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"]

type Field = "targetInvoiceId" | "amount" | "refundedOn" | "recipientName" | "referenceCode" | "note"
type Errors = Partial<Record<Field | "form", string>>
// Thứ tự trên màn hình, để đưa con trỏ tới lỗi đầu tiên
const FIELD_IDS: Record<Field, string> = {
  targetInvoiceId: "refund-target",
  amount: "refund-amount",
  refundedOn: "refund-date",
  recipientName: "refund-recipient",
  referenceCode: "refund-reference",
  note: "refund-note",
}

/** REF-01: Kế toán xử lý tiền trả thừa của hóa đơn đang xem, trả lại người thuê hoặc cấn trừ sang hóa đơn còn nợ khác. */
export function CreateRefundDialog({
  open,
  onOpenChange,
  invoice,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoice: Invoice
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <CreateRefundDialogBody key={invoice.id} invoice={invoice} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function CreateRefundDialogBody({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const mutation = useCreateRefund()
  // Sinh Idempotency-Key mới mỗi lần mở hộp (API Spec mục 2.7); hộp được dựng lại mỗi lần mở
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey)
  const [method, setMethod] = useState<RefundMethod>("CASH")
  const [targetId, setTargetId] = useState("")
  const [amount, setAmount] = useState("")
  const [refundedOn, setRefundedOn] = useState(todayIsoDate)
  const [recipient, setRecipient] = useState(invoice.primaryTenantName)
  const [reference, setReference] = useState("")
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)
  const saving = mutation.isPending
  const today = todayIsoDate()
  const refundDue = invoice.refundDue
  const exhausted = refundDue === 0
  const offset = method === "OFFSET"

  // Hóa đơn còn nợ khác của cùng hợp đồng để cấn trừ
  const debtsQuery = useInvoices({
    contractId: invoice.contractId,
    status: DEBT_STATUSES,
    sort: "dueDate",
    page: 1,
    pageSize: 50,
  })
  const targets = (debtsQuery.data?.data ?? []).filter((item) => item.id !== invoice.id && item.balance > 0)
  const target = targets.find((item) => item.id === targetId) ?? null
  const offsetUnavailable = debtsQuery.isPending || debtsQuery.isError || targets.length === 0
  const maxAmount = offset && target ? Math.min(refundDue, target.balance) : refundDue

  // Sửa ô nào thì bỏ lỗi của ô đó, các ô chưa sửa giữ nguyên lỗi tới lần gửi sau
  const clearError = (field: Field) =>
    setErrors((current) => (current[field] || current.form ? { ...current, [field]: undefined, form: undefined } : current))
  const update = (field: Field, setter: (value: string) => void) => (value: string) => {
    setter(value)
    clearError(field)
  }

  const showErrors = (next: Errors) => {
    setErrors(next)
    const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => next[field])
    if (first) requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`#${FIELD_IDS[first]}`)?.focus())
  }

  const validate = (): Errors => {
    const next: Errors = {}
    if (offset && !target) next.targetInvoiceId = "Chọn hóa đơn được cấn trừ"
    const value = parseMoneyInput(amount)
    if (!amount.trim()) next.amount = "Số tiền không được để trống"
    else if (!Number.isInteger(value) || value <= 0) next.amount = "Số tiền phải là số nguyên lớn hơn 0"
    else if (value > refundDue) next.amount = `Số tiền vượt quá số tiền trả thừa (còn ${formatVnd(refundDue)})`
    else if (offset && target && value > target.balance) {
      next.amount = `Số tiền vượt quá số còn nợ của ${target.code} (${formatVnd(target.balance)})`
    }
    if (!refundedOn) next.refundedOn = "Ngày hoàn tiền không được để trống"
    else if (refundedOn > today) next.refundedOn = "Ngày hoàn tiền không được sau hôm nay"
    if (!offset) {
      const name = recipient.trim()
      if (!name) next.recipientName = "Tên người nhận không được để trống"
      else if (name.length > 100) next.recipientName = "Tên người nhận từ 1 đến 100 ký tự"
    }
    return next
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || exhausted) return
    const invalid = validate()
    if (Object.keys(invalid).length > 0) {
      showErrors(invalid)
      return
    }
    setErrors({})
    const value = parseMoneyInput(amount)
    mutation.mutate(
      {
        invoiceId: invoice.id,
        idempotencyKey,
        payload: {
          amount: value,
          method,
          refundedOn,
          ...(offset ? { targetInvoiceId: targetId } : { recipientName: recipient.trim() }),
          ...(method === "BANK_TRANSFER" && reference.trim() ? { referenceCode: reference.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      },
      {
        onSuccess: (result) => {
          toast.success(`Đã lập phiếu hoàn tiền ${result.refund.refundNumber}`, {
            description: result.targetInvoice
              ? `Đã cấn trừ ${formatVnd(result.refund.amount)} sang hóa đơn ${result.targetInvoice.code}.`
              : result.invoice.refundDue > 0
                ? `Hóa đơn còn ${formatVnd(result.invoice.refundDue)} trả thừa chưa hoàn.`
                : "Hóa đơn đã hoàn hết phần trả thừa.",
          })
          onClose()
        },
        onError: (error) => {
          const code = errorCode(error)
          const details = fieldErrors(error)
          const detail = details.find((item) => item.field === "amount")?.message
          if (code === "NO_REFUND_DUE") {
            setErrors({ form: "Hóa đơn không còn tiền trả thừa. Đang tải lại số liệu mới nhất." })
            return
          }
          if (code === "AMOUNT_EXCEEDS_REFUND_DUE") {
            showErrors({ amount: `Số tiền vượt quá số tiền trả thừa. ${detail ?? "Số trả thừa vừa thay đổi, đã tải lại."}` })
            return
          }
          if (code === "AMOUNT_EXCEEDS_BALANCE") {
            showErrors({ amount: `Số tiền vượt quá số còn nợ của hóa đơn được cấn trừ. ${detail ?? "Đã tải lại số còn nợ."}` })
            return
          }
          if (code === "IDEMPOTENCY_KEY_REUSED") setIdempotencyKey(createIdempotencyKey())
          const mapped: Errors = {}
          for (const { field, message } of details) {
            if (field in FIELD_IDS && !mapped[field as Field]) mapped[field as Field] = message
          }
          if (Object.keys(mapped).length > 0) {
            showErrors(mapped)
            return
          }
          setErrors({
            form:
              errorStatus(error) === 403
                ? "Bạn không có quyền lập phiếu hoàn tiền."
                : errorMessage(error, "Không lập được phiếu hoàn tiền, vui lòng thử lại"),
          })
        },
      },
    )
  }

  const fieldProps = (field: Field) => ({
    id: FIELD_IDS[field],
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${FIELD_IDS[field]}-error` : undefined,
  })
  const fieldError = (field: Field) =>
    errors[field] ? (
      <p id={`${FIELD_IDS[field]}-error`} className="text-xs font-medium text-destructive">
        {errors[field]}
      </p>
    ) : null

  return (
    <DialogContent
      className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"
      onInteractOutside={(event) => saving && event.preventDefault()}
      onEscapeKeyDown={(event) => saving && event.preventDefault()}
    >
      <DialogHeader>
        <DialogTitle>
          Lập phiếu hoàn tiền, hóa đơn <span className="whitespace-nowrap tabular-nums">{invoice.code}</span>
        </DialogTitle>
        <DialogDescription>
          Xử lý phần trả thừa: trả lại người thuê, hoặc cấn trừ sang hóa đơn còn nợ khác của cùng hợp đồng. Phiếu đã
          lập không sửa, không xóa được.
        </DialogDescription>
      </DialogHeader>

      <form ref={formRef} className="space-y-4" onSubmit={handleSubmit} noValidate>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <dt className="text-muted-foreground">Trả thừa còn chờ hoàn</dt>
          <dd className="font-semibold tabular-nums">{formatVnd(refundDue)}</dd>
          <dt className="text-muted-foreground">Người đứng tên</dt>
          <dd className="min-w-0 wrap-anywhere">{invoice.primaryTenantName}</dd>
        </dl>

        {exhausted && (
          <Alert role="status">
            <AlertCircle className="size-4" />
            <AlertDescription>
              Hóa đơn không còn tiền trả thừa, không cần lập thêm phiếu. Đóng hộp để xem số liệu mới.
            </AlertDescription>
          </Alert>
        )}

        <fieldset className="space-y-1.5" disabled={saving || exhausted}>
          <legend className="mb-1.5 text-sm font-medium">Cách xử lý *</legend>
          <RadioGroup
            aria-label="Cách xử lý"
            value={method}
            onValueChange={(value) => {
              setMethod(value as RefundMethod)
              setErrors((current) => ({ ...current, targetInvoiceId: undefined, recipientName: undefined, form: undefined }))
            }}
            className="grid-cols-1 sm:grid-cols-3"
          >
            {METHODS.map((value) => {
              const disabled = value === "OFFSET" && offsetUnavailable
              return (
                <label
                  key={value}
                  className={cn(
                    "flex cursor-pointer items-center gap-2.5 rounded-lg border bg-background p-2.5 text-sm",
                    method === value && "border-primary",
                    disabled && "cursor-not-allowed opacity-60",
                  )}
                >
                  <RadioGroupItem value={value} disabled={disabled} />
                  <span>{REFUND_METHOD_LABELS[value]}</span>
                </label>
              )
            })}
          </RadioGroup>
          {debtsQuery.isPending ? (
            <p className="text-xs text-muted-foreground">Đang tải hóa đơn còn nợ của hợp đồng…</p>
          ) : debtsQuery.isError ? (
            <p className="flex flex-wrap items-center gap-2 text-xs text-destructive">
              Không tải được hóa đơn còn nợ của hợp đồng nên chưa cấn trừ được.
              <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => debtsQuery.refetch()}>
                Thử lại
              </Button>
            </p>
          ) : targets.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Hợp đồng không còn hóa đơn nào còn nợ để cấn trừ, chỉ trả lại người thuê được.
            </p>
          ) : null}
        </fieldset>

        {offset && (
          <div className="space-y-1.5">
            <Label htmlFor="refund-target">Hóa đơn được cấn trừ *</Label>
            <Select
              value={targetId}
              onValueChange={(value) => {
                setTargetId(value)
                clearError("targetInvoiceId")
              }}
              disabled={saving || exhausted}
            >
              <SelectTrigger {...fieldProps("targetInvoiceId")} className="w-full">
                <SelectValue placeholder="Chọn hóa đơn còn nợ" />
              </SelectTrigger>
              <SelectContent>
                {targets.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.code}, còn nợ {formatVnd(item.balance)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError("targetInvoiceId") ?? (
              <p className="text-xs text-muted-foreground">Hóa đơn được cấn trừ nhận một khoản thanh toán bằng số tiền này.</p>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <Label htmlFor="refund-amount">Số tiền (đồng) *</Label>
              {maxAmount > 0 && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto px-0 text-xs"
                  disabled={saving || exhausted}
                  onClick={() => update("amount", setAmount)(String(maxAmount))}
                >
                  Điền tối đa ({formatVnd(maxAmount)})
                </Button>
              )}
            </div>
            <MoneyInput
              {...fieldProps("amount")}
              name="amount"
              value={amount}
              onValueChange={update("amount", setAmount)}
              disabled={saving || exhausted}
              placeholder="Ví dụ: 150.000"
            />
            {fieldError("amount")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="refund-date">Ngày hoàn tiền *</Label>
            <DateInput
              {...fieldProps("refundedOn")}
              name="refundedOn"
              value={refundedOn}
              onValueChange={update("refundedOn", setRefundedOn)}
              max={today}
              disabled={saving || exhausted}
            />
            {fieldError("refundedOn")}
          </div>
        </div>

        {!offset && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="refund-recipient">Người nhận tiền *</Label>
              <Input
                {...fieldProps("recipientName")}
                name="recipientName"
                autoComplete="off"
                maxLength={100}
                value={recipient}
                disabled={saving || exhausted}
                onChange={(event) => update("recipientName", setRecipient)(event.target.value)}
              />
              {fieldError("recipientName")}
            </div>
            {method === "BANK_TRANSFER" && (
              <div className="space-y-1.5">
                <Label htmlFor="refund-reference">Mã giao dịch chuyển khoản</Label>
                <Input
                  {...fieldProps("referenceCode")}
                  name="referenceCode"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={50}
                  value={reference}
                  disabled={saving || exhausted}
                  placeholder="Ví dụ: FT26344012345…"
                  onChange={(event) => update("referenceCode", setReference)(event.target.value)}
                />
                {fieldError("referenceCode") ?? <p className="text-xs text-muted-foreground">Không bắt buộc.</p>}
              </div>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="refund-note">Ghi chú</Label>
          <Textarea
            {...fieldProps("note")}
            name="note"
            rows={2}
            maxLength={500}
            value={note}
            disabled={saving || exhausted}
            placeholder="Ví dụ: Trả lại tiền mặt tại văn phòng…"
            onChange={(event) => update("note", setNote)(event.target.value)}
          />
          {fieldError("note")}
        </div>

        {errors.form && !exhausted && (
          <p role="alert" className="text-sm text-destructive">
            {errors.form}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" disabled={saving || exhausted}>
            {saving ? "Đang lưu…" : "Lập phiếu"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
