import { z } from "zod"
import type { ApprovalStatus } from "@/lib/types/billing"

export type CreateAdjustmentPayload = {
  amount: number
  reason: string
}

export type AdjustmentsQueryParams = {
  status?: ApprovalStatus
  invoiceId?: string
  page?: number
  pageSize?: number
}

export const ADJUSTMENT_REASON_MAX = 500

/** Lập phiếu điều chỉnh (ADJ-01): số dương để cộng, số âm để giảm, khác 0. */
export const adjustmentSchema = z.object({
  invoiceId: z.string().min(1, "Vui lòng chọn hóa đơn"),
  amount: z
    .string()
    .trim()
    .min(1, "Số tiền không được để trống")
    .refine((v) => /^-?\d+$/.test(v), "Số tiền phải là số nguyên (đồng)")
    .refine((v) => Number(v) !== 0, "Số tiền phải khác 0")
    .refine((v) => Math.abs(Number(v)) <= 1_000_000_000, "Số tiền tối đa 1.000.000.000 đồng"),
  reason: z
    .string()
    .trim()
    .min(1, "Cần ghi lý do")
    .min(5, "Lý do từ 5 đến 500 ký tự")
    .max(ADJUSTMENT_REASON_MAX, "Lý do từ 5 đến 500 ký tự"),
})

export type AdjustmentFormValues = z.infer<typeof adjustmentSchema>
