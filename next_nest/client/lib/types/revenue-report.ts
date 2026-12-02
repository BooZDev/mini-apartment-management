export type RevenueReportQuery = {
  fromMonth: string
  toMonth: string
}

/** RPT-02 Doanh thu theo tháng (`GET /api/v1/reports/revenue`). */
export type RevenueReportRow = {
  month: string
  totalCollected: number
  paymentCount: number
  cashAmount: number
  bankTransferAmount: number
  depositAmount: number
  cancelledAmount: number
  refundedAmount: number
  netCollected: number
}
