"use client"

import { AlertCircle } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useDecideRefundCancellation } from "@/hooks/use-refunds"
import { errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import type { RefundCancellationRequest } from "@/lib/types/billing"

const NOTE_MAX = 500

/** Duyệt hủy phiếu hoàn (hỏi xác nhận vì không hoàn tác được, ghi chú không bắt buộc) hoặc từ chối (bắt buộc lý do). */
export function RefundCancellationDecisionDialog({
  open,
  request,
  decision,
  onOpenChange,
}: {
  open: boolean
  /** Giữ yêu cầu cuối cùng cả khi đã đóng để nội dung không đổi trong lúc hộp chạy hiệu ứng đóng. */
  request: RefundCancellationRequest | null
  decision: "approve" | "reject"
  onOpenChange: (open: boolean) => void
}) {
  const mutation = useDecideRefundCancellation()
  const [note, setNote] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)
  const isApprove = decision === "approve"
  const isOffset = request?.method === "OFFSET"

  const close = () => {
    if (mutation.isPending) return
    setNote("")
    setNoteError(null)
    mutation.reset()
    onOpenChange(false)
  }

  const confirm = () => {
    if (!request) return
    const trimmed = note.trim()
    if (!isApprove && !trimmed) {
      setNoteError("Cần ghi lý do từ chối")
      return
    }
    setNoteError(null)
    mutation.mutate(
      { requestId: request.id, decision, note: trimmed || undefined },
      {
        onSuccess: () => {
          toast.success(
            isApprove ? `Đã duyệt hủy phiếu hoàn ${request.refundNumber}` : `Đã từ chối yêu cầu hủy ${request.refundNumber}`,
          )
          setNote("")
          mutation.reset()
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isApprove
              ? `Duyệt hủy phiếu hoàn ${request?.refundNumber ?? ""}?`
              : `Từ chối yêu cầu hủy ${request?.refundNumber ?? ""}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isApprove
              ? `Phiếu hoàn ${formatVnd(request?.amount ?? 0)} chuyển sang Đã hủy, hóa đơn ${request?.invoiceCode ?? ""} có lại số trả thừa tương ứng.${isOffset ? " Khoản cấn trừ ở hóa đơn được cấn trừ cũng hủy theo, hóa đơn đó nợ lại." : ""} Thao tác này không hoàn tác được.`
              : "Phiếu hoàn trở lại Hợp lệ và vẫn được tính vào số đã hoàn."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {request && (
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere">
            <span className="text-muted-foreground">Lý do hủy: </span>
            {request.reason}
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="refund-decision-note">{isApprove ? "Ghi chú (không bắt buộc)" : "Lý do từ chối"}</Label>
          <Textarea
            id="refund-decision-note"
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) setNoteError(null)
            }}
            aria-invalid={Boolean(noteError)}
            aria-describedby={noteError ? "refund-decision-note-error" : undefined}
          />
          {noteError && (
            <p id="refund-decision-note-error" role="alert" className="text-xs font-medium text-destructive">
              {noteError}
            </p>
          )}
        </div>

        {mutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMessage(mutation.error, "Không xử lý được yêu cầu, vui lòng thử lại")}</AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Đóng</AlertDialogCancel>
          {/* Nút thường để hộp không tự đóng trước khi có kết quả */}
          <Button type="button" onClick={confirm} disabled={mutation.isPending}>
            {mutation.isPending ? "Đang xử lý…" : isApprove ? "Duyệt hủy" : "Từ chối"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
