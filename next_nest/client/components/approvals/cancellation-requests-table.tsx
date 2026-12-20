"use client"

import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query"
import { FileX2 } from "lucide-react"
import { useId, useState, type ComponentType } from "react"
import { toast } from "sonner"
import { WithdrawDialog } from "@/components/approvals/withdraw-dialog"
import { ApprovalStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { TablePagination } from "@/components/ui/pagination"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { errorMessage, type Paginated } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDateTime } from "@/lib/format"
import { canDecidePaymentCancellations, canRecordPayments, type User } from "@/lib/types/auth"
import { APPROVAL_STATUS_LABELS, type ApprovalStatus, type RefundCancellationRequest } from "@/lib/types/billing"
import type { CancellationRequest } from "@/lib/types/payments"

const ALL_VALUE = "ALL"
const STATUS_OPTIONS: { value: ApprovalStatus | typeof ALL_VALUE; label: string }[] = [
  { value: "PENDING", label: APPROVAL_STATUS_LABELS.PENDING },
  { value: "APPROVED", label: APPROVAL_STATUS_LABELS.APPROVED },
  { value: "REJECTED", label: APPROVAL_STATUS_LABELS.REJECTED },
  { value: "WITHDRAWN", label: APPROVAL_STATUS_LABELS.WITHDRAWN },
  { value: ALL_VALUE, label: "Tất cả trạng thái" },
]
const COLUMN_COUNT = 6

type Decision = "approve" | "reject"

/** Chứng từ bị yêu cầu hủy: phiếu thu hoặc phiếu hoàn tiền. */
type CancelledDocument = {
  number: string
  /** Tên gọi kèm số, dùng trong câu hỏi và thông báo rút lại. */
  name: string
  openLabel: string
  detail?: string
  onOpen: () => void
}

/** Trạng thái đang lọc và trang đang xem; mặc định mở danh sách chờ duyệt. */
export function useCancellationFilter() {
  const [status, setStatus] = useState<string>("PENDING")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  return {
    status,
    page,
    pageSize,
    setPage,
    setPageSize,
    changeStatus: (value: string) => {
      setStatus(value)
      setPage(1)
    },
    params: { status: status === ALL_VALUE ? undefined : (status as ApprovalStatus), page, pageSize },
    // Duyệt, từ chối dòng cuối của trang sau cùng làm trang đó rỗng (API trả tổng 0 khi vượt số trang): lùi một trang
    leaveEmptyPage: (query: UseQueryResult<Paginated<unknown>>) => {
      if (page > 1 && query.isSuccess && !query.isFetching && query.data.data.length === 0) setPage(page - 1)
    },
  }
}

