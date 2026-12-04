"use client"

import { AlertCircle, AlertTriangle, Send } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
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
import { useIssueInvoices } from "@/hooks/use-billing"
import { errorMessage } from "@/lib/api"
import { formatVnd, formatVnDate } from "@/lib/format"
import { formatBillingPeriod, type IssueInvoicesResult, type PreviewRoom } from "@/lib/types/billing"

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `issue-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function IssueConfirmDialog({
  open,
  onOpenChange,
  periodId,
  periodCode,
  billingDate,
  dueDate,
  selectedRooms,
  allReadySelected,
  skippedCount,
  onIssued,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  periodId: string
  periodCode: string
  billingDate?: string
  dueDate: string
  selectedRooms: PreviewRoom[]
  allReadySelected: boolean
  skippedCount: number
  onIssued: (result: IssueInvoicesResult) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <IssueConfirmDialogContent
          key={`${periodId}-${selectedRooms.map((r) => r.roomId).join(",")}`}
          periodId={periodId}
          periodCode={periodCode}
          billingDate={billingDate}
          dueDate={dueDate}
          selectedRooms={selectedRooms}
          allReadySelected={allReadySelected}
          skippedCount={skippedCount}
          onClose={() => onOpenChange(false)}
          onIssued={onIssued}
        />
      )}
    </Dialog>
  )
}

function IssueConfirmDialogContent({
  periodId,
  periodCode,
  billingDate,
  dueDate,
  selectedRooms,
  allReadySelected,
  skippedCount,
  onClose,
  onIssued,
}: {
  periodId: string
  periodCode: string
  billingDate?: string
  dueDate: string
  selectedRooms: PreviewRoom[]
  allReadySelected: boolean
  skippedCount: number
  onClose: () => void
  onIssued: (result: IssueInvoicesResult) => void
}) {
  // Sinh Idempotency-Key mới mỗi lần mở hộp xác nhận (API Spec mục 2.7 & BIL-05)
  const [idempotencyKey] = useState(createIdempotencyKey)
  const [serverError, setServerError] = useState<string | null>(null)
  const issueMutation = useIssueInvoices()

  const totalAmount = selectedRooms.reduce((sum, room) => sum + room.totalAmount, 0)

  const handleConfirm = async () => {
    setServerError(null)
    try {
      const payload = allReadySelected ? {} : { roomIds: selectedRooms.map((room) => room.roomId) }
      const result = await issueMutation.mutateAsync({
        periodId,
        payload,
        idempotencyKey,
      })

      if (result.issued.length > 0) {
        toast.success(`Đã phát hành ${result.issued.length} hóa đơn kỳ ${formatBillingPeriod(periodCode)}`)
      } else {
        toast.info("Không có hóa đơn mới nào được phát hành")
      }
      onIssued(result)
      onClose()
    } catch (err) {
      setServerError(errorMessage(err, "Không thể phát hành hóa đơn, vui lòng thử lại"))
    }
  }

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Send className="size-5 text-primary" />
          Xác nhận phát hành hóa đơn kỳ {formatBillingPeriod(periodCode)}
        </DialogTitle>
        <DialogDescription>
          Hệ thống sẽ tính lại số liệu mới nhất tại thời điểm phát hành, lưu hóa đơn chính thức và gửi thông báo cho
          người thuê.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {serverError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/40 p-3.5 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Số phòng phát hành</p>
            <p className="mt-0.5 text-base font-bold tabular-nums">{selectedRooms.length} phòng</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Tổng tiền dự kiến</p>
            <p className="mt-0.5 text-base font-bold text-primary tabular-nums">{formatVnd(totalAmount)}</p>
          </div>
          {billingDate && (
            <div>
              <p className="text-xs text-muted-foreground">Ngày thu</p>
              <p className="mt-0.5 font-medium tabular-nums">{formatVnDate(billingDate)}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-muted-foreground">Hạn thanh toán</p>
            <p className="mt-0.5 font-medium tabular-nums">{formatVnDate(dueDate)}</p>
          </div>
        </div>

        {!allReadySelected && selectedRooms.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Phòng được chọn:{" "}
            <strong className="text-foreground">{selectedRooms.map((r) => r.roomCode).join(", ")}</strong>.
          </p>
        )}

        {skippedCount > 0 && (
          <Alert className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
            <AlertTriangle className="size-4" />
            <AlertDescription>
              Có <strong>{skippedCount} phòng thiếu dữ liệu</strong> sẽ bị bỏ qua và không phát hành hóa đơn trong đợt
              này. Bạn có thể bổ sung chỉ số/đơn giá rồi phát hành bổ sung sau.
            </AlertDescription>
          </Alert>
        )}

        <p className="text-xs text-muted-foreground">
          Lưu ý: Sau khi phát hành, hóa đơn sẽ chốt cố định các dòng khoản thu và{" "}
          <strong>khóa chỉ số điện, nước</strong> của các phòng đó trong kỳ. Nếu cần sửa sai sau phát hành, Kế toán sẽ
          lập phiếu điều chỉnh.
        </p>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={issueMutation.isPending}>
          Quay lại xem trước
        </Button>
        <Button
          type="button"
          onClick={handleConfirm}
          disabled={issueMutation.isPending || selectedRooms.length === 0}
        >
          <Send className="mr-1.5 size-4" />
          {issueMutation.isPending ? "Đang phát hành..." : `Phát hành (${selectedRooms.length} phòng)`}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
