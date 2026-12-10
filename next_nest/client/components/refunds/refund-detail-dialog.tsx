"use client"

import { Printer } from "lucide-react"
import Link from "next/link"
import { useState, type ReactNode } from "react"
import { toast } from "sonner"
import { WithdrawDialog } from "@/components/approvals/withdraw-dialog"
import { RefundStatusBadge } from "@/components/invoices/invoice-status-badge"
import { RefundCancellationDecisionDialog } from "@/components/refunds/refund-cancellation-decision-dialog"
import { RequestRefundCancellationDialog } from "@/components/refunds/request-refund-cancellation-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { useCurrentUser } from "@/hooks/use-auth"
import { useRefund, useWithdrawRefundCancellation } from "@/hooks/use-refunds"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { canDecidePaymentCancellations, canRecordPayments } from "@/lib/types/auth"
import { REFUND_METHOD_LABELS, type Refund, type RefundCancellationRequest } from "@/lib/types/billing"
import { cn } from "@/lib/utils"

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium wrap-anywhere">{children}</dd>
    </div>
  )
}

/**
 * REF-03: xem và in phiếu hoàn tiền; Kế toán gửi, rút yêu cầu hủy, Quản lý hoặc Chủ nhà duyệt ngay trong hộp.
 * Hiện ngay dòng đang chọn (nếu có), đồng thời tải bản mới nhất.
 */
