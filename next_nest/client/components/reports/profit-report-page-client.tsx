"use client"

import { Banknote, CalendarRange, RefreshCw, RotateCcw, TrendingUp } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AuthGate } from "@/components/auth/auth-gate"
import { ForbiddenView } from "@/components/auth/forbidden-view"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useProfitReport } from "@/hooks/use-profit-report"
import { errorMessage, errorStatus, fieldErrors } from "@/lib/api"
import { formatVnd, todayIsoDate } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import { formatPeriod } from "@/lib/types/contracts"
import type { ProfitReportQuery, ProfitReportRow } from "@/lib/types/profit-report"

const BREADCRUMBS = [{ label: "Báo cáo & Thống kê" }, { label: "Thu, chi và lợi nhuận" }]
const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/
const RANGE_ERROR_ID = "profit-range-error"
const compactMoney = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 })

const SERIES = [
  { key: "revenue", name: "Thu", fill: "var(--chart-net)", swatch: "bg-[var(--chart-net)]" },
  { key: "expenses", name: "Chi", fill: "var(--chart-refund)", swatch: "bg-[var(--chart-refund)]" },
  { key: "profit", name: "Lợi nhuận", fill: "var(--chart-collected)", swatch: "bg-[var(--chart-collected)]" },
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

function validateRange(fromMonth: string, toMonth: string): RangeError | null {
  if (!PERIOD_REGEX.test(fromMonth)) return { field: "fromMonth", message: "Chọn tháng bắt đầu của khoảng thống kê" }
  if (!PERIOD_REGEX.test(toMonth)) return { field: "toMonth", message: "Chọn tháng kết thúc của khoảng thống kê" }
  if (toMonth < fromMonth) return { field: "toMonth", message: "Đến tháng không được trước từ tháng, hãy chọn lại" }
  if (monthCountBetween(fromMonth, toMonth) > 12) return { field: "toMonth", message: "Khoảng thống kê tối đa 12 tháng, hãy chọn khoảng ngắn hơn" }
  return null
}

export function ProfitReportPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["OWNER"])}>
      {() => (
        <Suspense fallback={null}>
          <ProfitReportContent />
        </Suspense>
      )}
    </AuthGate>
  )
}

function ProfitReportContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const defaultRange = useMemo<ProfitReportQuery>(() => {
    const toMonth = todayIsoDate().slice(0, 7)
    return { fromMonth: shiftMonth(toMonth, -5), toMonth }
  }, [])
  const appliedRange = useMemo<ProfitReportQuery>(() => {
    const fromMonth = searchParams.get("from") ?? ""
    const toMonth = searchParams.get("to") ?? ""
    return validateRange(fromMonth, toMonth) ? defaultRange : { fromMonth, toMonth }
  }, [searchParams, defaultRange])

  const [rangeError, setRangeError] = useState<RangeError | null>(null)
  const [formVersion, setFormVersion] = useState(0)
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const { data = [], isPending, isFetching, error, refetch } = useProfitReport(appliedRange)
  const serverFieldErrors = useMemo(() => Object.fromEntries(fieldErrors(error).map((item) => [item.field, item.message])), [error])

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, row) => ({ revenue: acc.revenue + row.revenue, expenses: acc.expenses + row.expenses, profit: acc.profit + row.profit }),
        { revenue: 0, expenses: 0, profit: 0 },
      ),
    [data],
  )

  const chartData = useMemo(() => data.map((row) => ({ ...row, label: formatPeriod(row.month) })), [data])
  const selectedRow = data.find((row) => row.month === selectedMonth)

  function applyForm(e: React.FormEvent<HTMLFormElement>) {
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
    setSelectedMonth(null)
    router.replace(`${pathname}?${new URLSearchParams({ from: fromMonth, to: toMonth })}`, { scroll: false })
  }

  function handleReset() {
    setRangeError(null)
    setSelectedMonth(null)
    setFormVersion((v) => v + 1)
    router.replace(pathname, { scroll: false })
  }

  if (errorStatus(error) === 403) {
    return <ForbiddenView actionLabel="Về trang chính" onAction={() => router.push("/")} />
  }

  const fieldProps = (field: RangeField) => ({
    "aria-invalid": rangeError?.field === field || serverFieldErrors[field] ? true : undefined,
    "aria-describedby": rangeError?.field === field || serverFieldErrors[field] ? RANGE_ERROR_ID : undefined,
  })
  const fieldError = (field: RangeField) =>
    rangeError?.field === field ? rangeError.message : serverFieldErrors[field]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">Thu, chi và lợi nhuận</h1>
          <p className="text-sm text-muted-foreground">Xem thu thuần, tổng chi và lợi nhuận theo từng tháng.</p>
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
          <form
            key={`${appliedRange.fromMonth}_${appliedRange.toMonth}_${formVersion}`}
            onSubmit={applyForm}
            noValidate
            className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end"
          >
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="fromMonth">Từ tháng</Label>
              <Input id="fromMonth" name="fromMonth" type="month" autoComplete="off" defaultValue={appliedRange.fromMonth} {...fieldProps("fromMonth")} />
              {fieldError("fromMonth") ? <p className="text-xs text-destructive">{fieldError("fromMonth")}</p> : null}
            </div>
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="toMonth">Đến tháng</Label>
              <Input id="toMonth" name="toMonth" type="month" autoComplete="off" defaultValue={appliedRange.toMonth} {...fieldProps("toMonth")} />
              {fieldError("toMonth") ? <p className="text-xs text-destructive">{fieldError("toMonth")}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Xem báo cáo</Button>
              <Button type="button" variant="outline" onClick={handleReset}>
                <RotateCcw className="mr-2 size-4" />
                Đặt lại
              </Button>
            </div>
          </form>
          {rangeError ? (
            <p id={RANGE_ERROR_ID} role="alert" className="mt-2 text-sm text-destructive">{rangeError.message}</p>
          ) : null}
          {error && errorStatus(error) !== 403 ? (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{errorMessage(error, "Không tải được báo cáo thu, chi và lợi nhuận")}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>Thử lại</Button>
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard title="Thu" value={formatVnd(totals.revenue)} description="Thu theo tháng" icon={<Banknote className="size-4 text-primary" />} loading={isPending || isFetching} negative={totals.revenue < 0} />
        <SummaryCard title="Chi" value={formatVnd(totals.expenses)} description="Khoản chi theo ngày chi" icon={<Banknote className="size-4 text-muted-foreground" />} loading={isPending || isFetching} />
        <SummaryCard title="Lợi nhuận" value={formatVnd(totals.profit)} description="Thu trừ chi" icon={<TrendingUp className="size-4 text-primary" />} loading={isPending || isFetching} negative={totals.profit < 0} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Biểu đồ thu, chi và lợi nhuận</CardTitle>
          <CardDescription>Kỳ {formatPeriod(appliedRange.fromMonth)} đến {formatPeriod(appliedRange.toMonth)}</CardDescription>
        </CardHeader>
        <CardContent>
          {isPending || isFetching ? (
            <Skeleton className="h-72 w-full" />
          ) : chartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">Không có dữ liệu trong khoảng tháng đã chọn.</div>
          ) : (
            <>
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
                    <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.35} />
                    <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value: number) => compactMoney.format(value)} tick={{ fill: "var(--muted-foreground)" }} />
                    <Tooltip
                      formatter={(value) => formatVnd(Number(value ?? 0))}
                      labelFormatter={(label) => `Tháng ${String(label)}`}
                      contentStyle={{
                        backgroundColor: "#fff",
                        border: "1px solid #d1d5db",
                        borderRadius: "0.5rem",
                        color: "#111827",
                        boxShadow: "0 4px 12px rgb(0 0 0 / 12%)",
                      }}
                      labelStyle={{ color: "#111827", fontWeight: 600 }}
                      itemStyle={{ color: "#1f2937" }}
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
          <CardTitle className="text-base">Chi tiết thu, chi từng tháng</CardTitle>
          <CardDescription>Chọn một tháng để xem cơ cấu khoản chi theo loại.</CardDescription>
        </CardHeader>
        <CardContent>
          {isPending || isFetching ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              {data.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Không có dữ liệu trong khoảng tháng đã chọn.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="tabular-nums">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tháng</TableHead>
                        <TableHead className="text-right">Thu</TableHead>
                        <TableHead className="text-right">Chi</TableHead>
                        <TableHead className="text-right">Lợi nhuận</TableHead>
                        <TableHead className="text-right">Cơ cấu chi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.map((row: ProfitReportRow) => (
                        <TableRow key={row.month}>
                          <TableCell className="font-medium">{formatPeriod(row.month)}</TableCell>
                          <TableCell className="text-right">{formatVnd(row.revenue)}</TableCell>
                          <TableCell className="text-right">{formatVnd(row.expenses)}</TableCell>
                          <TableCell className="text-right font-semibold">
                            {row.profit < 0 ? <Badge variant="destructive">{formatVnd(row.profit)}</Badge> : formatVnd(row.profit)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedMonth(selectedMonth === row.month ? null : row.month)}>
                              {selectedMonth === row.month ? "Đóng" : "Xem chi"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell className="font-semibold">Tổng cộng</TableCell>
                        <TableCell className="text-right font-semibold">{formatVnd(totals.revenue)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatVnd(totals.expenses)}</TableCell>
                        <TableCell className="text-right font-semibold">{formatVnd(totals.profit)}</TableCell>
                        <TableCell />
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              )}

              {selectedRow ? (
                <div className="mt-4 rounded-md border p-4">
                  <h3 className="mb-3 font-medium">Cơ cấu chi tháng {formatPeriod(selectedRow.month)}</h3>
                  {selectedRow.expensesByCategory.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Không có khoản chi trong tháng này</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {selectedRow.expensesByCategory.map((item) => (
                        <div key={item.categoryName} className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm">
                          <span>{item.categoryName}</span>
                          <span className="font-medium tabular-nums">{formatVnd(item.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </>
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
          <div className={negative ? "text-2xl font-bold tabular-nums text-destructive" : "text-2xl font-bold tabular-nums"}>{value}</div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}
