"use client"

import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  RefreshCw,
  Search,
  Send,
} from "lucide-react"
import Link from "next/link"
import { Fragment, useMemo, useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useBillingPeriod, useBillingPreview } from "@/hooks/use-billing"
import { errorMessage } from "@/lib/api"
import { formatVnd, formatVnDate } from "@/lib/format"
import { canIssueInvoices } from "@/lib/types/auth"
import {
  formatBillingPeriod,
  SKIP_REASON_LABELS,
  type IssueInvoicesResult,
  type PreviewRoom,
  type PreviewRoomStatus,
} from "@/lib/types/billing"
import { cn } from "@/lib/utils"
import { InvoiceLinesTable } from "./invoice-lines-table"
import { IssueConfirmDialog } from "./issue-confirm-dialog"
import { PreviewStatusBadge } from "./preview-status-badge"

type StatusFilter = "ALL" | PreviewRoomStatus

const PREVIEW_BREADCRUMBS = [
  { label: "Hóa đơn & Thu phí" },
  { label: "Kỳ thu & Lập hóa đơn", href: "/billing-periods" },
  { label: "Xem trước & Phát hành" },
]

export function BillingPreviewPageClient({ periodId }: { periodId: string }) {
  return (
    <AuthGate breadcrumbs={PREVIEW_BREADCRUMBS} allow={(user) => canIssueInvoices(user.roles)}>
      {() => <BillingPreviewContent periodId={periodId} />}
    </AuthGate>
  )
}

