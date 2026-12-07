"use client"

import { BarChart3, Banknote, CalendarRange, CircleDollarSign, Download, RefreshCw, RotateCcw, Wallet } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useExportRevenueReport, useRevenueReport } from "@/hooks/use-revenue-report"
import { errorMessage } from "@/lib/api"
import { formatVnd, todayIsoDate } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import { formatPeriod } from "@/lib/types/contracts"
import type { RevenueReportQuery, RevenueReportRow } from "@/lib/types/revenue-report"

const BREADCRUMBS = [{ label: "Báo cáo & Thống kê" }, { label: "Doanh thu theo tháng" }]
const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/
const RANGE_ERROR_ID = "revenue-range-error"

/** Trục tiền của biểu đồ: 20 Tr, 5,5 Tr, 800 N. */
const compactMoney = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 })

/** Các cột của biểu đồ, theo thứ tự hiển thị; màu lấy từ token trong globals.css. */
const SERIES = [
  { key: "totalCollected", name: "Tổng thực thu", fill: "var(--chart-collected)", swatch: "bg-[var(--chart-collected)]" },
  { key: "refundedAmount", name: "Hoàn tiền", fill: "var(--chart-refund)", swatch: "bg-[var(--chart-refund)]" },
  { key: "netCollected", name: "Doanh thu thuần", fill: "var(--chart-net)", swatch: "bg-[var(--chart-net)]" },
] as const

type RangeField = "fromMonth" | "toMonth"
type RangeError = { field: RangeField; message: string }

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

function monthCountBetween(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split("-").map(Number)
  const [ty, tm] = toMonth.split("-").map(Number)
  return (ty - fy) * 12 + (tm - fm) + 1
}

/** Lỗi gắn với ô cần sửa để đưa con trỏ về đúng ô đó. */
function validateRange(fromMonth: string, toMonth: string): RangeError | null {
  if (!PERIOD_REGEX.test(fromMonth)) {
    return { field: "fromMonth", message: "Chọn tháng bắt đầu của khoảng thống kê" }
  }
  if (!PERIOD_REGEX.test(toMonth)) {
    return { field: "toMonth", message: "Chọn tháng kết thúc của khoảng thống kê" }
  }
  if (toMonth < fromMonth) {
    return { field: "toMonth", message: "Đến tháng không được trước từ tháng, hãy chọn lại" }
  }
  if (monthCountBetween(fromMonth, toMonth) > 12) {
    return { field: "toMonth", message: "Khoảng thống kê tối đa 12 tháng, hãy chọn khoảng ngắn hơn" }
  }
  return null
}

export function RevenueReportPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["OWNER"])}>
      {() => (
        // Khoảng tháng đọc từ URL (useSearchParams) nên cần Suspense
        <Suspense fallback={null}>
          <RevenueReportContent />
        </Suspense>
      )}
    </AuthGate>
  )
}

function RevenueReportContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const defaultRange = useMemo<RevenueReportQuery>(() => {
    const toMonth = todayIsoDate().slice(0, 7)
    return { fromMonth: shiftMonth(toMonth, -5), toMonth }
  }, [])
  // Khoảng tháng nằm trên URL (?from=YYYY-MM&to=YYYY-MM) để tải lại, chia sẻ đường dẫn vẫn giữ;
  // thiếu hoặc sai thì dùng 6 tháng gần nhất
  const appliedRange = useMemo<RevenueReportQuery>(() => {
    const fromMonth = searchParams.get("from") ?? ""
    const toMonth = searchParams.get("to") ?? ""
    return validateRange(fromMonth, toMonth) ? defaultRange : { fromMonth, toMonth }
  }, [searchParams, defaultRange])

  const [rangeError, setRangeError] = useState<RangeError | null>(null)
  // Đổi key để ô nhập lấy lại giá trị đang áp dụng (ô nhập không điều khiển)
  const [formVersion, setFormVersion] = useState(0)

  const { data = [], isPending, isFetching, error, refetch } = useRevenueReport(appliedRange)
  const exportMutation = useExportRevenueReport()

  // Xuất đúng khoảng tháng đang xem (đã áp dụng), không phải giá trị đang gõ dở trong ô nhập
  function handleExport() {
    exportMutation.mutate(appliedRange, {
      onError: () => toast.error("Không xuất được file Excel, vui lòng thử lại"),
    })
  }

  const totals = useMemo(() => {
    return data.reduce(
      (acc, row) => ({
        totalCollected: acc.totalCollected + row.totalCollected,
        paymentCount: acc.paymentCount + row.paymentCount,
        cashAmount: acc.cashAmount + row.cashAmount,
        bankTransferAmount: acc.bankTransferAmount + row.bankTransferAmount,
        depositAmount: acc.depositAmount + row.depositAmount,
        cancelledAmount: acc.cancelledAmount + row.cancelledAmount,
        refundedAmount: acc.refundedAmount + row.refundedAmount,
        netCollected: acc.netCollected + row.netCollected,
      }),
      {
        totalCollected: 0,
        paymentCount: 0,
        cashAmount: 0,
        bankTransferAmount: 0,
        depositAmount: 0,
        cancelledAmount: 0,
        refundedAmount: 0,
        netCollected: 0,
      },
    )
  }, [data])

  const chartData = useMemo(
    () =>
      data.map((row) => ({
        ...row,
        label: formatPeriod(row.month),
      })),
    [data],
  )

  function handleApply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const values = new FormData(form)
    const fromMonth = String(values.get("fromMonth") ?? "").trim()
    const toMonth = String(values.get("toMonth") ?? "").trim()
    const err = validateRange(fromMonth, toMonth)
    if (err) {
      setRangeError(err)
      const field = form.elements.namedItem(err.field)
      if (field instanceof HTMLInputElement) field.focus()
      return
    }
    setRangeError(null)
    router.replace(`${pathname}?${new URLSearchParams({ from: fromMonth, to: toMonth })}`, { scroll: false })
  }

  function handleReset() {
    setRangeError(null)
    setFormVersion((v) => v + 1)
    router.replace(pathname, { scroll: false })
  }

  const fieldProps = (field: RangeField) => ({
    "aria-invalid": rangeError?.field === field || undefined,
    "aria-describedby": rangeError?.field === field ? RANGE_ERROR_ID : undefined,
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">Báo cáo doanh thu theo tháng</h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi tiền thực thu theo ngày nộp (gồm cấn trừ cọc, trừ hoàn tiền, không tính giao dịch đã hủy và chuyển khoản bù trừ).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? "mr-2 size-4 animate-spin" : "mr-2 size-4"} />
            Làm mới
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={exportMutation.isPending || data.length === 0}>
            <Download className="mr-2 size-4" />
            {exportMutation.isPending ? "Đang xuất…" : "Xuất Excel"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarRange className="size-4" />
            Khoảng thời gian thống kê (tối đa 12 tháng)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            key={`${appliedRange.fromMonth}_${appliedRange.toMonth}_${formVersion}`}
            onSubmit={handleApply}
            noValidate
            className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end"
          >
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="fromMonth">Từ tháng</Label>
              <Input
                id="fromMonth"
                name="fromMonth"
                type="month"
                autoComplete="off"
                defaultValue={appliedRange.fromMonth}
                {...fieldProps("fromMonth")}
              />
            </div>
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="toMonth">Đến tháng</Label>
              <Input
                id="toMonth"
                name="toMonth"
                type="month"
                autoComplete="off"
                defaultValue={appliedRange.toMonth}
                {...fieldProps("toMonth")}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Xem báo cáo</Button>
              <Button type="button" variant="outline" onClick={handleReset}>
                <RotateCcw className="mr-2 size-4" />
                Mặc định (6 tháng)
              </Button>
            </div>
          </form>

          {rangeError ? (
            <p id={RANGE_ERROR_ID} role="alert" className="mt-2 text-sm text-destructive">
              {rangeError.message}
            </p>
          ) : null}

          {error ? (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{errorMessage(error, "Không tải được báo cáo doanh thu")}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Doanh thu thuần"
          value={formatVnd(totals.netCollected)}
          description="Thực thu trừ hoàn tiền"
          icon={<CircleDollarSign className="size-4 text-primary" />}
          loading={isPending}
          negative={totals.netCollected < 0}
        />
        <SummaryCard
          title="Tổng thực thu"
          value={formatVnd(totals.totalCollected)}
          description={`${totals.paymentCount} lượt thanh toán hợp lệ`}
          icon={<Wallet className="size-4 text-muted-foreground" />}
          loading={isPending}
        />
        <SummaryCard
          title="Tiền hoàn trả"
          value={formatVnd(totals.refundedAmount)}
          description="Tiền mặt & chuyển khoản hoàn lại"
          icon={<Banknote className="size-4 text-muted-foreground" />}
          loading={isPending}
        />
        <SummaryCard
          title="Đã hủy (đối chiếu)"
          value={formatVnd(totals.cancelledAmount)}
          description="Không cộng vào doanh thu"
          icon={<BarChart3 className="size-4 text-muted-foreground" />}
          loading={isPending}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Biểu đồ doanh thu theo tháng</CardTitle>
          <CardDescription>
            Kỳ {formatPeriod(appliedRange.fromMonth)} đến {formatPeriod(appliedRange.toMonth)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <Skeleton className="h-72 w-full" />
          ) : chartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
              Không có dữ liệu trong khoảng tháng đã chọn.
            </div>
          ) : (
            <>
              {/* Chú thích đặt ngoài biểu đồ, tự xuống dòng trên màn hình hẹp, không đè lên trục */}
              <ul aria-label="Chú thích biểu đồ" className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {SERIES.map((series) => (
                  <li key={series.key} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className={`size-3 shrink-0 rounded-sm ${series.swatch}`} />
                    {series.name}
                  </li>
                ))}
              </ul>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 288 }}>
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--muted-foreground)" }}
                    />
                    <YAxis
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value: number) => compactMoney.format(value)}
                      tick={{ fill: "var(--muted-foreground)" }}
                    />
                    {/* Chữ dùng màu chữ của giao diện; màu chỉ để nhận diện loại cột */}
                    <Tooltip
                      formatter={(value) => formatVnd(Number(value ?? 0))}
                      labelFormatter={(label) => `Tháng ${String(label)}`}
                      itemStyle={{ color: "var(--foreground)" }}
                    />
                    {SERIES.map((series) => (
                      <Bar key={series.key} dataKey={series.key} name={series.name} fill={series.fill} radius={[4, 4, 0, 0]} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chi tiết doanh thu từng tháng</CardTitle>
          <CardDescription>
            Cột &ldquo;Đã hủy (đối chiếu)&rdquo; chỉ để theo dõi các giao dịch bị hủy theo quy trình duyệt, không tính vào thực thu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="tabular-nums">
                <TableHeader>
                  <TableRow>
                    <TableHead>Tháng</TableHead>
                    <TableHead className="text-right">Số lần nộp</TableHead>
                    <TableHead className="text-right">Tiền mặt</TableHead>
                    <TableHead className="text-right">Chuyển khoản</TableHead>
                    <TableHead className="text-right">Cấn trừ cọc</TableHead>
                    <TableHead className="text-right">Tổng thực thu</TableHead>
                    <TableHead className="text-right">Hoàn tiền</TableHead>
                    <TableHead className="text-right">Doanh thu thuần</TableHead>
                    <TableHead className="text-right">Đã hủy (đối chiếu)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((row: RevenueReportRow) => (
                    <TableRow key={row.month}>
                      <TableCell className="font-medium">{formatPeriod(row.month)}</TableCell>
                      <TableCell className="text-right">{row.paymentCount}</TableCell>
                      <TableCell className="text-right">{formatVnd(row.cashAmount)}</TableCell>
                      <TableCell className="text-right">{formatVnd(row.bankTransferAmount)}</TableCell>
                      <TableCell className="text-right">{formatVnd(row.depositAmount)}</TableCell>
                      <TableCell className="text-right font-medium">{formatVnd(row.totalCollected)}</TableCell>
                      <TableCell className="text-right">{formatVnd(row.refundedAmount)}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {row.netCollected < 0 ? (
                          <Badge variant="destructive">{formatVnd(row.netCollected)}</Badge>
                        ) : (
                          formatVnd(row.netCollected)
                        )}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">{formatVnd(row.cancelledAmount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                {data.length > 0 ? (
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-semibold">Tổng cộng</TableCell>
                      <TableCell className="text-right font-semibold">{totals.paymentCount}</TableCell>
                      <TableCell className="text-right font-semibold">{formatVnd(totals.cashAmount)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatVnd(totals.bankTransferAmount)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatVnd(totals.depositAmount)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatVnd(totals.totalCollected)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatVnd(totals.refundedAmount)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatVnd(totals.netCollected)}</TableCell>
                      <TableCell className="text-right font-semibold text-muted-foreground">
                        {formatVnd(totals.cancelledAmount)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                ) : null}
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function SummaryCard({
  title,
  value,
  description,
  icon,
  loading,
  negative = false,
}: {
  title: string
  value: string
  description: string
  icon: React.ReactNode
  loading: boolean
  negative?: boolean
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
          <div className={negative ? "text-2xl font-bold tabular-nums text-destructive" : "text-2xl font-bold tabular-nums"}>
            {value}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}
