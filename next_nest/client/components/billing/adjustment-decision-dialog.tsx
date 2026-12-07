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
import { useDecideAdjustment } from "@/hooks/use-adjustments"
import { errorMessage } from "@/lib/api"
import { formatSignedVnd } from "@/lib/format"
import type { InvoiceAdjustment } from "@/lib/types/billing"

const NOTE_MAX = 500

/**
 * ADJ-03 duyệt phiếu điều chỉnh (hỏi xác nhận vì đổi số phải trả và không hoàn tác được, ghi chú không bắt buộc)
 * và ADJ-04 từ chối (bắt buộc lý do).
 */
export function AdjustmentDecisionDialog({
  open,
  adjustment,
  decision,
  onOpenChange,
}: {
  open: boolean
  /** Giữ phiếu cuối cùng cả khi đã đóng để nội dung không đổi trong lúc hộp chạy hiệu ứng đóng. */
  adjustment: InvoiceAdjustment | null
  decision: "approve" | "reject"
  onOpenChange: (open: boolean) => void
}) {
  const mutation = useDecideAdjustment()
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
    if (!adjustment) return
    const trimmed = note.trim()
    if (!isApprove && !trimmed) {
      setNoteError("Cần ghi lý do từ chối")
      return
    }
    setNoteError(null)
    mutation.mutate(
      { adjustmentId: adjustment.id, decision, note: trimmed || undefined },
      {
        onSuccess: () => {
          toast.success(
            isApprove
              ? `Đã duyệt phiếu điều chỉnh của ${adjustment.invoiceCode}`
              : `Đã từ chối phiếu điều chỉnh của ${adjustment.invoiceCode}`,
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
              ? `Duyệt phiếu điều chỉnh ${adjustment?.invoiceCode ?? ""}?`
              : `Từ chối phiếu điều chỉnh ${adjustment?.invoiceCode ?? ""}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isApprove
              ? `Số phải trả của hóa đơn ${adjustment?.invoiceCode ?? ""} thay đổi ${formatSignedVnd(adjustment?.amount ?? 0)}.${
                  (adjustment?.amount ?? 0) < 0 ? " Nếu thấp hơn số đã trả, hóa đơn chuyển sang Trả thừa." : ""
                } Thao tác này không hoàn tác được.`
              : "Hóa đơn giữ nguyên số tiền hiện tại."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {adjustment && (
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm whitespace-pre-wrap wrap-anywhere">
            <span className="text-muted-foreground">Lý do điều chỉnh: </span>
            {adjustment.reason}
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="adjustment-decision-note">{isApprove ? "Ghi chú (không bắt buộc)" : "Lý do từ chối"}</Label>
          <Textarea
            id="adjustment-decision-note"
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) setNoteError(null)
            }}
            aria-invalid={Boolean(noteError)}
            aria-describedby={noteError ? "adjustment-decision-note-error" : undefined}
          />
          {noteError && (
            <p id="adjustment-decision-note-error" role="alert" className="text-xs font-medium text-destructive">
              {noteError}
            </p>
          )}
        </div>

        {mutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{errorMessage(mutation.error, "Không xử lý được phiếu, vui lòng thử lại")}</AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Đóng</AlertDialogCancel>
          {/* Nút thường để hộp không tự đóng trước khi có kết quả */}
          <Button
            type="button"
            variant={isApprove ? "default" : "destructive"}
            onClick={confirm}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Đang xử lý..." : isApprove ? "Duyệt phiếu" : "Từ chối phiếu"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
