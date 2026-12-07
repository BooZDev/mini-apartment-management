"use client"

import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Eye,
  ReceiptText,
  RotateCcw,
  Search,
} from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useBillingPeriods } from "@/hooks/use-billing"
import { useInvoices } from "@/hooks/use-invoices"
import { errorMessage } from "@/lib/api"
import { formatVnd, formatVnDate } from "@/lib/format"
import { canViewBilling } from "@/lib/types/auth"
import {
  formatBillingPeriod,
  INVOICE_STATUS_OPTIONS,
  INVOICE_TYPE_LABELS,
  type InvoiceStatus,
  type InvoiceType,
} from "@/lib/types/billing"
import { InvoiceStatusBadge, InvoiceTypeBadge } from "./invoice-status-badge"

const ALL_VALUE = "ALL"
const DEFAULT_PAGE_SIZE = 10
const BREADCRUMBS = [{ label: "Hóa đơn & Thu phí" }, { label: "Danh sách hóa đơn" }]

const SORT_OPTIONS = [
  { value: "-billingDate", label: "Ngày thu mới nhất" },
  { value: "billingDate", label: "Ngày thu cũ nhất" },
  { value: "dueDate", label: "Hạn thanh toán sớm nhất" },
  { value: "-dueDate", label: "Hạn thanh toán muộn nhất" },
  { value: "roomCode", label: "Mã phòng (A đến Z)" },
  { value: "-totalAmount", label: "Tổng tiền cao nhất" },
  { value: "-balance", label: "Còn nợ nhiều nhất" },
] as const

export function InvoicesPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => canViewBilling(user.roles)}>
      {() => <InvoicesContent />}
    </AuthGate>
  )
}

