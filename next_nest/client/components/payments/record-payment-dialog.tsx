"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Wallet } from "lucide-react"
import { useState } from "react"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { toast } from "sonner"
import { TenantReceiptDialog } from "@/components/tenant-billing/tenant-receipt-dialog"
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
import { Separator } from "@/components/ui/separator"
import { useCreatePayment, usePaymentInvoice } from "@/hooks/use-payments"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import { formatVnd, todayIsoDate } from "@/lib/format"
import {
  createIdempotencyKey,
  type CreatePaymentPayload,
  type CreatePaymentResult,
  type PaymentInvoiceSummary,
} from "@/lib/types/payments"
import {
  createPaymentSchema,
  INVALID_PAYMENT_MESSAGE,
  OTHER_PAYER_VALUE,
  parseMoneyInput,
  type CreatePaymentFormValues,
} from "@/lib/validations/payment.schema"
import { PaymentFields } from "./record-payment-fields"
import { InvoiceDebtCard } from "./record-payment-invoice-card"
import { InvoicePicker, useInvoicePicker } from "./record-payment-invoice-picker"
import { PaymentResult } from "./record-payment-result"

/** Trường API báo lỗi và ô tương ứng trên biểu mẫu. */
const SERVER_ERROR_FIELDS: Record<string, keyof CreatePaymentFormValues> = {
  amount: "amount",
  paidOn: "paidOn",
  payerOccupantId: "payerSelection",
  payerName: "payerName",
  referenceCode: "referenceCode",
  note: "note",
}

/** Lỗi do hóa đơn vừa bị kế toán khác thay đổi: cần tải lại số còn nợ. */
const STALE_INVOICE_CODES = ["INVOICE_ALREADY_PAID", "AMOUNT_EXCEEDS_BALANCE", "CONCURRENT_UPDATE"]

const emptyPayment = (invoiceId = ""): CreatePaymentFormValues => ({
  invoiceId,
  amount: "",
  method: "CASH",
  referenceCode: "",
  payerSelection: "",
  payerName: "",
  paidOn: todayIsoDate(),
  note: "",
})

const toPayload = (values: CreatePaymentFormValues): CreatePaymentPayload => ({
  invoiceId: values.invoiceId,
  amount: parseMoneyInput(values.amount),
  method: values.method,
  paidOn: values.paidOn,
  ...(values.method === "BANK_TRANSFER" && values.referenceCode.trim()
    ? { referenceCode: values.referenceCode.trim() }
    : {}),
  ...(values.payerSelection === OTHER_PAYER_VALUE
    ? { payerName: values.payerName.trim() }
    : { payerOccupantId: values.payerSelection }),
  ...(values.note.trim() ? { note: values.note.trim() } : {}),
})

export function RecordPaymentDialog({
  open,
  onOpenChange,
  defaultInvoiceId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultInvoiceId?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <RecordPaymentDialogBody
          key={defaultInvoiceId ?? "new"}
          defaultInvoiceId={defaultInvoiceId}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  )
}

