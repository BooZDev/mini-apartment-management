"use client"

import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DateInput } from "@/components/ui/date-input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useCreateMeterReplacement } from "@/hooks/use-meter-replacements"
import { errorCode, errorMessage, errorStatus, fieldErrors } from "@/lib/api"
import { todayIsoDate } from "@/lib/format"
import { formatPeriod } from "@/lib/types/contracts"
import { METER_LABELS, METER_UNITS, type MeterReadingRow } from "@/lib/types/meter-reading"

const MAX_READING = 2_000_000_000
const READING_PATTERN = /^(0|[1-9]\d*)$/

type Field = "replacedOn" | "oldFinalReading" | "newStartReading" | "reason"
type Errors = Partial<Record<Field | "form", string>>
const FIELD_IDS: Record<Field, string> = {
  replacedOn: "replacement-date",
  oldFinalReading: "replacement-old-final",
  newStartReading: "replacement-new-start",
  reason: "replacement-reason",
}

/** Ngày đầu, ngày cuối của kỳ `YYYY-MM`. */
export function periodBounds(period: string) {
  const [year, month] = period.split("-").map(Number)
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { start: `${period}-01`, end: `${period}-${String(last).padStart(2, "0")}` }
}

/** Kỳ đã bắt đầu thì mới lập được phiếu (ngày thay không sau hôm nay). */
export function canReplaceInPeriod(period: string) {
  return periodBounds(period).start <= todayIsoDate()
}

function readingError(value: string, emptyMessage: string) {
  if (!value.trim()) return emptyMessage
  if (!READING_PATTERN.test(value.trim())) return "Chỉ số phải là số nguyên không âm"
  if (Number(value) > MAX_READING) return "Chỉ số quá lớn"
  return undefined
}

/**
 * MTR-03: Quản lý lập phiếu khi công tơ hỏng được thay mới hoặc quay vòng về 0. Mở từ dòng điện hoặc nước
 * của bảng ghi chỉ số, nên ngày thay giới hạn trong kỳ đang ghi.
 */
