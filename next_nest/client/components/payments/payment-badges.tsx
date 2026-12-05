"use client"

import { ArrowLeftRight, Banknote, Landmark, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { STATUS_TONE } from "@/lib/status-tone"
import {
  INVOICE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type InvoiceStatus,
  type InvoiceType,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/types/billing"
import { INVOICE_STATUS_META, PAYMENT_STATUS_META } from "@/lib/types/payments"
import { cn } from "@/lib/utils"

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus
  className?: string
}) {
  // Trạng thái lạ hiện nguyên mã để tránh hiển thị nhầm sang "Hợp lệ"
  const meta = PAYMENT_STATUS_META[status] ?? { label: status, tone: "neutral" as const }
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-6 rounded-md px-2 text-xs font-medium",
        STATUS_TONE[meta.tone],
        status === "CANCELLED" && "line-through",
        className,
      )}
    >
      {meta.label}
    </Badge>
  )
}

export function PaymentMethodBadge({
  method,
  className,
}: {
  method: PaymentMethod
  className?: string
}) {
  const label = PAYMENT_METHOD_LABELS[method] ?? method
  const Icon =
    method === "CASH"
      ? Banknote
      : method === "BANK_TRANSFER"
        ? Landmark
        : method === "DEPOSIT"
          ? ShieldCheck
          : ArrowLeftRight

  return (
    <Badge
      variant="secondary"
      className={cn("h-6 gap-1 rounded-md px-2 text-xs font-medium", className)}
    >
      <Icon className="size-3.5 shrink-0" />
      <span>{label}</span>
    </Badge>
  )
}

export function InvoiceStatusBadge({
  status,
  className,
}: {
  status: InvoiceStatus
  className?: string
}) {
  const meta = INVOICE_STATUS_META[status] ?? { label: status, tone: "neutral" as const }
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2 text-xs font-medium", STATUS_TONE[meta.tone], className)}
    >
      {meta.label}
    </Badge>
  )
}

export function InvoiceTypeBadge({
  type,
  className,
}: {
  type: InvoiceType
  className?: string
}) {
  const label = INVOICE_TYPE_LABELS[type] ?? type
  return (
    <Badge
      variant="secondary"
      className={cn(
        "h-5 rounded px-1.5 text-[11px] font-medium",
        type === "SETTLEMENT" && STATUS_TONE.info,
        className,
      )}
    >
      {label}
    </Badge>
  )
}