function RecordPaymentDialogBody({
  defaultInvoiceId,
  onClose,
}: {
  defaultInvoiceId?: string
  onClose: () => void
}) {
  // Sinh Idempotency-Key mới mỗi lần mở form
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey)
  const [selectedSummary, setSelectedSummary] = useState<PaymentInvoiceSummary | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [result, setResult] = useState<CreatePaymentResult | null>(null)
  const [showReceipt, setShowReceipt] = useState(false)

  const form = useForm<CreatePaymentFormValues>({
    resolver: zodResolver(createPaymentSchema),
    defaultValues: emptyPayment(defaultInvoiceId),
  })
  const { errors } = form.formState
  const invoiceId = useWatch({ control: form.control, name: "invoiceId" })

  const picker = useInvoicePicker(!result)
  const invoiceDetailQuery = usePaymentInvoice(invoiceId || null, !result && Boolean(invoiceId))
  const activeInvoice = invoiceDetailQuery.data ?? selectedSummary
  const createMutation = useCreatePayment()

  const selectInvoice = (invoice: PaymentInvoiceSummary) => {
    setSelectedSummary(invoice)
    setServerError(null)
    form.setValue("invoiceId", invoice.id, { shouldValidate: true })
    // Đặt lại người nộp khi đổi hóa đơn để tránh chọn nhầm người ở phòng khác
    form.setValue("payerSelection", "", { shouldValidate: false })
    form.setValue("payerName", "", { shouldValidate: false })
    form.clearErrors(["invoiceId", "payerSelection", "payerName", "amount"])
  }

  const startNextPayment = (keepSameInvoice: boolean) => {
    const paidInvoice = keepSameInvoice && result ? result.invoice : null
    setSelectedSummary((prev) =>
      paidInvoice && prev?.id === paidInvoice.id
        ? {
            ...prev,
            amountDue: paidInvoice.amountDue,
            paidAmount: paidInvoice.paidAmount,
            balance: paidInvoice.balance,
            status: paidInvoice.status,
          }
        : null,
    )
    setResult(null)
    setServerError(null)
    setIdempotencyKey(createIdempotencyKey())
    form.reset(emptyPayment(paidInvoice?.id))
    if (paidInvoice) void invoiceDetailQuery.refetch()
  }

  const showSaveError = (err: unknown) => {
    const code = errorCode(err)
    const message = errorMessage(err, "Không thể ghi nhận thanh toán, vui lòng thử lại")
    const details = fieldErrors(err)

    for (const item of details) {
      const field = SERVER_ERROR_FIELDS[item.field]
      if (field) form.setError(field, { type: "server", message: item.message })
    }
    setServerError(
      code === "AMOUNT_EXCEEDS_BALANCE" && details[0]?.message ? `${message}. ${details[0].message}` : message,
    )

    if (code && STALE_INVOICE_CODES.includes(code)) {
      void invoiceDetailQuery.refetch()
      void picker.query.refetch()
    }
    // Khóa cũ đã dùng với nội dung khác: sinh khóa mới để lần gửi sau hợp lệ
    if (code === "IDEMPOTENCY_KEY_REUSED") setIdempotencyKey(createIdempotencyKey())
  }

  const onSubmit = async (values: CreatePaymentFormValues) => {
    setServerError(null)
    const payload = toPayload(values)

    // Hóa đơn đã thanh toán đủ không nhận thêm thanh toán
    if (activeInvoice && activeInvoice.balance === 0) {
      setServerError("Hóa đơn đã được thanh toán đủ")
      return
    }

    // Chặn nộp vượt số còn nợ và báo rõ số còn nợ hiện tại
    if (activeInvoice && payload.amount > activeInvoice.balance) {
      const message = `Số tiền vượt quá số còn nợ (hiện còn nợ ${formatVnd(activeInvoice.balance)})`
      form.setError("amount", { type: "manual", message })
      setServerError(message)
      return
    }

    try {
      const created = await createMutation.mutateAsync({ payload, idempotencyKey })
      setResult(created)
      toast.success(`Đã ghi nhận thanh toán (${created.payment.receiptNumber})`)
    } catch (err) {
      showSaveError(err)
    }
  }

  const onInvalid = (invalid: FieldErrors<CreatePaymentFormValues>) => {
    const isIncomplete = [invalid.invoiceId, invalid.payerSelection, invalid.payerName].some(
      (error) => error?.message === INVALID_PAYMENT_MESSAGE,
    )
    setServerError(isIncomplete ? INVALID_PAYMENT_MESSAGE : null)
  }

  if (result && showReceipt) {
    return <TenantReceiptDialog staff paymentId={result.payment.id} open onOpenChange={setShowReceipt} />
  }
  if (result) {
    return (
      <DialogContent className="sm:max-w-lg">
        <PaymentResult
          result={result}
          onShowReceipt={() => setShowReceipt(true)}
          onNext={startNextPayment}
          onClose={onClose}
        />
      </DialogContent>
    )
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Wallet className="size-5 text-primary" />
          Ghi nhận thanh toán
        </DialogTitle>
        <DialogDescription>
          Chọn hóa đơn cần thu tiền, nhập số tiền (một phần hoặc toàn bộ), hình thức và người nộp.
        </DialogDescription>
      </DialogHeader>

      {/* min-w-0: không để nội dung không xuống dòng kéo rộng cột lưới của hộp thoại trên màn hẹp */}
      <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="min-w-0 space-y-5" noValidate>
        {serverError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <InvoicePicker
          picker={picker}
          selectedId={invoiceId}
          onSelect={selectInvoice}
          error={errors.invoiceId?.message}
        />
        {activeInvoice && (
          <InvoiceDebtCard
            invoice={activeInvoice}
            isReloading={invoiceDetailQuery.isFetching}
            onReload={() => invoiceDetailQuery.refetch()}
          />
        )}

        <Separator />

        <PaymentFields
          form={form}
          errors={errors}
          invoice={activeInvoice}
          onAmountEdited={() => setServerError(null)}
          onPayerEdited={() => setServerError((current) => (current === INVALID_PAYMENT_MESSAGE ? null : current))}
        />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={createMutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            <Wallet className="mr-1.5 size-4" />
            {createMutation.isPending ? "Đang lưu…" : "Lưu thanh toán"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
