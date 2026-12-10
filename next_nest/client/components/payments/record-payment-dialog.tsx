"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Landmark,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react"
import { useEffect, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { InvoiceStatusBadge, InvoiceTypeBadge, PaymentMethodBadge } from "@/components/invoices/invoice-status-badge"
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
import { MoneyInput } from "@/components/ui/money-input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TenantReceiptDialog } from "@/components/tenant-billing/tenant-receipt-dialog"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  useCreatePayment,
  useInvoicePayers,
  usePaymentInvoice,
  usePaymentInvoices,
} from "@/hooks/use-payments"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import { formatSignedVnd, formatVnd, formatVnDate, todayIsoDate } from "@/lib/format"
import { formatInvoicePeriodLabel, PAYMENT_METHOD_LABELS, type InvoiceStatus } from "@/lib/types/billing"
import {
  createIdempotencyKey,
  type CreatePaymentPayload,
  type CreatePaymentResult,
  type PaymentInvoiceSummary,
} from "@/lib/types/payments"
import { cn } from "@/lib/utils"
import {
  createPaymentSchema,
  INVALID_PAYMENT_MESSAGE,
  OTHER_PAYER_VALUE,
  parseMoneyInput,
  type CreatePaymentFormValues,
} from "@/lib/validations/payment.schema"

