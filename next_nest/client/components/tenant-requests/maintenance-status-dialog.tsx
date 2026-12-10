"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateMaintenanceStatus } from "@/hooks/use-tenant-requests"
import { errorCode, errorMessage, errorStatus, fieldErrors } from "@/lib/api"
import type { MaintenanceTargetStatus, TenantRequest } from "@/lib/types/tenant-requests"

/** Tên nút và nội dung hộp thoại cho từng bước chuyển của yêu cầu sửa chữa. */
export const MAINTENANCE_ACTIONS: Record<MaintenanceTargetStatus, { label: string; title: string; description: string; toast: string }> = {
  IN_PROGRESS: {
    label: "Tiếp nhận xử lý",
    title: "Tiếp nhận xử lý yêu cầu?",
    description: "Yêu cầu chuyển sang Đang xử lý. Người thuê thấy trạng thái và phản hồi trong danh sách của mình, bước này không gửi thông báo.",
    toast: "Đã tiếp nhận xử lý yêu cầu",
  },
  DONE: {
    label: "Hoàn thành",
    title: "Đánh dấu yêu cầu đã hoàn thành?",
    description: "Người thuê nhận thông báo yêu cầu đã hoàn thành. Sau bước này không chuyển lại trạng thái được.",
    toast: "Đã hoàn thành yêu cầu",
  },
  REJECTED: {
    label: "Từ chối",
    title: "Từ chối yêu cầu?",
    description: "Người thuê nhận thông báo kèm lý do. Sau bước này không chuyển lại trạng thái được.",
    toast: "Đã từ chối yêu cầu",
  },
}

const CONFLICT_MESSAGE = "Không chuyển được sang trạng thái này vì yêu cầu vừa được cập nhật. Đã tải lại trạng thái mới nhất, vui lòng xem lại."

export function MaintenanceStatusDialog({
  request,
  target,
  onClose,
  onConflict,
}: {
  request: TenantRequest
  target: MaintenanceTargetStatus | null
  onClose: () => void
  onConflict: (message: string) => void
}) {
  const mutation = useUpdateMaintenanceStatus()
  const [note, setNote] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  // Giữ nội dung bước vừa chọn trong lúc hộp thoại chạy hiệu ứng đóng
  const [lastTarget, setLastTarget] = useState(target)
  if (target && target !== lastTarget) setLastTarget(target)
  const current = target ?? lastTarget
  const action = current ? MAINTENANCE_ACTIONS[current] : null
  const isReject = current === "REJECTED"

  const reset = () => {
    setNote("")
    setNoteError(null)
    setSubmitError(null)
  }

  const close = () => {
    if (mutation.isPending) return
    reset()
    onClose()
  }

  const submit = () => {
    if (!target || mutation.isPending) return
    setSubmitError(null)
    if (isReject && !note.trim()) {
      setNoteError("Cần ghi lý do từ chối")
      noteRef.current?.focus()
      return
    }
    setNoteError(null)
    mutation.mutate(
      { requestId: request.id, status: target, responseNote: note },
      {
        onSuccess: () => {
          toast.success(MAINTENANCE_ACTIONS[target].toast)
          reset()
          onClose()
        },
        onError: (error) => {
          if (errorStatus(error) === 409) {
            reset()
            onClose()
            onConflict(CONFLICT_MESSAGE)
            return
          }
          if (errorCode(error) === "VALIDATION_ERROR") {
            const fields = fieldErrors(error)
            const noteField = fields.find((item) => item.field === "responseNote")
            if (noteField) {
              setNoteError(noteField.message)
              requestAnimationFrame(() => noteRef.current?.focus())
              return
            }
          }
          setSubmitError(errorMessage(error, "Không cập nhật được trạng thái yêu cầu. Vui lòng thử lại."))
        },
      },
    )
  }

  return (
    <AlertDialog open={target !== null} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent className="max-h-[90vh] sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{action?.title}</AlertDialogTitle>
          <AlertDialogDescription>{action?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="request-status-note">{isReject ? "Lý do từ chối *" : "Phản hồi cho người thuê (không bắt buộc)"}</Label>
          <Textarea
            ref={noteRef}
            id="request-status-note"
            name="responseNote"
            rows={3}
            maxLength={500}
            value={note}
            disabled={mutation.isPending}
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) setNoteError(null)
            }}
            aria-invalid={Boolean(noteError)}
            aria-describedby={noteError ? "request-status-note-error" : undefined}
          />
          {noteError && <p id="request-status-note-error" className="text-xs font-medium text-destructive">{noteError}</p>}
        </div>
        {submitError && <Alert variant="destructive"><AlertDescription>{submitError}</AlertDescription></Alert>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Đóng</AlertDialogCancel>
          <Button type="button" onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? "Đang lưu…" : action?.label}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
