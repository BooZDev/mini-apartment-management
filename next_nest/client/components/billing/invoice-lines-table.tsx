import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatVnd } from "@/lib/format"
import { STATUS_TONE } from "@/lib/status-tone"
import { CALCULATION_METHOD_LABELS, type InvoiceLine } from "@/lib/types/billing"
import { cn } from "@/lib/utils"

function formatSignedVnd(amount: number): string {
  if (amount > 0) return `+${formatVnd(amount)}`
  if (amount < 0) return `-${formatVnd(Math.abs(amount))}`
  return formatVnd(0)
}

/** Bảng chi tiết các dòng khoản thu, dùng chung cho Bản xem trước (BIL-04) và Chi tiết hóa đơn (INV-02). */
export function InvoiceLinesTable({
  lines,
  subtotal,
  roundingAmount,
  totalAmount,
  compact = false,
}: {
  lines: InvoiceLine[]
  subtotal: number
  roundingAmount: number
  totalAmount: number
  compact?: boolean
}) {
  if (lines.length === 0) {
    return (
      <div className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
        Không có dòng khoản thu nào.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead>Khoản thu</TableHead>
            <TableHead>Chi tiết tính</TableHead>
            <TableHead className="text-right">Số lượng</TableHead>
            <TableHead className="text-right">Đơn giá</TableHead>
            <TableHead className="text-right">Thành tiền</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line, index) => {
            const hasMeter = line.previousReading !== null && line.currentReading !== null
            const hasProration = line.daysCharged !== null && line.daysInPeriod !== null
            return (
              <TableRow key={`${line.chargeTypeId ?? "manual"}-${line.description}-${index}`}>
                <TableCell className={compact ? "py-2" : undefined}>
                  <div className="font-medium">{line.description}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {CALCULATION_METHOD_LABELS[line.calculationMethod] ?? line.calculationMethod}
                  </div>
                </TableCell>
                <TableCell className={compact ? "py-2" : undefined}>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {hasMeter && (
                      <Badge variant="secondary" className="font-normal tabular-nums">
                        Chỉ số: {line.previousReading!.toLocaleString("vi-VN")} đến{" "}
                        {line.currentReading!.toLocaleString("vi-VN")}
                      </Badge>
                    )}
                    {hasProration && (
                      <Badge
                        variant="outline"
                        className={cn("font-normal tabular-nums", STATUS_TONE.info)}
                      >
                        Lẻ tháng: {line.daysCharged}/{line.daysInPeriod} ngày
                      </Badge>
                    )}
                    {!hasMeter && !hasProration && <span>Tròn kỳ</span>}
                  </div>
                </TableCell>
                <TableCell className={`text-right tabular-nums ${compact ? "py-2" : ""}`}>
                  {line.quantity.toLocaleString("vi-VN")} {line.unit}
                </TableCell>
                <TableCell className={`text-right tabular-nums ${compact ? "py-2" : ""}`}>
                  {formatVnd(line.unitPrice)}
                </TableCell>
                <TableCell className={`text-right font-medium tabular-nums ${compact ? "py-2" : ""}`}>
                  {formatVnd(line.amount)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={4} className="text-right text-xs font-normal text-muted-foreground">
              Tổng trước làm tròn
            </TableCell>
            <TableCell className="text-right text-sm font-medium tabular-nums">{formatVnd(subtotal)}</TableCell>
          </TableRow>
          <TableRow>
            <TableCell colSpan={4} className="text-right text-xs font-normal text-muted-foreground">
              Làm tròn đến 1.000 ₫ (gần nhất)
            </TableCell>
            <TableCell className="text-right text-sm tabular-nums">{formatSignedVnd(roundingAmount)}</TableCell>
          </TableRow>
          <TableRow className="bg-primary/5 hover:bg-primary/5">
            <TableCell colSpan={4} className="text-right text-sm font-semibold">
              Tổng hóa đơn
            </TableCell>
            <TableCell className="text-right text-base font-bold text-primary tabular-nums">
              {formatVnd(totalAmount)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  )
}
