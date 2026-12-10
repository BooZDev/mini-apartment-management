import { z } from "zod"

export interface CreateExtraChargePayload {
  roomId: string
  description: string
  amount: number
}

export interface CreatedExtraCharge {
  id: string
  roomId: string
  description: string
  amount: number
}

/** Phòng chọn riêng ở ô chọn phòng (mặc định lấy từ bản xem trước), không nằm trong form. */
export const extraChargeSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Nội dung không được để trống")
    .max(100, "Nội dung tối đa 100 ký tự"),
  amount: z
    .string()
    .trim()
    .min(1, "Số tiền không được để trống")
    .refine((v) => /^\d+$/.test(v), "Số tiền phải là số nguyên dương (đồng)")
    .refine((v) => Number(v) >= 1 && Number(v) <= 1_000_000_000, "Số tiền từ 1 đến 1.000.000.000 đồng"),
})

export type ExtraChargeFormValues = z.infer<typeof extraChargeSchema>
