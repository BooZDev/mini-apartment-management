"use client"

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileX2,
  Plus,
  RotateCcw,
  Wallet,
  X,
} from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { PaymentMethodBadge, PaymentStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCancellationRequests, usePayments } from "@/hooks/use-payments"
import { useRooms } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { canRecordPayments, canViewPayments, type User } from "@/lib/types/auth"
import type { PaymentMethod, PaymentStatus } from "@/lib/types/billing"
import { PAYMENT_METHOD_OPTIONS, PAYMENT_STATUS_OPTIONS } from "@/lib/types/payments"
import { cn } from "@/lib/utils"
import { CancellationRequestsPanel } from "./cancellation-requests-panel"
import { PaymentDetailDialog } from "./payment-detail-dialog"
import { RecordPaymentDialog } from "./record-payment-dialog"

const ALL_VALUE = "ALL"
const DEFAULT_PAGE_SIZE = 10
const DEFAULT_SORT = "-paidOn"
const BREADCRUMBS = [{ label: "Hóa đơn & Thu phí" }, { label: "Thanh toán" }]

const SORT_OPTIONS = [
  { value: "-paidOn", label: "Ngày nộp mới nhất" },
  { value: "paidOn", label: "Ngày nộp cũ nhất" },
  { value: "-recordedAt", label: "Ghi nhận mới nhất" },
  { value: "-amount", label: "Số tiền cao nhất" },
  { value: "amount", label: "Số tiền thấp nhất" },
] as const

type PaymentsTab = "payments" | "cancellations"

export function PaymentsPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => canViewPayments(user.roles)}>
      {(user) => <PaymentsContent user={user} />}
    </AuthGate>
  )
}

