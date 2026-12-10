"use client"

import { AlertCircle } from "lucide-react"
import { useRef, useState } from "react"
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
import { useDecideMeterReplacement } from "@/hooks/use-meter-replacements"
import { errorCode, errorMessage, errorStatus } from "@/lib/api"
import { formatVnDate } from "@/lib/format"
import { formatPeriod } from "@/lib/types/contracts"
import { METER_LABELS, METER_UNITS, type MeterReplacementRecord } from "@/lib/types/meter-reading"

const NOTE_MAX = 500

function decisionError(error: unknown) {
  const code = errorCode(error)
  if (code === "SELF_APPROVAL_NOT_ALLOWED") return "Bạn không thể tự duyệt phiếu do chính mình lập. Nhờ Chủ nhà khác duyệt."
  if (code === "REQUEST_ALREADY_PROCESSED") return "Phiếu đã được xử lý. Danh sách đã tải lại trạng thái mới nhất."
  if (code === "METER_READING_LOCKED") return "Hóa đơn kỳ này của phòng đã phát hành nên không duyệt được phiếu. Hãy dùng phiếu điều chỉnh."
  if (errorStatus(error) === 403) return "Bạn không có quyền duyệt phiếu thay công tơ."
  return errorMessage(error, "Không xử lý được phiếu, vui lòng thử lại")
}

/** MTR-05 duyệt (ghi chú không bắt buộc, không hoàn tác được) và MTR-06 từ chối (bắt buộc lý do). */
export function ReplacementDecisionDialog({
  open,
  replacement,
  decision,
  onOpenChange,
}: {
  open: boolean
  /** Giữ phiếu cuối cùng cả khi đã đóng để nội dung không đổi trong lúc hộp chạy hiệu ứng đóng. */
  replacement: MeterReplacementRecord | null
  decision: "approve" | "reject"
  onOpenChange: (open: boolean) => void
}) {
  const mutation = useDecideMeterReplacement()
  const [note, setNote] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const isApprove = decision === "approve"
  const meter = replacement ? METER_LABELS[replacement.meterType].toLowerCase() : ""
  const subject = replacement ? `${meter} phòng ${replacement.roomCode}` : ""

  const close = () => {
    if (mutation.isPending) return
    setNote("")
    setNoteError(null)
    mutation.reset()
    onOpenChange(false)
  }

  const confirm = () => {
    if (!replacement || mutation.isPending) return
    const trimmed = note.trim()
    if (!isApprove && !trimmed) {
      setNoteError("Cần ghi lý do từ chối")
      noteRef.current?.focus()
      return
    }
    setNoteError(null)
    mutation.mutate(
      { replacementId: replacement.id, decision, note: trimmed || undefined },
      {
        onSuccess: (result) => {
          if (!isApprove) toast.success(`Đã từ chối phiếu thay công tơ ${subject}`)
          else if (result.readingCleared) {
            toast.success(`Đã duyệt phiếu thay công tơ ${subject}`, {
              description: `Chỉ số ${meter} kỳ ${formatPeriod(replacement.period)} đã ghi trước đó được xóa, Quản lý cần ghi lại theo công tơ mới.`,
            })
          } else toast.success(`Đã duyệt phiếu thay công tơ ${subject}`)
          setNote("")
          mutation.reset()
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isApprove ? `Duyệt phiếu thay công tơ ${subject}?` : `Từ chối phiếu thay công tơ ${subject}?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isApprove
              ? `Chỉ số ${meter} kỳ ${replacement ? formatPeriod(replacement.period) : ""} đã ghi (nếu có) là của công tơ cũ nên sẽ bị xóa để Quản lý ghi lại theo công tơ mới. Thao tác này không hoàn tác được.`
              : "Quản lý ghi chỉ số như bình thường hoặc lập lại phiếu khác nếu cần."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {replacement && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <dt className="text-muted-foreground">Ngày thay</dt>
            <dd className="tabular-nums">{formatVnDate(replacement.replacedOn)}</dd>
            <dt className="text-muted-foreground">Công tơ cũ</dt>
            <dd className="tabular-nums">chỉ số cuối {replacement.oldFinalReading} {METER_UNITS[replacement.meterType]}</dd>
            <dt className="text-muted-foreground">Công tơ mới</dt>
            <dd className="tabular-nums">bắt đầu từ {replacement.newStartReading} {METER_UNITS[replacement.meterType]}</dd>
            <dt className="text-muted-foreground">Lý do</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere">{replacement.reason}</dd>
          </dl>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="replacement-decision-note">{isApprove ? "Ghi chú (không bắt buộc)" : "Lý do từ chối *"}</Label>
          <Textarea
            ref={noteRef}
            id="replacement-decision-note"
            name="note"
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            disabled={mutation.isPending}
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) setNoteError(null)
            }}
            aria-invalid={Boolean(noteError)}
            aria-describedby={noteError ? "replacement-decision-note-error" : undefined}
          />
          {noteError && (
            <p id="replacement-decision-note-error" role="alert" className="text-xs font-medium text-destructive">
              {noteError}
            </p>
          )}
        </div>

        {mutation.isError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{decisionError(mutation.error)}</AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Đóng</AlertDialogCancel>
          {/* Nút thường để hộp không tự đóng trước khi có kết quả */}
          <Button type="button" variant={isApprove ? "default" : "destructive"} onClick={confirm} disabled={mutation.isPending}>
            {mutation.isPending ? "Đang xử lý…" : isApprove ? "Duyệt phiếu" : "Từ chối phiếu"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
