"use client"

import {
  ArrowLeft,
  Building2,
  CalendarDays,
  FileDiff,
  FileText,
  Plus,
  ReceiptText,
  Undo2,
  Wallet,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { CreateAdjustmentDialog } from "@/components/billing/create-adjustment-dialog"
import { PaymentDetailDialog } from "@/components/payments/payment-detail-dialog"
import { InvoiceLinesTable } from "@/components/billing/invoice-lines-table"
import { CreateRefundDialog } from "@/components/refunds/create-refund-dialog"
import { RefundDetailDialog } from "@/components/refunds/refund-detail-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useInvoice } from "@/hooks/use-invoices"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatSignedVnd, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { canViewBilling, hasAnyRole, type User } from "@/lib/types/auth"
import { formatBillingPeriod, PAYMENT_METHOD_LABELS, REFUND_METHOD_LABELS, type Refund } from "@/lib/types/billing"
import {
  ApprovalStatusBadge,
  InvoiceStatusBadge,
  InvoiceTypeBadge,
  PaymentStatusBadge,
  RefundStatusBadge,
} from "./invoice-status-badge"

const BREADCRUMBS = [
  { label: "Hóa đơn & Thu phí" },
  { label: "Danh sách hóa đơn", href: "/invoices" },
  { label: "Chi tiết hóa đơn" },
]

export function InvoiceDetailPageClient({ invoiceId }: { invoiceId: string }) {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => canViewBilling(user.roles)}>
      {(user) => <InvoiceDetailContent invoiceId={invoiceId} user={user} />}
    </AuthGate>
  )
}

