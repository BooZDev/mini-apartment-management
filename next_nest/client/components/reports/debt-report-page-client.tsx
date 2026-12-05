"use client"

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  HandCoins,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { ContractStatusBadge } from "@/components/contracts/contract-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useDebtReport, useExportDebtReport } from "@/hooks/use-debt-report"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import type { DebtRow, DebtSortField } from "@/lib/types/debt-report"
import { STATUS_TONE } from "@/lib/status-tone"
import { cn } from "@/lib/utils"

const BREADCRUMBS = [{ label: "Báo cáo & Thống kê" }, { label: "Công nợ theo phòng" }]
const DEFAULT_PAGE_SIZE = 20
const PAGE_SIZES = [10, 20, 50, 100]

/** US-22 (RPT-01): chỉ Kế toán và Chủ nhà xem được công nợ toàn tòa. */
export function DebtReportPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["ACCOUNTANT", "OWNER"])}>
      {() => <DebtReportContent />}
    </AuthGate>
  )
}

function DebtReportContent() {
  const [searchInput, setSearchInput] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [overdueOnly, setOverdueOnly] = useState(false)
  // Mặc định giống API: nợ nhiều nhất lên đầu
  const [sortField, setSortField] = useState<DebtSortField>("totalBalance")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const sort = sortDir === "desc" ? `-${sortField}` : sortField
  const query = { q: debouncedQuery || undefined, overdueOnly: overdueOnly || undefined, page, pageSize, sort }

  const { data, isPending, isFetching, error, refetch } = useDebtReport(query)
  // Lỗi khi chưa có dữ liệu cũ: không hiện số 0 hay "Không có công nợ" như thể đã tải xong
  const loadFailed = Boolean(error) && !data
  const exportMutation = useExportDebtReport()

  const rows = data?.data ?? []
  const meta = data?.meta
  const totals = meta?.totals
  const totalItems = meta?.totalItems ?? rows.length
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const endIndex = Math.min(page * pageSize, totalItems)
  const hasActiveFilters = searchInput.trim() !== "" || overdueOnly

  function resetFilters() {
    setSearchInput("")
    setDebouncedQuery("")
    setOverdueOnly(false)
    setPage(1)
  }

  function toggleSort(field: DebtSortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField(field)
      // Số tiền: nợ nhiều lên đầu; mã phòng, hạn sớm nhất: tăng dần
      setSortDir(field === "totalBalance" || field === "overdueBalance" ? "desc" : "asc")
    }
    setPage(1)
  }

  function sortIcon(field: DebtSortField) {
    if (sortField !== field) return <ArrowUpDown className="size-3.5 text-muted-foreground" />
    return sortDir === "asc" ? <ArrowUp className="size-3.5 text-primary" /> : <ArrowDown className="size-3.5 text-primary" />
  }

  function sortableHead(field: DebtSortField, label: string, alignRight = false) {
    return (
      <button
        type="button"
        onClick={() => toggleSort(field)}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", alignRight && "ml-auto")}
      >
        {label}
        {sortIcon(field)}
      </button>
    )
  }

  function handleExport() {
    exportMutation.mutate(
      { q: debouncedQuery || undefined, overdueOnly: overdueOnly || undefined, sort },
      {
        onSuccess: ({ blob, filename }) => {
          const url = URL.createObjectURL(blob)
          const link = document.createElement("a")
          link.href = url
          link.download = filename
          document.body.appendChild(link)
          link.click()
          link.remove()
          URL.revokeObjectURL(url)
        },
        onError: () => toast.error("Không xuất được file Excel, vui lòng thử lại"),
      },
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">Công nợ theo phòng</h1>
          <p className="text-sm text-muted-foreground">
            Tính theo hợp đồng của người đứng tên, gồm cả hợp đồng đã kết thúc. Hóa đơn quá hạn khi qua ngày hạn mà chưa trả đủ.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? "mr-2 size-4 animate-spin" : "mr-2 size-4"} />
            Làm mới
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={exportMutation.isPending || totalItems === 0}>
            <Download className="mr-2 size-4" />
            {exportMutation.isPending ? "Đang xuất…" : "Xuất Excel"}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Hợp đồng còn nợ"
          value={loadFailed ? EMPTY : String(totals?.rowCount ?? 0)}
          description="Theo bộ lọc hiện tại"
          icon={<FileText className="size-4 text-muted-foreground" />}
          loading={isPending}
        />
        <SummaryCard
          title="Tổng còn nợ"
          value={loadFailed ? EMPTY : formatVnd(totals?.totalBalance ?? 0)}
          description="Tiền còn phải thu"
          icon={<HandCoins className="size-4 text-primary" />}
          loading={isPending}
        />
        <SummaryCard
          title="Nợ quá hạn"
          value={loadFailed ? EMPTY : formatVnd(totals?.overdueBalance ?? 0)}
          description="Trong đó đã quá hạn thanh toán"
          icon={<AlertTriangle className="size-4 text-status-danger" />}
          loading={isPending}
          danger={(totals?.overdueBalance ?? 0) > 0}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Bộ lọc</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="grid flex-1 gap-1.5">
              <Label htmlFor="debt-search" className="text-xs font-semibold">
                Tìm theo mã phòng hoặc người đứng tên
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="debt-search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Ví dụ: P105, Binh…"
                  className="h-10 pl-9"
                  maxLength={100}
                />
              </div>
            </div>
            <div className="flex h-10 items-center gap-2">
              <Switch
                id="debt-overdue-only"
                checked={overdueOnly}
                onCheckedChange={(checked) => {
                  setOverdueOnly(checked)
                  setPage(1)
                }}
              />
              <Label htmlFor="debt-overdue-only" className="text-sm">
                Chỉ hiện phòng có hóa đơn quá hạn
              </Label>
            </div>
            {hasActiveFilters ? (
              <Button type="button" variant="outline" onClick={resetFilters}>
                <RotateCcw className="mr-2 size-4" />
                Xóa lọc
              </Button>
            ) : null}
          </div>
          {error ? (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{errorMessage(error, "Không tải được công nợ")}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
                  Thử lại
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table className="tabular-nums">
              <TableHeader>
                <TableRow>
                  <TableHead className="h-11 px-5 text-xs font-semibold">{sortableHead("roomCode", "Phòng")}</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Người đứng tên</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Hợp đồng</TableHead>
                  <TableHead className="h-11 px-4 text-right text-xs font-semibold">Số hóa đơn nợ</TableHead>
                  <TableHead className="h-11 px-4 text-right text-xs font-semibold">{sortableHead("totalBalance", "Tổng còn nợ", true)}</TableHead>
                  <TableHead className="h-11 px-4 text-right text-xs font-semibold">{sortableHead("overdueBalance", "Nợ quá hạn", true)}</TableHead>
                  <TableHead className="h-11 px-5 text-xs font-semibold">{sortableHead("oldestDueDate", "Hạn sớm nhất")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPending ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7} className="px-5">
                        <Skeleton className="h-6 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : loadFailed ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                      Chưa tải được công nợ. Bấm Thử lại ở thông báo phía trên.
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-40 text-center text-sm text-muted-foreground">
                      {hasActiveFilters ? "Không tìm thấy công nợ phù hợp với bộ lọc" : "Không có công nợ"}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => <DebtTableRow key={row.contractId} row={row} />)
                )}
              </TableBody>
            </Table>
          </div>

          {!isPending && totalItems > 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground sm:flex-row">
              <div className="flex items-center gap-3">
                <span>
                  Hiển thị{" "}
                  <strong>
                    {startIndex}-{endIndex}
                  </strong>{" "}
                  trong tổng số <strong>{totalItems}</strong> hợp đồng
                </span>
                <div className="flex items-center gap-1.5">
                  <span>Mỗi trang:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(val) => {
                      setPageSize(Number(val))
                      setPage(1)
                    }}
                  >
                    <SelectTrigger size="sm" className="h-7 w-16 bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {PAGE_SIZES.map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span>
                  Trang <strong>{page}</strong> / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  aria-label="Trang sau"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

