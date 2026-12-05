import type { StatusTone } from "@/lib/status-tone"

/** Trạng thái hóa đơn theo API Spec mục 4.1 (OVERDUE tính khi đọc). */
export type InvoiceStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "OVERPAID"

/** Loại hóa đơn theo API Spec mục 4.1. */
export type InvoiceType = "MONTHLY" | "SETTLEMENT" | "RENT_CYCLE"

/**
 * Hình thức thanh toán theo API Spec mục 4.1:
 * - CASH, BANK_TRANSFER: Kế toán ghi nhận ở PAY-01.
 * - DEPOSIT: Cấn trừ tiền cọc khi thanh lý (CTR-04).
 * - CREDIT: Cấn trừ tiền trả thừa của hóa đơn khác (REF-01).
 */
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "DEPOSIT" | "CREDIT"

/** Hình thức được phép gửi lên PAY-01 (CreatePaymentDto). */
export type RecordablePaymentMethod = "CASH" | "BANK_TRANSFER"

/** Trạng thái thanh toán theo API Spec mục 4.1. */
export type PaymentStatus = "VALID" | "PENDING_CANCELLATION" | "CANCELLED"

export type PaymentUserRef = {
  id: string
  fullName: string
}

/** Giao dịch thanh toán (PAY-01, PAY-02, PAY-03). */
export type Payment = {
  id: string
  receiptNumber: string
  invoiceId: string
  invoiceCode: string
  roomCode: string
  amount: number
  method: PaymentMethod
  referenceCode: string | null
  payer: {
    occupantId: string | null
    name: string
  }
  paidOn: string
  note: string | null
  status: PaymentStatus
  recordedBy?: PaymentUserRef
  recordedAt: string
  cancelledAt: string | null
  cancelReason: string | null
}

/** Tóm tắt hóa đơn trả về từ INV-01 / INV-02 phục vụ chọn và đối chiếu công nợ khi thu tiền. */
export type PaymentInvoiceSummary = {
  id: string
  code: string
  invoiceType: InvoiceType
  periodId: string | null
  period: string | null
  coverageFrom: string | null
  coverageTo: string | null
  roomId: string
  roomCode: string
  contractId: string
  primaryTenantName: string
  issuedAt: string
  billingDate: string
  dueDate: string
  totalAmount: number
  adjustmentTotal: number
  amountDue: number
  paidAmount: number
  refundedAmount: number
  balance: number
  refundDue: number
  status: InvoiceStatus
}

/** Chi tiết hóa đơn rút gọn từ INV-02 (chủ yếu lấy số tiền mới nhất sau điều chỉnh và thanh toán). */
export type PaymentInvoiceDetail = PaymentInvoiceSummary & {
  subtotal: number
  roundingAmount: number
  payments: Payment[]
}

/** Dữ liệu gửi lên PAY-01 (POST /payments). */
export type CreatePaymentPayload = {
  invoiceId: string
  amount: number
  method: RecordablePaymentMethod
  referenceCode?: string | null
  payerOccupantId?: string
  payerName?: string
  paidOn: string
  note?: string | null
}

/** Phản hồi thành công 201 từ PAY-01. */
export type CreatePaymentResult = {
  payment: Payment
  invoice: {
    id: string
    code: string
    amountDue: number
    paidAmount: number
    balance: number
    status: InvoiceStatus
  }
}

/** Tham số truy vấn danh sách thanh toán (PAY-02). */
export type PaymentsQueryParams = {
  invoiceId?: string
  roomId?: string
  fromDate?: string
  toDate?: string
  method?: PaymentMethod
  status?: PaymentStatus
  page?: number
  pageSize?: number
  sort?: string
}

/** Tham số truy vấn hóa đơn khi chọn hóa đơn để ghi nhận thanh toán (INV-01). */
export type PaymentInvoicesQueryParams = {
  q?: string
  roomId?: string
  status?: InvoiceStatus[]
  page?: number
  pageSize?: number
  sort?: string
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  DEPOSIT: "Cấn trừ tiền cọc",
  CREDIT: "Cấn trừ tiền trả thừa",
}

export const RECORDABLE_PAYMENT_METHOD_OPTIONS: { value: RecordablePaymentMethod; label: string }[] = [
  { value: "CASH", label: PAYMENT_METHOD_LABELS.CASH },
  { value: "BANK_TRANSFER", label: PAYMENT_METHOD_LABELS.BANK_TRANSFER },
]

export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: PAYMENT_METHOD_LABELS.CASH },
  { value: "BANK_TRANSFER", label: PAYMENT_METHOD_LABELS.BANK_TRANSFER },
  { value: "DEPOSIT", label: PAYMENT_METHOD_LABELS.DEPOSIT },
  { value: "CREDIT", label: PAYMENT_METHOD_LABELS.CREDIT },
]

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: StatusTone }> = {
  VALID: { label: "Hợp lệ", tone: "success" },
  PENDING_CANCELLATION: { label: "Chờ duyệt hủy", tone: "warning" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
}

export const PAYMENT_STATUS_OPTIONS: { value: PaymentStatus; label: string }[] = [
  { value: "VALID", label: PAYMENT_STATUS_META.VALID.label },
  { value: "PENDING_CANCELLATION", label: PAYMENT_STATUS_META.PENDING_CANCELLATION.label },
  { value: "CANCELLED", label: PAYMENT_STATUS_META.CANCELLED.label },
]

export const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; tone: StatusTone }> = {
  UNPAID: { label: "Chưa thanh toán", tone: "neutral" },
  PARTIALLY_PAID: { label: "Thanh toán một phần", tone: "warning" },
  PAID: { label: "Đã thanh toán", tone: "success" },
  OVERDUE: { label: "Quá hạn", tone: "danger" },
  OVERPAID: { label: "Trả thừa", tone: "info" },
}

export const INVOICE_TYPE_LABELS: Record<InvoiceType, string> = {
  MONTHLY: "Hóa đơn tháng",
  SETTLEMENT: "Hóa đơn thanh lý",
  RENT_CYCLE: "Hóa đơn kỳ thuê",
}

/** `YYYY-MM` thành `MM/YYYY`. */
export function formatBillingPeriod(period: string | null | undefined): string {
  if (!period) return "-"
  const match = /^(\d{4})-(\d{2})$/.exec(period)
  return match ? `${match[2]}/${match[1]}` : period
}

/** Trả về chuỗi UUID v4 hợp lệ để gửi header `Idempotency-Key` (API Spec mục 2.7). */
export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`
}
