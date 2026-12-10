export type MeterType = "ELECTRICITY" | "WATER"

export const METER_LABELS: Record<MeterType, string> = { ELECTRICITY: "Điện", WATER: "Nước" }
export const METER_UNITS: Record<MeterType, string> = { ELECTRICITY: "kWh", WATER: "m³" }

export type MeterReplacementStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN"

/** Phiếu thay công tơ đầy đủ (MTR-03 đến MTR-06). */
export type MeterReplacementRecord = {
  id: string
  roomId: string
  roomCode: string
  meterType: MeterType
  replacedOn: string
  period: string
  oldFinalReading: number
  newStartReading: number
  reason: string
  status: MeterReplacementStatus
  requestedBy: { id: string; fullName: string }
  requestedAt: string
  decidedBy: { id: string; fullName: string } | null
  decidedAt: string | null
  decisionNote: string | null
  /** Chỉ có khi duyệt: chỉ số của kỳ đã ghi trước đó bị xóa để ghi lại theo công tơ mới. */
  readingCleared?: boolean
}

export type CreateMeterReplacementPayload = {
  roomId: string
  meterType: MeterType
  replacedOn: string
  oldFinalReading: number
  newStartReading: number
  reason: string
}

export type MeterReplacementsQueryParams = {
  status?: MeterReplacementStatus
  roomId?: string
  period?: string
  meterType?: MeterType
  page?: number
  pageSize?: number
}

export type MeterReplacement = {
  id: string
  status: "PENDING" | "APPROVED"
  replacedOn: string
  oldFinalReading: number
  newStartReading: number
}

export type MeterReadingRow = {
  roomId: string
  roomCode: string
  meterType: MeterType
  period: string
  previousReading: number | null
  currentReading: number | null
  consumption: number | null
  isLocked: boolean
  replacement: MeterReplacement | null
  recordedBy: { id: string; fullName: string } | null
  recordedAt: string | null
}

export type BillingPeriod = {
  id: string
  period: string
  billingDate: string
  dueDate: string
  eligibleRoomCount: number
  issuedInvoiceCount: number
  createdBy: { id: string; fullName: string }
  createdAt: string
}

export type SaveMeterReadingItem = {
  roomId: string
  meterType: MeterType
  currentReading: number
}
