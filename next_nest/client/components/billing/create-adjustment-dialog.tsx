"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Search } from "lucide-react"
import { useEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { InvoiceStatusBadge, InvoiceTypeBadge } from "@/components/invoices/invoice-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { MoneyInput } from "@/components/ui/money-input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useCreateAdjustment } from "@/hooks/use-adjustments"
import { useInvoices } from "@/hooks/use-invoices"
import { errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import { adjustmentSchema, type AdjustmentFormValues } from "@/lib/types/adjustments"
import { formatInvoicePeriodLabel, type InvoiceSummary } from "@/lib/types/billing"
import { cn } from "@/lib/utils"

const SEARCH_PAGE_SIZE = 20

/**
 * ADJ-01: Kế toán lập phiếu điều chỉnh. Mở từ trang Phiếu điều chỉnh (tìm hóa đơn theo mã hóa đơn hoặc mã phòng)
 * hoặc từ Chi tiết hóa đơn (hóa đơn chọn sẵn).
 */
export function CreateAdjustmentDialog({
  open,
  onOpenChange,
  invoice,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoice?: InvoiceSummary | null
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <CreateAdjustmentDialogBody
          key={invoice?.id ?? "new"}
          presetInvoice={invoice ?? null}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  )
}

function InvoiceSummaryCard({ invoice }: { invoice: InvoiceSummary }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border bg-muted/30 px-3 py-2.5">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold tabular-nums">{invoice.code}</span>
          <InvoiceTypeBadge type={invoice.invoiceType} />
        </div>
        <p className="truncate text-xs text-muted-foreground">
          Phòng <strong className="text-foreground">{invoice.roomCode}</strong> · {invoice.primaryTenantName} ·{" "}
          {formatInvoicePeriodLabel(invoice)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-xs text-muted-foreground">Phải trả hiện tại</p>
        <p className="text-sm font-bold tabular-nums">{formatVnd(invoice.amountDue)}</p>
      </div>
    </div>
  )
}

function CreateAdjustmentDialogBody({
  presetInvoice,
  onClose,
}: {
  presetInvoice: InvoiceSummary | null
  onClose: () => void
}) {
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceSummary | null>(presetInvoice)
  const createMutation = useCreateAdjustment()

  const form = useForm<AdjustmentFormValues>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { invoiceId: presetInvoice?.id ?? "", amount: "", reason: "" },
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const invoicesQuery = useInvoices(
    { q: debouncedSearch || undefined, page: 1, pageSize: SEARCH_PAGE_SIZE },
    !presetInvoice,
  )
  const invoices = invoicesQuery.data?.data ?? []
  const totalInvoices = invoicesQuery.data?.meta.totalItems ?? 0

  const selectInvoice = (inv: InvoiceSummary) => {
    setSelectedInvoice(inv)
    form.setValue("invoiceId", inv.id, { shouldValidate: true })
  }

  const onSubmit = (values: AdjustmentFormValues) => {
    createMutation.mutate(
      { invoiceId: values.invoiceId, payload: { amount: Number(values.amount), reason: values.reason.trim() } },
      {
        onSuccess: (adjustment) => {
          toast.success(`Đã lập phiếu điều chỉnh cho ${adjustment.invoiceCode}, đang chờ duyệt`)
          onClose()
        },
      },
    )
  }

  const { errors } = form.formState

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Lập phiếu điều chỉnh</DialogTitle>
        <DialogDescription>
          Nhập số dương để cộng thêm, số âm để giảm trừ. Phiếu chỉ được cộng, trừ vào hóa đơn sau khi Quản lý hoặc Chủ
          nhà duyệt.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-2">
          {presetInvoice ? (
            <>
              <p className="text-sm font-medium">Hóa đơn</p>
              <InvoiceSummaryCard invoice={presetInvoice} />
            </>
          ) : (
            <>
              <Label htmlFor="adjustment-invoice-search">
                Hóa đơn đã phát hành <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="adjustment-invoice-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo mã hóa đơn (HD-202612-P101) hoặc mã phòng (P101)"
                  className="pl-8"
                  aria-invalid={Boolean(errors.invoiceId)}
                  aria-describedby={errors.invoiceId ? "adjustment-invoice-error" : undefined}
                />
              </div>

              <div className="max-h-52 overflow-y-auto rounded-xl border bg-background">
                {invoicesQuery.isPending ? (
                  <div className="space-y-2 p-3">
                    <Skeleton className="h-11 w-full" />
                    <Skeleton className="h-11 w-full" />
                  </div>
                ) : invoicesQuery.isError ? (
                  <div className="flex items-center justify-between gap-2 p-3 text-xs text-destructive">
                    <span>{errorMessage(invoicesQuery.error, "Không tải được danh sách hóa đơn")}</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => invoicesQuery.refetch()}>
                      Thử lại
                    </Button>
                  </div>
                ) : invoices.length === 0 ? (
                  <p className="p-4 text-center text-xs text-muted-foreground">
                    Không tìm thấy hóa đơn nào khớp với từ khóa.
                  </p>
                ) : (
                  <div className="divide-y">
                    {invoices.map((inv) => {
                      const isSelected = selectedInvoice?.id === inv.id
                      return (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => selectInvoice(inv)}
                          aria-pressed={isSelected}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50",
                            isSelected && "bg-primary/5 ring-1 ring-inset ring-primary/40",
                          )}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold tabular-nums">{inv.code}</span>
                              <InvoiceTypeBadge type={inv.invoiceType} />
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              Phòng <strong className="text-foreground">{inv.roomCode}</strong> ·{" "}
                              {inv.primaryTenantName} · {formatInvoicePeriodLabel(inv)}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold tabular-nums">{formatVnd(inv.amountDue)}</p>
                            <div className="mt-0.5 flex justify-end">
                              <InvoiceStatusBadge status={inv.status} className="h-5 px-1.5 text-[11px]" />
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
              {totalInvoices > invoices.length && invoices.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Đang hiện {invoices.length} trên {totalInvoices} hóa đơn mới nhất, gõ mã để tìm hóa đơn khác.
                </p>
              )}
              {errors.invoiceId && (
                <p id="adjustment-invoice-error" className="text-xs font-medium text-destructive">
                  {errors.invoiceId.message}
                </p>
              )}
              {selectedInvoice && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Đã chọn</p>
                  <InvoiceSummaryCard invoice={selectedInvoice} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adjustment-amount">
            Số tiền điều chỉnh (đồng) <span className="text-destructive">*</span>
          </Label>
          <Controller
            control={form.control}
            name="amount"
            render={({ field }) => (
              <MoneyInput
                id="adjustment-amount"
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
                allowNegative
                placeholder="Ví dụ: -200.000 hoặc 150.000"
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? "adjustment-amount-error" : undefined}
              />
            )}
          />
          {errors.amount && (
            <p id="adjustment-amount-error" className="text-xs font-medium text-destructive">
              {errors.amount.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adjustment-reason">
            Lý do điều chỉnh (5 đến 500 ký tự) <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="adjustment-reason"
            rows={3}
            placeholder="Ví dụ: Ghi nhầm chỉ số điện thừa 50 số"
            aria-invalid={Boolean(errors.reason)}
            aria-describedby={errors.reason ? "adjustment-reason-error" : undefined}
            {...form.register("reason")}
          />
          {errors.reason && (
            <p id="adjustment-reason-error" className="text-xs font-medium text-destructive">
              {errors.reason.message}
            </p>
          )}
        </div>

        {createMutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>
              {errorMessage(createMutation.error, "Không lập được phiếu điều chỉnh, vui lòng thử lại")}
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={createMutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Đang gửi..." : "Gửi phiếu chờ duyệt"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