function BillingPreviewContent({ periodId }: { periodId: string }) {
  const periodQuery = useBillingPeriod(periodId)
  const previewQuery = useBillingPreview(periodId)

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  // Lưu danh sách roomId READY bị người dùng bỏ chọn; mặc định rỗng = chọn toàn bộ phòng READY
  const [deselectedRoomIds, setDeselectedRoomIds] = useState<Set<string>>(() => new Set())
  const [expandedRoomIds, setExpandedRoomIds] = useState<Set<string>>(() => new Set())
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [lastIssueResult, setLastIssueResult] = useState<IssueInvoicesResult | null>(null)

  const preview = previewQuery.data
  const period = periodQuery.data

  const readyRooms = useMemo(
    () => (preview?.rooms ?? []).filter((room) => room.status === "READY"),
    [preview?.rooms],
  )
  const skippedRooms = useMemo(
    () => (preview?.rooms ?? []).filter((room) => room.status === "SKIPPED"),
    [preview?.rooms],
  )

  const selectedReadyRooms = useMemo(
    () => readyRooms.filter((room) => !deselectedRoomIds.has(room.roomId)),
    [readyRooms, deselectedRoomIds],
  )
  const allReadySelected = readyRooms.length > 0 && selectedReadyRooms.length === readyRooms.length
  const someReadySelected = selectedReadyRooms.length > 0 && !allReadySelected

  const filteredRooms = useMemo(() => {
    const rooms = preview?.rooms ?? []
    const needle = searchQuery.trim().toLowerCase()
    return rooms.filter((room) => {
      if (statusFilter !== "ALL" && room.status !== statusFilter) return false
      if (!needle) return true
      return (
        room.roomCode.toLowerCase().includes(needle) || room.primaryTenantName.toLowerCase().includes(needle)
      )
    })
  }, [preview?.rooms, statusFilter, searchQuery])

  const toggleRoomSelection = (roomId: string, checked: boolean) => {
    setDeselectedRoomIds((prev) => {
      const next = new Set(prev)
      if (checked) next.delete(roomId)
      else next.add(roomId)
      return next
    })
  }

  const toggleAllReady = (checked: boolean) => {
    if (checked) {
      setDeselectedRoomIds(new Set())
    } else {
      setDeselectedRoomIds(new Set(readyRooms.map((r) => r.roomId)))
    }
  }

  const toggleExpand = (roomId: string) => {
    setExpandedRoomIds((prev) => {
      const next = new Set(prev)
      if (next.has(roomId)) next.delete(roomId)
      else next.add(roomId)
      return next
    })
  }

  const handleIssued = (result: IssueInvoicesResult) => {
    setLastIssueResult(result)
    setDeselectedRoomIds(new Set())
  }

  if (previewQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-80" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    )
  }

  if (previewQuery.isError || !preview) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="outline" size="sm" asChild>
          <Link href="/billing-periods">
            <ArrowLeft className="mr-1.5 size-4" />
            Quay lại danh sách kỳ thu
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(previewQuery.error, "Không tải được bản xem trước hóa đơn")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => previewQuery.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const selectedTotalAmount = selectedReadyRooms.reduce((sum, room) => sum + room.totalAmount, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" className="-ml-2 h-8 px-2" asChild>
              <Link href="/billing-periods">
                <ArrowLeft className="mr-1 size-4" />
                Kỳ thu
              </Link>
            </Button>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Xem trước hóa đơn kỳ {formatBillingPeriod(preview.period)}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {period?.billingDate && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 text-primary" />
                Ngày thu: <strong className="text-foreground tabular-nums">{formatVnDate(period.billingDate)}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4 text-primary" />
              Hạn thanh toán:{" "}
              <strong className="text-foreground tabular-nums">{formatVnDate(preview.dueDate)}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => previewQuery.refetch()}
            disabled={previewQuery.isFetching}
          >
            <RefreshCw className={cn("mr-1.5 size-4", previewQuery.isFetching && "animate-spin")} />
            Tải lại
          </Button>
          <Button
            type="button"
            disabled={selectedReadyRooms.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            <Send className="mr-1.5 size-4" />
            Phát hành hóa đơn ({selectedReadyRooms.length})
          </Button>
        </div>
      </div>

      {/* Ghi chú xem trước không lưu (AC-15-06) */}
      <Alert>
        <Info className="size-4" />
        <AlertDescription>
          Đây là <strong>bản xem trước</strong>, chưa có hóa đơn nào được lưu. Nếu bạn rời trang trước khi nhấn{" "}
          <strong>Phát hành hóa đơn</strong>, không hóa đơn nào được tạo.
        </AlertDescription>
      </Alert>

      {/* Kết quả sau khi vừa phát hành (BIL-05) */}
      {lastIssueResult && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-100">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-300" />
          <AlertTitle>Kết quả phát hành đợt vừa rồi</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>
              Đã phát hành thành công <strong>{lastIssueResult.issued.length}</strong> hóa đơn
              {lastIssueResult.skipped.length > 0 ? (
                <>
                  ; bỏ qua <strong>{lastIssueResult.skipped.length}</strong> phòng (
                  {lastIssueResult.skipped
                    .map((s) => `${s.roomCode}: ${SKIP_REASON_LABELS[s.reason] ?? s.reason}`)
                    .join("; ")}
                  )
                </>
              ) : (
                "."
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" size="sm" variant="outline" asChild>
                <Link href={`/invoices?periodId=${periodId}`}>
                  Xem danh sách hóa đơn kỳ {formatBillingPeriod(preview.period)}
                  <ExternalLink className="ml-1.5 size-3.5" />
                </Link>
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setLastIssueResult(null)}>
                Đóng thông báo
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* 4 thẻ tóm tắt */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Sẵn sàng phát hành</p>
            <p className="mt-1 text-2xl font-bold text-primary tabular-nums">{preview.summary.readyCount}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Đang chọn: {selectedReadyRooms.length} phòng
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Thiếu dữ liệu (bỏ qua)</p>
            <p className="mt-1 text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-300">
              {preview.summary.skippedCount}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Cần bổ sung chỉ số hoặc đơn giá</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Đã phát hành</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-300">
              {preview.summary.alreadyIssuedCount}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Không tạo hóa đơn trùng kỳ</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">
              {allReadySelected ? "Tổng tiền sẵn sàng" : "Tổng tiền phòng đã chọn"}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatVnd(allReadySelected ? preview.summary.readyTotalAmount : selectedTotalAmount)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Sau làm tròn từng hóa đơn đến 1.000 ₫</p>
          </CardContent>
        </Card>
      </div>

      {/* Cảnh báo chi tiết các phòng thiếu dữ liệu (AC-15-04) */}
      {skippedRooms.length > 0 && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
          <AlertTriangle className="size-4 text-amber-600 dark:text-amber-300" />
          <AlertTitle>Có {skippedRooms.length} phòng chưa đủ dữ liệu để phát hành</AlertTitle>
          <AlertDescription className="space-y-1.5">
            <p>Các phòng dưới đây sẽ không được phát hành hóa đơn; các phòng đủ dữ liệu vẫn phát hành bình thường:</p>
            <ul className="list-disc space-y-1 pl-5 text-xs">
              {skippedRooms.map((room) => (
                <li key={room.roomId}>
                  <strong>{room.roomCode}</strong> ({room.primaryTenantName}):{" "}
                  {room.missingItems.length > 0
                    ? `Thiếu ${room.missingItems.join(", ")}`
                    : room.skipReasons.map((r) => SKIP_REASON_LABELS[r] ?? r).join(", ")}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Bộ lọc & tìm kiếm */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: "ALL", label: "Tất cả", count: preview.rooms.length },
              { value: "READY", label: "Sẵn sàng", count: preview.summary.readyCount },
              { value: "SKIPPED", label: "Thiếu dữ liệu", count: preview.summary.skippedCount },
              { value: "ALREADY_ISSUED", label: "Đã phát hành", count: preview.summary.alreadyIssuedCount },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.value}
              type="button"
              size="sm"
              variant={statusFilter === tab.value ? "default" : "outline"}
              onClick={() => setStatusFilter(tab.value)}
            >
              {tab.label}
              <Badge
                variant="secondary"
                className={cn(
                  "ml-1.5 h-5 min-w-5 rounded-full px-1.5 text-[11px] tabular-nums",
                  statusFilter === tab.value && "bg-primary-foreground/20 text-primary-foreground",
                )}
              >
                {tab.count}
              </Badge>
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Lọc mã phòng, người thuê..."
            className="pl-8"
          />
        </div>
      </div>

      {/* Bảng phòng xem trước */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="w-10">
                <Checkbox
                  aria-label="Chọn tất cả phòng sẵn sàng"
                  disabled={readyRooms.length === 0}
                  checked={allReadySelected ? true : someReadySelected ? "indeterminate" : false}
                  onCheckedChange={(checked) => toggleAllReady(Boolean(checked))}
                />
              </TableHead>
              <TableHead className="w-10" />
              <TableHead>Phòng</TableHead>
              <TableHead>Người đứng tên</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Ghi chú / Thiếu dữ liệu</TableHead>
              <TableHead className="text-right">Tổng tiền</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRooms.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-sm text-muted-foreground">
                  {preview.rooms.length === 0
                    ? "Không có phòng đang thuê nào cần lập hóa đơn trong kỳ này."
                    : "Không có phòng nào khớp bộ lọc hiện tại."}
                </TableCell>
              </TableRow>
            ) : (
              filteredRooms.map((room) => (
                <PreviewRoomRow
                  key={room.roomId}
                  room={room}
                  selected={room.status === "READY" && !deselectedRoomIds.has(room.roomId)}
                  expanded={expandedRoomIds.has(room.roomId)}
                  onToggleSelect={(checked) => toggleRoomSelection(room.roomId, checked)}
                  onToggleExpand={() => toggleExpand(room.roomId)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <IssueConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        periodId={periodId}
        periodCode={preview.period}
        billingDate={period?.billingDate}
        dueDate={preview.dueDate}
        selectedRooms={selectedReadyRooms}
        allReadySelected={allReadySelected}
        skippedCount={preview.summary.skippedCount}
        onIssued={handleIssued}
      />
    </div>
  )
}

function PreviewRoomRow({
  room,
  selected,
  expanded,
  onToggleSelect,
  onToggleExpand,
}: {
  room: PreviewRoom
  selected: boolean
  expanded: boolean
  onToggleSelect: (checked: boolean) => void
  onToggleExpand: () => void
}) {
  const isReady = room.status === "READY"
  const isSkipped = room.status === "SKIPPED"
  const hasProration = room.lines.some((line) => line.daysCharged !== null && line.daysInPeriod !== null)

  return (
    <Fragment>
      <TableRow className={cn(expanded && "bg-muted/25")}>
        <TableCell>
          <Checkbox
            aria-label={`Chọn phòng ${room.roomCode}`}
            disabled={!isReady}
            checked={selected}
            onCheckedChange={(checked) => onToggleSelect(Boolean(checked))}
          />
        </TableCell>
        <TableCell>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={onToggleExpand}
            aria-label={expanded ? `Thu gọn phòng ${room.roomCode}` : `Xem chi tiết phòng ${room.roomCode}`}
          >
            {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </Button>
        </TableCell>
        <TableCell>
          <button
            type="button"
            onClick={onToggleExpand}
            className="text-left font-semibold text-foreground hover:text-primary hover:underline"
          >
            {room.roomCode}
          </button>
          <div className="text-xs text-muted-foreground">{room.lines.length} khoản thu</div>
        </TableCell>
        <TableCell>{room.primaryTenantName}</TableCell>
        <TableCell>
          <div className="flex flex-wrap items-center gap-1.5">
            <PreviewStatusBadge status={room.status} />
            {hasProration && (
              <Badge
                variant="outline"
                className="h-6 rounded-md border-sky-200 bg-sky-50 px-2 text-[11px] font-normal text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200"
              >
                Tính theo ngày
              </Badge>
            )}
          </div>
        </TableCell>
        <TableCell className="max-w-xs text-xs">
          {isSkipped ? (
            <span className="font-medium text-amber-800 dark:text-amber-300">
              {room.missingItems.length > 0
                ? `Thiếu: ${room.missingItems.join(", ")}`
                : room.skipReasons.map((r) => SKIP_REASON_LABELS[r] ?? r).join(", ")}
            </span>
          ) : room.status === "ALREADY_ISSUED" ? (
            <span className="text-muted-foreground">Hóa đơn đã được chốt cho kỳ này</span>
          ) : (
            <span className="text-muted-foreground">Đủ dữ liệu để phát hành</span>
          )}
        </TableCell>
        <TableCell className="text-right font-semibold tabular-nums">
          {isSkipped ? (
            <span className="text-muted-foreground">{formatVnd(room.totalAmount)} *</span>
          ) : (
            formatVnd(room.totalAmount)
          )}
        </TableCell>
        <TableCell className="text-right">
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button type="button" variant="ghost" size="sm" onClick={onToggleExpand}>
              {expanded ? "Ẩn chi tiết" : "Chi tiết"}
            </Button>
            {room.status === "ALREADY_ISSUED" && room.invoiceId && (
              <Button type="button" variant="outline" size="sm" asChild>
                <Link href={`/invoices/${room.invoiceId}`}>
                  Xem hóa đơn
                  <ExternalLink className="ml-1 size-3.5" />
                </Link>
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>

      {expanded && (
        <TableRow className="bg-muted/15 hover:bg-muted/15">
          <TableCell colSpan={8} className="p-4">
            <div className="space-y-3">
              {isSkipped && room.missingItems.length > 0 && (
                <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
                  <AlertTriangle className="size-4" />
                  <AlertDescription className="text-xs">
                    Phòng <strong>{room.roomCode}</strong> chưa phát hành được do thiếu:{" "}
                    <strong>{room.missingItems.join(", ")}</strong>. Tổng tiền bên dưới chỉ là phần tạm tính từ các
                    khoản đã có dữ liệu.
                  </AlertDescription>
                </Alert>
              )}

              <InvoiceLinesTable
                lines={room.lines}
                subtotal={room.subtotal}
                roundingAmount={room.roundingAmount}
                totalAmount={room.totalAmount}
                compact
              />
            </div>
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  )
}
