"use client"

import * as React from "react"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { caretAfterSignificant, countSignificant, groupMoneyDigits, toMoneyRaw } from "@/lib/input-format"

const moneyNumber = new Intl.NumberFormat("vi-VN")

type MoneyInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode" | "min" | "max"
> & {
  /** Chuỗi chữ số ("3500000", "-200000"), rỗng khi chưa nhập. Có `value` thì ô do nơi dùng điều khiển. */
  value?: string
  defaultValue?: string | number | null
  onValueChange?: (raw: string) => void
  /** Cho gõ dấu trừ ở đầu (phiếu điều chỉnh giảm tiền). */
  allowNegative?: boolean
  /** Giới hạn để trình duyệt chặn gửi form (form không có noValidate); form tự kiểm thì không cần. */
  min?: number
  max?: number
}

/**
 * Ô nhập số tiền (đồng): ô chỉ giữ chữ số người dùng gõ (chèn dấu chấm làm bộ gõ thay cả cụm chữ xóa thiếu, lặp chữ số),
 * dòng nhỏ bên dưới hiện số đã chia nhóm nghìn.
 * Có `name` thì kèm ô ẩn mang chuỗi chữ số để form đọc bằng FormData.
 */
function MoneyInput({
  value,
  defaultValue,
  onValueChange,
  allowNegative = false,
  min,
  max,
  name,
  className,
  ref,
  ...props
}: MoneyInputProps) {
  const controlled = value !== undefined
  const [innerRaw, setInnerRaw] = React.useState(() =>
    defaultValue === undefined || defaultValue === null ? "" : toMoneyRaw(String(defaultValue), allowNegative),
  )
  const raw = controlled ? toMoneyRaw(value, allowNegative) : innerRaw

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

  // Giữ con trỏ đúng chỗ sau khi bỏ ký tự không phải chữ số
  React.useLayoutEffect(() => {
    const input = inputRef.current
    if (input && pendingCaret.current !== null && document.activeElement === input) {
      input.setSelectionRange(pendingCaret.current, pendingCaret.current)
    }
    pendingCaret.current = null
  })

  // Thay cho min, max của ô số gốc: trình duyệt chặn gửi form và báo lý do
  React.useEffect(() => {
    const input = inputRef.current
    if (!input) return
    const amount = raw === "" || raw === "-" ? null : Number(raw)
    let message = ""
    if (amount !== null && min !== undefined && max !== undefined && (amount < min || amount > max)) {
      message = `Số tiền phải từ ${moneyNumber.format(min)} đến ${moneyNumber.format(max)} đồng`
    } else if (amount !== null && min !== undefined && amount < min) {
      message = `Số tiền không được nhỏ hơn ${moneyNumber.format(min)} đồng`
    } else if (amount !== null && max !== undefined && amount > max) {
      message = `Số tiền không được lớn hơn ${moneyNumber.format(max)} đồng`
    }
    input.setCustomValidity(message)
  }, [raw, min, max])

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const typed = event.target.value
    const caret = event.target.selectionStart ?? typed.length
    const next = toMoneyRaw(typed, allowNegative)
    pendingCaret.current = caretAfterSignificant(next, countSignificant(typed, caret))
    if (!controlled) setInnerRaw(next)
    onValueChange?.(next)
  }

  return (
    <>
      <InputGroup className={className}>
        <InputGroupInput
          {...props}
          ref={setRefs}
          type="text"
          inputMode={allowNegative ? "text" : "numeric"}
          autoComplete="off"
          value={raw}
          onChange={handleChange}
          className="tabular-nums"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText aria-hidden="true">đ</InputGroupText>
        </InputGroupAddon>
        {name && <input type="hidden" name={name} value={raw === "-" ? "" : raw} />}
      </InputGroup>
      {raw !== "" && raw !== "-" && (
        <p aria-hidden="true" className="text-xs text-muted-foreground tabular-nums">
          {groupMoneyDigits(raw)} đ
        </p>
      )}
    </>
  )
}

export { MoneyInput }
