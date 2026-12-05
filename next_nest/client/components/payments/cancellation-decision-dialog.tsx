"use client"

import { useQueryClient } from "@tanstack/react-query"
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
import { paymentKeys, useDecideCancellationRequest } from "@/hooks/use-payments"
import { errorCode, errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import type { CancellationRequest } from "@/lib/types/payments"

const NOTE_MAX = 500

/**
 * PAY-07 duyệt hủy (hỏi xác nhận vì không hoàn tác được, ghi chú không bắt buộc)
 * và PAY-08 từ chối hủy (bắt buộc lý do).
 */
export function CancellationDecisionDialog({
  request,
  decision,
  onOpenChange,
}: {
  request: CancellationRequest | null
  decision: "approve" | "reject"
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const mutation = useDecideCancellationRequest()
  const [note, setNote] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)
  const isApprove = decision === "approve"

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
            isApprove ? `Đã duyệt hủy ${request.receiptNumber}` : `Đã từ chối yêu cầu hủy ${request.receiptNumber}`,
          )
          setNote("")
          mutation.reset()
          onOpenChange(false)
        },
        onError: (error) => {
          // Người khác vừa xử lý yêu cầu này: tải lại danh sách để thấy trạng thái mới
          if (errorCode(error) === "REQUEST_ALREADY_PROCESSED") {
            void queryClient.invalidateQueries({ queryKey: paymentKeys.all })
          }
        },
      },
    )
  }

  return (
    <AlertDialog open={Boolean(request)} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isApprove
              ? `Duyệt hủy phiếu thu ${request?.receiptNumber ?? ""}?`
              : `Từ chối yêu cầu hủy ${request?.receiptNumber ?? ""}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isApprove
              ? `Phiếu thu ${formatVnd(request?.amount ?? 0)} chuyển sang Đã hủy, hóa đơn ${request?.invoiceCode ?? ""} được tính lại số còn nợ. Thao tác này không hoàn tác được.`
              : "Phiếu thu trở lại Hợp lệ và vẫn được tính vào số đã trả."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {request && (
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Lý do hủy: </span>
            {request.reason}
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="cancellation-decision-note">{isApprove ? "Ghi chú (không bắt buộc)" : "Lý do từ chối"}</Label>
          <Textarea
            id="cancellation-decision-note"
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) setNoteError(null)
            }}
            aria-invalid={Boolean(noteError)}
            aria-describedby={noteError ? "cancellation-decision-note-error" : undefined}
          />
          {noteError && (
            <p id="cancellation-decision-note-error" role="alert" className="text-xs font-medium text-destructive">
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
            {mutation.isPending ? "Đang xử lý..." : isApprove ? "Duyệt hủy" : "Từ chối"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
