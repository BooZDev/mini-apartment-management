export type MeterType = "ELECTRICITY" | "WATER"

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
