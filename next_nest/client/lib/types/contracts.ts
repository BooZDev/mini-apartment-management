import type { ContractStatus } from "@/lib/types/occupants"

export type { ContractStatus }

export type MeterType = "ELECTRICITY" | "WATER"

export type MeterReading = { meterType: MeterType; reading: number }

/** Dịch vụ đăng ký theo hợp đồng; kỳ dạng `YYYY-MM`, `toPeriod = null` là còn dùng. */
export type ContractService = {
  chargeTypeId: string
  chargeTypeName: string
  quantity: number
  fromPeriod: string
  toPeriod: string | null
}

/** Một dịch vụ đăng ký gửi lên khi lập hợp đồng hoặc cập nhật từ một kỳ. */
export type ContractServiceInput = {
  chargeTypeId: string
  quantity: number
}

/** Phụ lục gia hạn. */
export type ContractRenewal = {
  addendumNumber: string | null
  signedOn: string
  previousEndDate: string
  newEndDate: string
  monthlyRent: number | null
  rentCycleMonths: number | null
  effectiveFrom: string
}

/** Người ở trong chi tiết hợp đồng và hợp đồng của người thuê; các trường có hay không tùy vai trò người xem. */
export type ContractOccupant = {
  id?: string
  fullName: string
  isPrimary: boolean
  relationshipToPrimary?: string | null
  phone?: string | null
  moveInDate?: string
  moveOutDate?: string | null
}

/** Hợp đồng trong danh sách, chi tiết và hợp đồng của người thuê. Danh sách và vai trò Chủ nhà không có `occupants`. */
export type Contract = {
  id: string
  roomId: string
  roomCode: string
  contractNumber: string | null
  signedOn: string
  primaryTenant: { occupantId: string; fullName: string }
  tenantUserId: string
  startDate: string
  endDate: string
  monthlyRent: number
  currentMonthlyRent: number
  rentCycleMonths: number
  currentRentCycleMonths: number
  deposit: number
  initialReadings: MeterReading[]
  status: ContractStatus
  note: string | null
  endedOn: string | null
  cancelledBeforeStart: boolean
  endNote: string | null
  finalReadings: MeterReading[]
  settlementInvoiceId: string | null
  depositApplied: number
  depositRefundAmount: number | null
  services: ContractService[]
  occupants?: ContractOccupant[]
  renewals: ContractRenewal[]
  createdAt: string
}

export type ContractSortField = "startDate" | "endDate" | "roomCode" | "createdAt"

export type ContractsQueryParams = {
  q?: string
  roomId?: string
  status?: ContractStatus
  expiringWithinDays?: number
  page?: number
  pageSize?: number
  sort?: string
}

/** Hợp đồng kết thúc trước ngày bắt đầu thì hiển thị là đã hủy. */
export type ContractDisplayStatus = ContractStatus | "CANCELLED"

export function contractDisplayStatus(contract: Pick<Contract, "status" | "cancelledBeforeStart">): ContractDisplayStatus {
  return contract.status === "ENDED" && contract.cancelledBeforeStart ? "CANCELLED" : contract.status
}

export const CONTRACT_DISPLAY_LABELS: Record<ContractDisplayStatus, string> = {
  UPCOMING: "Sắp hiệu lực",
  ACTIVE: "Đang hiệu lực",
  ENDED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
}

export const METER_LABELS: Record<MeterType, string> = {
  ELECTRICITY: "Điện",
  WATER: "Nước",
}

export const METER_UNITS: Record<MeterType, string> = {
  ELECTRICITY: "kWh",
  WATER: "m³",
}

/** `YYYY-MM` thành `MM/YYYY`. */
export function formatPeriod(period: string | null | undefined): string {
  if (!period) return "-"
  const match = /^(\d{4})-(\d{2})/.exec(period)
  return match ? `${match[2]}/${match[1]}` : period
}

/** Số ngày từ hôm nay đến ngày kết thúc (âm nếu đã qua). */
export function daysUntil(isoDate: string, today: string): number {
  const toUtc = (value: string) => {
    const [y, m, d] = value.split("-").map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(isoDate) - toUtc(today)) / 86_400_000)
}