export function RefundDetailDialog({
  refund,
  refundId,
  open,
  onOpenChange,
}: {
  /** Giữ phiếu cuối cùng cả khi đã đóng để nội dung không đổi trong lúc hộp chạy hiệu ứng đóng. */
  refund?: Refund | null
  /** Dùng khi chỉ có mã phiếu (mở từ danh sách yêu cầu hủy). */
  refundId?: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const id = refund?.id ?? refundId ?? null
  const query = useRefund(id, open, refund ?? undefined)
  const data = query.data
  const failed = query.isError && !data
  const { data: user } = useCurrentUser()

  const cancellation = data?.cancellationRequest ?? null
  const canRequest = canRecordPayments(user?.roles) && data?.status === "VALID"
  const canDecide = canDecidePaymentCancellations(user?.roles)
  const isOwnRequest = Boolean(cancellation && user && cancellation.requestedBy.id === user.id)
  const canWithdraw = canRecordPayments(user?.roles) && isOwnRequest

  const [requestOpen, setRequestOpen] = useState(false)
  const [decision, setDecision] = useState<"approve" | "reject">("approve")
  const [decisionOpen, setDecisionOpen] = useState(false)
  // Giữ yêu cầu đang quyết định để hộp không đổi nội dung khi phiếu tải lại sau lúc duyệt
  const [decisionRequest, setDecisionRequest] = useState<RefundCancellationRequest | null>(null)
  const openDecision = (next: "approve" | "reject") => {
    if (!cancellation) return
    setDecision(next)
    setDecisionRequest(cancellation)
    setDecisionOpen(true)
  }
  const withdrawMutation = useWithdrawRefundCancellation()
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const confirmWithdraw = () => {
    if (!cancellation) return
    withdrawMutation.mutate(cancellation.id, {
      onSuccess: () => {
        toast.success(`Đã rút lại yêu cầu hủy phiếu hoàn ${cancellation.refundNumber}`)
        setWithdrawOpen(false)
      },
    })
  }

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
            {data.status === "CANCELLED" && (
              <p className="hidden text-center text-base font-bold tracking-widest print:block">ĐÃ HỦY</p>
            )}
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-base font-semibold tabular-nums">Số phiếu: {data.refundNumber}</p>
                {data.status && <RefundStatusBadge status={data.status} />}
              </div>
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
              <span className={cn("text-base font-semibold tabular-nums", data.status === "CANCELLED" && "line-through")}>
                {formatVnd(data.amount)}
              </span>
            </div>

            {data.status === "CANCELLED" && (
              <div className="rounded-lg border border-status-danger/30 bg-status-danger/10 p-3">
                <p className="font-semibold text-status-danger">Phiếu đã hủy</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Thời điểm hủy: <span className="tabular-nums">{formatVnDateTime(data.cancelledAt)}</span>
                </p>
                {data.cancelReason && (
                  <p className="mt-1 text-xs wrap-anywhere">
                    <span className="text-muted-foreground">Lý do:</span> {data.cancelReason}
                  </p>
                )}
                {cancellation?.status === "APPROVED" && (
                  <dl className="mt-2 grid gap-1 border-t border-status-danger/20 pt-2 text-xs">
                    <div>
                      <dt className="inline text-muted-foreground">Người gửi yêu cầu: </dt>
                      <dd className="inline">
                        {cancellation.requestedBy.fullName},{" "}
                        <span className="tabular-nums">{formatVnDateTime(cancellation.requestedAt)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-muted-foreground">Người duyệt: </dt>
                      <dd className="inline">
                        {cancellation.decidedBy?.fullName ?? EMPTY},{" "}
                        <span className="tabular-nums">{formatVnDateTime(cancellation.decidedAt)}</span>
                      </dd>
                    </div>
                    {cancellation.decisionNote && (
                      <div className="wrap-anywhere">
                        <dt className="inline text-muted-foreground">Ghi chú duyệt: </dt>
                        <dd className="inline">{cancellation.decisionNote}</dd>
                      </div>
                    )}
                  </dl>
                )}
                {data.targetInvoice && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Khoản cấn trừ ở hóa đơn {data.targetInvoice.code ?? "được cấn trừ"} đã hủy theo.
                  </p>
                )}
              </div>
            )}

            {/* Đang chờ duyệt hủy: người duyệt quyết định ngay tại đây; người gửi rút lại được */}
            {data.status === "PENDING_CANCELLATION" && cancellation?.status === "PENDING" && (
              <div className="rounded-lg border border-status-warning/30 bg-status-warning/10 p-3">
                <p className="font-semibold">Đang chờ duyệt hủy</p>
                <p className="mt-1 text-xs whitespace-pre-wrap wrap-anywhere">
                  <span className="text-muted-foreground">Lý do:</span> {cancellation.reason}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {cancellation.requestedBy.fullName} gửi lúc{" "}
                  <span className="tabular-nums">{formatVnDateTime(cancellation.requestedAt)}</span>. Phiếu vẫn được
                  tính vào số đã hoàn cho đến khi được duyệt.
                </p>
                {(canDecide || canWithdraw) && (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2 print:hidden">
                    {canDecide && isOwnRequest && (
                      <p className="mr-auto text-xs text-muted-foreground">Cần người khác duyệt</p>
                    )}
                    {canWithdraw && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          withdrawMutation.reset()
                          setWithdrawOpen(true)
                        }}
                      >
                        Rút lại yêu cầu
                      </Button>
                    )}
                    {canDecide && (
                      <Button type="button" variant="outline" size="sm" onClick={() => openDecision("reject")}>
                        Từ chối
                      </Button>
                    )}
                    {canDecide && !isOwnRequest && (
                      <Button type="button" size="sm" onClick={() => openDecision("approve")}>
                        Duyệt hủy
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Yêu cầu gần nhất bị từ chối: Kế toán thấy lý do trước khi gửi lại */}
            {data.status === "VALID" && cancellation?.status === "REJECTED" && (
              <div className="rounded-lg border bg-muted/40 p-3 text-xs print:hidden">
                <p className="text-sm font-semibold">Yêu cầu hủy gần nhất bị từ chối</p>
                <p className="mt-1 text-muted-foreground">
                  {cancellation.decidedBy?.fullName ?? EMPTY} từ chối lúc{" "}
                  <span className="tabular-nums">{formatVnDateTime(cancellation.decidedAt)}</span>
                </p>
                {cancellation.decisionNote && (
                  <p className="mt-1 whitespace-pre-wrap wrap-anywhere">
                    <span className="text-muted-foreground">Lý do từ chối:</span> {cancellation.decisionNote}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : null}

        <DialogFooter>
          {data && canRequest && (
            <Button type="button" variant="outline" onClick={() => setRequestOpen(true)}>
              Gửi yêu cầu hủy
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => window.print()} disabled={!data || failed}>
            <Printer className="mr-1.5 size-4" />
            In phiếu
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Giữ hộp gửi khi đang mở: gửi xong phiếu thành "Chờ duyệt hủy" nhưng hộp phải tự đóng và báo kết quả */}
      {data && (canRequest || requestOpen) && (
        <RequestRefundCancellationDialog refund={data} open={requestOpen} onOpenChange={setRequestOpen} />
      )}

      {canWithdraw && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          title={`Rút lại yêu cầu hủy phiếu hoàn ${cancellation?.refundNumber ?? ""}?`}
          description="Yêu cầu chuyển sang Đã rút, phiếu hoàn trở lại Hợp lệ và vẫn được tính vào số đã hoàn. Muốn hủy lại thì gửi yêu cầu mới."
          isPending={withdrawMutation.isPending}
          error={withdrawMutation.error}
          onConfirm={confirmWithdraw}
        />
      )}

      {canDecide && (
        <RefundCancellationDecisionDialog
          open={decisionOpen}
          request={decisionRequest}
          decision={decision}
          onOpenChange={setDecisionOpen}
        />
      )}
    </Dialog>
  )
}
