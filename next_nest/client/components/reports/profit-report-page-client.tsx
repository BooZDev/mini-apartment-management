"use client"

import { Banknote, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, Download, RefreshCw, RotateCcw, TrendingUp } from "lucide-react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useMemo, useState } from "react"
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { ForbiddenView } from "@/components/auth/forbidden-view"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useExpenses } from "@/hooks/use-expenses"
import { useExportProfitReport, useProfitReport } from "@/hooks/use-profit-report"
import { errorMessage, errorStatus, fieldErrors } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, todayIsoDate } from "@/lib/format"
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
      {(user) => (
        <Suspense fallback={null}>
          <ProfitReportContent userId={user.id} />
        </Suspense>
      )}
    </AuthGate>
  )
}

function ProfitReportContent({ userId }: { userId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const appliedRange = useMemo<ProfitReportQuery>(() => {
    const fromMonth = searchParams.get("from") ?? ""
    const toMonth = searchParams.get("to") ?? ""
    return validateRange(fromMonth, toMonth) ? { fromMonth: "", toMonth: "" } : { fromMonth, toMonth }
  }, [searchParams])
  const hasAppliedRange = validateRange(appliedRange.fromMonth, appliedRange.toMonth) === null

  const [rangeError, setRangeError] = useState<RangeError | null>(null)
  const [formVersion, setFormVersion] = useState(0)
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [expensePage, setExpensePage] = useState(1)
  const { data = [], isPending, isFetching, error, refetch } = useProfitReport(appliedRange, hasAppliedRange)
  const exportMutation = useExportProfitReport()

  // Xuất đúng khoảng tháng đang xem (đã áp dụng)
  function handleExport() {
    exportMutation.mutate(appliedRange, {
      onError: () => toast.error("Không xuất được file Excel, vui lòng thử lại"),
    })
  }
  const isLoadingReport = hasAppliedRange && (isPending || isFetching)
  const serverFieldErrors = useMemo(() => Object.fromEntries(fieldErrors(error).map((item) => [item.field, item.message])), [error])
  const monthExpenseDates = selectedMonth ? getMonthDateRange(selectedMonth) : undefined
  const expensesQuery = useExpenses(
    userId,
    {
      fromDate: monthExpenseDates?.fromDate,
      toDate: monthExpenseDates?.toDate,
      page: expensePage,
      pageSize: 20,
    },
    Boolean(selectedMonth),
  )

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
      form.querySelector<HTMLButtonElement>(`[data-month-picker="${err.field}"]`)?.focus()
      return
    }
    setRangeError(null)
    setSelectedMonth(null)
    setExpensePage(1)
    router.replace(`${pathname}?${new URLSearchParams({ from: fromMonth, to: toMonth })}`, { scroll: false })
  }

  function handleReset() {
    setRangeError(null)
    setSelectedMonth(null)
    setExpensePage(1)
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
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => refetch()} disabled={!hasAppliedRange || isFetching}>
            <RefreshCw className={isFetching ? "mr-2 size-4 animate-spin" : "mr-2 size-4"} />
            Làm mới
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExport} disabled={!hasAppliedRange || data.length === 0 || exportMutation.isPending}>
            <Download className="mr-2 size-4" />
            {exportMutation.isPending ? "Đang xuất…" : "Xuất Excel"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarRange className="size-4" />
            Chọn tháng thuộc bất kỳ năm nào (tối đa 12 tháng)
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
              <MonthPicker id="fromMonth" name="fromMonth" defaultValue={appliedRange.fromMonth} {...fieldProps("fromMonth")} />
              {fieldError("fromMonth") ? <p className="text-xs text-destructive">{fieldError("fromMonth")}</p> : null}
            </div>
            <div className="grid gap-1.5 sm:w-48">
              <Label htmlFor="toMonth">Đến tháng</Label>
              <MonthPicker id="toMonth" name="toMonth" defaultValue={appliedRange.toMonth} {...fieldProps("toMonth")} />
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
        <SummaryCard title="Thu" value={hasAppliedRange ? formatVnd(totals.revenue) : ""} description="Thu theo tháng" icon={<Banknote className="size-4 text-primary" />} loading={isLoadingReport} negative={hasAppliedRange && totals.revenue < 0} />
        <SummaryCard title="Chi" value={hasAppliedRange ? formatVnd(totals.expenses) : ""} description="Khoản chi theo ngày chi" icon={<Banknote className="size-4 text-muted-foreground" />} loading={isLoadingReport} />
        <SummaryCard title="Lợi nhuận" value={hasAppliedRange ? formatVnd(totals.profit) : ""} description="Thu trừ chi" icon={<TrendingUp className="size-4 text-primary" />} loading={isLoadingReport} negative={hasAppliedRange && totals.profit < 0} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Biểu đồ thu, chi và lợi nhuận</CardTitle>
          <CardDescription>
            {hasAppliedRange
              ? `Kỳ ${formatPeriod(appliedRange.fromMonth)} đến ${formatPeriod(appliedRange.toMonth)}`
              : "Chọn khoảng tháng để xem báo cáo."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingReport ? (
            <Skeleton className="h-72 w-full" />
          ) : !hasAppliedRange ? (
            <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
              Chọn khoảng tháng và nhấn Xem báo cáo để hiển thị số liệu.
            </div>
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
                      // Màu lấy từ token giao diện để đúng cả chế độ sáng và tối
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.5rem",
                        color: "var(--popover-foreground)",
                      }}
                      labelStyle={{ color: "var(--popover-foreground)", fontWeight: 600 }}
                      itemStyle={{ color: "var(--popover-foreground)" }}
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
          <CardDescription>Chọn một tháng để xem chi tiết các khoản đã chi.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingReport ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              {!hasAppliedRange ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  Chọn khoảng tháng và nhấn Xem báo cáo để hiển thị số liệu.
                </div>
              ) : data.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Không có dữ liệu trong khoảng tháng đã chọn.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="tabular-nums">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-center">Tháng</TableHead>
                        <TableHead className="text-center">Thu</TableHead>
                        <TableHead className="text-center">Chi</TableHead>
                        <TableHead className="text-center">Lợi nhuận</TableHead>
                        <TableHead className="text-center">Chi tiết khoản chi</TableHead>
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
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setExpensePage(1)
                                setSelectedMonth(row.month)
                              }}
                            >
                              Xem chi tiết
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
                <Dialog
                  open
                  onOpenChange={(open) => {
                    if (!open) setSelectedMonth(null)
                  }}
                >
                  <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                      <DialogTitle>Chi tiết khoản chi tháng {formatPeriod(selectedRow.month)}</DialogTitle>
                      <DialogDescription>
                        Tổng chi trong tháng: {formatVnd(selectedRow.expenses)}
                      </DialogDescription>
                    </DialogHeader>

                    {expensesQuery.isPending ? (
                      <div className="space-y-2" role="status" aria-label="Đang tải chi tiết khoản chi">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    ) : expensesQuery.isError ? (
                      <Alert variant="destructive">
                        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                          <span>{errorMessage(expensesQuery.error, "Không tải được chi tiết khoản chi")}</span>
                          <Button type="button" variant="outline" size="sm" onClick={() => void expensesQuery.refetch()}>
                            Thử lại
                          </Button>
                        </AlertDescription>
                      </Alert>
                    ) : expensesQuery.data.data.length === 0 ? (
                      <p className="py-8 text-center text-sm text-muted-foreground">Không có khoản chi trong tháng này</p>
                    ) : (
                      <>
                        <div className="overflow-x-auto">
                          <Table className="tabular-nums">
                            <TableHeader>
                              <TableRow>
                                <TableHead>Ngày chi</TableHead>
                                <TableHead>Loại chi</TableHead>
                                <TableHead>Mô tả</TableHead>
                                <TableHead className="text-right">Số tiền</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {expensesQuery.data.data.map((expense) => (
                                <TableRow key={expense.id}>
                                  <TableCell>{formatVnDate(expense.spentOn)}</TableCell>
                                  <TableCell className="font-medium">{expense.categoryName}</TableCell>
                                  <TableCell className="max-w-64 whitespace-pre-wrap wrap-anywhere">{expense.description ?? EMPTY}</TableCell>
                                  <TableCell className="text-right font-medium">{formatVnd(expense.amount)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                        {expensesQuery.data.meta.totalPages > 1 ? (
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span>
                              Trang {expensePage} / {expensesQuery.data.meta.totalPages} · {expensesQuery.data.meta.totalItems} khoản chi
                            </span>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={expensePage <= 1}
                                onClick={() => setExpensePage((page) => page - 1)}
                              >
                                Trước
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={expensePage >= expensesQuery.data.meta.totalPages}
                                onClick={() => setExpensePage((page) => page + 1)}
                              >
                                Sau
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </>
                    )}
                  </DialogContent>
                </Dialog>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function getMonthDateRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number)
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  return {
    fromDate: `${month}-01`,
    toDate: `${month}-${String(lastDay).padStart(2, "0")}`,
  }
}

function MonthPicker({
  id,
  name,
  defaultValue,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: {
  id: RangeField
  name: RangeField
  defaultValue: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const [value, setValue] = useState(defaultValue)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<"months" | "years">("months")
  const [displayYear, setDisplayYear] = useState(() =>
    Number((defaultValue || todayIsoDate().slice(0, 7)).slice(0, 4)),
  )
  const [yearStart, setYearStart] = useState(displayYear - 5)

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) {
      const year = Number((value || todayIsoDate().slice(0, 7)).slice(0, 4))
      setDisplayYear(year)
      setYearStart(year - 5)
      setView("months")
    }
  }

  function chooseYear(year: number) {
    setDisplayYear(year)
    setView("months")
  }

  function chooseMonth(month: number) {
    setValue(`${displayYear}-${String(month).padStart(2, "0")}`)
    setOpen(false)
  }

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            data-month-picker={name}
            aria-label={name === "fromMonth" ? "Chọn tháng bắt đầu" : "Chọn tháng kết thúc"}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className="w-full justify-between font-normal sm:w-48"
          >
            {value ? formatPeriod(value) : "Chọn tháng"}
            <CalendarRange className="size-4 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={view === "months" ? "Năm trước" : "Những năm trước"}
              onClick={() => {
                if (view === "months") setDisplayYear((year) => year - 1)
                else setYearStart((year) => year - 12)
              }}
            >
              <ChevronLeft />
            </Button>
            {view === "months" ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setView("years")}>
                {displayYear}
                <ChevronDown className="ml-1 size-4" />
              </Button>
            ) : (
              <span className="text-sm font-medium">{yearStart} – {yearStart + 11}</span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={view === "months" ? "Năm sau" : "Những năm sau"}
              onClick={() => {
                if (view === "months") setDisplayYear((year) => year + 1)
                else setYearStart((year) => year + 12)
              }}
            >
              <ChevronRight />
            </Button>
          </div>
          {view === "months" ? (
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 12 }, (_, index) => {
                const month = index + 1
                const monthValue = `${displayYear}-${String(month).padStart(2, "0")}`
                return (
                  <Button
                    key={month}
                    type="button"
                    variant={value === monthValue ? "default" : "ghost"}
                    className="h-9"
                    onClick={() => chooseMonth(month)}
                  >
                    Tháng {month}
                  </Button>
                )
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 12 }, (_, index) => {
                const year = yearStart + index
                return (
                  <Button
                    key={year}
                    type="button"
                    variant={displayYear === year ? "default" : "ghost"}
                    className="h-9"
                    onClick={() => chooseYear(year)}
                  >
                    {year}
                  </Button>
                )
              })}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </>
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