export function CreateReplacementDialog({
  row,
  onClose,
  onConflict,
}: {
  row: MeterReadingRow
  onClose: () => void
  onConflict: (message: string) => void
}) {
  const mutation = useCreateMeterReplacement()
  const today = todayIsoDate()
  const bounds = periodBounds(row.period)
  const maxDate = bounds.end < today ? bounds.end : today
  const [replacedOn, setReplacedOn] = useState(maxDate)
  const [oldFinal, setOldFinal] = useState("")
  const [newStart, setNewStart] = useState("0")
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const formRef = useRef<HTMLFormElement>(null)
  const meter = METER_LABELS[row.meterType]
  const unit = METER_UNITS[row.meterType]
  const saving = mutation.isPending

  // Sửa ô nào thì bỏ lỗi của ô đó, các ô chưa sửa giữ nguyên lỗi tới lần gửi sau
  const update = (field: Field, setter: (value: string) => void) => (value: string) => {
    setter(value)
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  const showErrors = (next: Errors) => {
    setErrors(next)
    const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => next[field])
    if (first) requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`#${FIELD_IDS[first]}`)?.focus())
  }

  const validate = (): Errors => {
    const next: Errors = {}
    if (!replacedOn) next.replacedOn = "Ngày thay không được để trống"
    else if (replacedOn > today) next.replacedOn = "Ngày thay không được sau hôm nay"
    else if (replacedOn < bounds.start || replacedOn > bounds.end) next.replacedOn = `Ngày thay phải thuộc kỳ ${formatPeriod(row.period)}`
    next.oldFinalReading = readingError(oldFinal, "Chỉ số cuối công tơ cũ không được để trống")
    if (!next.oldFinalReading && row.previousReading !== null && Number(oldFinal) < row.previousReading) {
      next.oldFinalReading = `Chỉ số cuối công tơ cũ nhỏ hơn chỉ số cũ của kỳ (${row.previousReading})`
    }
    next.newStartReading = readingError(newStart, "Chỉ số đầu công tơ mới không được để trống")
    const trimmed = reason.trim()
    if (!trimmed) next.reason = "Cần ghi lý do"
    else if (trimmed.length < 5 || trimmed.length > 500) next.reason = "Lý do từ 5 đến 500 ký tự"
    return Object.fromEntries(Object.entries(next).filter(([, message]) => message)) as Errors
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const invalid = validate()
    if (Object.keys(invalid).length > 0) {
      showErrors(invalid)
      return
    }
    setErrors({})
    mutation.mutate(
      {
        roomId: row.roomId,
        meterType: row.meterType,
        replacedOn,
        oldFinalReading: Number(oldFinal),
        newStartReading: Number(newStart),
        reason: reason.trim(),
      },
      {
        onSuccess: () => {
          toast.success("Đã gửi phiếu thay công tơ, chờ Chủ nhà duyệt")
          onClose()
        },
        onError: (error) => {
          const code = errorCode(error)
          if (code === "ROOM_NOT_OCCUPIED") {
            showErrors({ replacedOn: "Ngày thay không thuộc hợp đồng đang hiệu lực của phòng. Chọn ngày trong thời gian thuê." })
            return
          }
          if (errorStatus(error) === 409) {
            onClose()
            onConflict(errorMessage(error, "Không lập được phiếu vì dữ liệu của kỳ vừa thay đổi. Đã tải lại bảng ghi chỉ số."))
            return
          }
          const details = fieldErrors(error)
          const mapped: Errors = {}
          for (const { field, message } of details) {
            if (field in FIELD_IDS && !mapped[field as Field]) mapped[field as Field] = message
          }
          if (Object.keys(mapped).length > 0) {
            showErrors(mapped)
            return
          }
          setErrors({
            form: errorStatus(error) === 403
              ? "Bạn không có quyền lập phiếu thay công tơ."
              : errorMessage(error, "Không gửi được phiếu, vui lòng thử lại"),
          })
        },
      },
    )
  }

  const fieldProps = (field: Field) => ({
    id: FIELD_IDS[field],
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${FIELD_IDS[field]}-error` : undefined,
  })
  const fieldError = (field: Field) =>
    errors[field] ? <p id={`${FIELD_IDS[field]}-error`} className="text-xs text-destructive">{errors[field]}</p> : null

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lập phiếu thay công tơ {meter.toLowerCase()}, phòng {row.roomCode}</DialogTitle>
          <DialogDescription>
            Dùng khi công tơ hỏng được thay mới hoặc quay vòng về 0. Phiếu cần Chủ nhà duyệt; trong lúc chờ, chưa ghi được chỉ số {meter.toLowerCase()} kỳ {formatPeriod(row.period)} và phòng chưa phát hành được hóa đơn kỳ này.
          </DialogDescription>
        </DialogHeader>
        <form ref={formRef} className="space-y-4" onSubmit={handleSubmit} noValidate>
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Chỉ số cũ của kỳ: </span>
            <span className="font-medium tabular-nums">{row.previousReading === null ? "Chưa có" : `${row.previousReading} ${unit}`}</span>
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="replacement-date">Ngày thay *</Label>
            <DateInput
              {...fieldProps("replacedOn")}
              name="replacedOn"
              value={replacedOn}
              onValueChange={update("replacedOn", setReplacedOn)}
              min={bounds.start}
              max={maxDate}
              disabled={saving}
            />
            {fieldError("replacedOn")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="replacement-old-final">Chỉ số cuối công tơ cũ ({unit}) *</Label>
              <Input
                {...fieldProps("oldFinalReading")}
                name="oldFinalReading"
                inputMode="numeric"
                autoComplete="off"
                value={oldFinal}
                disabled={saving}
                onChange={(event) => update("oldFinalReading", setOldFinal)(event.target.value)}
              />
              {fieldError("oldFinalReading") ?? <p className="text-xs text-muted-foreground">Công tơ quay vòng về 0: nhập số lớn nhất công tơ hiện được.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="replacement-new-start">Chỉ số đầu công tơ mới ({unit}) *</Label>
              <Input
                {...fieldProps("newStartReading")}
                name="newStartReading"
                inputMode="numeric"
                autoComplete="off"
                value={newStart}
                disabled={saving}
                onChange={(event) => update("newStartReading", setNewStart)(event.target.value)}
              />
              {fieldError("newStartReading") ?? <p className="text-xs text-muted-foreground">Thường là 0.</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="replacement-reason">Lý do *</Label>
            <Textarea
              {...fieldProps("reason")}
              name="reason"
              rows={3}
              maxLength={500}
              value={reason}
              disabled={saving}
              placeholder="Ví dụ: Công tơ cháy, đã thay công tơ mới…"
              onChange={(event) => update("reason", setReason)(event.target.value)}
            />
            {fieldError("reason")}
          </div>
          {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Đóng</Button>
            <Button type="submit" disabled={saving}>{saving ? "Đang gửi…" : "Gửi phiếu"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
