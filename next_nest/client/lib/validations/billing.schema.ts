import { z } from "zod"

const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false
  const [y, m, d] = value.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

/** Biểu mẫu lên lịch kỳ thu (BIL-02, AC-15-10, AC-15-11). */
export const createBillingPeriodSchema = z
  .object({
    period: z
      .string()
      .trim()
      .min(1, "Vui lòng chọn tháng thu")
      .regex(PERIOD_REGEX, "Tháng thu phải có dạng YYYY-MM"),
    billingDate: z
      .string()
      .trim()
      .refine((v) => v === "" || isValidIsoDate(v), "Ngày thu không hợp lệ"),
    dueDate: z
      .string()
      .trim()
      .refine((v) => v === "" || isValidIsoDate(v), "Hạn thanh toán không hợp lệ"),
  })
  .superRefine((data, ctx) => {
    if (data.billingDate && data.dueDate && data.dueDate < data.billingDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Hạn thanh toán không được trước ngày thu",
      })
    }
  })

export type CreateBillingPeriodFormValues = z.infer<typeof createBillingPeriodSchema>

/** Biểu mẫu sửa lịch thu của kỳ chưa phát hành (BIL-08, AC-15-11). */
export const updateBillingPeriodSchema = z
  .object({
    billingDate: z
      .string()
      .trim()
      .min(1, "Ngày thu không được để trống")
      .refine(isValidIsoDate, "Ngày thu không hợp lệ"),
    dueDate: z
      .string()
      .trim()
      .min(1, "Hạn thanh toán không được để trống")
      .refine(isValidIsoDate, "Hạn thanh toán không hợp lệ"),
  })
  .superRefine((data, ctx) => {
    if (data.dueDate < data.billingDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Hạn thanh toán không được trước ngày thu",
      })
    }
  })

export type UpdateBillingPeriodFormValues = z.infer<typeof updateBillingPeriodSchema>

/** Biểu mẫu thiết lập lịch thu mặc định của tòa (SET-02). */
export const billingSettingsSchema = z.object({
  defaultBillingDay: z
    .string()
    .trim()
    .min(1, "Ngày thu mặc định không được để trống")
    .refine((v) => {
      const n = Number(v)
      return Number.isInteger(n) && n >= 1 && n <= 31
    }, "Ngày thu mặc định phải là số nguyên từ 1 đến 31"),
  defaultPaymentTermDays: z
    .string()
    .trim()
    .min(1, "Số ngày đến hạn không được để trống")
    .refine((v) => {
      const n = Number(v)
      return Number.isInteger(n) && n >= 0 && n <= 60
    }, "Số ngày đến hạn phải là số nguyên từ 0 đến 60"),
})

export type BillingSettingsFormValues = z.infer<typeof billingSettingsSchema>
