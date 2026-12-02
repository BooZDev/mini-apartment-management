"use client"

import { Badge } from "@/components/ui/badge"
import type { InvoiceStatus, InvoiceType, PaymentMethod, PaymentStatus } from "@/lib/types/tenant-billing"

const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; className: string }> = {
  PAID: {
    label: "Đã thanh toán đủ",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  PARTIALLY_PAID: {
    label: "Thanh toán một phần",
    className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  UNPAID: {
    label: "Chờ thanh toán",
    className: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
  },
  OVERDUE: {
    label: "Quá hạn",
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300",
  },
  OVERPAID: {
    label: "Nộp dư",
    className: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
}

const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; className: string }> = {
  VALID: {
    label: "Hợp lệ",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  PENDING_CANCEL: {
    label: "Chờ duyệt hủy",
    className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300",
  },
}

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const meta = INVOICE_STATUS_META[status] ?? INVOICE_STATUS_META.UNPAID
  return (
    <Badge variant="outline" className={meta.className}>
      {meta.label}
    </Badge>
  )
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status] ?? PAYMENT_STATUS_META.VALID
  return (
    <Badge variant="outline" className={meta.className}>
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
  return method === "BANK_TRANSFER" ? "Chuyển khoản" : "Tiền mặt"
}
