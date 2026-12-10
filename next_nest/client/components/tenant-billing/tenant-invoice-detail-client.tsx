"use client"

import { ArrowLeft, Printer, Receipt } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { InvoiceStatusBadge, PaymentStatusBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useMyInvoiceDetail } from "@/hooks/use-tenant-billing"
import { errorMessage, errorStatus } from "@/lib/api"
import { EMPTY, formatDateRange, formatVnDate, formatVnDateTime, formatVnd } from "@/lib/format"
import { isTenant } from "@/lib/types/auth"
import {
  formatBillingPeriod,
  INVOICE_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  REFUND_METHOD_LABELS,
} from "@/lib/types/billing"
import type { TenantInvoiceLine } from "@/lib/types/tenant-billing"
import { TenantReceiptDialog } from "./tenant-receipt-dialog"

function renderLineBasis(line: TenantInvoiceLine): string {
  if (line.previousReading !== null && line.currentReading !== null) {
    return `Chỉ số ${line.previousReading} đến ${line.currentReading} (tiêu thụ ${line.quantity} ${line.unit})`
  }
  if (line.daysCharged !== null && line.daysInPeriod !== null) {
    return `Tính theo ${line.daysCharged}/${line.daysInPeriod} ngày`
  }
  return `Số lượng: ${line.quantity} ${line.unit}`
}

