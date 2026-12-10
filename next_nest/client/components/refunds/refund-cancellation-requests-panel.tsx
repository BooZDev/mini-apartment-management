"use client"

import { ChevronLeft, ChevronRight, FileX2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { WithdrawDialog } from "@/components/approvals/withdraw-dialog"
import { ApprovalStatusBadge } from "@/components/invoices/invoice-status-badge"
import { RefundCancellationDecisionDialog } from "@/components/refunds/refund-cancellation-decision-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRefundCancellationRequests, useWithdrawRefundCancellation } from "@/hooks/use-refunds"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDateTime } from "@/lib/format"
import { canDecidePaymentCancellations, canRecordPayments, type User } from "@/lib/types/auth"
import {
  APPROVAL_STATUS_LABELS,
  REFUND_METHOD_LABELS,
  type ApprovalStatus,
  type RefundCancellationRequest,
} from "@/lib/types/billing"

const ALL_VALUE = "ALL"
const STATUS_OPTIONS: { value: ApprovalStatus | typeof ALL_VALUE; label: string }[] = [
  { value: "PENDING", label: APPROVAL_STATUS_LABELS.PENDING },
  { value: "APPROVED", label: APPROVAL_STATUS_LABELS.APPROVED },
  { value: "REJECTED", label: APPROVAL_STATUS_LABELS.REJECTED },
  { value: "WITHDRAWN", label: APPROVAL_STATUS_LABELS.WITHDRAWN },
  { value: ALL_VALUE, label: "Tất cả trạng thái" },
]
const COLUMN_COUNT = 6

/** Yêu cầu hủy phiếu hoàn tiền: Quản lý, Chủ nhà duyệt hoặc từ chối; Kế toán theo dõi, rút lại yêu cầu của mình. */
export function RefundCancellationRequestsPanel({
  user,
  onOpenRefund,
}: {
  user: User
  onOpenRefund: (refundId: string) => void
}) {
  const canDecide = canDecidePaymentCancellations(user.roles)
  const canWithdraw = canRecordPayments(user.roles)
  const [status, setStatus] = useState<string>("PENDING")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  // Giữ yêu cầu vừa chọn sau khi đóng hộp, chỉ tắt cờ mở, để hộp không đổi nội dung trong lúc chạy hiệu ứng đóng
  const [target, setTarget] = useState<{ request: RefundCancellationRequest; decision: "approve" | "reject" } | null>(null)
  const [decisionOpen, setDecisionOpen] = useState(false)
  const openDecision = (request: RefundCancellationRequest, decision: "approve" | "reject") => {
    setTarget({ request, decision })
    setDecisionOpen(true)
  }
  const withdrawMutation = useWithdrawRefundCancellation()
  const [withdrawTarget, setWithdrawTarget] = useState<RefundCancellationRequest | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const openWithdraw = (request: RefundCancellationRequest) => {
    withdrawMutation.reset()
    setWithdrawTarget(request)
    setWithdrawOpen(true)
  }
  const confirmWithdraw = () => {
    if (!withdrawTarget) return
    withdrawMutation.mutate(withdrawTarget.id, {
      onSuccess: () => {
        toast.success(`Đã rút lại yêu cầu hủy phiếu hoàn ${withdrawTarget.refundNumber}`)
        setWithdrawOpen(false)
      },
    })
  }

  const query = useRefundCancellationRequests({
    status: status === ALL_VALUE ? undefined : (status as ApprovalStatus),
    page,
    pageSize,
  })
  const requests = query.data?.data ?? []
  const meta = query.data?.meta

  // Duyệt, từ chối dòng cuối của trang sau cùng làm trang đó rỗng: lùi một trang
  if (page > 1 && query.isSuccess && !query.isFetching && requests.length === 0) {
    setPage(page - 1)
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="space-y-1 sm:max-w-xs">
          <Label htmlFor="refund-cancellation-status" className="text-xs text-muted-foreground">
            Trạng thái
          </Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
          >
            <SelectTrigger id="refund-cancellation-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {query.isError && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(query.error, "Không tải được danh sách yêu cầu hủy")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Phiếu hoàn / Hóa đơn</TableHead>
                <TableHead className="text-right">Số tiền</TableHead>
                <TableHead>Lý do, người gửi</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Kết quả</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.isPending ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={COLUMN_COUNT}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : query.isError ? (
                <TableRow>
                  <TableCell colSpan={COLUMN_COUNT} className="h-24 text-center text-sm text-muted-foreground">
                    Chưa tải được danh sách yêu cầu hủy. Bấm Thử lại ở thông báo phía trên.
                  </TableCell>
                </TableRow>
              ) : requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={COLUMN_COUNT} className="h-40 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                      <FileX2 className="size-8 text-muted-foreground/60" aria-hidden="true" />
                      <p className="text-sm font-medium">
                        {status === ALL_VALUE ? "Chưa có yêu cầu hủy nào" : "Không có yêu cầu hủy nào ở trạng thái này"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Kế toán gửi yêu cầu hủy từ hộp chi tiết của phiếu hoàn lập sai.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((request) => {
                  const isOwnRequest = request.requestedBy.id === user.id
                  return (
                    <TableRow key={request.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => onOpenRefund(request.refundId)}
                          className="rounded-sm font-semibold text-foreground tabular-nums hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          aria-label={`Xem phiếu hoàn ${request.refundNumber}`}
                        >
                          {request.refundNumber}
                        </button>
                        <div className="text-xs text-muted-foreground tabular-nums">{request.invoiceCode}</div>
                        <div className="text-xs text-muted-foreground">{REFUND_METHOD_LABELS[request.method] ?? request.method}</div>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">{formatVnd(request.amount)}</TableCell>
                      <TableCell className="min-w-56 whitespace-normal">
                        <p className="text-sm whitespace-pre-wrap wrap-anywhere">{request.reason}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {request.requestedBy.fullName}, {formatVnDateTime(request.requestedAt)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <ApprovalStatusBadge status={request.status} />
                      </TableCell>
                      <TableCell className="min-w-44 whitespace-normal text-xs">
                        {request.decidedBy ? (
                          <>
                            <div className="font-medium text-foreground">{request.decidedBy.fullName}</div>
                            <div className="text-muted-foreground tabular-nums">{formatVnDateTime(request.decidedAt)}</div>
                            {request.decisionNote && (
                              <p className="mt-0.5 text-foreground whitespace-pre-wrap wrap-anywhere">{request.decisionNote}</p>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">{EMPTY}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {request.status === "PENDING" && (canDecide || (canWithdraw && isOwnRequest)) ? (
                          <div className="flex flex-col items-end gap-1.5">
                            <div className="flex flex-wrap justify-end gap-2">
                              {canWithdraw && isOwnRequest && (
                                <Button type="button" variant="outline" size="sm" onClick={() => openWithdraw(request)}>
                                  Rút lại
                                </Button>
                              )}
                              {canDecide && (
                                <Button type="button" variant="outline" size="sm" onClick={() => openDecision(request, "reject")}>
                                  Từ chối
                                </Button>
                              )}
                              {canDecide && !isOwnRequest && (
                                <Button type="button" size="sm" onClick={() => openDecision(request, "approve")}>
                                  Duyệt
                                </Button>
                              )}
                            </div>
                            {canDecide && isOwnRequest && (
                              <p className="text-xs text-muted-foreground">Cần người khác duyệt</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">{EMPTY}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        {meta && meta.totalItems > 0 && (
          <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              Tổng <strong className="text-foreground">{meta.totalItems}</strong> yêu cầu · Trang{" "}
              <strong className="text-foreground">{meta.page}</strong> / {Math.max(1, meta.totalPages)}
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={String(pageSize)}
                onValueChange={(value) => {
                  setPageSize(Number(value))
                  setPage(1)
                }}
              >
                <SelectTrigger className="h-8 w-27.5 text-xs" aria-label="Số yêu cầu mỗi trang">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[10, 20, 50].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size} / trang
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Trang trước"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Trang sau"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {canWithdraw && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          title={`Rút lại yêu cầu hủy phiếu hoàn ${withdrawTarget?.refundNumber ?? ""}?`}
          description="Yêu cầu chuyển sang Đã rút, phiếu hoàn trở lại Hợp lệ và vẫn được tính vào số đã hoàn. Muốn hủy lại thì gửi yêu cầu mới."
          isPending={withdrawMutation.isPending}
          error={withdrawMutation.error}
          onConfirm={confirmWithdraw}
        />
      )}

      {canDecide && (
        <RefundCancellationDecisionDialog
          open={decisionOpen}
          request={target?.request ?? null}
          decision={target?.decision ?? "approve"}
          onOpenChange={setDecisionOpen}
        />
      )}
    </div>
  )
}
