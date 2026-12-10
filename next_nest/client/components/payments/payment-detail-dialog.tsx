"use client"

import { AlertCircle, Check, Copy, ReceiptText } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { WithdrawDialog } from "@/components/approvals/withdraw-dialog"
import { PaymentMethodBadge, PaymentStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { TenantReceiptDialog } from "@/components/tenant-billing/tenant-receipt-dialog"
import { useCurrentUser } from "@/hooks/use-auth"
import { usePayment, useWithdrawCancellationRequest } from "@/hooks/use-payments"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { canDecidePaymentCancellations, canRecordPayments } from "@/lib/types/auth"
import type { CancellationRequest } from "@/lib/types/payments"
import { CancellationDecisionDialog } from "./cancellation-decision-dialog"
import { RequestCancellationDialog } from "./request-cancellation-dialog"

export function PaymentDetailDialog({
  paymentId,
  onOpenChange,
}: {
  paymentId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const [showReceipt, setShowReceipt] = useState(false)
  const { data: user } = useCurrentUser()
  const canSeeReceipt = user?.roles.some((role) => role === "ACCOUNTANT" || role === "MANAGER")
  const open = Boolean(paymentId)
  const paymentQuery = usePayment(paymentId, open)
  const [copied, setCopied] = useState(false)

  const payment = paymentQuery.data
  const [showCancelRequest, setShowCancelRequest] = useState(false)
  // PAY-05: chỉ Kế toán, phiếu còn hợp lệ; khoản cấn trừ cọc hoặc trả thừa không hủy được
  const canRequestCancel =
    canRecordPayments(user?.roles) &&
    payment?.status === "VALID" &&
    (payment.method === "CASH" || payment.method === "BANK_TRANSFER")

  // PAY-07, PAY-08 ngay trong hộp chi tiết; người gửi không tự duyệt (D-16)
  const cancellation = payment?.cancellationRequest ?? null
  const canDecide = canDecidePaymentCancellations(user?.roles)
  const isOwnRequest = Boolean(cancellation && user && cancellation.requestedBy.id === user.id)
  const [decision, setDecision] = useState<"approve" | "reject">("approve")
  const [decisionOpen, setDecisionOpen] = useState(false)
  // Giữ yêu cầu đang quyết định để hộp không đổi nội dung khi phiếu tải lại sau lúc duyệt
  const [decisionRequest, setDecisionRequest] = useState<CancellationRequest | null>(null)
  const openDecision = (next: "approve" | "reject") => {
    if (!cancellation) return
    setDecision(next)
    setDecisionRequest(cancellation)
    setDecisionOpen(true)
  }
  // Kế toán rút lại yêu cầu hủy của mình khi còn chờ duyệt
  const canWithdraw = canRecordPayments(user?.roles) && isOwnRequest
  const withdrawMutation = useWithdrawCancellationRequest()
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const openWithdraw = () => {
    withdrawMutation.reset()
    setWithdrawOpen(true)
  }
  const confirmWithdraw = () => {
    if (!cancellation) return
    withdrawMutation.mutate(cancellation.id, {
      onSuccess: () => {
        toast.success(`Đã rút lại yêu cầu hủy ${cancellation.receiptNumber}`)
        setWithdrawOpen(false)
      },
    })
  }

  const handleCopyReceipt = async (receiptNumber: string) => {
    try {
      await navigator.clipboard.writeText(receiptNumber)
      setCopied(true)
      toast.success(`Đã sao chép số biên lai ${receiptNumber}`)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Không thể sao chép số biên lai")
    }
  }

  if (showReceipt && paymentId && canSeeReceipt) {
    return (
      <TenantReceiptDialog
        staff
        paymentId={paymentId}
        open
        onOpenChange={(open) => {
          if (!open) setShowReceipt(false)
        }}
      />
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ReceiptText className="size-5 text-primary" />
            Chi tiết thanh toán
          </DialogTitle>
          <DialogDescription>
            Thông tin giao dịch và số biên lai đã ghi nhận trên hệ thống.
          </DialogDescription>
        </DialogHeader>

        {paymentQuery.isPending ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-20 w-full rounded-xl" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        ) : paymentQuery.isError || !payment ? (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{errorMessage(paymentQuery.error, "Không tải được chi tiết thanh toán")}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => paymentQuery.refetch()}>
                Thử lại
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            {/* Khối nổi bật số biên lai và số tiền */}
            <div className="rounded-xl border bg-muted/40 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted-foreground">Số biên lai</p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="text-base font-bold tabular-nums">{payment.receiptNumber}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-6"
                      onClick={() => handleCopyReceipt(payment.receiptNumber)}
                      aria-label="Sao chép số biên lai"
                      title="Sao chép số biên lai"
                    >
                      {copied ? <Check className="size-3.5 text-status-success" /> : <Copy className="size-3.5" />}
                    </Button>
                  </div>
                </div>
                <PaymentStatusBadge status={payment.status} />
              </div>

              <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t pt-3">
                <div>
                  <p className="text-xs text-muted-foreground">Số tiền thanh toán</p>
                  <p className="text-2xl font-bold text-primary tabular-nums">{formatVnd(payment.amount)}</p>
                </div>
                <PaymentMethodBadge method={payment.method} />
              </div>
            </div>

            {/* Thông tin chi tiết (API Spec mục 4.2 Payment) */}
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Mã hóa đơn</dt>
                <dd className="font-semibold tabular-nums">{payment.invoiceCode}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Phòng</dt>
                <dd className="font-semibold">{payment.roomCode}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Người nộp</dt>
                <dd className="font-medium">
                  {payment.payer.name}
                  {!payment.payer.occupantId && (
                    <span className="ml-1.5 text-xs text-muted-foreground">(Khác)</span>
                  )}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Ngày nộp</dt>
                <dd className="font-medium tabular-nums">{formatVnDate(payment.paidOn)}</dd>
              </div>

              {payment.referenceCode && (
                <div className="space-y-0.5 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Mã giao dịch chuyển khoản</dt>
                  <dd className="font-mono text-xs font-medium break-all">{payment.referenceCode}</dd>
                </div>
              )}

              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Người ghi nhận</dt>
                <dd className="font-medium">{payment.recordedBy?.fullName ?? EMPTY}</dd>
              </div>
              <div className="space-y-0.5">
                <dt className="text-xs text-muted-foreground">Thời điểm ghi nhận</dt>
                <dd className="tabular-nums">{formatVnDateTime(payment.recordedAt)}</dd>
              </div>

              {payment.note && (
                <div className="space-y-0.5 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Ghi chú</dt>
                  <dd className="rounded-lg bg-muted/40 p-2.5 text-sm whitespace-pre-wrap">{payment.note}</dd>
                </div>
              )}
            </dl>

            {/* Thông tin hủy nếu thanh toán đã hủy */}
            {payment.status === "CANCELLED" && (
              <>
                <Separator />
                <div className="rounded-xl border border-status-danger/30 bg-status-danger/10 p-3 text-sm">
                  <p className="font-semibold text-status-danger">Giao dịch đã hủy</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Thời điểm hủy: <span className="tabular-nums">{formatVnDateTime(payment.cancelledAt)}</span>
                  </p>
                  {payment.cancelReason && (
                    <p className="mt-1 text-xs wrap-anywhere">
                      <span className="text-muted-foreground">Lý do:</span> {payment.cancelReason}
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
                </div>
              </>
            )}

            {/* Đang chờ duyệt hủy: người duyệt quyết định ngay tại đây, không phải sang tab Yêu cầu hủy */}
            {payment.status === "PENDING_CANCELLATION" && cancellation?.status === "PENDING" && (
              <>
                <Separator />
                <div className="rounded-xl border border-status-warning/30 bg-status-warning/10 p-3 text-sm">
                  <p className="font-semibold">Đang chờ duyệt hủy</p>
                  <p className="mt-1 text-xs whitespace-pre-wrap wrap-anywhere">
                    <span className="text-muted-foreground">Lý do:</span> {cancellation.reason}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {cancellation.requestedBy.fullName} gửi lúc{" "}
                    <span className="tabular-nums">{formatVnDateTime(cancellation.requestedAt)}</span>. Phiếu vẫn
                    được tính vào số đã trả cho đến khi được duyệt.
                  </p>
                  {(canDecide || canWithdraw) && (
                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      {canDecide && isOwnRequest && (
                        <p className="mr-auto text-xs text-muted-foreground">Cần người khác duyệt</p>
                      )}
                      {canWithdraw && (
                        <Button type="button" variant="outline" size="sm" onClick={openWithdraw}>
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
              </>
            )}

            {/* Yêu cầu gần nhất bị từ chối: Kế toán thấy lý do trước khi gửi lại */}
            {payment.status === "VALID" && cancellation?.status === "REJECTED" && (
              <>
                <Separator />
                <div className="rounded-xl border bg-muted/40 p-3 text-xs">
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
              </>
            )}
          </div>
        )}

        <DialogFooter>
          {payment && canRequestCancel && (
            <Button type="button" variant="outline" onClick={() => setShowCancelRequest(true)}>
              Gửi yêu cầu hủy
            </Button>
          )}
          {payment && canSeeReceipt && (
            <Button type="button" variant="outline" onClick={() => setShowReceipt(true)}>
              Xem biên lai
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Giữ hộp gửi khi đang mở: gửi xong phiếu thành "Chờ duyệt hủy" nhưng hộp phải tự đóng và báo kết quả */}
      {payment && (canRequestCancel || showCancelRequest) && (
        <RequestCancellationDialog
          payment={payment}
          open={showCancelRequest}
          onOpenChange={setShowCancelRequest}
        />
      )}

      {canWithdraw && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          title={`Rút lại yêu cầu hủy ${cancellation?.receiptNumber ?? ""}?`}
          description="Yêu cầu chuyển sang Đã rút, phiếu thu trở lại Hợp lệ và vẫn được tính vào số đã trả. Muốn hủy lại thì gửi yêu cầu mới."
          isPending={withdrawMutation.isPending}
          error={withdrawMutation.error}
          onConfirm={confirmWithdraw}
        />
      )}

      {canDecide && (
        <CancellationDecisionDialog
          open={decisionOpen}
          request={decisionRequest}
          decision={decision}
          onOpenChange={setDecisionOpen}
        />
      )}
    </Dialog>
  )
}
