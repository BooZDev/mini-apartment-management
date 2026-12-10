"use client"

import { ChevronLeft, ChevronRight, Gauge, RotateCcw } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { WithdrawDialog } from "@/components/approvals/withdraw-dialog"
import { AuthGate } from "@/components/auth/auth-gate"
import { ReplacementDecisionDialog } from "@/components/meter-readings/replacement-decision-dialog"
import { ApprovalStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useMeterReplacements, useWithdrawMeterReplacement } from "@/hooks/use-meter-replacements"
import { useRooms } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnDate, formatVnDateTime } from "@/lib/format"
import { hasAnyRole, type User } from "@/lib/types/auth"
import { APPROVAL_STATUS_LABELS } from "@/lib/types/billing"
import { formatPeriod } from "@/lib/types/contracts"
import {
  METER_LABELS,
  METER_UNITS,
  type MeterReplacementRecord,
  type MeterReplacementStatus,
  type MeterType,
} from "@/lib/types/meter-reading"

const BREADCRUMBS = [{ label: "Quản lý vận hành" }, { label: "Phiếu thay công tơ" }]
const ALL = "ALL"
const STATUSES: MeterReplacementStatus[] = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"]
const METERS: MeterType[] = ["ELECTRICITY", "WATER"]

function MeterReplacementsBody({ user }: { user: User }) {
  const canDecide = hasAnyRole(user.roles, ["OWNER"])
  const isManager = hasAnyRole(user.roles, ["MANAGER"])
  // Quản lý rút lại phiếu mình lập khi còn chờ duyệt
  const showActions = canDecide || isManager
  const columnCount = showActions ? 6 : 5

  const [status, setStatus] = useState<string>(ALL)
  const [meterType, setMeterType] = useState<string>(ALL)
  const [roomId, setRoomId] = useState(ALL)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  // Giữ phiếu vừa chọn sau khi đóng hộp, chỉ tắt cờ mở, để hộp không đổi nội dung trong lúc chạy hiệu ứng đóng
  const [target, setTarget] = useState<{ replacement: MeterReplacementRecord; decision: "approve" | "reject" } | null>(null)
  const [decisionOpen, setDecisionOpen] = useState(false)
  const openDecision = (replacement: MeterReplacementRecord, decision: "approve" | "reject") => {
    setTarget({ replacement, decision })
    setDecisionOpen(true)
  }
  const withdrawMutation = useWithdrawMeterReplacement()
  const [withdrawTarget, setWithdrawTarget] = useState<MeterReplacementRecord | null>(null)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const openWithdraw = (replacement: MeterReplacementRecord) => {
    withdrawMutation.reset()
    setWithdrawTarget(replacement)
    setWithdrawOpen(true)
  }
  const confirmWithdraw = () => {
    if (!withdrawTarget) return
    withdrawMutation.mutate(withdrawTarget.id, {
      onSuccess: () => {
        toast.success(`Đã rút lại phiếu thay công tơ ${METER_LABELS[withdrawTarget.meterType].toLowerCase()} phòng ${withdrawTarget.roomCode}`)
        setWithdrawOpen(false)
      },
    })
  }

  const roomsQuery = useRooms({ page: 1, pageSize: 100, sort: "code" })
  const query = useMeterReplacements({
    status: status === ALL ? undefined : (status as MeterReplacementStatus),
    meterType: meterType === ALL ? undefined : (meterType as MeterType),
    roomId: roomId === ALL ? undefined : roomId,
    page,
    pageSize,
  })
  const replacements = query.data?.data ?? []
  const meta = query.data?.meta
  const filtered = status !== ALL || meterType !== ALL || roomId !== ALL

  // Duyệt, từ chối dòng cuối của trang sau cùng làm trang đó rỗng: lùi một trang
  if (page > 1 && query.isSuccess && !query.isFetching && replacements.length === 0) setPage(page - 1)

  const resetFilters = () => {
    setStatus(ALL)
    setMeterType(ALL)
    setRoomId(ALL)
    setPage(1)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Phiếu thay công tơ</h1>
          <p className="text-sm text-muted-foreground">
            Công tơ hỏng được thay mới hoặc quay vòng về 0: Quản lý lập phiếu, Chủ nhà duyệt trước khi ghi chỉ số kỳ đó.
          </p>
        </div>
        {isManager && (
          <Button asChild type="button" variant="outline">
            <Link href="/utilities"><Gauge className="size-4" />Lập phiếu tại màn ghi chỉ số</Link>
          </Button>
        )}
      </div>

      <div className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-cols-[200px_200px_200px_auto]">
          <div className="space-y-1.5">
            <Label htmlFor="replacement-status">Trạng thái</Label>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1) }}>
              <SelectTrigger id="replacement-status" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả trạng thái</SelectItem>
                {STATUSES.map((value) => <SelectItem key={value} value={value}>{APPROVAL_STATUS_LABELS[value]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="replacement-meter">Công tơ</Label>
            <Select value={meterType} onValueChange={(value) => { setMeterType(value); setPage(1) }}>
              <SelectTrigger id="replacement-meter" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả công tơ</SelectItem>
                {METERS.map((value) => <SelectItem key={value} value={value}>{METER_LABELS[value]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="replacement-room">Phòng</Label>
            <Select value={roomId} onValueChange={(value) => { setRoomId(value); setPage(1) }}>
              <SelectTrigger id="replacement-room" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả phòng</SelectItem>
                {(roomsQuery.data?.data ?? []).map((room) => <SelectItem key={room.id} value={room.id}>{room.code}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" className="gap-2" onClick={resetFilters} disabled={!filtered}>
            <RotateCcw className="size-4" />Đặt lại
          </Button>
        </div>
      </div>

      {query.isError && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(query.error, "Không tải được danh sách phiếu thay công tơ")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>Thử lại</Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Phòng, công tơ</TableHead>
                <TableHead>Ngày thay</TableHead>
                <TableHead>Chỉ số</TableHead>
                <TableHead>Lý do, người lập</TableHead>
                <TableHead>Trạng thái, kết quả</TableHead>
                {showActions && <TableHead className="text-right">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.isPending ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}><TableCell colSpan={columnCount}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))
              ) : query.isError ? (
                <TableRow>
                  <TableCell colSpan={columnCount} className="h-24 text-center text-sm text-muted-foreground">
                    Chưa tải được danh sách phiếu. Bấm Thử lại ở thông báo phía trên.
                  </TableCell>
                </TableRow>
              ) : replacements.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columnCount} className="h-40 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                      <Gauge className="size-8 text-muted-foreground/60" aria-hidden="true" />
                      <p className="text-sm font-medium">{filtered ? "Không có phiếu phù hợp bộ lọc" : "Chưa có phiếu thay công tơ nào"}</p>
                      <p className="text-xs text-muted-foreground">
                        Quản lý lập phiếu ở màn ghi chỉ số điện nước khi công tơ được thay hoặc quay vòng về 0.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                replacements.map((item) => {
                  const unit = METER_UNITS[item.meterType]
                  const isOwn = item.requestedBy.id === user.id
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="whitespace-nowrap">
                        <div className="font-semibold">{item.roomCode}</div>
                        <div className="text-xs text-muted-foreground">{METER_LABELS[item.meterType]}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        <div>{formatVnDate(item.replacedOn)}</div>
                        <div className="text-xs text-muted-foreground">Kỳ {formatPeriod(item.period)}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        <div>Công tơ cũ: {item.oldFinalReading} {unit}</div>
                        <div className="text-muted-foreground">Công tơ mới từ: {item.newStartReading} {unit}</div>
                      </TableCell>
                      <TableCell className="min-w-56 whitespace-normal">
                        <p className="text-sm whitespace-pre-wrap wrap-anywhere">{item.reason}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.requestedBy.fullName}, {formatVnDateTime(item.requestedAt)}</p>
                      </TableCell>
                      <TableCell className="min-w-44 whitespace-normal text-xs">
                        <ApprovalStatusBadge status={item.status} />
                        {item.decidedBy ? (
                          <div className="mt-1">
                            <div className="text-foreground">{item.decidedBy.fullName}</div>
                            <div className="text-muted-foreground tabular-nums">{formatVnDateTime(item.decidedAt)}</div>
                            {item.decisionNote && <p className="mt-0.5 text-foreground whitespace-pre-wrap wrap-anywhere">{item.decisionNote}</p>}
                          </div>
                        ) : null}
                      </TableCell>
                      {showActions && (
                        <TableCell className="text-right">
                          {item.status === "PENDING" && (canDecide || (isManager && isOwn)) ? (
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex flex-wrap justify-end gap-2">
                                {isManager && isOwn && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label={`Rút lại phiếu ${item.roomCode} ${METER_LABELS[item.meterType]}`}
                                    onClick={() => openWithdraw(item)}
                                  >
                                    Rút lại
                                  </Button>
                                )}
                                {canDecide && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label={`Từ chối phiếu ${item.roomCode} ${METER_LABELS[item.meterType]}`}
                                    onClick={() => openDecision(item, "reject")}
                                  >
                                    Từ chối
                                  </Button>
                                )}
                                {canDecide && !isOwn && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    aria-label={`Duyệt phiếu ${item.roomCode} ${METER_LABELS[item.meterType]}`}
                                    onClick={() => openDecision(item, "approve")}
                                  >
                                    Duyệt
                                  </Button>
                                )}
                              </div>
                              {canDecide && isOwn && <p className="text-xs text-muted-foreground">Cần người khác duyệt</p>}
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
              <Select value={String(pageSize)} onValueChange={(value) => { setPageSize(Number(value)); setPage(1) }}>
                <SelectTrigger className="h-8 w-27.5 text-xs" aria-label="Số phiếu mỗi trang"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[10, 20, 50].map((size) => <SelectItem key={size} value={String(size)}>{size} / trang</SelectItem>)}
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Trang trước">
                <ChevronLeft className="size-4" />
              </Button>
              <Button type="button" variant="outline" size="icon" className="size-8" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Trang sau">
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {isManager && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          title={`Rút lại phiếu thay công tơ ${withdrawTarget ? `${METER_LABELS[withdrawTarget.meterType].toLowerCase()} phòng ${withdrawTarget.roomCode}` : ""}?`}
          description="Phiếu chuyển sang Đã rút. Kỳ đó ghi chỉ số và lập hóa đơn lại như bình thường; nếu công tơ thật sự đã thay thì lập phiếu mới."
          isPending={withdrawMutation.isPending}
          error={withdrawMutation.error}
          onConfirm={confirmWithdraw}
        />
      )}

      {canDecide && (
        <ReplacementDecisionDialog
          open={decisionOpen}
          replacement={target?.replacement ?? null}
          decision={target?.decision ?? "approve"}
          onOpenChange={setDecisionOpen}
        />
      )}
    </div>
  )
}

export function MeterReplacementsClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(u) => hasAnyRole(u.roles, ["MANAGER", "OWNER", "ACCOUNTANT"])}>
      {(user) => <MeterReplacementsBody user={user} />}
    </AuthGate>
  )
}