function InvoicesContent() {
  const searchParams = useSearchParams()
  const initialPeriodId = searchParams.get("periodId") ?? ALL_VALUE

  const [searchInput, setSearchInput] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [periodIdFilter, setPeriodIdFilter] = useState<string>(initialPeriodId)
  const [typeFilter, setTypeFilter] = useState<string>(ALL_VALUE)
  const [statusFilter, setStatusFilter] = useState<string>(ALL_VALUE)
  const [sort, setSort] = useState<string>("-billingDate")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const periodsQuery = useBillingPeriods({ page: 1, pageSize: 100 })
  const invoicesQuery = useInvoices({
    q: debouncedQuery || undefined,
    periodId: periodIdFilter === ALL_VALUE ? undefined : periodIdFilter,
    invoiceType: typeFilter === ALL_VALUE ? undefined : (typeFilter as InvoiceType),
    status: statusFilter === ALL_VALUE ? undefined : [statusFilter as InvoiceStatus],
    sort,
    page,
    pageSize,
  })

  const periods = periodsQuery.data?.data ?? []
  const invoices = invoicesQuery.data?.data ?? []
  const meta = invoicesQuery.data?.meta

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    periodIdFilter !== ALL_VALUE ||
    typeFilter !== ALL_VALUE ||
    statusFilter !== ALL_VALUE ||
    sort !== "-billingDate"

  const resetFilters = () => {
    setSearchInput("")
    setDebouncedQuery("")
    setPeriodIdFilter(ALL_VALUE)
    setTypeFilter(ALL_VALUE)
    setStatusFilter(ALL_VALUE)
    setSort("-billingDate")
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Danh sách hóa đơn</h1>
          <p className="text-sm text-muted-foreground">
            Tra cứu hóa đơn tháng và hóa đơn thanh lý đã phát hành, theo dõi số phải trả, đã trả và còn nợ.
          </p>
        </div>

        <Button type="button" variant="outline" asChild>
          <Link href="/billing-periods">
            <CalendarClock className="mr-1.5 size-4" />
            Kỳ thu &amp; Lập hóa đơn
          </Link>
        </Button>
      </div>

      {/* Bộ lọc */}
      <div className="grid gap-3 rounded-2xl border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Mã hóa đơn, mã phòng…"
            className="pl-8"
          />
        </div>

        <Select
          value={periodIdFilter}
          onValueChange={(value) => {
            setPeriodIdFilter(value)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Tất cả kỳ thu" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Tất cả kỳ thu</SelectItem>
            {periods.map((period) => (
              <SelectItem key={period.id} value={period.id}>
                Kỳ {formatBillingPeriod(period.period)} ({period.issuedInvoiceCount} HĐ)
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Tất cả trạng thái" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Tất cả trạng thái</SelectItem>
            {INVOICE_STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={typeFilter}
          onValueChange={(value) => {
            setTypeFilter(value)
            setPage(1)
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Tất cả loại hóa đơn" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Tất cả loại</SelectItem>
            <SelectItem value="MONTHLY">{INVOICE_TYPE_LABELS.MONTHLY}</SelectItem>
            <SelectItem value="SETTLEMENT">{INVOICE_TYPE_LABELS.SETTLEMENT}</SelectItem>
            <SelectItem value="RENT_CYCLE">{INVOICE_TYPE_LABELS.RENT_CYCLE}</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2">
          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-full">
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

      {invoicesQuery.isError && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(invoicesQuery.error, "Không tải được danh sách hóa đơn")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => invoicesQuery.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Bảng danh sách hóa đơn */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>Mã hóa đơn</TableHead>
              <TableHead>Phòng / Người đứng tên</TableHead>
              <TableHead>Ngày thu / Hạn TT</TableHead>
              <TableHead className="text-right">Phải trả</TableHead>
              <TableHead className="text-right">Còn nợ</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">
                <span className="sr-only 2xl:not-sr-only">Thao tác</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoicesQuery.isPending ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <TableRow key={idx}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : invoicesQuery.isError ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  Chưa tải được danh sách hóa đơn. Bấm Thử lại ở thông báo phía trên.
                </TableCell>
              </TableRow>
            ) : invoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-36 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                    <ReceiptText className="size-8 text-muted-foreground/60" />
                    <p className="text-sm font-medium">Không có hóa đơn nào</p>
                    <p className="text-xs text-muted-foreground">
                      {hasActiveFilters
                        ? "Không tìm thấy hóa đơn khớp với bộ lọc hiện tại."
                        : "Chưa có hóa đơn nào được phát hành."}
                    </p>
                    {hasActiveFilters && (
                      <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                        Xóa bộ lọc
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell>
                    <Link
                      href={`/invoices/${invoice.id}`}
                      className="font-semibold text-foreground hover:text-primary hover:underline tabular-nums"
                    >
                      {invoice.code}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <InvoiceTypeBadge type={invoice.invoiceType} />
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {invoice.period
                          ? `Kỳ ${formatBillingPeriod(invoice.period)}`
                          : invoice.coverageFrom && invoice.coverageTo
                            ? `${formatVnDate(invoice.coverageFrom)} đến ${formatVnDate(invoice.coverageTo)}`
                            : null}
                      </span>
                    </div>
                  </TableCell>
                  {/* Tên dài được xuống dòng để bảng vừa khung, không che cột Thao tác */}
                  <TableCell className="whitespace-normal">
                    <div className="font-medium">{invoice.roomCode}</div>
                    <div className="text-xs text-muted-foreground">{invoice.primaryTenantName}</div>
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    <div>Thu: {formatVnDate(invoice.billingDate)}</div>
                    <div className="text-muted-foreground">Hạn: {formatVnDate(invoice.dueDate)}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <div className="font-medium">{formatVnd(invoice.amountDue)}</div>
                    {invoice.paidAmount > 0 && (
                      <div className="text-xs text-muted-foreground">Đã trả: {formatVnd(invoice.paidAmount)}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    <span className={invoice.balance > 0 ? "text-foreground" : "text-status-success"}>
                      {formatVnd(invoice.balance)}
                    </span>
                    {invoice.refundDue > 0 && (
                      <div className="text-xs font-normal text-status-info">
                        Trả thừa {formatVnd(invoice.refundDue)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <InvoiceStatusBadge status={invoice.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {/* Dưới 1536px chỉ hiện biểu tượng để bảng vừa khung; tên nút vẫn đọc được bằng trình đọc màn hình */}
                    <Button type="button" variant="outline" size="sm" asChild>
                      <Link href={`/invoices/${invoice.id}`} title="Chi tiết">
                        <Eye className="size-3.5 2xl:mr-1.5" />
                        <span className="sr-only 2xl:not-sr-only">Chi tiết</span>
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {meta && meta.totalItems > 0 && (
          <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              Tổng <strong className="text-foreground">{meta.totalItems}</strong> hóa đơn · Trang{" "}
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
    </div>
  )
}
