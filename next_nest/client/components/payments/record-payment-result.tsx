"use client"

import { Check, CheckCircle2, Copy } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { InvoiceStatusBadge, PaymentMethodBadge } from "@/components/invoices/invoice-status-badge"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { formatVnd, formatVnDate } from "@/lib/format"
import type { CreatePaymentResult } from "@/lib/types/payments"
import { cn } from "@/lib/utils"

/** Nội dung hộp sau khi lưu thành công: biên lai và công nợ mới. */
export function PaymentResult({
  result: { payment, invoice },
  onShowReceipt,
  onNext,
  onClose,
}: {
  result: CreatePaymentResult
  onShowReceipt: () => void
  onNext: (keepSameInvoice: boolean) => void
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  const copyReceipt = async (receiptNumber: string) => {
    try {
      await navigator.clipboard.writeText(receiptNumber)
      setCopied(true)
      toast.success(`Đã sao chép số biên lai ${receiptNumber}`)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Không thể sao chép số biên lai")
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-status-success">
          <CheckCircle2 className="size-5" />
          Ghi nhận thanh toán thành công
        </DialogTitle>
        <DialogDescription>
          Thanh toán đã được lưu vào hệ thống, số biên lai đã sinh và công nợ hóa đơn đã cập nhật.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="rounded-xl border bg-muted/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">Số biên lai</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="text-lg font-bold tabular-nums">{payment.receiptNumber}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => copyReceipt(payment.receiptNumber)}
                  aria-label="Sao chép số biên lai"
                >
                  {copied ? (
                    <Check className="size-4 text-status-success" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                </Button>
              </div>
            </div>
            <InvoiceStatusBadge status={invoice.status} />
          </div>

          <Separator className="my-3" />

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Hóa đơn</dt>
              <dd className="font-semibold tabular-nums">
                {invoice.code} · {payment.roomCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Số tiền vừa thu</dt>
              <dd className="font-bold text-primary tabular-nums">{formatVnd(payment.amount)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Đã trả / Phải trả</dt>
              <dd className="font-medium tabular-nums">
                {formatVnd(invoice.paidAmount)} / {formatVnd(invoice.amountDue)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Còn nợ sau nộp</dt>
              <dd
                className={cn(
                  "font-bold tabular-nums",
                  invoice.balance > 0 ? "text-status-danger" : "text-status-success",
                )}
              >
                {formatVnd(invoice.balance)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Người nộp</dt>
              <dd className="font-medium">{payment.payer.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Hình thức &amp; Ngày nộp</dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                <PaymentMethodBadge method={payment.method} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatVnDate(payment.paidOn)}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <DialogFooter className="flex-wrap gap-2 sm:justify-between">
        <Button type="button" variant="outline" onClick={onShowReceipt}>
          Xem biên lai
        </Button>
        <Button type="button" variant="outline" onClick={() => onNext(false)}>
          Ghi nhận hóa đơn khác
        </Button>
        <div className="flex items-center gap-2">
          {invoice.balance > 0 && (
            <Button type="button" variant="secondary" onClick={() => onNext(true)}>
              Thu tiếp hóa đơn này
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            Hoàn tất
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}
