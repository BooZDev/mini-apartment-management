import type { ContractStatus } from "@/lib/types/occupants"

export type DebtSortField = "totalBalance" | "overdueBalance" | "roomCode" | "oldestDueDate"

export type DebtReportQuery = {
  q?: string
  overdueOnly?: boolean
  page?: number
  pageSize?: number
  /** Thêm dấu `-` phía trước để sắp giảm dần; mặc định phía API là `-totalBalance`. */
  sort?: string
}

/** RPT-01 Công nợ (`GET /api/v1/reports/debts`): mỗi dòng là một hợp đồng còn hóa đơn nợ. */
export type DebtRow = {
  roomId: string
  roomCode: string
  contractId: string
  primaryTenantName: string
  contractStatus: ContractStatus
  unpaidInvoiceCount: number
  totalBalance: number
  overdueBalance: number
  hasOverdue: boolean
  oldestDueDate: string
}

/** Tổng trên toàn bộ kết quả sau lọc, không chỉ trang hiện tại. */
export type DebtTotals = {
  rowCount: number
  totalBalance: number
  overdueBalance: number
}
