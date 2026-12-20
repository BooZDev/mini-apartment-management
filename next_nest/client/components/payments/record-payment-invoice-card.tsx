"use client"

import { AlertCircle, Info, RefreshCw } from "lucide-react"
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatSignedVnd, formatVnd, formatVnDate } from "@/lib/format"
import type { PaymentInvoiceSummary } from "@/lib/types/payments"
import { cn } from "@/lib/utils"

/** Tóm tắt công nợ của hóa đơn đã chọn. */
export function InvoiceDebtCard({
  invoice,
  isReloading,
  onReload,
}: {
  invoice: PaymentInvoiceSummary
  isReloading: boolean
  onReload: () => void
}) {
  return (
    <div className="space-y-3 rounded-xl border bg-muted/30 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold tabular-nums">{invoice.code}</span>
          <span className="text-xs text-muted-foreground">
            Phòng {invoice.roomCode} · {invoice.primaryTenantName}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <InvoiceStatusBadge status={invoice.status} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={onReload}
            disabled={isReloading}
            title="Tải lại số còn nợ mới nhất"
            aria-label="Tải lại số còn nợ mới nhất"
          >
            <RefreshCw className={cn("size-3.5", isReloading && "animate-spin")} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
        <div className="rounded-lg border bg-background p-2.5">
          <p className="text-muted-foreground">Tổng hóa đơn</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">
            {formatVnd(invoice.totalAmount)}
          </p>
        </div>
        <div className="rounded-lg border bg-background p-2.5">
          <p className="text-muted-foreground">Điều chỉnh duyệt</p>
          <p
            className={cn(
              "mt-0.5 text-sm font-semibold tabular-nums",
              invoice.adjustmentTotal !== 0 && "text-status-info",
            )}
          >
            {formatSignedVnd(invoice.adjustmentTotal)}
          </p>
        </div>
        <div className="rounded-lg border bg-background p-2.5">
          <p className="text-muted-foreground">Phải trả / Đã trả</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums">
            {formatVnd(invoice.amountDue)}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            Đã trả: {formatVnd(invoice.paidAmount)}
          </p>
        </div>
        <div className="rounded-lg border bg-background p-2.5">
          <p className="text-muted-foreground">Còn nợ</p>
          <p
            className={cn(
              "mt-0.5 text-sm font-bold tabular-nums",
              invoice.balance > 0 ? "text-status-danger" : "text-status-success",
            )}
          >
            {formatVnd(invoice.balance)}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            Hạn: {formatVnDate(invoice.dueDate)}
          </p>
        </div>
      </div>

      {invoice.status === "OVERDUE" && invoice.balance > 0 && (
        <Alert className="border-status-info/30 bg-status-info/10 py-2 text-status-info">
          <Info className="size-4" />
          <AlertDescription className="text-xs text-status-info">
            Hóa đơn đã quá hạn thanh toán. Hệ thống vẫn ghi nhận thanh toán bình thường và không tính phí phạt.
          </AlertDescription>
        </Alert>
      )}

      {invoice.balance === 0 && (
        <Alert variant="destructive" className="py-2">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">
            Hóa đơn đã được thanh toán đủ, không thể ghi nhận thêm thanh toán.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