function InvoiceDetailContent({ invoiceId, user }: { invoiceId: string; user: User }) {
  const invoiceQuery = useInvoice(invoiceId)
  // ADJ-01: Kế toán lập phiếu điều chỉnh ngay trên hóa đơn đang xem
  const canCreateAdjustment = hasAnyRole(user.roles, ["ACCOUNTANT"])
  const [adjustmentOpen, setAdjustmentOpen] = useState(false)
  // REF-01: Kế toán xử lý tiền trả thừa; REF-03: xem, in phiếu hoàn tiền đã lập
  const canCreateRefund = hasAnyRole(user.roles, ["ACCOUNTANT"])
  const [refundOpen, setRefundOpen] = useState(false)
  const [viewingRefund, setViewingRefund] = useState<Refund | null>(null)
  const [refundViewOpen, setRefundViewOpen] = useState(false)
  // PAY-03: mở phiếu thu ngay từ lịch sử thanh toán (xem biên lai, gửi hoặc duyệt yêu cầu hủy)
  const [detailPaymentId, setDetailPaymentId] = useState<string | null>(null)

  if (invoiceQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (invoiceQuery.isError || !invoiceQuery.data) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="outline" size="sm" asChild>
          <Link href="/invoices">
            <ArrowLeft className="mr-1.5 size-4" />
            Quay lại danh sách hóa đơn
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(invoiceQuery.error, "Không tìm thấy hóa đơn")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => invoiceQuery.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const invoice = invoiceQuery.data

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Button type="button" variant="ghost" size="sm" className="-ml-2 h-8 px-2" asChild>
            <Link href={invoice.periodId ? `/invoices?periodId=${invoice.periodId}` : "/invoices"}>
              <ArrowLeft className="mr-1 size-4" />
              Danh sách hóa đơn
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight tabular-nums">{invoice.code}</h1>
            <InvoiceTypeBadge type={invoice.invoiceType} />
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            Phòng <strong className="text-foreground">{invoice.roomCode}</strong> · Người đứng tên:{" "}
            <strong className="text-foreground">{invoice.primaryTenantName}</strong>
            {invoice.period && (
              <>
                {" "}
                · Kỳ <strong className="text-foreground">{formatBillingPeriod(invoice.period)}</strong>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" asChild>
            <Link href={`/contracts/${invoice.contractId}`}>
              <FileText className="mr-1.5 size-4" />
              Xem hợp đồng
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 thẻ số liệu tài chính (API Spec mục 4.3) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Tổng hóa đơn</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{formatVnd(invoice.totalAmount)}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Đã làm tròn đến 1.000 ₫</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Điều chỉnh đã duyệt</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{formatSignedVnd(invoice.adjustmentTotal)}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {invoice.adjustments.length} phiếu điều chỉnh
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Số phải trả</p>
            <p className="mt-1 text-2xl font-bold text-primary tabular-nums">{formatVnd(invoice.amountDue)}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Đã trả: {formatVnd(invoice.paidAmount)}
              {invoice.refundedAmount > 0 && `, đã hoàn lại ${formatVnd(invoice.refundedAmount)}`}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-xs">
          <CardContent className="py-4">
            <p className="text-xs font-medium text-muted-foreground">Còn nợ</p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                invoice.balance > 0 ? "text-status-danger" : "text-status-success"
              }`}
            >
              {formatVnd(invoice.balance)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {invoice.refundDue > 0
                ? `Trả thừa ${formatVnd(invoice.refundDue)}, đang chờ hoàn lại`
                : `Hạn: ${formatVnDate(invoice.dueDate)}`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Thông tin kỳ & lịch thu */}
      <Card className="gap-4 rounded-2xl shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="size-4 text-primary" />
            Thông tin hóa đơn
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">Phòng</dt>
              <dd className="text-sm font-semibold">{invoice.roomCode}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">Người đứng tên hợp đồng</dt>
              <dd className="text-sm font-semibold">{invoice.primaryTenantName}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">Kỳ hóa đơn</dt>
              <dd className="text-sm font-semibold tabular-nums">
                {invoice.period
                  ? formatBillingPeriod(invoice.period)
                  : invoice.coverageFrom && invoice.coverageTo
                    ? `${formatVnDate(invoice.coverageFrom)} đến ${formatVnDate(invoice.coverageTo)}`
                    : EMPTY}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-xs font-medium text-muted-foreground">Ngày phát hành</dt>
              <dd className="text-sm font-semibold tabular-nums">{formatVnDateTime(invoice.issuedAt)}</dd>
            </div>
            <div className="space-y-1">
              <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <CalendarDays className="size-3.5" />
                Ngày thu
              </dt>
              <dd className="text-sm font-semibold tabular-nums">{formatVnDate(invoice.billingDate)}</dd>
            </div>
            <div className="space-y-1">
              <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <CalendarDays className="size-3.5" />
                Hạn thanh toán
              </dt>
              <dd className="text-sm font-semibold tabular-nums">{formatVnDate(invoice.dueDate)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Bảng chi tiết dòng hóa đơn đã chụp (BR-19, AC-15-07) */}
      <Card className="gap-4 rounded-2xl shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ReceiptText className="size-4 text-primary" />
            Chi tiết các khoản thu
          </CardTitle>
          <CardDescription>
            Đơn giá, số lượng và chỉ số được chốt cố định tại thời điểm phát hành; thay đổi bảng giá sau đó không làm
            thay đổi hóa đơn này.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InvoiceLinesTable
            lines={invoice.lines}
            subtotal={invoice.subtotal}
            roundingAmount={invoice.roundingAmount}
            totalAmount={invoice.totalAmount}
          />
        </CardContent>
      </Card>

      {/* Phiếu điều chỉnh theo dữ liệu INV-02; Kế toán lập phiếu mới (ADJ-01) */}
      <Card className="gap-4 rounded-2xl shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileDiff className="size-4 text-primary" />
            Phiếu điều chỉnh ({invoice.adjustments.length})
          </CardTitle>
          <CardDescription>
            Chỉ các phiếu ở trạng thái Đã duyệt mới được cộng/trừ vào số phải trả của hóa đơn.
          </CardDescription>
          {canCreateAdjustment && (
            <CardAction>
              <Button type="button" variant="outline" size="sm" onClick={() => setAdjustmentOpen(true)}>
                <Plus className="mr-1.5 size-4" />
                Lập phiếu điều chỉnh
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {invoice.adjustments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có phiếu điều chỉnh nào cho hóa đơn này.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Lý do</TableHead>
                    <TableHead>Người lập</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.adjustments.map((adj) => (
                    <TableRow key={adj.id}>
                      <TableCell>
                        <div className="font-medium">{adj.reason}</div>
                        {adj.decisionNote && (
                          <div className="text-xs text-muted-foreground">Ghi chú duyệt: {adj.decisionNote}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{adj.requestedBy.fullName}</div>
                        <div className="text-muted-foreground">{formatVnDateTime(adj.requestedAt)}</div>
                      </TableCell>
                      <TableCell>
                        <ApprovalStatusBadge status={adj.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatSignedVnd(adj.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lịch sử thanh toán (chỉ xem theo dữ liệu INV-02) */}
      <Card className="gap-4 rounded-2xl shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="size-4 text-primary" />
            Lịch sử thanh toán ({invoice.payments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {invoice.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Hóa đơn chưa có lần thanh toán nào.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Số biên lai</TableHead>
                    <TableHead>Ngày nộp</TableHead>
                    <TableHead>Hình thức</TableHead>
                    <TableHead>Người nộp</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setDetailPaymentId(payment.id)}
                          className="rounded-sm font-medium tabular-nums underline-offset-4 hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          aria-label={`Xem phiếu thu ${payment.receiptNumber}`}
                        >
                          {payment.receiptNumber}
                        </button>
                      </TableCell>
                      <TableCell className="tabular-nums">{formatVnDate(payment.paidOn)}</TableCell>
                      <TableCell>
                        <div>{PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}</div>
                        {payment.referenceCode && (
                          <div className="text-xs text-muted-foreground">Mã GD: {payment.referenceCode}</div>
                        )}
                      </TableCell>
                      <TableCell>{payment.payer.name}</TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={payment.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatVnd(payment.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Phiếu hoàn tiền trả thừa theo dữ liệu INV-02; Kế toán lập phiếu mới (REF-01) */}
      {(invoice.refunds.length > 0 || invoice.refundDue > 0) && (
        <Card className="gap-4 rounded-2xl shadow-xs">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Undo2 className="size-4 text-primary" />
              Hoàn tiền trả thừa ({invoice.refunds.length})
            </CardTitle>
            <CardDescription>
              {invoice.refundDue > 0
                ? `Còn ${formatVnd(invoice.refundDue)} trả thừa chưa hoàn: trả lại người thuê hoặc cấn trừ sang hóa đơn còn nợ khác của cùng hợp đồng.`
                : "Phần trả thừa của hóa đơn này đã được xử lý xong."}
            </CardDescription>
            {canCreateRefund && invoice.refundDue > 0 && (
              <CardAction>
                <Button type="button" variant="outline" size="sm" onClick={() => setRefundOpen(true)}>
                  <Plus className="mr-1.5 size-4" />
                  Lập phiếu hoàn tiền
                </Button>
              </CardAction>
            )}
          </CardHeader>
          {invoice.refunds.length > 0 && (
            <CardContent>
              <div className="overflow-hidden rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Số phiếu</TableHead>
                      <TableHead>Ngày</TableHead>
                      <TableHead>Cách hoàn</TableHead>
                      <TableHead>Người lập</TableHead>
                      <TableHead className="text-right">Số tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.refunds.map((refund) => (
                      <TableRow key={refund.id}>
                        <TableCell className="whitespace-nowrap">
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto px-0 font-medium tabular-nums"
                            aria-label={`Xem phiếu ${refund.refundNumber}`}
                            onClick={() => {
                              setViewingRefund(refund)
                              setRefundViewOpen(true)
                            }}
                          >
                            {refund.refundNumber}
                          </Button>
                          {refund.status && refund.status !== "VALID" && (
                            <div className="mt-0.5"><RefundStatusBadge status={refund.status} /></div>
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums">{formatVnDate(refund.refundedOn)}</TableCell>
                        <TableCell>
                          <div>{REFUND_METHOD_LABELS[refund.method] ?? refund.method}</div>
                          {refund.targetInvoice && (
                            <div className="text-xs text-muted-foreground">
                              Trừ vào hóa đơn{" "}
                              <Link
                                href={`/invoices/${refund.targetInvoice.id}`}
                                className="font-medium text-foreground underline underline-offset-4"
                              >
                                {refund.targetInvoice.code ?? "còn nợ khác"}
                              </Link>
                            </div>
                          )}
                          {refund.recipientName && (
                            <div className="text-xs text-muted-foreground">Người nhận: {refund.recipientName}</div>
                          )}
                          {refund.referenceCode && (
                            <div className="text-xs text-muted-foreground">Mã GD: {refund.referenceCode}</div>
                          )}
                          {refund.note && (
                            <div className="text-xs wrap-break-word text-muted-foreground">Ghi chú: {refund.note}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>{refund.recordedBy?.fullName ?? EMPTY}</div>
                          <div className="text-muted-foreground">{formatVnDateTime(refund.recordedAt)}</div>
                        </TableCell>
                        <TableCell
                          className={
                            refund.status === "CANCELLED"
                              ? "text-right font-semibold text-muted-foreground tabular-nums line-through"
                              : "text-right font-semibold tabular-nums"
                          }
                        >
                          {formatSignedVnd(-refund.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {canCreateAdjustment && (
        <CreateAdjustmentDialog open={adjustmentOpen} onOpenChange={setAdjustmentOpen} invoice={invoice} />
      )}
      {canCreateRefund && <CreateRefundDialog open={refundOpen} onOpenChange={setRefundOpen} invoice={invoice} />}
      <RefundDetailDialog refund={viewingRefund} open={refundViewOpen} onOpenChange={setRefundViewOpen} />

      <PaymentDetailDialog
        paymentId={detailPaymentId}
        onOpenChange={(open) => {
          if (!open) setDetailPaymentId(null)
        }}
      />

    </div>
  )
}
