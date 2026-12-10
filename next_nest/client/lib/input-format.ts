/**
 * Định dạng khi gõ cho ô tiền và ô ngày dùng chung (components/ui/money-input.tsx, date-input.tsx).
 * Giá trị gửi API giữ nguyên dạng máy đọc: tiền là chuỗi chữ số ("3500000", "-200000"), ngày là `YYYY-MM-DD`.
 */

/** Số chữ số tối đa của ô tiền: đủ cho 1.000.000.000.000 đồng, các giới hạn nghiệp vụ nhỏ hơn nhiều. */
export const MONEY_MAX_DIGITS = 13

/** Chuỗi người dùng gõ hoặc dán ("3.500.000 đ", "3,500,000") thành chữ số; giữ dấu trừ ở đầu nếu được phép. */
export function toMoneyRaw(text: string, allowNegative = false): string {
  const negative = allowNegative && text.trim().startsWith("-")
  const digits = text.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, MONEY_MAX_DIGITS)
  return negative ? `-${digits}` : digits
}

/** "3500000" thành "3.500.000", "-200000" thành "-200.000"; chuỗi rỗng và "-" giữ nguyên. */
export function groupMoneyDigits(raw: string): string {
  const negative = raw.startsWith("-")
  const digits = negative ? raw.slice(1) : raw
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  return negative ? `-${grouped}` : grouped
}

/** Chữ số gõ vào thành dạng `dd/mm/yyyy` (chèn dấu gạch chéo khi gõ tới chữ số thứ 3 và thứ 5). */
export function maskDateText(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

/** `YYYY-MM-DD` thành `dd/mm/yyyy`; giá trị không hợp lệ thành chuỗi rỗng. */
export function isoToDateText(iso: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "")
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ""
}

/** `dd/mm/yyyy` đủ 10 ký tự và là ngày có thật (năm từ 1900) thành `YYYY-MM-DD`; còn lại thành chuỗi rỗng. */
export function dateTextToIso(text: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text)
  if (!match) return ""
  const [, dd, mm, yyyy] = match
  const day = Number(dd)
  const month = Number(mm)
  const year = Number(yyyy)
  if (year < 1900 || month < 1 || month > 12 || day < 1) return ""
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (day > daysInMonth) return ""
  return `${yyyy}-${mm}-${dd}`
}

/** Ngày lịch (giờ máy) thành `YYYY-MM-DD`, không qua UTC để không lệch ngày. */
export function localDateToIso(date: Date): string {
  const yyyy = String(date.getFullYear()).padStart(4, "0")
  const mm = String(date.getMonth() + 1).padStart(2, "0")
  const dd = String(date.getDate()).padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
}

/** `YYYY-MM-DD` thành ngày lịch (giờ máy, 0 giờ); giá trị không hợp lệ thành `undefined`. */
export function isoToLocalDate(iso: string | null | undefined): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "")
  if (!match) return undefined
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

/** Đếm ký tự có nghĩa (chữ số và dấu trừ) đứng trước vị trí con trỏ. */
export function countSignificant(text: string, caret: number): number {
  let count = 0
  for (let i = 0; i < Math.min(caret, text.length); i++) if (/[\d-]/.test(text[i])) count++
  return count
}

/** Vị trí con trỏ trong chuỗi đã định dạng, ngay sau ký tự có nghĩa thứ `count`. */
export function caretAfterSignificant(formatted: string, count: number): number {
  if (count <= 0) return 0
  let seen = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/[\d-]/.test(formatted[i])) seen++
    if (seen === count) return i + 1
  }
  return formatted.length
}
