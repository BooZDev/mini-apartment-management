import { Badge } from "@/components/ui/badge"
import {
  APPROVAL_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  INVOICE_TYPE_LABELS,
  PAYMENT_STATUS_LABELS,
  type ApprovalStatus,
  type InvoiceStatus,
  type InvoiceType,
  type PaymentStatus,
} from "@/lib/types/billing"
import { cn } from "@/lib/utils"

const INVOICE_STATUS_STYLES: Record<InvoiceStatus, string> = {
  UNPAID:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
  PARTIALLY_PAID:
    "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200",
  OVERDUE:
    "border-destructive/30 bg-destructive/10 text-destructive dark:border-destructive/40 dark:bg-destructive/20",
}

const APPROVAL_STATUS_STYLES: Record<ApprovalStatus, string> = {
  PENDING:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
  APPROVED:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200",
  REJECTED: "border-border bg-muted/60 text-muted-foreground",
}

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  VALID:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200",
  PENDING_CANCELLATION:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
  CANCELLED: "border-border bg-muted/60 text-muted-foreground line-through",
}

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
      className={cn("h-6 rounded-md px-2.5 text-xs font-medium", INVOICE_STATUS_STYLES[status], className)}
    >
      {INVOICE_STATUS_LABELS[status]}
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
      className={cn(
        "h-5 rounded px-1.5 text-[11px] font-medium",
        type === "SETTLEMENT" &&
          "bg-violet-100 text-violet-900 dark:bg-violet-400/20 dark:text-violet-200",
        className,
      )}
    >
      {INVOICE_TYPE_LABELS[type]}
    </Badge>
  )
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2 text-xs font-medium", APPROVAL_STATUS_STYLES[status])}
    >
      {APPROVAL_STATUS_LABELS[status]}
    </Badge>
  )
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2 text-xs font-medium", PAYMENT_STATUS_STYLES[status])}
    >
      {PAYMENT_STATUS_LABELS[status]}
    </Badge>
  )
}
