import { EMPTY, formatDateRange } from "@/lib/format"

export type CalculationMethod =
  | "CONTRACT_RENT"
  | "METER"
  | "PER_PERSON"
  | "PER_ROOM"
  | "PER_VEHICLE"
  | "MANUAL"

export type PreviewRoomStatus = "READY" | "SKIPPED" | "ALREADY_ISSUED"

export type SkipReason = "METER_REPLACEMENT_PENDING" | "MISSING_METER_READING" | "MISSING_PRICE"

export type InvoiceType = "MONTHLY" | "SETTLEMENT" | "RENT_CYCLE"

/** OVERPAID: trả thừa, chờ hoàn tiền (BR-39). */
export type InvoiceStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "OVERPAID"

/** DEPOSIT: cấn trừ tiền cọc khi thanh lý; CREDIT: cấn trừ tiền trả thừa của hóa đơn khác (REF-01). */
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "DEPOSIT" | "CREDIT"

/** OFFSET: cấn trừ tiền trả thừa sang hóa đơn còn nợ khác của cùng hợp đồng. */
export type RefundMethod = "CASH" | "BANK_TRANSFER" | "OFFSET"

export type PaymentStatus = "VALID" | "PENDING_CANCELLATION" | "CANCELLED"

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN"

export type UserRef = {
  id: string
  fullName: string
}

/** Kỳ hóa đơn (BIL-01, BIL-02, BIL-03, BIL-08). */
export type BillingPeriod = {
  id: string
  period: string
  billingDate: string
  dueDate: string
  eligibleRoomCount: number
  issuedInvoiceCount: number
  createdBy: UserRef
  createdAt: string
}

export type BillingPeriodsQueryParams = {
  page?: number
  pageSize?: number
}

export type CreateBillingPeriodPayload = {
  period: string
  billingDate?: string
  dueDate?: string
}

export type UpdateBillingPeriodPayload = {
  billingDate?: string
  dueDate?: string
}

/** Thiết lập lịch thu mặc định của tòa (SET-01, SET-02). */
export type BillingSettings = {
  defaultBillingDay: number
  defaultPaymentTermDays: number
  updatedBy: UserRef | null
  updatedAt: string | null
}

export type UpdateBillingSettingsPayload = {
  defaultBillingDay: number
  defaultPaymentTermDays: number
}

/** Một dòng khoản thu trong bản xem trước hoặc hóa đơn đã chụp (BIL-04, INV-02). */
export type InvoiceLine = {
  chargeTypeId: string | null
  description: string
  calculationMethod: CalculationMethod
  quantity: number
  unit: string
  unitPrice: number
  amount: number
  previousReading: number | null
  currentReading: number | null
  daysCharged: number | null
  daysInPeriod: number | null
  /** Chỉ có ở bản xem trước, trên dòng MANUAL lấy từ khoản phát sinh của kỳ: id để xóa (BIL-07). */
  extraChargeId?: string
}

export type PreviewRoom = {
  roomId: string
  roomCode: string
  contractId: string
  primaryTenantName: string
  status: PreviewRoomStatus
  skipReasons: SkipReason[]
  missingItems: string[]
  lines: InvoiceLine[]
  subtotal: number
  roundingAmount: number
  totalAmount: number
  invoiceId?: string
}

export type InvoicePreviewSummary = {
  readyCount: number
  skippedCount: number
  alreadyIssuedCount: number
  readyTotalAmount: number
}

/** Bản xem trước hóa đơn của kỳ (BIL-04). */
export type InvoicePreview = {
  periodId: string
  period: string
  dueDate: string
  rooms: PreviewRoom[]
  summary: InvoicePreviewSummary
}

export type IssueInvoicesPayload = {
  roomIds?: string[]
}

export type IssueSkippedRoom = {
  roomId: string
  roomCode: string
  reason: PreviewRoomStatus | SkipReason | string
}

/** Kết quả phát hành hóa đơn (BIL-05). */
export type IssueInvoicesResult = {
  issued: InvoiceSummary[]
  skipped: IssueSkippedRoom[]
}

/** Hóa đơn tóm tắt (INV-01, BIL-05). */
export type InvoiceSummary = {
  id: string
  code: string
  invoiceType: InvoiceType
  periodId: string | null
  period: string | null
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
  /** Tiền trả thừa đã hoàn hoặc đã cấn trừ (REF-01). */
  refundedAmount: number
  balance: number
  /** Tiền trả thừa còn chờ hoàn. */
  refundDue: number
  status: InvoiceStatus
  /** Khoảng ngày của hóa đơn tiền phòng theo chu kỳ (RENT_CYCLE), các loại khác là null. */
  coverageFrom: string | null
  coverageTo: string | null
}