function PaymentsContent({ user }: { user: User }) {
  const canRecord = canRecordPayments(user.roles)
  const searchParams = useSearchParams()
  const initialInvoiceId = searchParams.get("invoiceId")?.trim() ?? ""
  const initialOpenRecord = canRecord && searchParams.get("record") === "1"
  // Tab nằm trên URL (?tab=cancellations) để tải lại trang hoặc gửi đường dẫn vẫn mở đúng tab
  const activeTab: PaymentsTab = searchParams.get("tab") === "cancellations" ? "cancellations" : "payments"
  const changeTab = (tab: PaymentsTab) => {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === "cancellations") params.set("tab", tab)
    else params.delete("tab")
    const query = params.toString()
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname)
  }
  // Số yêu cầu hủy đang chờ duyệt, hiện trên tab
  const pendingCount = useCancellationRequests({ status: "PENDING", page: 1, pageSize: 1 }).data?.meta.totalItems ?? 0

  const [invoiceIdFilter, setInvoiceIdFilter] = useState(initialInvoiceId)
  const [roomIdFilter, setRoomIdFilter] = useState<string>(ALL_VALUE)
  const [methodFilter, setMethodFilter] = useState<string>(ALL_VALUE)
  const [statusFilter, setStatusFilter] = useState<string>(ALL_VALUE)
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [sort, setSort] = useState<string>(DEFAULT_SORT)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [recordOpen, setRecordOpen] = useState(initialOpenRecord)
  const [detailPaymentId, setDetailPaymentId] = useState<string | null>(null)

  const invalidDateRange = Boolean(fromDate && toDate && toDate < fromDate)

  const roomsQuery = useRooms({ page: 1, pageSize: 100, sort: "code" })
  const paymentsQuery = usePayments(
    {
      invoiceId: invoiceIdFilter || undefined,
      roomId: roomIdFilter === ALL_VALUE ? undefined : roomIdFilter,
      method: methodFilter === ALL_VALUE ? undefined : (methodFilter as PaymentMethod),
      status: statusFilter === ALL_VALUE ? undefined : (statusFilter as PaymentStatus),
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      sort,
      page,
      pageSize,
    },
    !invalidDateRange,
  )

  const rooms = roomsQuery.data?.data ?? []
  const payments = paymentsQuery.data?.data ?? []
  const meta = paymentsQuery.data?.meta

  const hasActiveFilters =
    invoiceIdFilter !== "" ||
    roomIdFilter !== ALL_VALUE ||
    methodFilter !== ALL_VALUE ||
    statusFilter !== ALL_VALUE ||
    fromDate !== "" ||
    toDate !== "" ||
    sort !== DEFAULT_SORT

  const resetFilters = () => {
    setInvoiceIdFilter("")
    setRoomIdFilter(ALL_VALUE)
    setMethodFilter(ALL_VALUE)
    setStatusFilter(ALL_VALUE)
    setFromDate("")
    setToDate("")
    setSort(DEFAULT_SORT)
    setPage(1)
  }

  return (
    <div className="space-y-6">
      {/* Tiêu đề & nút thao tác */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Thanh toán</h1>
          <p className="text-sm text-muted-foreground">
            {canRecord
              ? "Ghi nhận thanh toán một phần hoặc toàn bộ cho hóa đơn và tra cứu lịch sử thu tiền."
              : "Tra cứu lịch sử thanh toán của các hóa đơn trong tòa nhà (chỉ Kế toán có quyền ghi nhận thanh toán)."}
          </p>
        </div>

        {canRecord && (
          <Button type="button" onClick={() => setRecordOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Ghi nhận thanh toán
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={(value) => changeTab(value as PaymentsTab)} className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments" className="gap-1.5">
            <Wallet className="size-4" />
            Phiếu thu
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

        <TabsContent value="payments" className="space-y-6">
          {/* Bộ lọc theo PAY-02 */}
          <div className="space-y-3 rounded-2xl border bg-card p-4 shadow-xs">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
              <div className="space-y-1">
                <Label htmlFor="filter-room" className="text-xs text-muted-foreground">
                  Phòng
                </Label>
                <Select
                  value={roomIdFilter}
                  onValueChange={(value) => {
                    setRoomIdFilter(value)
                    setPage(1)
                  }}
                >
                  <SelectTrigger id="filter-room" className="w-full">
                    <SelectValue placeholder="Tất cả phòng" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>Tất cả phòng</SelectItem>
                    {rooms.map((room) => (
                      <SelectItem key={room.id} value={room.id}>
                        {room.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="filter-method" className="text-xs text-muted-foreground">
                  Hình thức
                </Label>
                <Select
                  value={methodFilter}
                  onValueChange={(value) => {
                    setMethodFilter(value)
                    setPage(1)
                  }}
                >
                  <SelectTrigger id="filter-method" className="w-full">
                    <SelectValue placeholder="Tất cả hình thức" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>Tất cả hình thức</SelectItem>
                    {PAYMENT_METHOD_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="filter-status" className="text-xs text-muted-foreground">
                  Trạng thái
                </Label>
                <Select
                  value={statusFilter}
                  onValueChange={(value) => {
                    setStatusFilter(value)
                    setPage(1)
                  }}
                >
                  <SelectTrigger id="filter-status" className="w-full">
                    <SelectValue placeholder="Tất cả trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>Tất cả trạng thái</SelectItem>
                    {PAYMENT_STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="filter-from-date" className="text-xs text-muted-foreground">
                  Từ ngày nộp
                </Label>
                <Input
                  id="filter-from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value)
                    setPage(1)
                  }}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="filter-to-date" className="text-xs text-muted-foreground">
                  Đến ngày nộp
                </Label>
                <Input
                  id="filter-to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value)
                    setPage(1)
                  }}
                  aria-invalid={invalidDateRange}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="filter-sort" className="text-xs text-muted-foreground">
                  Sắp xếp
                </Label>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={sort}
                    onValueChange={(value) => {
                      setSort(value)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger id="filter-sort" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SORT_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {hasActiveFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={resetFilters}
                      title="Đặt lại bộ lọc"
                      aria-label="Đặt lại bộ lọc"
                    >
                      <RotateCcw className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {invoiceIdFilter && (
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="text-muted-foreground">Đang lọc theo hóa đơn:</span>
                <Badge variant="secondary" className="gap-1 font-mono text-xs">
                  {payments[0]?.invoiceCode ?? invoiceIdFilter}
                  <button
                    type="button"
                    onClick={() => {
                      setInvoiceIdFilter("")
                      setPage(1)
                    }}
                    aria-label="Bỏ lọc hóa đơn"
                    className="ml-0.5 rounded-full hover:text-destructive"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              </div>
            )}

            {invalidDateRange && (
              <p className="text-xs font-medium text-destructive">
                Đến ngày nộp không được trước từ ngày nộp.
              </p>
            )}
          </div>

          {paymentsQuery.isError && !invalidDateRange && (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{errorMessage(paymentsQuery.error, "Không tải được danh sách thanh toán")}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => paymentsQuery.refetch()}>
                  Thử lại
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {/* Bảng danh sách thanh toán (PAY-02) */}
          <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Số biên lai</TableHead>
                    <TableHead>Hóa đơn / Phòng</TableHead>
                    <TableHead>Hình thức</TableHead>
                    <TableHead>Người nộp</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Người ghi nhận</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only 2xl:not-sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentsQuery.isPending && !invalidDateRange ? (
                    Array.from({ length: 6 }).map((_, idx) => (
                      <TableRow key={idx}>
                        <TableCell colSpan={8}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : paymentsQuery.isError && !invalidDateRange ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">
                        Chưa tải được danh sách thanh toán. Bấm Thử lại ở thông báo phía trên.
                      </TableCell>
                    </TableRow>
                  ) : payments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-40 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                          <Wallet className="size-8 text-muted-foreground/60" />
                          <p className="text-sm font-medium">Chưa có giao dịch thanh toán nào</p>
                          <p className="text-xs text-muted-foreground">
                            {hasActiveFilters
                              ? "Không tìm thấy thanh toán nào khớp với bộ lọc hiện tại."
                              : canRecord
                                ? "Nhấn Ghi nhận thanh toán để bắt đầu thu tiền cho hóa đơn."
                                : "Chưa có khoản thanh toán nào được Kế toán ghi nhận."}
                          </p>
                          {hasActiveFilters ? (
                            <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                              Xóa bộ lọc
                            </Button>
                          ) : (
                            canRecord && (
                              <Button type="button" size="sm" onClick={() => setRecordOpen(true)}>
                                <Plus className="mr-1.5 size-4" />
                                Ghi nhận thanh toán
                              </Button>
                            )
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => setDetailPaymentId(payment.id)}
                            className="font-semibold text-foreground hover:text-primary hover:underline tabular-nums"
                          >
                            {payment.receiptNumber}
                          </button>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            Nộp ngày {formatVnDate(payment.paidOn)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium tabular-nums">{payment.invoiceCode}</div>
                          <div className="text-xs text-muted-foreground">Phòng {payment.roomCode}</div>
                        </TableCell>
                        <TableCell>
                          <PaymentMethodBadge method={payment.method} />
                          {payment.referenceCode && (
                            <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                              Mã GD: {payment.referenceCode}
                            </div>
                          )}
                        </TableCell>
                        {/* Tên dài được xuống dòng để bảng vừa khung, không che cột Thao tác */}
                        <TableCell className="whitespace-normal">
                          <div className="font-medium">{payment.payer.name}</div>
                          {!payment.payer.occupantId && (
                            <div className="text-[11px] text-muted-foreground">Người nộp khác</div>
                          )}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-semibold tabular-nums",
                            payment.status === "CANCELLED" && "text-muted-foreground line-through",
                          )}
                        >
                          {formatVnd(payment.amount)}
                        </TableCell>
                        <TableCell>
                          <PaymentStatusBadge status={payment.status} />
                        </TableCell>
                        <TableCell className="whitespace-normal text-xs">
                          <div className="font-medium text-foreground">
                            {payment.recordedBy?.fullName ?? EMPTY}
                          </div>
                          <div className="whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatVnDateTime(payment.recordedAt)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDetailPaymentId(payment.id)}
                            title="Chi tiết"
                          >
                            {/* Dưới 1536px chỉ hiện biểu tượng để bảng vừa khung; tên nút vẫn đọc được bằng trình đọc màn hình */}
                            <Eye className="size-3.5 2xl:mr-1.5" />
                            <span className="sr-only 2xl:not-sr-only">Chi tiết</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {meta && meta.totalItems > 0 && (
              <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <div>
                  Tổng <strong className="text-foreground">{meta.totalItems}</strong> giao dịch · Trang{" "}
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
                    <SelectTrigger className="h-8 w-[110px] text-xs">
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
        </TabsContent>

        {/* US-20 yêu cầu hủy phiếu thu (PAY-06 đến PAY-08): luôn gắn, chỉ ẩn khi không chọn, để giữ bộ lọc và số trang khi đổi tab */}
        <TabsContent value="cancellations" forceMount className="data-[state=inactive]:hidden">
          <CancellationRequestsPanel user={user} onOpenPayment={setDetailPaymentId} />
        </TabsContent>
      </Tabs>

      {/* Hộp thoại ghi nhận thanh toán (PAY-01, chỉ ACCOUNTANT) */}
      {canRecord && (
        <RecordPaymentDialog
          open={recordOpen}
          onOpenChange={setRecordOpen}
          defaultInvoiceId={invoiceIdFilter || undefined}
        />
      )}

      {/* Hộp thoại chi tiết thanh toán (PAY-03) */}
      <PaymentDetailDialog
        paymentId={detailPaymentId}
        onOpenChange={(open) => {
          if (!open) setDetailPaymentId(null)
        }}
      />
    </div>
  )
}
