"use client"

import { AlertCircle } from "lucide-react"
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useRequestRefundCancellation } from "@/hooks/use-refunds"
import { errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import type { Refund } from "@/lib/types/billing"

const REASON_MIN = 5
const REASON_MAX = 500

/** Kế toán gửi yêu cầu hủy một phiếu hoàn tiền lập sai, chờ Quản lý hoặc Chủ nhà duyệt. */
export function RequestRefundCancellationDialog({
  refund,
  open,
  onOpenChange,
}: {
  refund: Refund
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [reason, setReason] = useState("")
  const [reasonError, setReasonError] = useState<string | null>(null)
  const mutation = useRequestRefundCancellation()

  const close = (next: boolean) => {
    if (mutation.isPending) return
    if (!next) {
      setReason("")
      setReasonError(null)
      mutation.reset()
    }
    onOpenChange(next)
  }

  const submit = () => {
    const trimmed = reason.trim()
    if (trimmed.length < REASON_MIN || trimmed.length > REASON_MAX) {
      setReasonError(`Lý do cần từ ${REASON_MIN} đến ${REASON_MAX} ký tự`)
      return
    }
    setReasonError(null)
    mutation.mutate(
      { refundId: refund.id, reason: trimmed },
      {
        onSuccess: () => {
          toast.success(`Đã gửi yêu cầu hủy phiếu hoàn ${refund.refundNumber}`)
          setReason("")
          mutation.reset()
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gửi yêu cầu hủy phiếu hoàn tiền</DialogTitle>
          <DialogDescription>
            Phiếu {refund.refundNumber}, số tiền {formatVnd(refund.amount)}. Phiếu vẫn được tính vào số đã hoàn cho đến
            khi Quản lý hoặc Chủ nhà duyệt.
            {refund.targetInvoice
              ? ` Duyệt hủy thì khoản cấn trừ ở hóa đơn ${refund.targetInvoice.code ?? "được cấn trừ"} cũng hủy theo, hóa đơn đó nợ lại.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="refund-cancel-reason">Lý do hủy</Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {reason.trim().length}/{REASON_MAX}
              </span>
            </div>
            <Textarea
              id="refund-cancel-reason"
              rows={3}
              maxLength={REASON_MAX}
              placeholder="Ví dụ: Lập nhầm, người thuê chưa nhận tiền…"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                if (reasonError) setReasonError(null)
              }}
              aria-invalid={Boolean(reasonError)}
              aria-describedby={reasonError ? "refund-cancel-reason-error" : undefined}
            />
            {reasonError && (
              <p id="refund-cancel-reason-error" role="alert" className="text-xs font-medium text-destructive">
                {reasonError}
              </p>
            )}
          </div>

          {mutation.isError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{errorMessage(mutation.error, "Không gửi được yêu cầu hủy, vui lòng thử lại")}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => close(false)}>
              Đóng
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Đang gửi…" : "Gửi yêu cầu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