function TenantInvoiceDetailWorkspace({ invoiceId }: { invoiceId: string }) {
  const { data: invoice, isPending, error } = useMyInvoiceDetail(invoiceId)
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null)

  if (isPending) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6 text-primary" />
      </div>
    )
  }

  if (error || !invoice) {
    const isNotFound = errorStatus(error) === 404
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/me/invoices">
            <ArrowLeft className="mr-1.5 size-4" />
            Quay lại danh sách hóa đơn
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertTitle>{isNotFound ? "Không tìm thấy dữ liệu" : "Không tải được hóa đơn"}</AlertTitle>
          <AlertDescription>
            {isNotFound
              ? "Hóa đơn không tồn tại hoặc không thuộc hợp đồng phòng của bạn."
              : errorMessage(error, "Hệ thống gặp lỗi, vui lòng thử lại sau.")}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/me/invoices">
            <ArrowLeft className="mr-1.5 size-4" />
            Quay lại danh sách hóa đơn
          </Link>
        </Button>

        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1.5 size-4" />
          In phiếu báo tiền
        </Button>
      </div>

      {/* Tiêu đề hóa đơn (M18) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">Hóa đơn {invoice.code}</h1>
            <Badge variant="outline">Đã phát hành</Badge>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            Căn hộ {invoice.roomCode}
            {" · "}
            {invoice.period ? `Kỳ: ${formatBillingPeriod(invoice.period)}` : INVOICE_TYPE_LABELS[invoice.invoiceType] ?? invoice.invoiceType}
            {invoice.coverageFrom && invoice.coverageTo && (
              <>{" · "}{formatDateRange(invoice.coverageFrom, invoice.coverageTo)}</>
            )}
            {" · "}Ban hành: {formatVnDate(invoice.billingDate)}
          </p>
        </div>
      </div>

      {/* 4 thẻ tóm tắt công nợ (M18) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Còn phải trả</CardDescription>
            <CardTitle
              className={`text-2xl tabular-nums ${
                invoice.balance > 0 ? "text-status-warning" : "text-status-success"
              }`}
            >
              {formatVnd(invoice.balance)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {invoice.refundDue > 0
              ? `Trả thừa ${formatVnd(invoice.refundDue)}, đang chờ hoàn lại`
              : invoice.balance > 0
                ? "Cần thanh toán trước hạn"
                : "Đã hoàn tất thanh toán"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Hạn thanh toán</CardDescription>
            <CardTitle className={`text-2xl tabular-nums ${invoice.status === "OVERDUE" ? "text-destructive" : ""}`}>
              {formatVnDate(invoice.dueDate)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {invoice.status === "OVERDUE" ? "Đã quá hạn thanh toán" : "Hạn nộp theo kỳ hóa đơn"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tổng tiền hóa đơn</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{formatVnd(invoice.amountDue)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Bao gồm {invoice.lines.length} khoản mục chi phí
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Đã thanh toán</CardDescription>
            <CardTitle className="text-2xl text-status-success tabular-nums">
              {formatVnd(invoice.paidAmount)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {invoice.refundedAmount > 0
              ? `Chỉ tính giao dịch hợp lệ, đã hoàn lại ${formatVnd(invoice.refundedAmount)}`
              : "Chỉ tính các giao dịch hợp lệ"}
          </CardContent>
        </Card>
      </div>

      {/* Bảng kê chi tiết các khoản thu (M18) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Bảng kê chi tiết các khoản thu {invoice.period ? `kỳ ${formatBillingPeriod(invoice.period)}` : ""}
          </CardTitle>
          <CardDescription>
            Đơn giá và chỉ số đã được chốt tại thời điểm phát hành hóa đơn.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">STT</TableHead>
                  <TableHead>Khoản thu</TableHead>
                  <TableHead>Căn cứ &amp; Số lượng tiêu thụ</TableHead>
                  <TableHead>Đơn vị</TableHead>
                  <TableHead className="text-right">Đơn giá chốt</TableHead>
                  <TableHead className="text-right">Thành tiền</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.lines.map((line, idx) => (
                  <TableRow key={`${line.description}-${idx}`}>
                    <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-medium">{line.description}</TableCell>
                    <TableCell className="text-muted-foreground">{renderLineBasis(line)}</TableCell>
                    <TableCell>{line.unit}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatVnd(line.unitPrice)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatVnd(line.amount)}</TableCell>
                  </TableRow>
                ))}
                {invoice.adjustments.map((adj) => (
                  <TableRow key={adj.id} className="bg-status-warning/5">
                    <TableCell className="text-muted-foreground">ĐC</TableCell>
                    <TableCell className="font-medium">Điều chỉnh đã duyệt</TableCell>
                    <TableCell className="text-muted-foreground">{adj.reason}</TableCell>
                    <TableCell>Phiếu</TableCell>
                    <TableCell className="text-right tabular-nums">{EMPTY}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatVnd(adj.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-end gap-1 rounded-lg bg-muted/40 p-4 text-sm">
            <div className="flex w-full max-w-xs justify-between">
              <span className="text-muted-foreground">Tạm tính các dòng:</span>
              <span className="tabular-nums">{formatVnd(invoice.subtotal)}</span>
            </div>
            {invoice.roundingAmount !== 0 && (
              <div className="flex w-full max-w-xs justify-between">
                <span className="text-muted-foreground">Làm tròn:</span>
                <span className="tabular-nums">{formatVnd(invoice.roundingAmount)}</span>
              </div>
            )}
            {invoice.adjustmentTotal !== 0 && (
              <div className="flex w-full max-w-xs justify-between">
                <span className="text-muted-foreground">Điều chỉnh đã duyệt:</span>
                <span className="tabular-nums">{formatVnd(invoice.adjustmentTotal)}</span>
              </div>
            )}
            <div className="flex w-full max-w-xs justify-between border-t pt-1.5 text-base font-semibold">
              <span>Tổng cộng thành tiền:</span>
              <span className="tabular-nums">{formatVnd(invoice.amountDue)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lịch sử thanh toán của hóa đơn (M18) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Lịch sử thanh toán của hóa đơn</CardTitle>
            <span className="text-xs text-muted-foreground">{invoice.payments.length} giao dịch đã ghi nhận</span>
          </div>
        </CardHeader>
        <CardContent>
          {invoice.payments.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Chưa có giao dịch thanh toán nào cho hóa đơn này.
            </p>
          ) : (
            <div className="space-y-3">
              {invoice.payments.map((payment) => {
                const isCancelled = payment.status === "CANCELLED"
                return (
                  <div
                    key={payment.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${
                      isCancelled ? "bg-muted/30" : ""
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-medium ${isCancelled ? "line-through" : ""}`}>
                          Mã GD: {payment.receiptNumber}
                        </span>
                        <PaymentStatusBadge status={payment.status} />
                        <span className="text-xs text-muted-foreground">
                          · {PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Ngày thu: {formatVnDate(payment.paidOn)}
                        {payment.recordedAt ? ` · Ghi nhận: ${formatVnDateTime(payment.recordedAt)}` : ""}
                        {isCancelled ? " · Không cộng vào số tiền đã trả" : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-base font-semibold tabular-nums ${
                          isCancelled ? "line-through text-muted-foreground" : "text-status-success"
                        }`}
                      >
                        {isCancelled ? formatVnd(payment.amount) : `+${formatVnd(payment.amount)}`}
                      </span>
                      {!isCancelled && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setReceiptPaymentId(payment.id)}
                        >
                          <Receipt className="mr-1.5 size-3.5" />
                          Xem biên lai
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Phiếu hoàn tiền trả thừa của hóa đơn (TEN-03, không có người lập phiếu) */}
      {(invoice.refunds.length > 0 || invoice.refundDue > 0) && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">Hoàn tiền trả thừa</CardTitle>
              <span className="text-xs text-muted-foreground">
                {invoice.refunds.length > 0 ? `${invoice.refunds.length} phiếu hoàn tiền` : "Chưa có phiếu hoàn tiền"}
              </span>
            </div>
            <CardDescription>
              {invoice.refundDue > 0
                ? `Còn ${formatVnd(invoice.refundDue)} trả thừa, kế toán sẽ trả lại bạn hoặc cấn trừ sang hóa đơn còn nợ khác.`
                : "Phần trả thừa của hóa đơn này đã được xử lý xong."}
            </CardDescription>
          </CardHeader>
          {invoice.refunds.length > 0 && (
            <CardContent>
              <div className="space-y-3">
                {invoice.refunds.map((refund) => {
                  const isOffset = refund.method === "OFFSET"
                  return (
                    <div
                      key={refund.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">Số phiếu: {refund.refundNumber}</span>
                          <span className="text-xs text-muted-foreground">
                            · {REFUND_METHOD_LABELS[refund.method] ?? refund.method}
                          </span>
                          {/* Người thuê chỉ thấy phiếu đã hủy; chờ duyệt hủy là việc nội bộ */}
                          {refund.status === "CANCELLED" && (
                            <Badge variant="outline" className="h-5 rounded-md px-1.5 text-xs font-medium line-through">
                              Đã hủy
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {isOffset ? "Ngày cấn trừ" : "Ngày hoàn"}: {formatVnDate(refund.refundedOn)}
                          {refund.recipientName ? ` · Người nhận: ${refund.recipientName}` : ""}
                          {refund.referenceCode ? ` · Mã giao dịch: ${refund.referenceCode}` : ""}
                        </p>
                        {refund.targetInvoice && (
                          <p className="text-xs text-muted-foreground">
                            {refund.status === "CANCELLED" ? "Khoản cấn trừ đã hủy, không còn trừ vào hóa đơn" : "Đã trừ vào hóa đơn"}{" "}
                            <Link
                              href={`/me/invoices/${refund.targetInvoice.id}`}
                              className="font-medium text-foreground underline underline-offset-4"
                            >
                              {refund.targetInvoice.code ?? "còn nợ khác"}
                            </Link>
                          </p>
                        )}
                        {refund.note && (
                          <p className="break-words text-xs text-muted-foreground">Ghi chú: {refund.note}</p>
                        )}
                      </div>

                      <span
                        className={
                          refund.status === "CANCELLED"
                            ? "text-base font-semibold text-muted-foreground tabular-nums line-through"
                            : "text-base font-semibold tabular-nums"
                        }
                      >
                        {formatVnd(-refund.amount)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          )}
        </Card>
      )}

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

export function TenantInvoiceDetailClient({ invoiceId }: { invoiceId: string }) {
  return (
    <AuthGate
      breadcrumbs={[
        { label: "Người thuê" },
        { label: "Hóa đơn của tôi", href: "/me/invoices" },
        { label: "Chi tiết hóa đơn" },
      ]}
      allow={(user) => isTenant(user.roles)}
    >
      {() => <TenantInvoiceDetailWorkspace invoiceId={invoiceId} />}
    </AuthGate>
  )
}
