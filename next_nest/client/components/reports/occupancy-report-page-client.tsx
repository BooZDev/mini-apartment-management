"use client"

import { Download } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useState } from "react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatVnDate } from "@/lib/format"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { useExportOccupancyReport, useOccupancyReport } from "@/hooks/use-occupancy-report"
import { errorMessage } from "@/lib/api"
import type { ExpiringContract, OccupancyReport } from "@/lib/api/occupancy-report"
import { canViewOccupancyReport } from "@/lib/types/auth"

const breadcrumbs = [{ label: "Báo cáo & Thống kê" }, { label: "Báo cáo lấp đầy" }]
const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 })
const count = new Intl.NumberFormat("vi-VN")
const DEFAULT_DAYS = 30

/** Số ngày hợp lệ là số nguyên từ 0 đến 365; sai thì trả null. */
function parseDays(value: string): number | null {
  return /^\d+$/.test(value) && Number(value) <= 365 ? Number(value) : null
}

export function OccupancyReportPageClient() {
  return (
    <AuthGate breadcrumbs={breadcrumbs} allow={(user) => canViewOccupancyReport(user.roles)}>
      {(user) => (
        // Số ngày đọc từ URL (useSearchParams) nên cần Suspense
        <Suspense fallback={null}>
          <OccupancyReportContent userId={user.id} />
        </Suspense>
      )}
    </AuthGate>
  )
}

function OccupancyReportContent({ userId }: { userId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Số ngày nằm trên URL (?days=N) để quay lại, tải lại trang vẫn giữ; thiếu hoặc sai thì dùng 30
  const days = parseDays(searchParams.get("days") ?? "") ?? DEFAULT_DAYS
  const [rangeError, setRangeError] = useState(false)
  const report = useOccupancyReport(days, userId)
  const exportMutation = useExportOccupancyReport()
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Báo cáo lấp đầy</h1>
          <p className="text-sm text-muted-foreground">Theo dõi tình trạng phòng và những hợp đồng sắp hết hạn.</p>
        </div>
        {/* Xuất theo số ngày đang áp dụng */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!report.isSuccess || exportMutation.isPending}
          onClick={() => exportMutation.mutate(days, { onError: () => toast.error("Không xuất được file Excel, vui lòng thử lại") })}
        >
          <Download className="mr-2 size-4" />
          {exportMutation.isPending ? "Đang xuất…" : "Xuất Excel"}
        </Button>
      </header>
      <form className="flex flex-wrap items-end gap-3" noValidate onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const nextDays = parseDays(String(new FormData(form).get("days") ?? "").trim())
        setRangeError(nextDays === null)
        if (nextDays === null) {
          form.querySelector<HTMLInputElement>("#occupancy-days")?.focus()
        } else {
          router.replace(`${pathname}?${new URLSearchParams({ days: String(nextDays) })}`, { scroll: false })
        }
      }}>
        <div className="space-y-2">
          <Label htmlFor="occupancy-days">Hết hạn trong số ngày tới</Label>
          <Input id="occupancy-days" name="days" type="number" min={0} max={365} step={1} autoComplete="off"
            key={days} className="w-32" defaultValue={days} aria-invalid={rangeError}
            aria-describedby={rangeError ? "occupancy-range-error" : undefined} />
        </div>
        <Button type="submit">Áp dụng</Button>
      </form>
      {rangeError && <p id="occupancy-range-error" role="alert" className="text-sm text-destructive">Nhập số nguyên từ 0 đến 365.</p>}
      {report.isPending ? (
        <div className="flex justify-center p-8"><Spinner aria-label="Đang tải báo cáo" /></div>
      ) : report.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage(report.error, "Không tải được báo cáo lấp đầy")}</AlertDescription>
          <Button type="button" variant="outline" size="sm" onClick={() => void report.refetch()}>Thử lại</Button>
        </Alert>
      ) : (
        <>
          <OccupancySummary report={report.data} />
          <ExpiringContracts contracts={report.data.expiringContracts} days={days} />
        </>
      )}
    </main>
  )
}

function OccupancySummary({ report }: { report: OccupancyReport }) {
  const usable = report.totalRooms - report.maintenanceRooms
  const stats = [
    { label: "Tổng số phòng", value: count.format(report.totalRooms) },
    { label: "Đang thuê", value: count.format(report.occupiedRooms) },
    { label: "Phòng trống", value: count.format(report.vacantRooms) },
    { label: "Đang bảo trì", value: count.format(report.maintenanceRooms) },
    { label: "Tổng số người ở", value: count.format(report.occupantCount) },
  ]

  return (
    <section className="space-y-3" aria-label="Tổng quan lấp đầy">
      <Card>
        <CardHeader><CardTitle>Tỷ lệ lấp đầy</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <p className="text-3xl font-semibold tabular-nums">{percent.format(report.occupancyRate)}</p>
          <progress className="h-2 w-full accent-primary" max={1} value={report.occupancyRate} aria-label="Tỷ lệ lấp đầy" />
          <p className="text-sm text-muted-foreground">
            {usable ? `${count.format(report.occupiedRooms)} / ${count.format(usable)} phòng ngoài diện bảo trì đang được thuê.` : "Chưa có phòng ngoài diện bảo trì."}
          </p>
        </CardContent>
      </Card>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map(({ label, value }) => (
          <div className="space-y-1 rounded-xl border bg-card p-4" key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="space-y-1">
              <span className="block text-xl font-semibold tabular-nums">{value}</span>
              {label === "Phòng trống" && report.vacantRooms > 0 && (
                <Link className="inline-block text-sm text-primary underline" href="/rooms?status=VACANT">Xem phòng trống</Link>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function ExpiringContracts({ contracts, days }: { contracts: ExpiringContract[]; days: number }) {
  return (
    <Card>
      <CardHeader><CardTitle>{days === 0 ? "Hợp đồng hết hạn hôm nay" : `Hợp đồng hết hạn trong ${days} ngày tới`}</CardTitle></CardHeader>
      <CardContent>
        {contracts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Không có hợp đồng hết hạn trong khoảng đã chọn.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Phòng</TableHead>
                <TableHead>Người đứng tên</TableHead>
                <TableHead>Ngày hết hạn</TableHead>
                <TableHead><span className="sr-only">Thao tác</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contracts.map((contract) => (
                <TableRow key={contract.contractId}>
                  <TableCell className="font-medium">{contract.roomCode}</TableCell>
                  <TableCell>{contract.primaryTenantName}</TableCell>
                  <TableCell>{formatVnDate(contract.endDate)}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="link" size="sm">
                      <Link href={`/contracts/${encodeURIComponent(contract.contractId)}`}
                        aria-label={`Xem hợp đồng phòng ${contract.roomCode}`}>Xem hợp đồng</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