function DebtTableRow({ row }: { row: DebtRow }) {
  return (
    <TableRow>
      <TableCell className="px-5 font-medium">{row.roomCode}</TableCell>
      <TableCell className="px-4">{row.primaryTenantName}</TableCell>
      <TableCell className="px-4">
        <div className="flex flex-wrap items-center gap-2">
          <ContractStatusBadge contract={{ status: row.contractStatus, cancelledBeforeStart: false }} />
          <Link href={`/contracts/${row.contractId}`} className="text-xs text-primary hover:underline">
            Xem hợp đồng
          </Link>
        </div>
      </TableCell>
      <TableCell className="px-4 text-right">{row.unpaidInvoiceCount}</TableCell>
      <TableCell className="px-4 text-right font-semibold">{formatVnd(row.totalBalance)}</TableCell>
      <TableCell className="px-4 text-right">
        {row.hasOverdue ? (
          <span className="inline-flex items-center justify-end gap-2">
            <Badge variant="outline" className={cn("h-5 rounded-md px-1.5 text-[11px] font-medium", STATUS_TONE.danger)}>
              Quá hạn
            </Badge>
            <span className="font-medium text-status-danger">{formatVnd(row.overdueBalance)}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">{formatVnd(0)}</span>
        )}
      </TableCell>
      <TableCell className="px-5">{formatVnDate(row.oldestDueDate)}</TableCell>
    </TableRow>
  )
}

function SummaryCard({
  title,
  value,
  description,
  icon,
  loading,
  danger = false,
}: {
  title: string
  value: string
  description: string
  icon: React.ReactNode
  loading: boolean
  danger?: boolean
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-7 w-32" />
        ) : (
          <div className={cn("text-2xl font-bold tabular-nums", danger && "text-status-danger")}>{value}</div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}
