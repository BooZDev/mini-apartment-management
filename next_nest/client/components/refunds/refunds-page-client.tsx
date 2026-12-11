"use client"

import { ChevronLeft, ChevronRight, FileX2, ReceiptText, RotateCcw, Undo2 } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { RefundStatusBadge } from "@/components/invoices/invoice-status-badge"
import { RefundCancellationRequestsPanel } from "@/components/refunds/refund-cancellation-requests-panel"
import { RefundDetailDialog } from "@/components/refunds/refund-detail-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DateInput } from "@/components/ui/date-input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useRefundCancellationRequests, useRefunds } from "@/hooks/use-refunds"
import { useRooms } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import { formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { hasAnyRole, type User } from "@/lib/types/auth"
import {
  REFUND_METHOD_LABELS,
  REFUND_STATUS_LABELS,
  type Refund,
  type RefundMethod,
  type RefundStatus,
} from "@/lib/types/billing"
import { cn } from "@/lib/utils"

const BREADCRUMBS = [{ label: "Hóa đơn & Thu phí" }, { label: "Phiếu hoàn tiền" }]
const ALL = "ALL"
const METHODS: RefundMethod[] = ["CASH", "BANK_TRANSFER", "OFFSET"]
const STATUSES: RefundStatus[] = ["VALID", "PENDING_CANCELLATION", "CANCELLED"]
type RefundsTab = "refunds" | "cancellations"
const COLUMN_COUNT = 6

function RefundsBody({ user }: { user: User }) {
  const isAccountant = hasAnyRole(user.roles, ["ACCOUNTANT"])
  const searchParams = useSearchParams()
  // Tab nằm trên URL (?tab=cancellations) để tải lại trang hoặc mở từ thông báo vẫn đúng tab
  const activeTab: RefundsTab = searchParams.get("tab") === "cancellations" ? "cancellations" : "refunds"
  const changeTab = (tab: RefundsTab) => {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === "cancellations") params.set("tab", tab)
    else params.delete("tab")
    const query = params.toString()
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname)
  }
  // Số yêu cầu hủy đang chờ duyệt, hiện trên tab
  const pendingCount = useRefundCancellationRequests({ status: "PENDING", page: 1, pageSize: 1 }).data?.meta.totalItems ?? 0
  const [method, setMethod] = useState<string>(ALL)
  const [status, setStatus] = useState<string>(ALL)
  const [roomId, setRoomId] = useState(ALL)
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  // Giữ phiếu vừa chọn sau khi đóng hộp để hộp không đổi nội dung trong lúc chạy hiệu ứng đóng
  const [viewing, setViewing] = useState<Refund | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [viewOpen, setViewOpen] = useState(false)
  // Đặt lại bộ lọc thì dựng lại ô ngày để chữ đang gõ dở cũng được xóa
  const [resetCount, setResetCount] = useState(0)

  const rangeError = fromDate && toDate && toDate < fromDate ? "Đến ngày không được trước từ ngày" : ""
  const roomsQuery = useRooms({ page: 1, pageSize: 100, sort: "code" })
  const query = useRefunds(
    {
      method: method === ALL ? undefined : (method as RefundMethod),
      status: status === ALL ? undefined : (status as RefundStatus),
      roomId: roomId === ALL ? undefined : roomId,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      page,
      pageSize,
    },
    !rangeError,
  )
  const refunds = query.data?.data ?? []
  const meta = query.data?.meta
  const filtered = method !== ALL || status !== ALL || roomId !== ALL || Boolean(fromDate) || Boolean(toDate)

  const changeFilter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value)
    setPage(1)
  }
  const resetFilters = () => {
    setMethod(ALL)
    setStatus(ALL)
    setRoomId(ALL)
    setFromDate("")
    setToDate("")
    setPage(1)
    setResetCount((count) => count + 1)
  }
  const openRefund = (refund: Refund) => {
    setViewing(refund)
    setViewingId(null)
    setViewOpen(true)
  }
  const openRefundById = (refundId: string) => {
    setViewing(null)
    setViewingId(refundId)
    setViewOpen(true)
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Phiếu hoàn tiền</h1>
          <p className="text-sm text-muted-foreground">
            Phần trả thừa của hóa đơn đã trả lại người thuê hoặc cấn trừ sang hóa đơn còn nợ khác của cùng hợp đồng.
          </p>
        </div>
        {isAccountant && (
          <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">
              Lập phiếu ở chi tiết hóa đơn có trạng thái Trả thừa (lọc trạng thái Trả thừa ở trang Hóa đơn).
            </p>
            <Button asChild type="button" variant="outline" size="sm" className="shrink-0">
              <Link href="/invoices">
                <ReceiptText className="size-4" />
                Mở danh sách hóa đơn
              </Link>
            </Button>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={(value) => changeTab(value as RefundsTab)} className="space-y-4">
        <TabsList>
          <TabsTrigger value="refunds" className="gap-1.5">
            <Undo2 className="size-4" />
            Phiếu hoàn
          </TabsTrigger>
          <TabsTrigger value="cancellations" className="gap-1.5">
            <FileX2 className="size-4" />
            Yêu cầu hủy
            {pendingCount > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {pendingCount}
                <span className="sr-only"> đang chờ duyệt</span>
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="refunds" className="space-y-5">
          <div className="rounded-2xl border bg-card p-4 shadow-xs">
            <div className="grid gap-3 sm:grid-cols-2 sm:items-start lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="refund-method">Cách hoàn</Label>
                <Select value={method} onValueChange={changeFilter(setMethod)}>
                  <SelectTrigger id="refund-method" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Tất cả cách hoàn</SelectItem>
                    {METHODS.map((value) => <SelectItem key={value} value={value}>{REFUND_METHOD_LABELS[value]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="refund-status">Trạng thái</Label>
                <Select value={status} onValueChange={changeFilter(setStatus)}>
                  <SelectTrigger id="refund-status" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Tất cả trạng thái</SelectItem>
                    {STATUSES.map((value) => <SelectItem key={value} value={value}>{REFUND_STATUS_LABELS[value]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="refund-room">Phòng</Label>
                <Select value={roomId} onValueChange={changeFilter(setRoomId)}>
                  <SelectTrigger id="refund-room" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Tất cả phòng</SelectItem>
                    {(roomsQuery.data?.data ?? []).map((room) => <SelectItem key={room.id} value={room.id}>{room.code}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="refund-from">Từ ngày</Label>
                <DateInput key={`from-${resetCount}`} id="refund-from" value={fromDate} onValueChange={changeFilter(setFromDate)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="refund-to">Đến ngày</Label>
                <DateInput
                  key={`to-${resetCount}`}
                  id="refund-to"
                  value={toDate}
                  onValueChange={changeFilter(setToDate)}
                  aria-invalid={Boolean(rangeError)}
                  aria-describedby={rangeError ? "refund-to-error" : undefined}
                />
                {rangeError && <p id="refund-to-error" className="text-xs font-medium text-destructive">{rangeError}</p>}
              </div>
              <div className="space-y-1.5">
                <span aria-hidden="true" className="hidden text-sm leading-none sm:block">&nbsp;</span>
                <Button type="button" variant="outline" className="w-full gap-2" onClick={resetFilters} disabled={!filtered}>
                  <RotateCcw className="size-4" />Đặt lại
                </Button>
              </div>
            </div>
          </div>

          {query.isError && (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{errorMessage(query.error, "Không tải được danh sách phiếu hoàn tiền")}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>Thử lại</Button>
              </AlertDescription>
            </Alert>
          )}

          <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Số phiếu</TableHead>
                    <TableHead>Ngày hoàn</TableHead>
                    <TableHead>Phòng, hóa đơn</TableHead>
                    <TableHead>Cách hoàn</TableHead>
                    <TableHead>Người lập</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rangeError ? (
                    <TableRow>
                      <TableCell colSpan={COLUMN_COUNT} className="h-24 text-center text-sm text-muted-foreground">
                        Sửa khoảng ngày ở bộ lọc để xem danh sách.
                      </TableCell>
                    </TableRow>
                  ) : query.isPending ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <TableRow key={idx}><TableCell colSpan={COLUMN_COUNT}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                    ))
                  ) : query.isError ? (
                    <TableRow>
                      <TableCell colSpan={COLUMN_COUNT} className="h-24 text-center text-sm text-muted-foreground">
                        Chưa tải được danh sách phiếu. Bấm Thử lại ở thông báo phía trên.
                      </TableCell>
                    </TableRow>
                  ) : refunds.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={COLUMN_COUNT} className="h-40 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                          <Undo2 className="size-8 text-muted-foreground/60" aria-hidden="true" />
                          <p className="text-sm font-medium">{filtered ? "Không có phiếu phù hợp bộ lọc" : "Chưa có phiếu hoàn tiền nào"}</p>
                          <p className="text-xs text-muted-foreground">
                            Phiếu hoàn tiền được lập khi hóa đơn có tiền trả thừa sau phiếu điều chỉnh giảm đã duyệt.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    refunds.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-nowrap">
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto px-0 font-semibold tabular-nums"
                            aria-label={`Xem phiếu ${item.refundNumber}`}
                            onClick={() => openRefund(item)}
                          >
                            {item.refundNumber}
                          </Button>
                          {item.status && item.status !== "VALID" && (
                            <div className="mt-0.5"><RefundStatusBadge status={item.status} /></div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatVnDate(item.refundedOn)}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="font-semibold">{item.roomCode}</div>
                          <Link href={`/invoices/${item.invoiceId}`} className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
                            {item.invoiceCode}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-52 whitespace-normal text-sm">
                          <div>{REFUND_METHOD_LABELS[item.method] ?? item.method}</div>
                          {item.targetInvoice ? (
                            <div className="text-xs text-muted-foreground">
                              Trừ vào hóa đơn{" "}
                              <Link
                                href={`/invoices/${item.targetInvoice.id}`}
                                className="font-medium whitespace-nowrap text-foreground underline underline-offset-4"
                              >
                                {item.targetInvoice.code ?? "còn nợ khác"}
                              </Link>
                            </div>
                          ) : item.recipientName ? (
                            <div className="text-xs text-muted-foreground wrap-anywhere">Người nhận: {item.recipientName}</div>
                          ) : null}
                          {item.referenceCode && <div className="text-xs text-muted-foreground wrap-anywhere">Mã GD: {item.referenceCode}</div>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          <div>{item.recordedBy?.fullName}</div>
                          <div className="text-muted-foreground tabular-nums">{formatVnDateTime(item.recordedAt)}</div>
                        </TableCell>
                        <TableCell
                          className={cn(
                            "whitespace-nowrap text-right font-semibold tabular-nums",
                            item.status === "CANCELLED" && "text-muted-foreground line-through",
                          )}
                        >
                          {formatVnd(item.amount)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {!rangeError && meta && meta.totalItems > 0 && (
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
        </TabsContent>

        <TabsContent value="cancellations">
          <RefundCancellationRequestsPanel user={user} onOpenRefund={openRefundById} />
        </TabsContent>
      </Tabs>

      <RefundDetailDialog refund={viewing} refundId={viewingId} open={viewOpen} onOpenChange={setViewOpen} />
    </div>
  )
}

export function RefundsPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(u) => hasAnyRole(u.roles, ["ACCOUNTANT", "MANAGER", "OWNER"])}>
      {(user) => <RefundsBody user={user} />}
    </AuthGate>
  )
}