export type InvoiceAdjustment = {
  id: string
  invoiceId: string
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

export type InvoicePayment = {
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
}

/** Chi tiết hóa đơn (INV-02). */
/** Phiếu hoàn: đang chờ duyệt hủy vẫn tính vào số đã hoàn, đã hủy thì không. */
export type RefundStatus = "VALID" | "PENDING_CANCELLATION" | "CANCELLED"

/** Yêu cầu hủy phiếu hoàn tiền: Kế toán gửi, Quản lý hoặc Chủ nhà duyệt. */
export type RefundCancellationRequest = {
  id: string
  refundId: string
  refundNumber: string
  invoiceCode: string
  amount: number
  method: RefundMethod
  reason: string
  status: ApprovalStatus
  requestedBy: UserRef
  requestedAt: string
  decidedBy: UserRef | null
  decidedAt: string | null
  decisionNote: string | null
}

export type RefundCancellationRequestsQueryParams = {
  status?: ApprovalStatus
  page?: number
  pageSize?: number
}

export type InvoiceRefund = {
  id: string
  refundNumber: string
  invoiceId: string
  invoiceCode: string
  roomCode: string
  amount: number
  method: RefundMethod
  targetInvoice: { id: string; code: string | null } | null
  creditPaymentId: string | null
  recipientName: string | null
  referenceCode: string | null
  refundedOn: string
  note: string | null
  status: RefundStatus
  cancelledAt: string | null
  cancelReason: string | null
  recordedBy?: UserRef
  recordedAt: string | null
  /** Chỉ có ở REF-03: yêu cầu hủy gần nhất, null nếu chưa từng có. */
  cancellationRequest?: RefundCancellationRequest | null
}

/** Phiếu hoàn tiền (REF-02, REF-03): cùng dạng với phiếu trong chi tiết hóa đơn. */
export type Refund = InvoiceRefund

export type RefundsQueryParams = {
  invoiceId?: string
  contractId?: string
  roomId?: string
  method?: RefundMethod
  status?: RefundStatus
  fromDate?: string
  toDate?: string
  page?: number
  pageSize?: number
  sort?: string
}

/** REF-01: `targetInvoiceId` chỉ gửi khi OFFSET, `recipientName` và `referenceCode` chỉ khi trả lại người thuê. */
export type CreateRefundPayload = {
  amount: number
  method: RefundMethod
  targetInvoiceId?: string
  recipientName?: string
  referenceCode?: string
  refundedOn: string
  note?: string
}

type InvoiceAmounts = Pick<
  InvoiceSummary,
  "id" | "code" | "amountDue" | "paidAmount" | "refundedAmount" | "balance" | "refundDue" | "status"
>

export type CreateRefundResult = {
  refund: Refund
  invoice: InvoiceAmounts
  targetInvoice: InvoiceAmounts | null
}

export type Invoice = InvoiceSummary & {
  lines: InvoiceLine[]
  subtotal: number
  roundingAmount: number
  adjustments: InvoiceAdjustment[]
  payments: InvoicePayment[]
  refunds: InvoiceRefund[]
}

export type InvoiceSortField = "billingDate" | "dueDate" | "roomCode" | "balance" | "totalAmount" | "issuedAt"

export type InvoicesQueryParams = {
  periodId?: string
  period?: string
  roomId?: string
  contractId?: string
  invoiceType?: InvoiceType
  status?: InvoiceStatus[]
  q?: string
  page?: number
  pageSize?: number
  sort?: string
}

export const CALCULATION_METHOD_LABELS: Record<CalculationMethod, string> = {
  CONTRACT_RENT: "Theo hợp đồng",
  METER: "Theo chỉ số",
  PER_PERSON: "Theo người",
  PER_ROOM: "Theo phòng",
  PER_VEHICLE: "Theo xe",
  MANUAL: "Khoản phát sinh",
}

export const PREVIEW_ROOM_STATUS_LABELS: Record<PreviewRoomStatus, string> = {
  READY: "Sẵn sàng",
  SKIPPED: "Thiếu dữ liệu",
  ALREADY_ISSUED: "Đã phát hành",
}

export const SKIP_REASON_LABELS: Record<string, string> = {
  METER_REPLACEMENT_PENDING: "Phiếu thay công tơ chờ duyệt",
  MISSING_METER_READING: "Thiếu chỉ số điện/nước",
  MISSING_PRICE: "Thiếu đơn giá hiệu lực",
  ALREADY_ISSUED: "Đã phát hành trước đó",
}

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  UNPAID: "Chưa thanh toán",
  PARTIALLY_PAID: "Thanh toán một phần",
  PAID: "Đã thanh toán",
  OVERDUE: "Quá hạn",
  OVERPAID: "Trả thừa",
}

