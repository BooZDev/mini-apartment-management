export type InvoiceStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "OVERPAID"

export type InvoiceType = "MONTHLY" | "SETTLEMENT" | "RENT_CYCLE"

/** DEPOSIT: cấn trừ tiền cọc khi thanh lý; CREDIT: cấn trừ tiền trả thừa của hóa đơn khác. */
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "DEPOSIT" | "CREDIT"

export type PaymentStatus = "VALID" | "PENDING_CANCELLATION" | "CANCELLED"

/** OFFSET: cấn trừ tiền trả thừa vào hóa đơn còn nợ khác của cùng hợp đồng. */
export type RefundMethod = "CASH" | "BANK_TRANSFER" | "OFFSET"

export type TenantInvoiceSummary = {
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
  issuedAt: string | null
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

export type TenantInvoiceLine = {
  chargeTypeId: string | null
  description: string
  calculationMethod: string
  quantity: number
  unit: string
  unitPrice: number
  amount: number
  previousReading: number | null
  currentReading: number | null
  daysCharged: number | null
  daysInPeriod: number | null
}

export type TenantAdjustment = {
  id: string
  invoiceId: string
  invoiceCode: string
  amount: number
  reason: string
  status: string
  requestedAt: string | null
  decidedAt: string | null
  decisionNote: string | null
}

export type TenantPayment = {
  id: string
  receiptNumber: string
  invoiceId: string
  invoiceCode: string
  roomCode: string
  amount: number
  method: PaymentMethod
  referenceCode: string | null
  payer: { occupantId: string | null; name: string }
  paidOn: string
  note: string | null
  status: PaymentStatus
  recordedAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
}

export type TenantRefund = {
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
  recordedAt: string | null
}

export type TenantInvoiceDetail = TenantInvoiceSummary & {
  lines: TenantInvoiceLine[]
  subtotal: number
  roundingAmount: number
  adjustments: TenantAdjustment[]
  payments: TenantPayment[]
  refunds: TenantRefund[]
}

export type TenantReceipt = {
  receiptNumber: string
  buildingName: string
  roomCode: string
  period: string | null
  invoiceCode: string
  lines: { description: string; amount: number }[]
  amountDue: number
  amount: number
  paidToDate: number
  balanceAfter: number
  method: PaymentMethod
  paidOn: string
  payerName: string
  recordedByName: string
  status: PaymentStatus
}

export type TenantInvoicesQuery = {
  page?: number
  pageSize?: number
  status?: InvoiceStatus[]
}

export type TenantPaymentsQuery = {
  page?: number
  pageSize?: number
}
