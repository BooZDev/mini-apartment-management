import { z } from "zod"

export type PreviewRoomStatus = "READY" | "SKIPPED" | "ALREADY_ISSUED"

export interface BillingPeriodItem {
  id: string
  period: string
  billingDate: string
  dueDate: string
  eligibleRoomCount: number
  issuedInvoiceCount: number
  createdBy: { id: string; fullName: string }
  createdAt: string
}

export interface PreviewLine {
  chargeTypeId: string | null
  description: string
  calculationMethod: string
  quantity: number
  unit: string
  unitPrice: number
  amount: number
}

export interface PreviewRoom {
  roomId: string
  roomCode: string
  contractId: string
  primaryTenantName: string
  status: PreviewRoomStatus
  skipReasons: string[]
  missingItems: string[]
  lines: PreviewLine[]
  subtotal: number
  roundingAmount: number
  totalAmount: number
  invoiceId?: string
}

export interface BillingPeriodPreview {
  periodId: string
  period: string
  dueDate: string
  rooms: PreviewRoom[]
  summary: {
    readyCount: number
    skippedCount: number
    alreadyIssuedCount: number
    readyTotalAmount: number
  }
}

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

export const extraChargeSchema = z.object({
  roomId: z.string().min(1, "Vui lòng chọn phòng"),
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
    .refine((v) => Number(v) >= 1 && Number(v) <= 1_000_000_000, "Số tiền từ 1 đến 1.000.000.000 đ"),
})

export type ExtraChargeFormValues = z.infer<typeof extraChargeSchema>