export const INVOICE_STATUS_OPTIONS: { value: InvoiceStatus; label: string }[] = [
  { value: "UNPAID", label: INVOICE_STATUS_LABELS.UNPAID },
  { value: "PARTIALLY_PAID", label: INVOICE_STATUS_LABELS.PARTIALLY_PAID },
  { value: "OVERDUE", label: INVOICE_STATUS_LABELS.OVERDUE },
  { value: "PAID", label: INVOICE_STATUS_LABELS.PAID },
  { value: "OVERPAID", label: INVOICE_STATUS_LABELS.OVERPAID },
]

export const INVOICE_TYPE_LABELS: Record<InvoiceType, string> = {
  MONTHLY: "Hóa đơn tháng",
  SETTLEMENT: "Hóa đơn thanh lý",
  RENT_CYCLE: "Hóa đơn kỳ thuê",
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  DEPOSIT: "Cấn trừ tiền cọc",
  CREDIT: "Cấn trừ tiền trả thừa",
}

export const REFUND_METHOD_LABELS: Record<RefundMethod, string> = {
  CASH: "Trả lại bằng tiền mặt",
  BANK_TRANSFER: "Trả lại qua chuyển khoản",
  OFFSET: "Cấn trừ sang hóa đơn khác",
}

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  VALID: "Hợp lệ",
  PENDING_CANCELLATION: "Chờ duyệt hủy",
  CANCELLED: "Đã hủy",
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  VALID: "Hợp lệ",
  PENDING_CANCELLATION: "Chờ duyệt hủy",
  CANCELLED: "Đã hủy",
}

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
  WITHDRAWN: "Đã rút",
}

/** `YYYY-MM` thành `MM/YYYY`. */
export function formatBillingPeriod(period: string | null | undefined): string {
  if (!period) return "-"
  const match = /^(\d{4})-(\d{2})$/.exec(period)
  return match ? `${match[2]}/${match[1]}` : period
}

/** Nhãn khoảng thời gian của hóa đơn: kỳ tháng, khoảng ngày (RENT_CYCLE) hoặc thanh lý. */
export function formatInvoicePeriodLabel(
  inv: Pick<InvoiceSummary, "period" | "coverageFrom" | "coverageTo" | "invoiceType">,
): string {
  if (inv.period) return `Kỳ ${formatBillingPeriod(inv.period)}`
  if (inv.coverageFrom && inv.coverageTo) return formatDateRange(inv.coverageFrom, inv.coverageTo)
  if (inv.invoiceType === "SETTLEMENT") return "Thanh lý hợp đồng"
  return EMPTY
}

/** Kỳ hiện tại theo giờ Việt Nam (`YYYY-MM`). */
export function currentVnPeriod(): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())
  return today.slice(0, 7)
}

/** Số ngày trong tháng `YYYY-MM`. */
export function daysInBillingMonth(period: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(period)
  if (!match) return 30
  const year = Number(match[1])
  const month = Number(match[2])
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Cộng `days` ngày vào chuỗi `YYYY-MM-DD`. */
export function addIsoDays(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  if (!match) return isoDate
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, "0")
  const d = String(date.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/** Tính ngày thu và hạn thanh toán gợi ý từ thiết lập mặc định của tòa (SET-01). */
export function suggestBillingDates(
  period: string,
  settings?: Pick<BillingSettings, "defaultBillingDay" | "defaultPaymentTermDays"> | null,
): { billingDate: string; dueDate: string } | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return null
  const defaultDay = settings?.defaultBillingDay ?? 1
  const termDays = settings?.defaultPaymentTermDays ?? 10
  const day = Math.min(defaultDay, daysInBillingMonth(period))
  const billingDate = `${period}-${String(day).padStart(2, "0")}`
  const dueDate = addIsoDays(billingDate, termDays)
  return { billingDate, dueDate }
}
