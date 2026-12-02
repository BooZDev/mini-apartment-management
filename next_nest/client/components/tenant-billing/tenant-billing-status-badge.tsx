"use client"

import { Badge } from "@/components/ui/badge"
import { STATUS_TONE, type StatusTone } from "@/lib/status-tone"
import type {
  InvoiceStatus,
  InvoiceType,
  PaymentMethod,
  PaymentStatus,
  RefundMethod,
} from "@/lib/types/tenant-billing"

const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; tone: StatusTone }> = {
  PAID: { label: "Đã thanh toán đủ", tone: "success" },
  PARTIALLY_PAID: { label: "Thanh toán một phần", tone: "warning" },
  UNPAID: { label: "Chờ thanh toán", tone: "neutral" },
  OVERDUE: { label: "Quá hạn", tone: "danger" },
  OVERPAID: { label: "Nộp dư", tone: "info" },
}

const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; tone: StatusTone }> = {
  VALID: { label: "Hợp lệ", tone: "success" },
  PENDING_CANCELLATION: { label: "Chờ duyệt hủy", tone: "warning" },
  CANCELLED: { label: "Đã hủy", tone: "danger" },
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  DEPOSIT: "Cấn trừ tiền cọc",
  CREDIT: "Cấn trừ tiền trả thừa",
}

const REFUND_METHOD_LABELS: Record<RefundMethod, string> = {
  CASH: "Trả lại bằng tiền mặt",
  BANK_TRANSFER: "Trả lại qua chuyển khoản",
  OFFSET: "Cấn trừ sang hóa đơn khác",
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const meta = INVOICE_STATUS_META[status] ?? INVOICE_STATUS_META.UNPAID
  return (
    <Badge variant="outline" className={STATUS_TONE[meta.tone]}>
      {meta.label}
    </Badge>
  )
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  // Trạng thái lạ hiện đúng mã, không giả làm "Hợp lệ"
  const meta = PAYMENT_STATUS_META[status] ?? { label: status, tone: "neutral" as const }
  return (
    <Badge variant="outline" className={STATUS_TONE[meta.tone]}>
      {meta.label}
    </Badge>
  )
}

export function formatInvoiceType(type: InvoiceType): string {
  switch (type) {
    case "MONTHLY":
      return "Hóa đơn tháng"
    case "SETTLEMENT":
      return "Hóa đơn thanh lý"
    case "RENT_CYCLE":
      return "Hóa đơn kỳ thuê"
    default:
      return type
  }
}

export function formatPaymentMethod(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method] ?? method
}

export function formatRefundMethod(method: RefundMethod): string {
  return REFUND_METHOD_LABELS[method] ?? method
}
