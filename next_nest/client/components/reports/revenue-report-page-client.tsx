"use client"

import { BarChart3, Banknote, CalendarRange, CircleDollarSign, RefreshCw, RotateCcw, Wallet } from "lucide-react"
import { useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRevenueReport } from "@/hooks/use-revenue-report"
import { errorMessage } from "@/lib/api"
import { formatVnd, todayIsoDate } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import type { RevenueReportQuery, RevenueReportRow } from "@/lib/types/revenue-report"

const BREADCRUMBS = [{ label: "Báo cáo & Thống kê" }, { label: "Doanh thu theo tháng" }]
const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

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

function validateRange(fromMonth: string, toMonth: string): string | null {
  if (!PERIOD_REGEX.test(fromMonth) || !PERIOD_REGEX.test(toMonth)) {
    return "Tháng phải có dạng YYYY-MM"
  }
  if (toMonth < fromMonth) {
    return "Khoảng tháng từ 1 đến 12 tháng, đến tháng không trước từ tháng"
  }
  const count = monthCountBetween(fromMonth, toMonth)
  if (count < 1 || count > 12) {
    return "Khoảng tháng tối đa 12 tháng"
  }
  return null
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-")
  return m && y ? `${m}/${y}` : ym
}

function formatCompactMoney(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}K`
  return String(value)
}

export function RevenueReportPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["OWNER"])}>
      {() => <RevenueReportContent />}
    </AuthGate>
  )
}

function RevenueReportContent() {
  const defaultToMonth = useMemo(() => todayIsoDate().slice(0, 7), [])
  const defaultFromMonth = useMemo(() => shiftMonth(defaultToMonth, -5), [defaultToMonth])

  const [draftRange, setDraftRange] = useState<RevenueReportQuery>({
    fromMonth: defaultFromMonth,
    toMonth: defaultToMonth,
  })
  const [appliedRange, setAppliedRange] = useState<RevenueReportQuery>({
    fromMonth: defaultFromMonth,
    toMonth: defaultToMonth,
  })
  const [validationError, setValidationError] = useState<string | null>(null)

  const { data = [], isPending, isFetching, error, refetch } = useRevenueReport(appliedRange)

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
        label: formatMonthLabel(row.month),
      })),
    [data],
  )

  function handleApply(e: React.FormEvent) {
    e.preventDefault()
    const err = validateRange(draftRange.fromMonth.trim(), draftRange.toMonth.trim())
    if (err) {
      setValidationError(err)
      return
    }
    setValidationError(null)
    setAppliedRange({
      fromMonth: draftRange.fromMonth.trim(),
      toMonth: draftRange.toMonth.trim(),
    })
  }

  function handleReset() {
    const next = { fromMonth: defaultFromMonth, toMonth: defaultToMonth }
    setDraftRange(next)
    setAppliedRange(next)
    setValidationError(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Báo cáo doanh thu theo tháng</h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi tiền thực thu theo ngày nộp (gồm cấn trừ cọc, trừ hoàn tiền, không tính giao dịch đã hủy và chuyển khoản bù trừ).
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "mr-2 size-4 animate-spin" : "mr-2 size-4"} />
          Làm mới
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarRange className="size-4" />
            Khoảng thời gian thống kê (tối đa 12 tháng)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleApply} className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="fromMonth">Từ tháng</Label>
              <Input
                id="fromMonth"
                type="month"
                value={draftRange.fromMonth}
                onChange={(e) => setDraftRange((prev) => ({ ...prev, fromMonth: e.target.value }))}
              />
            </div>
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="toMonth">Đến tháng</Label>
              <Input
                id="toMonth"
                type="month"
                value={draftRange.toMonth}
                onChange={(e) => setDraftRange((prev) => ({ ...prev, toMonth: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit">Xem báo cáo</Button>
              <Button type="button" variant="outline" onClick={handleReset}>
                <RotateCcw className="mr-2 size-4" />
                Mặc định (6 tháng)
              </Button>
            </div>
          </form>

          {validationError ? (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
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
            Kỳ {formatMonthLabel(appliedRange.fromMonth)} đến {formatMonthLabel(appliedRange.toMonth)}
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
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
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
                    tickFormatter={formatCompactMoney}
                    tick={{ fill: "var(--muted-foreground)" }}
                  />
                  {/* Chữ dùng màu chữ của giao diện; màu chỉ để nhận diện loại cột */}
                  <Tooltip
                    formatter={(value) => formatVnd(Number(value ?? 0))}
                    labelFormatter={(label) => `Tháng ${String(label)}`}
                    itemStyle={{ color: "var(--foreground)" }}
                  />
                  <Legend formatter={(value) => <span className="text-foreground">{value}</span>} />
                  <Bar dataKey="totalCollected" name="Tổng thực thu" fill="var(--chart-collected)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="refundedAmount" name="Hoàn tiền" fill="var(--chart-refund)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="netCollected" name="Doanh thu thuần" fill="var(--chart-net)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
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
              <Table>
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
                      <TableCell className="font-medium">{formatMonthLabel(row.month)}</TableCell>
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
          <div className={negative ? "text-2xl font-bold text-destructive" : "text-2xl font-bold"}>{value}</div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}
