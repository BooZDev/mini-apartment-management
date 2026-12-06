import { z } from "zod"

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface InvoiceSummaryItem {
  id: string
  code: string
  invoiceType: "MONTHLY" | "SETTLEMENT" | "RENT_CYCLE"
  period: string | null
  roomId: string
  roomCode: string
  primaryTenantName: string
  billingDate: string
  dueDate: string
  totalAmount: number
  adjustmentTotal: number
  amountDue: number
  paidAmount: number
  refundedAmount: number
  balance: number
  refundDue: number
  status: string
}

export interface InvoiceAdjustmentItem {
  id: string
  invoiceId: string
  invoiceCode: string
  amount: number
  reason: string
  status: ApprovalStatus
  requestedBy: { id: string; fullName: string }
  requestedAt: string
  decidedBy: { id: string; fullName: string } | null
  decidedAt: string | null
  decisionNote: string | null
}

export interface CreateAdjustmentPayload {
  amount: number
  reason: string
}

export const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
}

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  UNPAID: "Chưa thanh toán",
  PARTIALLY_PAID: "Thanh toán một phần",
  PAID: "Đã thanh toán",
  OVERDUE: "Quá hạn",
  OVERPAID: "Trả thừa",
}

export const adjustmentSchema = z.object({
  invoiceId: z.string().min(1, "Vui lòng chọn hóa đơn"),
  amount: z
    .string()
    .trim()
    .min(1, "Số tiền không được để trống")
    .refine((v) => /^-?\d+$/.test(v), "Số tiền phải là số nguyên (đồng)")
    .refine((v) => Number(v) !== 0, "Số tiền phải khác 0")
    .refine((v) => Math.abs(Number(v)) <= 1_000_000_000, "Số tiền tối đa 1.000.000.000 đ"),
  reason: z
    .string()
    .trim()
    .min(5, "Lý do từ 5 đến 500 ký tự")
    .max(500, "Lý do từ 5 đến 500 ký tự"),
})

export type AdjustmentFormValues = z.infer<typeof adjustmentSchema>
