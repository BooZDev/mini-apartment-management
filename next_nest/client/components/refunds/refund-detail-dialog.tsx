"use client"

import { Printer } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { useRefund } from "@/hooks/use-refunds"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { REFUND_METHOD_LABELS, type Refund } from "@/lib/types/billing"

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}

/** REF-03: xem và in phiếu hoàn tiền. Hiện ngay dòng đang chọn, đồng thời tải bản mới nhất. */
export function RefundDetailDialog({
  refund,
  open,
  onOpenChange,
}: {
  /** Giữ phiếu cuối cùng cả khi đã đóng để nội dung không đổi trong lúc hộp chạy hiệu ứng đóng. */
  refund: Refund | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const query = useRefund(refund?.id ?? null, open, refund ?? undefined)
  const data = query.data
  const failed = query.isError && !data

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-receipt-dialog className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{data ? `Phiếu hoàn tiền ${data.refundNumber}` : "Phiếu hoàn tiền"}</DialogTitle>
          <DialogDescription>Tiền trả thừa của hóa đơn được trả lại người thuê hoặc cấn trừ sang hóa đơn khác.</DialogDescription>
        </DialogHeader>

        {query.isPending && !data ? (
          <div className="flex items-center justify-center py-10">
            <Spinner className="size-6 text-primary" />
          </div>
        ) : failed ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{errorMessage(query.error, "Không tải được phiếu hoàn tiền")}</span>
              <Button type="button" variant="outline" size="sm" disabled={query.isFetching} onClick={() => query.refetch()}>
                Thử lại
              </Button>
            </AlertDescription>
          </Alert>
        ) : data ? (
          <div data-receipt-print className="space-y-4 text-sm">
            <p className="hidden text-center text-lg font-semibold print:block">Phiếu hoàn tiền</p>
            <div className="rounded-lg border bg-muted/30 p-3">
              <p className="text-base font-semibold tabular-nums">Số phiếu: {data.refundNumber}</p>
              <p className="text-xs text-muted-foreground">
                Phòng {data.roomCode} · Hóa đơn{" "}
                <Link href={`/invoices/${data.invoiceId}`} className="font-medium text-foreground underline underline-offset-4">
                  {data.invoiceCode}
                </Link>
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-lg border p-3">
              <Item label="Ngày hoàn">
                <span className="tabular-nums">{formatVnDate(data.refundedOn)}</span>
              </Item>
              <Item label="Cách hoàn">{REFUND_METHOD_LABELS[data.method] ?? data.method}</Item>
              {data.targetInvoice ? (
                <Item label="Trừ vào hóa đơn">
                  <Link
                    href={`/invoices/${data.targetInvoice.id}`}
                    className="underline underline-offset-4"
                  >
                    {data.targetInvoice.code ?? "Hóa đơn còn nợ khác"}
                  </Link>
                </Item>
              ) : (
                <Item label="Người nhận">{data.recipientName ?? EMPTY}</Item>
              )}
              {data.referenceCode && <Item label="Mã giao dịch">{data.referenceCode}</Item>}
              <Item label="Người lập phiếu">{data.recordedBy?.fullName ?? EMPTY}</Item>
              <Item label="Thời điểm lập">
                <span className="tabular-nums">{formatVnDateTime(data.recordedAt)}</span>
              </Item>
            </dl>

            {data.note && (
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Ghi chú</p>
                <p className="whitespace-pre-wrap wrap-anywhere">{data.note}</p>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg bg-muted/40 p-3">
              <span className="font-medium">Số tiền</span>
              <span className="text-base font-semibold tabular-nums">{formatVnd(data.amount)}</span>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => window.print()} disabled={!data || failed}>
            <Printer className="mr-1.5 size-4" />
            In phiếu
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
