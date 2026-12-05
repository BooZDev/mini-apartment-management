"use client"

import { Badge } from "@/components/ui/badge"
import { STATUS_TONE, type StatusTone } from "@/lib/status-tone"
import {
  INVOICE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  REFUND_METHOD_LABELS,
  type InvoiceStatus,
  type InvoiceType,
  type PaymentMethod,
  type PaymentStatus,
  type RefundMethod,
} from "@/lib/types/billing"
import { PAYMENT_STATUS_META } from "@/lib/types/payments"

const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; tone: StatusTone }> = {
  PAID: { label: "Đã thanh toán đủ", tone: "success" },
  PARTIALLY_PAID: { label: "Thanh toán một phần", tone: "warning" },
  UNPAID: { label: "Chờ thanh toán", tone: "neutral" },
  OVERDUE: { label: "Quá hạn", tone: "danger" },
  OVERPAID: { label: "Nộp dư", tone: "info" },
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
  return INVOICE_TYPE_LABELS[type] ?? type
}

export function formatPaymentMethod(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method] ?? method
}

export function formatRefundMethod(method: RefundMethod): string {
  return REFUND_METHOD_LABELS[method] ?? method
}
