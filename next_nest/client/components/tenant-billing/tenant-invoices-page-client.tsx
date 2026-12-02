"use client"

import { CalendarClock, Eye, FileText, History, Receipt, Wallet } from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMyInvoices, useMyPayments } from "@/hooks/use-tenant-billing"
import { errorMessage } from "@/lib/api"
import { formatDateRange, formatVnDate, formatVnd } from "@/lib/format"
import { isTenant, type User } from "@/lib/types/auth"
import type { InvoiceStatus } from "@/lib/types/tenant-billing"
import {
  formatInvoiceType,
  formatPaymentMethod,
  InvoiceStatusBadge,
  PaymentStatusBadge,
} from "./tenant-billing-status-badge"
import { TenantReceiptDialog } from "./tenant-receipt-dialog"

const STATUS_FILTER_OPTIONS: { value: "ALL" | InvoiceStatus; label: string }[] = [
  { value: "ALL", label: "Tất cả trạng thái" },
  { value: "UNPAID", label: "Chờ thanh toán" },
  { value: "PARTIALLY_PAID", label: "Thanh toán một phần" },
  { value: "OVERDUE", label: "Quá hạn" },
  { value: "PAID", label: "Đã thanh toán đủ" },
  { value: "OVERPAID", label: "Nộp dư" },
]

