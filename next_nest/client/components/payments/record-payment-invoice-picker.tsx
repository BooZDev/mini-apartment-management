"use client"

import { Search } from "lucide-react"
import { useEffect, useState } from "react"
import { InvoiceStatusBadge, InvoiceTypeBadge } from "@/components/invoices/invoice-status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { usePaymentInvoices } from "@/hooks/use-payments"
import { errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import { formatInvoicePeriodLabel, type InvoiceStatus } from "@/lib/types/billing"
import type { PaymentInvoiceSummary } from "@/lib/types/payments"
import { cn } from "@/lib/utils"

const UNPAID_STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"]

/** Bộ lọc và danh sách hóa đơn để chọn; đặt ở hộp cha để giữ từ khóa khi thu tiếp khoản khác. */
export function useInvoicePicker(enabled: boolean) {
  const [mode, setMode] = useState<"UNPAID" | "ALL">("UNPAID")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const query = usePaymentInvoices(
    {
      q: debouncedSearch || undefined,
      status: mode === "UNPAID" ? UNPAID_STATUSES : undefined,
      sort: "dueDate",
      page: 1,
      pageSize: 30,
    },
    enabled,
  )

  return { mode, setMode, search, setSearch, query }
}

/** Bước 1: tìm và chọn hóa đơn cần thu tiền. */
export function InvoicePicker({
  picker,
  selectedId,
  onSelect,
  error,
}: {
  picker: ReturnType<typeof useInvoicePicker>
  selectedId: string
  onSelect: (invoice: PaymentInvoiceSummary) => void
  error?: string
}) {
  const { query } = picker
  const invoices = query.data?.data ?? []

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-sm font-semibold">
          1. Chọn hóa đơn <span className="text-destructive">*</span>
        </Label>
        <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => picker.setMode("UNPAID")}
            className={cn(
              "rounded-md px-2.5 py-1 font-medium transition-colors",
              picker.mode === "UNPAID"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Còn nợ
          </button>
          <button
            type="button"
            onClick={() => picker.setMode("ALL")}
            className={cn(
              "rounded-md px-2.5 py-1 font-medium transition-colors",
              picker.mode === "ALL"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Tất cả hóa đơn
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={picker.search}
          onChange={(e) => picker.setSearch(e.target.value)}
          placeholder="Tìm theo mã hóa đơn (HD-202612-P101) hoặc mã phòng (P101)…"
          className="pl-8"
          aria-label="Tìm hóa đơn theo mã hóa đơn hoặc mã phòng"
        />
      </div>

      <div className="max-h-48 overflow-y-auto rounded-xl border bg-background">
        {query.isPending ? (
          <div className="space-y-2 p-3">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : query.isError ? (
          <div className="flex items-center justify-between gap-2 p-3 text-xs text-destructive">
            <span>{errorMessage(query.error, "Không tải được danh sách hóa đơn")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : invoices.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground">
            {picker.mode === "UNPAID"
              ? "Không có hóa đơn nào còn nợ khớp với từ khóa."
              : "Không tìm thấy hóa đơn nào."}
          </div>
        ) : (
          <div className="divide-y">
            {invoices.map((inv) => {
              const isSelected = selectedId === inv.id
              return (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onSelect(inv)}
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
                    <p
                      className={cn(
                        "text-sm font-bold tabular-nums",
                        inv.balance > 0 ? "text-foreground" : "text-status-success",
                      )}
                    >
                      {formatVnd(inv.balance)}
                    </p>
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

      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  )
}
