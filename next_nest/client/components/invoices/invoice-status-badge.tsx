import { ArrowLeftRight, Banknote, Landmark, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  APPROVAL_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  INVOICE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS_LABELS,
  type ApprovalStatus,
  type InvoiceStatus,
  type InvoiceType,
  type PaymentMethod,
  type PaymentStatus,
  type RefundStatus,
} from "@/lib/types/billing"
import { STATUS_TONE, type StatusTone } from "@/lib/status-tone"
import { cn } from "@/lib/utils"

const INVOICE_STATUS_TONES: Record<InvoiceStatus, StatusTone> = {
  UNPAID: "neutral",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  OVERDUE: "danger",
  OVERPAID: "info",
}

const APPROVAL_STATUS_TONES: Record<ApprovalStatus, StatusTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "neutral",
  WITHDRAWN: "neutral",
}

const REFUND_STATUS_TONES: Record<RefundStatus, StatusTone> = {
  VALID: "success",
  PENDING_CANCELLATION: "warning",
  CANCELLED: "neutral",
}

const PAYMENT_STATUS_TONES: Record<PaymentStatus, StatusTone> = {
  VALID: "success",
  PENDING_CANCELLATION: "warning",
  CANCELLED: "neutral",
}

// Giá trị máy chủ trả mà giao diện chưa biết: hiện đúng mã, màu trung tính, không để nhãn trống
const toneOf = <T extends string>(tones: Record<T, StatusTone>, value: T) => STATUS_TONE[tones[value] ?? "neutral"]

export function InvoiceStatusBadge({
  status,
  className,
}: {
  status: InvoiceStatus
  className?: string
}) {
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2.5 text-xs font-medium", toneOf(INVOICE_STATUS_TONES, status), className)}
    >
      {INVOICE_STATUS_LABELS[status] ?? status}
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
  return (
    <Badge
      variant="secondary"
      className={cn("h-5 rounded px-1.5 text-[11px] font-medium", className)}
    >
      {INVOICE_TYPE_LABELS[type] ?? type}
    </Badge>
  )
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2 text-xs font-medium", toneOf(APPROVAL_STATUS_TONES, status))}
    >
      {APPROVAL_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

export function RefundStatusBadge({ status }: { status: RefundStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-6 rounded-md px-2 text-xs font-medium",
        toneOf(REFUND_STATUS_TONES, status),
        status === "CANCELLED" && "line-through",
      )}
    >
      {REFUND_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-6 rounded-md px-2 text-xs font-medium",
        toneOf(PAYMENT_STATUS_TONES, status),
        status === "CANCELLED" && "line-through",
      )}
    >
      {PAYMENT_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

const PAYMENT_METHOD_ICONS: Record<PaymentMethod, typeof Banknote> = {
  CASH: Banknote,
  BANK_TRANSFER: Landmark,
  DEPOSIT: ShieldCheck,
  CREDIT: ArrowLeftRight,
}

export function PaymentMethodBadge({ method }: { method: PaymentMethod }) {
  const Icon = PAYMENT_METHOD_ICONS[method] ?? ArrowLeftRight
  return (
    <Badge variant="secondary" className="h-6 gap-1 rounded-md px-2 text-xs font-medium">
      <Icon className="size-3.5 shrink-0" />
      <span>{PAYMENT_METHOD_LABELS[method] ?? method}</span>
    </Badge>
  )
}
