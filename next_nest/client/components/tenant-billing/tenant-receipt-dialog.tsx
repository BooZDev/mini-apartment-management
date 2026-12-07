"use client"

import { useQuery } from "@tanstack/react-query"
import { Printer } from "lucide-react"
import { PaymentStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useMyReceipt } from "@/hooks/use-tenant-billing"
import { errorMessage } from "@/lib/api"
import { getPaymentReceipt } from "@/lib/api/payments"
import { formatVnDate, formatVnd } from "@/lib/format"
import { formatBillingPeriod, PAYMENT_METHOD_LABELS } from "@/lib/types/billing"

export function TenantReceiptDialog({
  paymentId,
  open,
  onOpenChange,
  staff = false,
}: {
  paymentId: string | null
  open: boolean
  staff?: boolean
  onOpenChange: (open: boolean) => void
}) {
  const tenantReceipt = useMyReceipt(paymentId, open && !staff)
  const staffReceipt = useQuery({
    queryKey: ["payments", "receipt", paymentId],
    enabled: staff && open && Boolean(paymentId),
    queryFn: () => getPaymentReceipt(paymentId!),
  })
  const { data: receipt, isPending, isFetching, error, refetch } = staff ? staffReceipt : tenantReceipt

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-receipt-dialog className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Biên lai thanh toán</DialogTitle>
          <DialogDescription>
            Thông tin biên lai ghi nhận thanh toán theo hóa đơn.
          </DialogDescription>
        </DialogHeader>

        {isPending ? (
          <div className="flex items-center justify-center py-10">
            <Spinner className="size-6 text-primary" />
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage(error, "Không tải được thông tin biên lai")}</AlertDescription>
            <Button type="button" size="sm" variant="outline" className="mt-2" disabled={isFetching}
              onClick={() => void refetch()}>Tải lại biên lai</Button>
          </Alert>
        ) : receipt ? (
          <div data-receipt-print className="space-y-4 text-sm">
            <p className="hidden text-center text-lg font-semibold print:block">Biên lai thanh toán</p>
            {receipt.status === "CANCELLED" && (
              <Alert variant="destructive">
                <AlertDescription>Giao dịch đã hủy. Biên lai này chỉ dùng để đối chiếu.</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border bg-muted/30 p-3">
              <div>
                <p className="text-xs text-muted-foreground">{receipt.buildingName}</p>
                <p className="text-base font-semibold">Số biên lai: {receipt.receiptNumber}</p>
                <p className="text-xs text-muted-foreground">
                  Phòng {receipt.roomCode} · Hóa đơn {receipt.invoiceCode}
                  {receipt.period ? ` · Kỳ ${formatBillingPeriod(receipt.period)}` : ""}
                </p>
              </div>
              <PaymentStatusBadge status={receipt.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border p-3">
              <div>
                <p className="text-xs text-muted-foreground">Ngày thu</p>
                <p className="font-medium">{formatVnDate(receipt.paidOn)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Hình thức</p>
                <p className="font-medium">{PAYMENT_METHOD_LABELS[receipt.method] ?? receipt.method}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Người nộp</p>
                <p className="font-medium">{receipt.payerName}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Người lập phiếu</p>
                <p className="font-medium">{receipt.recordedByName}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Chi tiết khoản thu trên hóa đơn
              </p>
              <div className="rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Khoản thu</TableHead>
                      <TableHead className="text-right">Thành tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receipt.lines.map((line, index) => (
                      <TableRow key={`${line.description}-${index}`}>
                        <TableCell>{line.description}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatVnd(line.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <Separator />

            <div className="space-y-1.5 rounded-lg bg-muted/40 p-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tổng phải thu hóa đơn</span>
                <span className="font-medium tabular-nums">{formatVnd(receipt.amountDue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Số tiền lần nộp này</span>
                <span className="font-semibold text-status-success tabular-nums">
                  {formatVnd(receipt.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Lũy kế đã trả đến lần này</span>
                <span className="font-medium tabular-nums">{formatVnd(receipt.paidToDate)}</span>
              </div>
              <div className="flex justify-between border-t pt-1.5">
                <span className="font-medium">Còn lại sau lần nộp</span>
                <span className="font-semibold tabular-nums">{formatVnd(Math.max(0, receipt.balanceAfter))}</span>
              </div>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => window.print()} disabled={!receipt || Boolean(error) || isFetching}>
            <Printer className="mr-1.5 size-4" />
            In biên lai
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
