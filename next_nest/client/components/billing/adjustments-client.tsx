"use client"

import { ChevronLeft, ChevronRight, FileDiff, Plus } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { WithdrawDialog } from "@/components/approvals/withdraw-dialog"
import { AdjustmentDecisionDialog } from "@/components/billing/adjustment-decision-dialog"
import { CreateAdjustmentDialog } from "@/components/billing/create-adjustment-dialog"
import { ApprovalStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAdjustments, useWithdrawAdjustment } from "@/hooks/use-adjustments"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatSignedVnd, formatVnDateTime } from "@/lib/format"
import { hasAnyRole, type User } from "@/lib/types/auth"
import { APPROVAL_STATUS_LABELS, type ApprovalStatus, type InvoiceAdjustment } from "@/lib/types/billing"

const BREADCRUMBS = [{ label: "Hóa đơn & Thu phí" }, { label: "Phiếu điều chỉnh" }]

const ALL_VALUE = "ALL"
const STATUS_OPTIONS: { value: ApprovalStatus | typeof ALL_VALUE; label: string }[] = [
  { value: ALL_VALUE, label: "Tất cả trạng thái" },
  { value: "PENDING", label: APPROVAL_STATUS_LABELS.PENDING },
  { value: "APPROVED", label: APPROVAL_STATUS_LABELS.APPROVED },
  { value: "REJECTED", label: APPROVAL_STATUS_LABELS.REJECTED },
  { value: "WITHDRAWN", label: APPROVAL_STATUS_LABELS.WITHDRAWN },
]

