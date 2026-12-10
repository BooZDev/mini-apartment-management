"use client"

import { CalendarDays } from "lucide-react"
import * as React from "react"
import { vi } from "react-day-picker/locale"
import { Calendar } from "@/components/ui/calendar"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  caretAfterSignificant,
  countSignificant,
  dateTextToIso,
  isoToDateText,
  isoToLocalDate,
  localDateToIso,
  maskDateText,
} from "@/lib/input-format"

type DateInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max"
> & {
  /** `YYYY-MM-DD`, rỗng khi chưa nhập đủ hoặc ngày không có thật. Có `value` thì ô do nơi dùng điều khiển. */
  value?: string
  defaultValue?: string | null
  onValueChange?: (iso: string) => void
  /** `YYYY-MM-DD`: lịch khóa ngày ngoài khoảng, trình duyệt chặn gửi form (form không có noValidate). */
  min?: string
  max?: string
}

type DateState = { text: string; value: string }

// Tên thứ dạng ngắn của date-fns ("Th 2") quá rộng cho ô lịch; dùng cách viết thường gặp trên lịch Việt
const WEEKDAY_SHORT = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]

/**
 * Ô nhập ngày dạng `dd/mm/yyyy`, giống nhau trên mọi trình duyệt (ô ngày gốc hiện theo ngôn ngữ của trình duyệt).
 * Gõ số thì tự chèn dấu gạch chéo; nút bên phải mở lịch tiếng Việt, chọn được tháng, năm trong danh sách.
 * Có `name` thì kèm ô ẩn mang `YYYY-MM-DD` để form đọc bằng FormData.
 */
function DateInput({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  name,
  disabled,
  readOnly,
  className,
  ref,
  ...props
}: DateInputProps) {
  const controlled = value !== undefined
  const [state, setState] = React.useState<DateState>(() => {
    if (controlled) return { text: isoToDateText(value), value }
    const text = isoToDateText(defaultValue)
    return { text, value: dateTextToIso(text) }
  })
  // Nơi dùng đổi giá trị (đặt lại form, điền gợi ý): hiện theo giá trị mới. Giá trị rỗng do đang gõ dở thì giữ chữ đang gõ
  if (controlled && value !== state.value) {
    setState({ text: isoToDateText(value), value })
  }

  const [open, setOpen] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const pendingCaret = React.useRef<number | null>(null)
  const setRefs = React.useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  React.useLayoutEffect(() => {
    const input = inputRef.current
    if (input && pendingCaret.current !== null && document.activeElement === input) {
      input.setSelectionRange(pendingCaret.current, pendingCaret.current)
    }
    pendingCaret.current = null
  })

  // Thay cho kiểm tra của ô ngày gốc: trình duyệt chặn gửi form và báo lý do
  React.useEffect(() => {
    const input = inputRef.current
    if (!input) return
    let message = ""
    if (state.text !== "" && state.value === "") {
      message = "Hãy nhập ngày theo dạng ngày/tháng/năm, ví dụ 05/12/2026"
    } else if (state.value && min && state.value < min) {
      message = `Ngày không được trước ${isoToDateText(min)}`
    } else if (state.value && max && state.value > max) {
      message = `Ngày không được sau ${isoToDateText(max)}`
    }
    input.setCustomValidity(message)
  }, [state, min, max])

  function commit(next: DateState) {
    setState(next)
    if (next.value !== state.value) onValueChange?.(next.value)
  }

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const typed = event.target.value
    const caret = event.target.selectionStart ?? typed.length
    const text = maskDateText(typed)
    pendingCaret.current = caretAfterSignificant(text, countSignificant(typed, caret))
    commit({ text, value: dateTextToIso(text) })
  }

  function handleSelect(date: Date | undefined) {
    if (!date) return
    const iso = localDateToIso(date)
    commit({ text: isoToDateText(iso), value: iso })
    setOpen(false)
    inputRef.current?.focus()
  }

  const selected = isoToLocalDate(state.value)
  const minDate = isoToLocalDate(min)
  const maxDate = isoToLocalDate(max)
  const today = new Date()
  // Lịch mở ở tháng đang chọn; chưa chọn thì tháng hiện tại, kéo vào trong khoảng cho phép
  const openMonth =
    selected ?? (minDate && today < minDate ? minDate : maxDate && today > maxDate ? maxDate : today)
  const disabledDays = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ]

  return (
    <InputGroup className={className} data-disabled={disabled ? "true" : undefined}>
      <InputGroupInput
        {...props}
        ref={setRefs}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/yyyy"
        maxLength={10}
        disabled={disabled}
        readOnly={readOnly}
        value={state.text}
        onChange={handleChange}
        className="tabular-nums"
      />
      <InputGroupAddon align="inline-end">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <InputGroupButton size="icon-xs" aria-label="Chọn ngày trên lịch" disabled={disabled || readOnly}>
              <CalendarDays />
            </InputGroupButton>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar
              mode="single"
              locale={vi}
              captionLayout="dropdown"
              selected={selected}
              defaultMonth={openMonth}
              startMonth={minDate ?? new Date(1920, 0)}
              endMonth={maxDate ?? new Date(today.getFullYear() + 10, 11)}
              disabled={disabledDays}
              onSelect={handleSelect}
              formatters={{ formatWeekdayName: (date) => WEEKDAY_SHORT[date.getDay()] }}
              autoFocus
            />
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
      {name && <input type="hidden" name={name} value={state.value} />}
    </InputGroup>
  )
}

export { DateInput }