/** Bảng yêu cầu hủy: Quản lý, Chủ nhà duyệt hoặc từ chối; Kế toán theo dõi, rút lại yêu cầu của mình. */
export function CancellationRequestsTable<T extends CancellationRequest | RefundCancellationRequest>({
  user,
  filter,
  query,
  withdrawMutation,
  documentOf,
  documentHeader,
  emptyHint,
  withdrawDescription,
  DecisionDialog,
}: {
  user: User
  filter: ReturnType<typeof useCancellationFilter>
  query: UseQueryResult<Paginated<T>>
  withdrawMutation: UseMutationResult<T, unknown, string>
  documentOf: (request: T) => CancelledDocument
  documentHeader: string
  emptyHint: string
  withdrawDescription: string
  DecisionDialog: ComponentType<{
    open: boolean
    request: T | null
    decision: Decision
    onOpenChange: (open: boolean) => void
  }>
}) {
  const statusId = useId()
  const canDecide = canDecidePaymentCancellations(user.roles)
  const canWithdraw = canRecordPayments(user.roles)
  const requests = query.data?.data ?? []

  // Giữ yêu cầu vừa chọn sau khi đóng hộp, chỉ tắt cờ mở, để hộp không đổi nội dung trong lúc chạy hiệu ứng đóng
  const [target, setTarget] = useState<{ request: T; decision: Decision } | null>(null)
  const [decisionOpen, setDecisionOpen] = useState(false)
  const openDecision = (request: T, decision: Decision) => {
    setTarget({ request, decision })
    setDecisionOpen(true)
  }

  const [withdrawTarget, setWithdrawTarget] = useState<T | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const withdrawName = withdrawTarget ? documentOf(withdrawTarget).name : ""
  const openWithdraw = (request: T) => {
    withdrawMutation.reset()
    setWithdrawTarget(request)
    setWithdrawOpen(true)
  }
  const confirmWithdraw = () => {
    if (!withdrawTarget) return
    withdrawMutation.mutate(withdrawTarget.id, {
      onSuccess: () => {
        toast.success(`Đã rút lại yêu cầu hủy ${withdrawName}`)
        setWithdrawOpen(false)
      },
    })
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="space-y-1 sm:max-w-xs">
          <Label htmlFor={statusId} className="text-xs text-muted-foreground">
            Trạng thái
          </Label>
          <Select value={filter.status} onValueChange={filter.changeStatus}>
            <SelectTrigger id={statusId} className="w-full">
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
                <TableHead>{documentHeader}</TableHead>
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
                        {filter.status === ALL_VALUE
                          ? "Chưa có yêu cầu hủy nào"
                          : "Không có yêu cầu hủy nào ở trạng thái này"}
                      </p>
                      <p className="text-xs text-muted-foreground">{emptyHint}</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((request) => (
                  <RequestRow
                    key={request.id}
                    request={request}
                    document={documentOf(request)}
                    isOwnRequest={request.requestedBy.id === user.id}
                    canDecide={canDecide}
                    canWithdraw={canWithdraw}
                    onWithdraw={() => openWithdraw(request)}
                    onDecide={(decision) => openDecision(request, decision)}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <TablePagination
          meta={query.data?.meta}
          unit="yêu cầu"
          page={filter.page}
          pageSize={filter.pageSize}
          onPageChange={filter.setPage}
          onPageSizeChange={filter.setPageSize}
        />
      </div>

      {canWithdraw && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          title={`Rút lại yêu cầu hủy ${withdrawName}?`}
          description={withdrawDescription}
          isPending={withdrawMutation.isPending}
          error={withdrawMutation.error}
          onConfirm={confirmWithdraw}
        />
      )}

      {canDecide && (
        <DecisionDialog
          open={decisionOpen}
          request={target?.request ?? null}
          decision={target?.decision ?? "approve"}
          onOpenChange={setDecisionOpen}
        />
      )}
    </div>
  )
}

function RequestRow({
  request,
  document,
  isOwnRequest,
  canDecide,
  canWithdraw,
  onWithdraw,
  onDecide,
}: {
  request: CancellationRequest | RefundCancellationRequest
  document: CancelledDocument
  isOwnRequest: boolean
  canDecide: boolean
  canWithdraw: boolean
  onWithdraw: () => void
  onDecide: (decision: Decision) => void
}) {
  return (
    <TableRow>
      <TableCell>
        <button
          type="button"
          onClick={document.onOpen}
          className="rounded-sm font-semibold text-foreground tabular-nums hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={document.openLabel}
        >
          {document.number}
        </button>
        <div className="text-xs text-muted-foreground tabular-nums">{request.invoiceCode}</div>
        {document.detail && <div className="text-xs text-muted-foreground">{document.detail}</div>}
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
                <Button type="button" variant="outline" size="sm" onClick={onWithdraw}>
                  Rút lại
                </Button>
              )}
              {canDecide && (
                <Button type="button" variant="outline" size="sm" onClick={() => onDecide("reject")}>
                  Từ chối
                </Button>
              )}
              {canDecide && !isOwnRequest && (
                <Button type="button" size="sm" onClick={() => onDecide("approve")}>
                  Duyệt
                </Button>
              )}
            </div>
            {canDecide && isOwnRequest && <p className="text-xs text-muted-foreground">Cần người khác duyệt</p>}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">{EMPTY}</span>
        )}
      </TableCell>
    </TableRow>
  )
}
