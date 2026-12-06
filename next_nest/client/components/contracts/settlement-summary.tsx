import { InvoiceLinesTable } from "@/components/billing/invoice-lines-table"
import type { SettlementPreview } from "@/lib/api/contract-lifecycle"
import { formatDateRange, formatVnd } from "@/lib/format"

export function SettlementSummary({ preview }: { preview: SettlementPreview }) {
  const amounts = [
    ["Nợ các hóa đơn khác", preview.otherOutstanding],
    ["Tiền cọc", preview.deposit.amount],
    ["Cọc cấn trừ", preview.deposit.applied],
    ["Cọc cần trả lại", preview.deposit.refund],
    ["Công nợ còn lại", preview.remainingDebt],
  ] as const

  return (
    <section className="space-y-3" aria-labelledby="settlement-preview-title">
      <h3 id="settlement-preview-title" className="font-semibold">Xem trước thanh lý</h3>
      {preview.uncoveredFrom && (
        <p className="text-sm text-muted-foreground">
          Khoảng chưa lập hóa đơn tháng {formatDateRange(preview.uncoveredFrom, preview.uncoveredTo)}
        </p>
      )}
      <InvoiceLinesTable
        lines={preview.lines}
        subtotal={preview.subtotal}
        roundingAmount={preview.roundingAmount}
        totalAmount={preview.totalAmount}
        compact
      />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border p-3 text-sm">
        {amounts.map(([label, amount]) => (
          <div key={label} className="col-span-2 flex justify-between gap-3">
            <dt>{label}</dt>
            <dd className="font-medium tabular-nums">{formatVnd(amount)}</dd>
          </div>
        ))}
      </dl>
      {preview.unusedPrepaidRent && (
        <p className="text-sm text-muted-foreground">
          Tiền thuê đã lập hóa đơn cho khoảng {formatDateRange(preview.unusedPrepaidRent.from, preview.unusedPrepaidRent.to)}
          {" là "}{formatVnd(preview.unusedPrepaidRent.amount)}. Đối chiếu điều khoản hoàn tiền trong hợp đồng.
        </p>
      )}
    </section>
  )
}
