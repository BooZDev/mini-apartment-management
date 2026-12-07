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
import { useRequestPaymentCancellation } from "@/hooks/use-payments"
import { errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import type { Payment } from "@/lib/types/payments"

const REASON_MIN = 5
const REASON_MAX = 500

/** PAY-05: Kế toán gửi yêu cầu hủy một phiếu thu ghi sai, chờ Quản lý hoặc Chủ nhà duyệt. */
export function RequestCancellationDialog({
  payment,
  open,
  onOpenChange,
}: {
  payment: Payment
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [reason, setReason] = useState("")
  const [reasonError, setReasonError] = useState<string | null>(null)
  const mutation = useRequestPaymentCancellation()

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
      { paymentId: payment.id, reason: trimmed },
      {
        onSuccess: () => {
          toast.success(`Đã gửi yêu cầu hủy ${payment.receiptNumber}`)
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
          <DialogTitle>Gửi yêu cầu hủy phiếu thu</DialogTitle>
          <DialogDescription>
            Phiếu {payment.receiptNumber}, số tiền {formatVnd(payment.amount)}. Phiếu vẫn được tính vào số đã trả cho
            đến khi Quản lý hoặc Chủ nhà duyệt.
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
              <Label htmlFor="cancel-reason">Lý do hủy</Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {reason.trim().length}/{REASON_MAX}
              </span>
            </div>
            <Textarea
              id="cancel-reason"
              rows={3}
              maxLength={REASON_MAX}
              placeholder="Ví dụ: Ghi nhầm hình thức, khách đã chuyển khoản"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                if (reasonError) setReasonError(null)
              }}
              aria-invalid={Boolean(reasonError)}
              aria-describedby={reasonError ? "cancel-reason-error" : undefined}
            />
            {reasonError && (
              <p id="cancel-reason-error" role="alert" className="text-xs font-medium text-destructive">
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
              {mutation.isPending ? "Đang gửi..." : "Gửi yêu cầu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