function TenantInvoicesWorkspace({ user }: { user: User }) {
  const [activeTab, setActiveTab] = useState<"invoices" | "payments">("invoices")
  const [statusFilter, setStatusFilter] = useState<"ALL" | InvoiceStatus>("ALL")
  const [invoicePage, setInvoicePage] = useState(1)
  const [paymentPage, setPaymentPage] = useState(1)
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null)

  const pageSize = 10
  const selectedStatuses = statusFilter === "ALL" ? undefined : [statusFilter]

  // Tải danh sách phân trang theo bộ lọc hiện tại
  const invoicesQuery = useMyInvoices({ page: invoicePage, pageSize, status: selectedStatuses })
  // Tải danh sách tổng hợp (không lọc) để tính Tổng còn phải trả và hạn gần nhất của hợp đồng
  const summaryInvoicesQuery = useMyInvoices({ page: 1, pageSize: 100 })
  const paymentsQuery = useMyPayments({ page: paymentPage, pageSize })

  const { totalBalance, nearestDueDate, unpaidCount } = useMemo(() => {
    const items = summaryInvoicesQuery.data?.data ?? []
    const openInvoices = items.filter((inv) => inv.balance > 0)
    const total = openInvoices.reduce((sum, inv) => sum + inv.balance, 0)
    const sortedByDue = [...openInvoices].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    return {
      totalBalance: total,
      nearestDueDate: sortedByDue[0]?.dueDate ?? null,
      unpaidCount: openInvoices.length,
    }
  }, [summaryInvoicesQuery.data])

  const invoices = invoicesQuery.data?.data ?? []
  const invoiceMeta = invoicesQuery.data?.meta
  const payments = paymentsQuery.data?.data ?? []
  const paymentMeta = paymentsQuery.data?.meta

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Hóa đơn của tôi {user.tenant?.roomCode ? `· Phòng ${user.tenant.roomCode}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground">
            Đại diện: <span className="font-medium text-foreground">{user.fullName}</span>
            {" · "}Chỉ hiển thị các hóa đơn đã phát hành của phòng bạn (chế độ chỉ xem).
          </p>
        </div>
        {user.tenant?.roomCode && (
          <Badge variant="outline" className="gap-1.5 px-3 py-1 text-xs font-medium">
            Căn hộ {user.tenant.roomCode}
          </Badge>
        )}
      </div>

      {/* Thẻ tổng quan công nợ (M17 / M19) */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Tổng quan công nợ
            </p>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm text-muted-foreground">Tổng còn phải trả:</span>
              <span
                className={`text-2xl font-bold tabular-nums ${
                  totalBalance > 0 ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"
                }`}
              >
                {summaryInvoicesQuery.isPending ? "..." : formatVnd(totalBalance)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unpaidCount > 0 ? (
              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {unpaidCount} hóa đơn chờ thanh toán
              </Badge>
            ) : (
              <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                Không có công nợ
              </Badge>
            )}
            {nearestDueDate && (
              <Badge variant="secondary" className="gap-1.5">
                <CalendarClock className="size-3.5" />
                Hạn thanh toán gần nhất: {formatVnDate(nearestDueDate)}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as "invoices" | "payments")}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="invoices" className="gap-1.5">
              <FileText className="size-4" />
              Hóa đơn
              {typeof summaryInvoicesQuery.data?.meta?.totalItems === "number" && (
                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                  {summaryInvoicesQuery.data.meta.totalItems}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="payments" className="gap-1.5">
              <History className="size-4" />
              Lịch sử thanh toán
              {typeof paymentMeta?.totalItems === "number" && (
                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                  {paymentMeta.totalItems}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {activeTab === "invoices" && (
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as "ALL" | InvoiceStatus)
                setInvoicePage(1)
              }}
            >
              <SelectTrigger className="w-[210px]">
                <SelectValue placeholder="Lọc theo trạng thái" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Tab M17: Danh sách hóa đơn */}
        <TabsContent value="invoices" className="space-y-4">
          {invoicesQuery.isPending ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <Spinner className="size-6 text-primary" />
              </CardContent>
            </Card>
          ) : invoicesQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(invoicesQuery.error, "Không tải được danh sách hóa đơn")}</AlertDescription>
            </Alert>
          ) : invoices.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                <Wallet className="size-10 text-muted-foreground/60" />
                <p className="text-base font-medium">Chưa có hóa đơn phát hành</p>
                <p className="max-w-md text-sm text-muted-foreground">
                  {statusFilter === "ALL"
                    ? "Hóa đơn sẽ hiển thị tại đây sau khi ban quản lý phát hành chính thức cho kỳ thu."
                    : "Không có hóa đơn nào khớp với bộ lọc trạng thái đã chọn."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Danh sách hóa đơn đã phát hành</CardTitle>
                <CardDescription>Sắp xếp kỳ mới nhất lên đầu</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Kỳ thu</TableHead>
                        <TableHead>Mã hóa đơn</TableHead>
                        <TableHead>Hạn thanh toán</TableHead>
                        <TableHead className="text-right">Tổng tiền</TableHead>
                        <TableHead className="text-right">Còn phải trả</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead className="text-right">Thao tác</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invoices.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell>
                            <div className="font-medium">
                              {inv.period ? `Kỳ ${inv.period}` : formatInvoiceType(inv.invoiceType)}
                            </div>
                            {inv.coverageFrom && inv.coverageTo && (
                              <div className="text-xs text-muted-foreground">
                                {formatDateRange(inv.coverageFrom, inv.coverageTo)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/me/invoices/${inv.id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {inv.code}
                            </Link>
                            <div className="text-xs text-muted-foreground">
                              Ban hành: {formatVnDate(inv.billingDate)}
                            </div>
                          </TableCell>
                          <TableCell className={inv.status === "OVERDUE" ? "font-medium text-destructive" : ""}>
                            {formatVnDate(inv.dueDate)}
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {formatVnd(inv.amountDue)}
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold tabular-nums ${
                              inv.balance > 0 ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"
                            }`}
                          >
                            {formatVnd(inv.balance)}
                          </TableCell>
                          <TableCell>
                            <InvoiceStatusBadge status={inv.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button asChild variant="outline" size="sm">
                              <Link href={`/me/invoices/${inv.id}`}>
                                <Eye className="mr-1.5 size-3.5" />
                                Xem chi tiết
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {invoiceMeta && invoiceMeta.totalPages > 1 && (
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>
                      Trang {invoiceMeta.page} / {invoiceMeta.totalPages} ({invoiceMeta.totalItems} hóa đơn)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={invoicePage <= 1}
                        onClick={() => setInvoicePage((p) => Math.max(1, p - 1))}
                      >
                        Trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={invoicePage >= invoiceMeta.totalPages}
                        onClick={() => setInvoicePage((p) => p + 1)}
                      >
                        Sau
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab M19: Lịch sử thanh toán */}
        <TabsContent value="payments" className="space-y-4">
          {paymentsQuery.isPending ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <Spinner className="size-6 text-primary" />
              </CardContent>
            </Card>
          ) : paymentsQuery.error ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(paymentsQuery.error, "Không tải được lịch sử thanh toán")}</AlertDescription>
            </Alert>
          ) : payments.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                <Receipt className="size-10 text-muted-foreground/60" />
                <p className="text-base font-medium">Chưa có giao dịch thanh toán</p>
                <p className="max-w-md text-sm text-muted-foreground">
                  Chưa có hóa đơn phát hành hoặc chưa ghi nhận giao dịch thanh toán nào cho phòng của bạn.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Danh sách phiếu thu / chuyển khoản</CardTitle>
                <CardDescription>
                  Các giao dịch đã hủy (CANCELLED) được giữ lại để đối soát và không cộng vào số tiền đã trả.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Mã GD / Biên lai</TableHead>
                        <TableHead>Ngày thu</TableHead>
                        <TableHead className="text-right">Số tiền</TableHead>
                        <TableHead>Hình thức</TableHead>
                        <TableHead>Hóa đơn đối soát</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead className="text-right">Biên lai</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((payment) => {
                        const isCancelled = payment.status === "CANCELLED"
                        return (
                          <TableRow key={payment.id} className={isCancelled ? "opacity-70" : ""}>
                            <TableCell className={isCancelled ? "line-through" : "font-medium"}>
                              {payment.receiptNumber}
                            </TableCell>
                            <TableCell>{formatVnDate(payment.paidOn)}</TableCell>
                            <TableCell
                              className={`text-right font-semibold tabular-nums ${
                                isCancelled ? "line-through text-muted-foreground" : "text-emerald-700 dark:text-emerald-400"
                              }`}
                            >
                              {formatVnd(payment.amount)}
                            </TableCell>
                            <TableCell>{formatPaymentMethod(payment.method)}</TableCell>
                            <TableCell>
                              <Link
                                href={`/me/invoices/${payment.invoiceId}`}
                                className="font-medium text-primary hover:underline"
                              >
                                {payment.invoiceCode}
                              </Link>
                            </TableCell>
                            <TableCell>
                              <PaymentStatusBadge status={payment.status} />
                            </TableCell>
                            <TableCell className="text-right">
                              {isCancelled ? (
                                <span className="text-xs text-muted-foreground">—</span>
                              ) : (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setReceiptPaymentId(payment.id)}
                                >
                                  <Receipt className="mr-1.5 size-3.5" />
                                  Xem biên lai
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>

                {paymentMeta && paymentMeta.totalPages > 1 && (
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>
                      Trang {paymentMeta.page} / {paymentMeta.totalPages} ({paymentMeta.totalItems} giao dịch)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={paymentPage <= 1}
                        onClick={() => setPaymentPage((p) => Math.max(1, p - 1))}
                      >
                        Trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={paymentPage >= paymentMeta.totalPages}
                        onClick={() => setPaymentPage((p) => p + 1)}
                      >
                        Sau
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <TenantReceiptDialog
        paymentId={receiptPaymentId}
        open={Boolean(receiptPaymentId)}
        onOpenChange={(open) => {
          if (!open) setReceiptPaymentId(null)
        }}
      />
    </div>
  )
}

export function TenantInvoicesPageClient() {
  return (
    <AuthGate
      breadcrumbs={[{ label: "Người thuê" }, { label: "Hóa đơn của tôi" }]}
      allow={(user) => isTenant(user.roles)}
    >
      {(user) => <TenantInvoicesWorkspace user={user} />}
    </AuthGate>
  )
}