const UNPAID_STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"]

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
  // Sinh Idempotency-Key mới mỗi lần mở form (API Spec mục 2.7 & PAY-01)
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey)
  const [invoiceFilterMode, setInvoiceFilterMode] = useState<"UNPAID" | "ALL">("UNPAID")
  const [invoiceSearch, setInvoiceSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [selectedSummary, setSelectedSummary] = useState<PaymentInvoiceSummary | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [result, setResult] = useState<CreatePaymentResult | null>(null)
  const [copiedReceipt, setCopiedReceipt] = useState(false)
  const [showReceipt, setShowReceipt] = useState(false)

  const form = useForm<CreatePaymentFormValues>({
    resolver: zodResolver(createPaymentSchema),
    defaultValues: {
      invoiceId: defaultInvoiceId ?? "",
      amount: "",
      method: "CASH",
      referenceCode: "",
      payerSelection: "",
      payerName: "",
      paidOn: todayIsoDate(),
      note: "",
    },
  })

  const invoiceId = useWatch({ control: form.control, name: "invoiceId" })
  const amountRaw = useWatch({ control: form.control, name: "amount" })
  const method = useWatch({ control: form.control, name: "method" })
  const payerSelection = useWatch({ control: form.control, name: "payerSelection" })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(invoiceSearch.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [invoiceSearch])

  const invoicesQuery = usePaymentInvoices(
    {
      q: debouncedSearch || undefined,
      status: invoiceFilterMode === "UNPAID" ? UNPAID_STATUSES : undefined,
      sort: "dueDate",
      page: 1,
      pageSize: 30,
    },
    !result,
  )

  const invoiceDetailQuery = usePaymentInvoice(invoiceId || null, !result && Boolean(invoiceId))
  const activeInvoice = invoiceDetailQuery.data ?? selectedSummary

  const payersQuery = useInvoicePayers(
    activeInvoice?.roomId ?? null,
    activeInvoice?.contractId ?? null,
    !result && Boolean(activeInvoice),
  )

  const createMutation = useCreatePayment()

  const parsedAmount = parseMoneyInput(amountRaw)
  const hasValidAmount = Number.isInteger(parsedAmount) && parsedAmount > 0
  const invoiceBalance = activeInvoice?.balance ?? null
  const isAlreadyPaid = invoiceBalance !== null && invoiceBalance === 0
  const exceedsBalance =
    invoiceBalance !== null && invoiceBalance > 0 && hasValidAmount && parsedAmount > invoiceBalance
  const projectedBalance =
    invoiceBalance !== null && invoiceBalance > 0 && hasValidAmount && !exceedsBalance
      ? invoiceBalance - parsedAmount
      : null

  const handleSelectInvoice = (inv: PaymentInvoiceSummary) => {
    setSelectedSummary(inv)
    setServerError(null)
    form.setValue("invoiceId", inv.id, { shouldValidate: true })
    // Đặt lại người nộp khi đổi hóa đơn để tránh chọn nhầm người ở phòng khác
    form.setValue("payerSelection", "", { shouldValidate: false })
    form.setValue("payerName", "", { shouldValidate: false })
    form.clearErrors(["invoiceId", "payerSelection", "payerName", "amount"])
  }

  const handleFillFullBalance = () => {
    if (!activeInvoice || activeInvoice.balance <= 0) return
    form.setValue("amount", String(activeInvoice.balance), { shouldValidate: true })
    form.clearErrors("amount")
    setServerError(null)
  }

  const handleStartNextPayment = (keepSameInvoice: boolean) => {
    const currentId = keepSameInvoice && result ? result.invoice.id : ""
    if (keepSameInvoice && result) {
      setSelectedSummary((prev) =>
        prev && prev.id === result.invoice.id
          ? {
              ...prev,
              amountDue: result.invoice.amountDue,
              paidAmount: result.invoice.paidAmount,
              balance: result.invoice.balance,
              status: result.invoice.status,
            }
          : null,
      )
    } else {
      setSelectedSummary(null)
    }
    setResult(null)
    setServerError(null)
    setCopiedReceipt(false)
    setIdempotencyKey(createIdempotencyKey())
    form.reset({
      invoiceId: currentId,
      amount: "",
      method: "CASH",
      referenceCode: "",
      payerSelection: "",
      payerName: "",
      paidOn: todayIsoDate(),
      note: "",
    })
    if (keepSameInvoice && currentId) {
      void invoiceDetailQuery.refetch()
    }
  }

  const handleCopyReceipt = async (receiptNumber: string) => {
    try {
      await navigator.clipboard.writeText(receiptNumber)
      setCopiedReceipt(true)
      toast.success(`Đã sao chép số biên lai ${receiptNumber}`)
      window.setTimeout(() => setCopiedReceipt(false), 2000)
    } catch {
      toast.error("Không thể sao chép số biên lai")
    }
  }

  const onSubmit = async (values: CreatePaymentFormValues) => {
    setServerError(null)

    const amount = parseMoneyInput(values.amount)

    // AC-18-05 (BR-33): Hóa đơn đã thanh toán đủ không nhận thêm thanh toán
    if (activeInvoice && activeInvoice.balance === 0) {
      setServerError("Hóa đơn đã được thanh toán đủ")
      return
    }

    // AC-18-06 (Q-57): Chặn nộp vượt số còn nợ và báo rõ số còn nợ hiện tại
    if (activeInvoice && amount > activeInvoice.balance) {
      const msg = `Số tiền vượt quá số còn nợ (hiện còn nợ ${formatVnd(activeInvoice.balance)})`
      form.setError("amount", { type: "manual", message: msg })
      setServerError(msg)
      return
    }

    const payload: CreatePaymentPayload = {
      invoiceId: values.invoiceId,
      amount,
      method: values.method,
      paidOn: values.paidOn,
      ...(values.method === "BANK_TRANSFER" && values.referenceCode.trim()
        ? { referenceCode: values.referenceCode.trim() }
        : {}),
      ...(values.payerSelection === OTHER_PAYER_VALUE
        ? { payerName: values.payerName.trim() }
        : { payerOccupantId: values.payerSelection }),
      ...(values.note.trim() ? { note: values.note.trim() } : {}),
    }

    try {
      const created = await createMutation.mutateAsync({ payload, idempotencyKey })
      setResult(created)
      toast.success(`Đã ghi nhận thanh toán (${created.payment.receiptNumber})`)
    } catch (err) {
      const code = errorCode(err)
      const message = errorMessage(err, "Không thể ghi nhận thanh toán, vui lòng thử lại")
      const details = fieldErrors(err)

      for (const item of details) {
        if (item.field === "amount") {
          form.setError("amount", { type: "server", message: item.message })
        } else if (item.field === "paidOn") {
          form.setError("paidOn", { type: "server", message: item.message })
        } else if (item.field === "payerOccupantId") {
          form.setError("payerSelection", { type: "server", message: item.message })
        } else if (item.field === "payerName") {
          form.setError("payerName", { type: "server", message: item.message })
        } else if (item.field === "referenceCode") {
          form.setError("referenceCode", { type: "server", message: item.message })
        } else if (item.field === "note") {
          form.setError("note", { type: "server", message: item.message })
        }
      }

      if (code === "AMOUNT_EXCEEDS_BALANCE" && details[0]?.message) {
        setServerError(`${message}. ${details[0].message}`)
      } else {
        setServerError(message)
      }

      // AC-18-09: Hóa đơn vừa thay đổi bởi kế toán khác -> tải lại số còn nợ mới nhất
      if (
        code === "INVOICE_ALREADY_PAID" ||
        code === "AMOUNT_EXCEEDS_BALANCE" ||
        code === "CONCURRENT_UPDATE"
      ) {
        void invoiceDetailQuery.refetch()
        void invoicesQuery.refetch()
      }

      // Khóa cũ đã dùng với nội dung khác -> sinh khóa mới để lần gửi sau hợp lệ
      if (code === "IDEMPOTENCY_KEY_REUSED") {
        setIdempotencyKey(createIdempotencyKey())
      }
    }
  }

  const onInvalid = () => {
    const errors = form.formState.errors
    if (
      errors.invoiceId?.message === INVALID_PAYMENT_MESSAGE ||
      errors.payerSelection?.message === INVALID_PAYMENT_MESSAGE ||
      errors.payerName?.message === INVALID_PAYMENT_MESSAGE
    ) {
      setServerError(INVALID_PAYMENT_MESSAGE)
    } else {
      setServerError(null)
    }
  }

  // Màn hình kết quả sau khi lưu thành công (AC-18-01, AC-18-02)
  if (result) {
    const { payment, invoice } = result
    if (showReceipt) {
      return (
        <TenantReceiptDialog staff paymentId={payment.id} open onOpenChange={setShowReceipt} />
      )
    }
    return (
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-status-success">
            <CheckCircle2 className="size-5" />
            Ghi nhận thanh toán thành công
          </DialogTitle>
          <DialogDescription>
            Thanh toán đã được lưu vào hệ thống, số biên lai đã sinh và công nợ hóa đơn đã cập nhật.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border bg-muted/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">Số biên lai</p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="text-lg font-bold tabular-nums">{payment.receiptNumber}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    onClick={() => handleCopyReceipt(payment.receiptNumber)}
                    aria-label="Sao chép số biên lai"
                  >
                    {copiedReceipt ? (
                      <Check className="size-4 text-status-success" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </Button>
                </div>
              </div>
              <InvoiceStatusBadge status={invoice.status} />
            </div>

            <Separator className="my-3" />

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Hóa đơn</dt>
                <dd className="font-semibold tabular-nums">
                  {invoice.code} · {payment.roomCode}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Số tiền vừa thu</dt>
                <dd className="font-bold text-primary tabular-nums">{formatVnd(payment.amount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Đã trả / Phải trả</dt>
                <dd className="font-medium tabular-nums">
                  {formatVnd(invoice.paidAmount)} / {formatVnd(invoice.amountDue)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Còn nợ sau nộp</dt>
                <dd
                  className={cn(
                    "font-bold tabular-nums",
                    invoice.balance > 0 ? "text-status-danger" : "text-status-success",
                  )}
                >
                  {formatVnd(invoice.balance)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Người nộp</dt>
                <dd className="font-medium">{payment.payer.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Hình thức &amp; Ngày nộp</dt>
                <dd className="flex flex-wrap items-center gap-1.5">
                  <PaymentMethodBadge method={payment.method} />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatVnDate(payment.paidOn)}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={() => setShowReceipt(true)}>
            Xem biên lai
          </Button>
          <Button type="button" variant="outline" onClick={() => handleStartNextPayment(false)}>
            Ghi nhận hóa đơn khác
          </Button>
          <div className="flex items-center gap-2">
            {invoice.balance > 0 && (
              <Button type="button" variant="secondary" onClick={() => handleStartNextPayment(true)}>
                Thu tiếp hóa đơn này
              </Button>
            )}
            <Button type="button" onClick={onClose}>
              Hoàn tất
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    )
  }

  const invoices = invoicesQuery.data?.data ?? []
  const payers = payersQuery.data?.occupants ?? []
  const includesMovedOut = payersQuery.data?.includesMovedOut ?? false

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

        {/* Bước 1: Chọn hóa đơn */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-sm font-semibold">
              1. Chọn hóa đơn <span className="text-destructive">*</span>
            </Label>
            <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setInvoiceFilterMode("UNPAID")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  invoiceFilterMode === "UNPAID"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Còn nợ
              </button>
              <button
                type="button"
                onClick={() => setInvoiceFilterMode("ALL")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  invoiceFilterMode === "ALL"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Tất cả hóa đơn
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={invoiceSearch}
              onChange={(e) => setInvoiceSearch(e.target.value)}
              placeholder="Tìm theo mã hóa đơn (HD-202612-P101) hoặc mã phòng (P101)…"
              className="pl-8"
              aria-label="Tìm hóa đơn theo mã hóa đơn hoặc mã phòng"
            />
          </div>

          <div className="max-h-48 overflow-y-auto rounded-xl border bg-background">
            {invoicesQuery.isPending ? (
              <div className="space-y-2 p-3">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : invoicesQuery.isError ? (
              <div className="flex items-center justify-between gap-2 p-3 text-xs text-destructive">
                <span>{errorMessage(invoicesQuery.error, "Không tải được danh sách hóa đơn")}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => invoicesQuery.refetch()}>
                  Thử lại
                </Button>
              </div>
            ) : invoices.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                {invoiceFilterMode === "UNPAID"
                  ? "Không có hóa đơn nào còn nợ khớp với từ khóa."
                  : "Không tìm thấy hóa đơn nào."}
              </div>
            ) : (
              <div className="divide-y">
                {invoices.map((inv) => {
                  const isSelected = invoiceId === inv.id
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => handleSelectInvoice(inv)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50",
                        isSelected && "bg-primary/5 ring-1 ring-inset ring-primary/40",
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold tabular-nums">{inv.code}</span>
                          <InvoiceTypeBadge type={inv.invoiceType} />
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          Phòng <strong className="text-foreground">{inv.roomCode}</strong> ·{" "}
                          {inv.primaryTenantName} · {formatInvoicePeriodLabel(inv)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            "text-sm font-bold tabular-nums",
                            inv.balance > 0 ? "text-foreground" : "text-status-success",
                          )}
                        >
                          {formatVnd(inv.balance)}
                        </p>
                        <div className="mt-0.5 flex justify-end">
                          <InvoiceStatusBadge status={inv.status} className="h-5 px-1.5 text-[11px]" />
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {form.formState.errors.invoiceId && (
            <p className="text-xs font-medium text-destructive">{form.formState.errors.invoiceId.message}</p>
          )}
        </div>

        {/* Thẻ tóm tắt công nợ của hóa đơn đã chọn (UC-13 bước 2, AC-18-10) */}
        {activeInvoice && (
          <div className="space-y-3 rounded-xl border bg-muted/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold tabular-nums">{activeInvoice.code}</span>
                <span className="text-xs text-muted-foreground">
                  Phòng {activeInvoice.roomCode} · {activeInvoice.primaryTenantName}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <InvoiceStatusBadge status={activeInvoice.status} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => invoiceDetailQuery.refetch()}
                  disabled={invoiceDetailQuery.isFetching}
                  title="Tải lại số còn nợ mới nhất"
                  aria-label="Tải lại số còn nợ mới nhất"
                >
                  <RefreshCw className={cn("size-3.5", invoiceDetailQuery.isFetching && "animate-spin")} />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div className="rounded-lg border bg-background p-2.5">
                <p className="text-muted-foreground">Tổng hóa đơn</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {formatVnd(activeInvoice.totalAmount)}
                </p>
              </div>
              <div className="rounded-lg border bg-background p-2.5">
                <p className="text-muted-foreground">Điều chỉnh duyệt</p>
                <p
                  className={cn(
                    "mt-0.5 text-sm font-semibold tabular-nums",
                    activeInvoice.adjustmentTotal !== 0 && "text-status-info",
                  )}
                >
                  {formatSignedVnd(activeInvoice.adjustmentTotal)}
                </p>
              </div>
              <div className="rounded-lg border bg-background p-2.5">
                <p className="text-muted-foreground">Phải trả / Đã trả</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {formatVnd(activeInvoice.amountDue)}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Đã trả: {formatVnd(activeInvoice.paidAmount)}
                </p>
              </div>
              <div className="rounded-lg border bg-background p-2.5">
                <p className="text-muted-foreground">Còn nợ</p>
                <p
                  className={cn(
                    "mt-0.5 text-sm font-bold tabular-nums",
                    activeInvoice.balance > 0 ? "text-status-danger" : "text-status-success",
                  )}
                >
                  {formatVnd(activeInvoice.balance)}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Hạn: {formatVnDate(activeInvoice.dueDate)}
                </p>
              </div>
            </div>

            {activeInvoice.status === "OVERDUE" && activeInvoice.balance > 0 && (
              <Alert className="border-status-info/30 bg-status-info/10 py-2 text-status-info">
                <Info className="size-4" />
                <AlertDescription className="text-xs text-status-info">
                  Hóa đơn đã quá hạn thanh toán. Hệ thống vẫn ghi nhận thanh toán bình thường và không tính phí phạt.
                </AlertDescription>
              </Alert>
            )}

            {isAlreadyPaid && (
              <Alert variant="destructive" className="py-2">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs">
                  Hóa đơn đã được thanh toán đủ, không thể ghi nhận thêm thanh toán.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <Separator />

        {/* Bước 2: Thông tin thanh toán */}
        <div className="space-y-4">
          <p className="text-sm font-semibold">2. Thông tin khoản nộp</p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Số tiền nộp */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="payment-amount">
                  Số tiền nộp (đồng) <span className="text-destructive">*</span>
                </Label>
                {activeInvoice && activeInvoice.balance > 0 && (
                  <button
                    type="button"
                    onClick={handleFillFullBalance}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Trả hết ({formatVnd(activeInvoice.balance)})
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
                      if (serverError) setServerError(null)
                    }}
                    placeholder="Ví dụ: 2.000.000"
                    aria-invalid={Boolean(form.formState.errors.amount) || exceedsBalance}
                  />
                )}
              />
              {form.formState.errors.amount ? (
                <p className="text-xs font-medium text-destructive">{form.formState.errors.amount.message}</p>
              ) : exceedsBalance && invoiceBalance !== null ? (
                <p className="text-xs font-medium text-destructive">
                  Số tiền vượt quá số còn nợ (hiện còn nợ {formatVnd(invoiceBalance)})
                </p>
              ) : projectedBalance !== null ? (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {projectedBalance === 0
                    ? "Trả đủ: hóa đơn sẽ chuyển sang Đã thanh toán."
                    : `Thanh toán một phần, còn nợ sau nộp: ${formatVnd(projectedBalance)}`}
                </p>
              ) : null}
            </div>

            {/* Ngày nộp (BR-30, AC-18-07) */}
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
                    aria-invalid={Boolean(form.formState.errors.paidOn)}
                  />
                )}
              />
              {form.formState.errors.paidOn ? (
                <p className="text-xs font-medium text-destructive">{form.formState.errors.paidOn.message}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Không được sau hôm nay ({formatVnDate(todayIsoDate())}).</p>
              )}
            </div>
          </div>

          {/* Hình thức thanh toán (BR-29) */}
          <div className="space-y-1.5">
            <Label>
              Hình thức thanh toán <span className="text-destructive">*</span>
            </Label>
            <div className="grid grid-cols-2 gap-2.5">
              {(["CASH", "BANK_TRANSFER"] as const).map((opt) => {
                const selected = method === opt
                const Icon = opt === "CASH" ? Banknote : Landmark
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => form.setValue("method", opt, { shouldValidate: true })}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                      selected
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
            {form.formState.errors.method && (
              <p className="text-xs font-medium text-destructive">{form.formState.errors.method.message}</p>
            )}
          </div>

          {/* Mã giao dịch ngân hàng (tùy chọn khi chuyển khoản) */}
          {method === "BANK_TRANSFER" && (
            <div className="space-y-1.5">
              <Label htmlFor="payment-ref-code">Mã giao dịch chuyển khoản</Label>
              <Input
                id="payment-ref-code"
                placeholder="Ví dụ: FT26338012345 (không bắt buộc)"
                maxLength={50}
                {...form.register("referenceCode")}
                aria-invalid={Boolean(form.formState.errors.referenceCode)}
              />
              {form.formState.errors.referenceCode && (
                <p className="text-xs font-medium text-destructive">
                  {form.formState.errors.referenceCode.message}
                </p>
              )}
            </div>
          )}

          {/* Người nộp (BR-28, AC-18-01, AC-18-03, AC-18-04) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={cn("space-y-1.5", payerSelection !== OTHER_PAYER_VALUE && "sm:col-span-2")}>
              <Label htmlFor="payment-payer">
                Người nộp <span className="text-destructive">*</span>
              </Label>
              <Select
                value={payerSelection}
                onValueChange={(value) => {
                  form.setValue("payerSelection", value, { shouldValidate: true })
                  if (value !== OTHER_PAYER_VALUE) {
                    form.setValue("payerName", "", { shouldValidate: false })
                    form.clearErrors("payerName")
                  }
                  if (serverError === INVALID_PAYMENT_MESSAGE) setServerError(null)
                }}
              >
                <SelectTrigger
                  id="payment-payer"
                  className="w-full"
                  aria-invalid={Boolean(form.formState.errors.payerSelection)}
                >
                  <SelectValue
                    placeholder={
                      activeInvoice && payersQuery.isPending ? "Đang tải danh sách người ở…" : "Chọn người nộp tiền"
                    }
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
              {form.formState.errors.payerSelection ? (
                <p className="text-xs font-medium text-destructive">
                  {form.formState.errors.payerSelection.message}
                </p>
              ) : (
                !activeInvoice &&
                payerSelection !== OTHER_PAYER_VALUE && (
                  <p className="text-xs text-muted-foreground">
                    Chọn hóa đơn để tải danh sách người ở, hoặc chọn Khác để nhập tên.
                  </p>
                )
              )}
              {activeInvoice && payersQuery.isError && (
                <p className="text-xs text-muted-foreground">
                  Không tải được danh sách người ở của phòng; bạn vẫn có thể chọn &quot;Khác&quot; để nhập tên.
                </p>
              )}
            </div>

            {payerSelection === OTHER_PAYER_VALUE && (
              <div className="space-y-1.5">
                <Label htmlFor="payment-payer-name">
                  Tên người nộp <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="payment-payer-name"
                  placeholder="Nhập họ tên người nộp…"
                  maxLength={100}
                  {...form.register("payerName", {
                    onChange: () => {
                      if (serverError === INVALID_PAYMENT_MESSAGE) setServerError(null)
                    },
                  })}
                  aria-invalid={Boolean(form.formState.errors.payerName)}
                />
                {form.formState.errors.payerName && (
                  <p className="text-xs font-medium text-destructive">
                    {form.formState.errors.payerName.message}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Ghi chú */}
          <div className="space-y-1.5">
            <Label htmlFor="payment-note">Ghi chú</Label>
            <Textarea
              id="payment-note"
              rows={2}
              maxLength={500}
              placeholder="Ghi chú thêm về lần thanh toán (không bắt buộc)…"
              {...form.register("note")}
              aria-invalid={Boolean(form.formState.errors.note)}
            />
            {form.formState.errors.note && (
              <p className="text-xs font-medium text-destructive">{form.formState.errors.note.message}</p>
            )}
          </div>
        </div>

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
