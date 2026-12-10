import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type ApprovalStatus,
  type InvoiceStatus,
  type InvoiceType,
  type PaymentMethod,
  type PaymentStatus,
  type UserRef,
} from "@/lib/types/billing"

/** Hình thức được phép gửi lên PAY-01 (CreatePaymentDto). */
export type RecordablePaymentMethod = "CASH" | "BANK_TRANSFER"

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
  recordedBy?: UserRef
  recordedAt: string
  cancelledAt: string | null
  cancelReason: string | null
  /** Chỉ có ở PAY-03: yêu cầu hủy gần nhất của phiếu, null nếu chưa từng có. */
  cancellationRequest?: CancellationRequest | null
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

/** Yêu cầu hủy thanh toán (PAY-05 đến PAY-08). */
export type CancellationRequest = {
  id: string
  paymentId: string
  receiptNumber: string
  invoiceCode: string
  amount: number
  reason: string
  status: ApprovalStatus
  requestedBy: UserRef
  requestedAt: string
  decidedBy: UserRef | null
  decidedAt: string | null
  decisionNote: string | null
}

export type CancellationRequestsQueryParams = {
  status?: ApprovalStatus
  page?: number
  pageSize?: number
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

export const PAYMENT_STATUS_OPTIONS: { value: PaymentStatus; label: string }[] = [
  { value: "VALID", label: PAYMENT_STATUS_LABELS.VALID },
  { value: "PENDING_CANCELLATION", label: PAYMENT_STATUS_LABELS.PENDING_CANCELLATION },
  { value: "CANCELLED", label: PAYMENT_STATUS_LABELS.CANCELLED },
]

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