function AdjustmentsBody({ user }: { user: User }) {
  const isAccountant = hasAnyRole(user.roles, ["ACCOUNTANT"])
  const canDecide = hasAnyRole(user.roles, ["MANAGER", "OWNER"])
  // Kế toán rút lại phiếu mình lập khi còn chờ duyệt
  const showActions = canDecide || isAccountant
  const columnCount = showActions ? 6 : 5

  const [status, setStatus] = useState<string>(ALL_VALUE)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [createOpen, setCreateOpen] = useState(false)
  // Giữ phiếu vừa chọn sau khi đóng hộp, chỉ tắt cờ mở, để hộp không đổi nội dung trong lúc chạy hiệu ứng đóng
  const [target, setTarget] = useState<{ adjustment: InvoiceAdjustment; decision: "approve" | "reject" } | null>(null)
  const [decisionOpen, setDecisionOpen] = useState(false)
  const openDecision = (adjustment: InvoiceAdjustment, decision: "approve" | "reject") => {
    setTarget({ adjustment, decision })
    setDecisionOpen(true)
  }
  const withdrawMutation = useWithdrawAdjustment()
  const [withdrawTarget, setWithdrawTarget] = useState<InvoiceAdjustment | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const openWithdraw = (adjustment: InvoiceAdjustment) => {
    withdrawMutation.reset()
    setWithdrawTarget(adjustment)
    setWithdrawOpen(true)
  }
  const confirmWithdraw = () => {
    if (!withdrawTarget) return
    withdrawMutation.mutate(withdrawTarget.id, {
      onSuccess: () => {
        toast.success(`Đã rút lại phiếu điều chỉnh của ${withdrawTarget.invoiceCode}`)
        setWithdrawOpen(false)
      },
    })
  }

  const query = useAdjustments({
    status: status === ALL_VALUE ? undefined : (status as ApprovalStatus),
    page,
    pageSize,
  })
  const adjustments = query.data?.data ?? []
  const meta = query.data?.meta

  // Duyệt, từ chối dòng cuối của trang sau cùng làm trang đó rỗng (API trả tổng 0 khi vượt số trang): lùi một trang
  if (page > 1 && query.isSuccess && !query.isFetching && adjustments.length === 0) {
    setPage(page - 1)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Phiếu điều chỉnh hóa đơn</h1>
          <p className="text-sm text-muted-foreground">
            Lập và duyệt điều chỉnh cộng, trừ cho hóa đơn đã phát hành.
          </p>
        </div>
        {isAccountant && (
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Lập phiếu điều chỉnh
          </Button>
        )}
      </div>

      <div className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="space-y-1 sm:max-w-xs">
          <Label htmlFor="adjustment-status" className="text-xs text-muted-foreground">
            Trạng thái
          </Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
          >
            <SelectTrigger id="adjustment-status" className="w-full">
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
            <span>{errorMessage(query.error, "Không tải được danh sách phiếu điều chỉnh")}</span>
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
                <TableHead>Hóa đơn</TableHead>
                <TableHead className="text-right">Số tiền</TableHead>
                <TableHead>Lý do, người lập</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Kết quả</TableHead>
                {showActions && <TableHead className="text-right">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.isPending ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={columnCount}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : query.isError ? (
                <TableRow>
                  <TableCell colSpan={columnCount} className="h-24 text-center text-sm text-muted-foreground">
                    Chưa tải được danh sách phiếu điều chỉnh. Bấm Thử lại ở thông báo phía trên.
                  </TableCell>
                </TableRow>
              ) : adjustments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columnCount} className="h-40 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                      <FileDiff className="size-8 text-muted-foreground/60" />
                      <p className="text-sm font-medium">
                        {status === ALL_VALUE
                          ? "Chưa có phiếu điều chỉnh nào"
                          : "Không có phiếu điều chỉnh nào ở trạng thái này"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Kế toán lập phiếu điều chỉnh khi cần sửa số tiền của hóa đơn đã phát hành.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                adjustments.map((adj) => {
                  const isOwnAdjustment = adj.requestedBy.id === user.id
                  return (
                    <TableRow key={adj.id}>
                      <TableCell>
                        <Link
                          href={`/invoices/${adj.invoiceId}`}
                          className="font-semibold text-foreground tabular-nums hover:text-primary hover:underline"
                        >
                          {adj.invoiceCode}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatSignedVnd(adj.amount)}
                      </TableCell>
                      <TableCell className="min-w-56 whitespace-normal">
                        <p className="text-sm whitespace-pre-wrap wrap-anywhere">{adj.reason}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {adj.requestedBy.fullName}, {formatVnDateTime(adj.requestedAt)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <ApprovalStatusBadge status={adj.status} />
                      </TableCell>
                      <TableCell className="min-w-44 whitespace-normal text-xs">
                        {adj.decidedBy ? (
                          <>
                            <div className="font-medium text-foreground">{adj.decidedBy.fullName}</div>
                            <div className="text-muted-foreground tabular-nums">{formatVnDateTime(adj.decidedAt)}</div>
                            {adj.decisionNote && (
                              <p className="mt-0.5 text-foreground whitespace-pre-wrap wrap-anywhere">
                                {adj.decisionNote}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">{EMPTY}</span>
                        )}
                      </TableCell>
                      {showActions && (
                        <TableCell className="text-right">
                          {adj.status === "PENDING" && (canDecide || (isAccountant && isOwnAdjustment)) ? (
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex flex-wrap justify-end gap-2">
                                {isAccountant && isOwnAdjustment && (
                                  <Button type="button" variant="outline" size="sm" onClick={() => openWithdraw(adj)}>
                                    Rút lại
                                  </Button>
                                )}
                                {canDecide && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openDecision(adj, "reject")}
                                  >
                                    Từ chối
                                  </Button>
                                )}
                                {canDecide && !isOwnAdjustment && (
                                  <Button type="button" size="sm" onClick={() => openDecision(adj, "approve")}>
                                    Duyệt
                                  </Button>
                                )}
                              </div>
                              {canDecide && isOwnAdjustment && (
                                <p className="text-xs text-muted-foreground">Cần người khác duyệt</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">{EMPTY}</span>
                          )}
                        </TableCell>
                      )}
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
              Tổng <strong className="text-foreground">{meta.totalItems}</strong> phiếu · Trang{" "}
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
                <SelectTrigger className="h-8 w-27.5 text-xs" aria-label="Số phiếu mỗi trang">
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

      {isAccountant && <CreateAdjustmentDialog open={createOpen} onOpenChange={setCreateOpen} />}

      {isAccountant && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          title={`Rút lại phiếu điều chỉnh ${withdrawTarget?.invoiceCode ?? ""}?`}
          description="Phiếu chuyển sang Đã rút, không còn chờ duyệt và không ảnh hưởng hóa đơn. Muốn điều chỉnh lại thì lập phiếu mới."
          isPending={withdrawMutation.isPending}
          error={withdrawMutation.error}
          onConfirm={confirmWithdraw}
        />
      )}

      {canDecide && (
        <AdjustmentDecisionDialog
          open={decisionOpen}
          adjustment={target?.adjustment ?? null}
          decision={target?.decision ?? "approve"}
          onOpenChange={setDecisionOpen}
        />
      )}
    </div>
  )
}

export function AdjustmentsClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(u) => hasAnyRole(u.roles, ["ACCOUNTANT", "MANAGER", "OWNER"])}>
      {(user) => <AdjustmentsBody user={user} />}
    </AuthGate>
  )
}
