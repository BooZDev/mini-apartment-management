import { z } from "zod"
import { todayIsoDate } from "@/lib/format"

/**
 * Thông báo bắt buộc theo test case Chương 9 (Bảng 9-8), AC-18-04 và API Spec PAY-01
 * khi chưa chọn hóa đơn hoặc chưa chọn người nộp.
 */
export const INVALID_PAYMENT_MESSAGE = "Vui lòng nhập khoản nộp hợp lí!"

/** Giá trị đặc biệt cho lựa chọn người nộp "Khác" (BR-28, AC-18-03). */
export const OTHER_PAYER_VALUE = "__OTHER__"

/** Giới hạn số tiền khớp với backend CreatePaymentDto (MAX_MONEY * 10 = 10 tỷ đồng). */
export const MAX_PAYMENT_AMOUNT = 10_000_000_000

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/** Chuẩn hóa chuỗi tiền nhập tay (cho phép dấu chấm, phẩy hoặc khoảng trắng phân tách hàng nghìn). */
export function parseMoneyInput(raw: string): number {
  const cleaned = raw.replace(/[.\s,]/g, "").trim()
  if (!/^\d+$/.test(cleaned)) return Number.NaN
  return Number(cleaned)
}

/** Biểu mẫu ghi nhận thanh toán (PAY-01, BR-27..BR-30, BR-33, AC-18-01..AC-18-08). */
export const createPaymentSchema = z
  .object({
    invoiceId: z.string().trim().min(1, INVALID_PAYMENT_MESSAGE),
    amount: z
      .string()
      .trim()
      .min(1, "Số tiền không được để trống")
      .refine((v) => {
        const parsed = parseMoneyInput(v)
        return Number.isInteger(parsed) && parsed > 0
      }, "Số tiền phải là số nguyên lớn hơn 0")
      .refine((v) => {
        const parsed = parseMoneyInput(v)
        return Number.isNaN(parsed) || parsed <= MAX_PAYMENT_AMOUNT
      }, "Số tiền quá lớn"),
    method: z.enum(["CASH", "BANK_TRANSFER"], {
      message: "Vui lòng chọn hình thức thanh toán",
    }),
    referenceCode: z.string().trim().max(50, "Mã giao dịch tối đa 50 ký tự"),
    payerSelection: z.string().trim().min(1, INVALID_PAYMENT_MESSAGE),
    payerName: z.string().trim().max(100, "Tên người nộp tối đa 100 ký tự"),
    paidOn: z
      .string()
      .trim()
      .min(1, "Ngày nộp không được để trống")
      .refine(isValidIsoDate, "Ngày nộp không hợp lệ")
      .refine((v) => !isValidIsoDate(v) || v <= todayIsoDate(), "Ngày nộp không được sau hôm nay"),
    note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự"),
  })
  .superRefine((data, ctx) => {
    if (data.payerSelection === OTHER_PAYER_VALUE && data.payerName.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payerName"],
        message: INVALID_PAYMENT_MESSAGE,
      })
    }
  })

export type CreatePaymentFormValues = z.infer<typeof createPaymentSchema>
