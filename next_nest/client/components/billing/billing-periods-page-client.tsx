"use client"

import {
  AlertCircle,
  CalendarClock,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileCheck2,
  Pencil,
  ReceiptText,
  SlidersHorizontal,
  Trash2,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useBillingPeriods, useBillingSettings, useDeleteBillingPeriod } from "@/hooks/use-billing"
import { errorMessage } from "@/lib/api"
import { STATUS_TONE } from "@/lib/status-tone"
import { formatVnDate, formatVnDateTime } from "@/lib/format"
import { canIssueInvoices, canScheduleBilling, canViewBilling, type User } from "@/lib/types/auth"
import { formatBillingPeriod, type BillingPeriod } from "@/lib/types/billing"
import { cn } from "@/lib/utils"
import { BillingPeriodDialog } from "./billing-period-dialog"
import { BillingSettingsDialog } from "./billing-settings-dialog"

const DEFAULT_PAGE_SIZE = 10
const BREADCRUMBS = [{ label: "Hóa đơn & Thu phí" }, { label: "Kỳ thu & Lập hóa đơn" }]

export function BillingPeriodsPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => canViewBilling(user.roles)}>
      {(user) => <BillingPeriodsContent user={user} />}
    </AuthGate>
  )
}

function PeriodProgressBadge({ period }: { period: BillingPeriod }) {
  const { eligibleRoomCount, issuedInvoiceCount } = period
  if (eligibleRoomCount === 0 && issuedInvoiceCount === 0) {
    return (
      <Badge variant="outline" className={cn("h-6 rounded-md px-2 text-xs", STATUS_TONE.neutral)}>
        Chưa có phòng thuê
      </Badge>
    )
  }
  if (issuedInvoiceCount === 0) {
    return (
      <Badge
        variant="outline"
        className={cn("h-6 rounded-md px-2 text-xs font-medium", STATUS_TONE.warning)}
      >
        Chưa phát hành (0/{eligibleRoomCount})
      </Badge>
    )
  }
  if (issuedInvoiceCount >= eligibleRoomCount) {
    return (
      <Badge
        variant="outline"
        className={cn("h-6 rounded-md px-2 text-xs font-medium", STATUS_TONE.success)}
      >
        Đã phát hành đủ ({issuedInvoiceCount}/{eligibleRoomCount})
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2 text-xs font-medium", STATUS_TONE.info)}
    >
      Đang phát hành ({issuedInvoiceCount}/{eligibleRoomCount})
    </Badge>
  )
}

function BillingPeriodsContent({ user }: { user: User }) {
  const canSchedule = canScheduleBilling(user.roles)
  const canIssue = canIssueInvoices(user.roles)

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [periodDialogOpen, setPeriodDialogOpen] = useState(false)
  const [editingPeriod, setEditingPeriod] = useState<BillingPeriod | null>(null)
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<BillingPeriod | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const deleteMutation = useDeleteBillingPeriod()

  const periodsQuery = useBillingPeriods({ page, pageSize })
  const settingsQuery = useBillingSettings()

  const periods = periodsQuery.data?.data ?? []
  const meta = periodsQuery.data?.meta
  const settings = settingsQuery.data

  const openCreateDialog = () => {
    setEditingPeriod(null)
    setPeriodDialogOpen(true)
  }

  const openEditDialog = (period: BillingPeriod) => {
    setEditingPeriod(period)
    setPeriodDialogOpen(true)
  }

  const openDeleteDialog = (period: BillingPeriod) => {
    setDeleteError(null)
    setDeleteTarget(period)
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    setDeleteError(null)
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`Đã xóa kỳ thu tháng ${formatBillingPeriod(deleteTarget.period)}`)
        setDeleteTarget(null)
      },
      // PERIOD_IN_USE, PERIOD_ALREADY_ISSUED: API đã có thông báo tiếng Việt, giữ hộp thoại để người dùng đọc
      onError: (error) => setDeleteError(errorMessage(error, "Không xóa được kỳ thu. Hãy tải lại trang rồi thử lại.")),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Kỳ thu &amp; Lập hóa đơn tháng</h1>
          <p className="text-sm text-muted-foreground">
            Kế toán lên lịch từng kỳ thu; Quản lý xem trước hóa đơn tất cả phòng đang thuê rồi phát hành.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canSchedule && (
            <>
              <Button type="button" variant="outline" onClick={() => setSettingsDialogOpen(true)}>
                <SlidersHorizontal className="mr-1.5 size-4" />
                Lịch thu mặc định
              </Button>
              <Button type="button" onClick={openCreateDialog}>
                <CalendarPlus className="mr-1.5 size-4" />
                Lên lịch kỳ thu
              </Button>
            </>
          )}
          <Button type="button" variant="outline" asChild>
            <Link href="/invoices">
              <ReceiptText className="mr-1.5 size-4" />
              Danh sách hóa đơn
            </Link>
          </Button>
        </div>
      </div>

      {/* Tóm tắt lịch thu mặc định (SET-01) */}
      <Card className="rounded-2xl shadow-xs">
        <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarClock className="size-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">Thiết lập lịch thu mặc định của tòa</p>
              {settingsQuery.isPending ? (
                <Skeleton className="mt-1 h-4 w-72" />
              ) : settingsQuery.isError ? (
                <p className="text-xs text-destructive">
                  {errorMessage(settingsQuery.error, "Không tải được thiết lập lịch thu")}
                </p>
              ) : settings ? (
                <p className="text-sm text-muted-foreground">
                  Ngày thu gợi ý: <strong className="text-foreground">ngày {settings.defaultBillingDay}</strong> hằng
                  tháng · Hạn thanh toán sau{" "}
                  <strong className="text-foreground">{settings.defaultPaymentTermDays} ngày</strong> kể từ ngày thu.
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {settings?.updatedBy && settings.updatedAt && (
              <span>
                Cập nhật: {settings.updatedBy.fullName} ({formatVnDateTime(settings.updatedAt)})
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {periodsQuery.isError && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(periodsQuery.error, "Không tải được danh sách kỳ hóa đơn")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => periodsQuery.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Bảng danh sách kỳ hóa đơn (BIL-01) */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="w-[140px]">Kỳ thu</TableHead>
              <TableHead>Ngày thu</TableHead>
              <TableHead>Hạn thanh toán</TableHead>
              <TableHead>Tiến độ phát hành</TableHead>
              <TableHead>Người lên lịch</TableHead>
              <TableHead className="text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {periodsQuery.isPending ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <TableRow key={idx}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-7 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : periodsQuery.isError ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                  Chưa tải được danh sách kỳ hóa đơn. Bấm Thử lại ở thông báo phía trên.
                </TableCell>
              </TableRow>
            ) : periods.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-36 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2 py-4">
                    <CalendarClock className="size-8 text-muted-foreground/60" />
                    <p className="text-sm font-medium">Chưa có kỳ hóa đơn nào được lên lịch</p>
                    <p className="text-xs text-muted-foreground">
                      {canSchedule
                        ? "Kế toán hãy lên lịch kỳ thu đầu tiên để Quản lý có thể ghi chỉ số và lập hóa đơn."
                        : "Cần Kế toán lên lịch kỳ thu trước khi ghi chỉ số và lập hóa đơn tháng."}
                    </p>
                    {canSchedule && (
                      <Button type="button" size="sm" className="mt-1" onClick={openCreateDialog}>
                        <CalendarPlus className="mr-1.5 size-4" />
                        Lên lịch kỳ thu
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              periods.map((period) => {
                const canEditThisPeriod = canSchedule && period.issuedInvoiceCount === 0
                return (
                  <TableRow key={period.id}>
                    <TableCell>
                      <div className="font-semibold tabular-nums">Tháng {formatBillingPeriod(period.period)}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">{period.period}</div>
                    </TableCell>
                    <TableCell className="tabular-nums">{formatVnDate(period.billingDate)}</TableCell>
                    <TableCell className="tabular-nums">{formatVnDate(period.dueDate)}</TableCell>
                    <TableCell>
                      <PeriodProgressBadge period={period} />
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{period.createdBy.fullName}</div>
                      <div className="text-xs text-muted-foreground">{formatVnDateTime(period.createdAt)}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {canIssue && (
                          <Button type="button" size="sm" asChild>
                            <Link href={`/billing-periods/${period.id}/preview`}>
                              <FileCheck2 className="mr-1.5 size-3.5" />
                              Xem trước &amp; Phát hành
                            </Link>
                          </Button>
                        )}

                        {period.issuedInvoiceCount > 0 && (
                          <Button type="button" variant="outline" size="sm" asChild>
                            <Link href={`/invoices?periodId=${period.id}`}>
                              <Eye className="mr-1.5 size-3.5" />
                              Hóa đơn ({period.issuedInvoiceCount})
                            </Link>
                          </Button>
                        )}

                        {canSchedule && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={!canEditThisPeriod}
                                    onClick={() => openEditDialog(period)}
                                  >
                                    <Pencil className="mr-1 size-3.5" />
                                    Sửa lịch
                                  </Button>
                                </span>
                              </TooltipTrigger>
                              {!canEditThisPeriod && (
                                <TooltipContent>
                                  Kỳ đã có hóa đơn phát hành, không thể sửa lịch thu
                                </TooltipContent>
                              )}
                            </Tooltip>
                          </TooltipProvider>
                        )}

                        {canEditThisPeriod && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => openDeleteDialog(period)}
                          >
                            <Trash2 className="mr-1 size-3.5" />
                            Xóa kỳ
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>

        {meta && meta.totalItems > 0 && (
          <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div>
              Tổng <strong className="text-foreground">{meta.totalItems}</strong> kỳ hóa đơn · Trang{" "}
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

      <BillingPeriodDialog
        open={periodDialogOpen}
        onOpenChange={setPeriodDialogOpen}
        period={editingPeriod}
        settings={settings}
      />

      <BillingSettingsDialog
        open={settingsDialogOpen}
        onOpenChange={setSettingsDialogOpen}
        settings={settings}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !deleteMutation.isPending && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa kỳ thu tháng {formatBillingPeriod(deleteTarget?.period)}?</AlertDialogTitle>
            <AlertDialogDescription>
              Kỳ có ngày thu {formatVnDate(deleteTarget?.billingDate)}, hạn thanh toán{" "}
              {formatVnDate(deleteTarget?.dueDate)} sẽ bị xóa. Chỉ xóa được kỳ chưa ghi chỉ số công tơ, chưa có
              khoản phát sinh và chưa phát hành hóa đơn. Sau khi xóa có thể lên lịch lại tháng này.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{deleteError}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                // Giữ hộp thoại tới khi xóa xong để khóa nút và hiện lỗi nếu có
                event.preventDefault()
                confirmDelete()
              }}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xóa kỳ thu"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
