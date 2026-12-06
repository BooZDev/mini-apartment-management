export type ProfitReportQuery = {
  fromMonth: string
  toMonth: string
}

/** RPT-03 Thu, chi, lợi nhuận (`GET /api/v1/reports/profit`). */
export type ProfitReportRow = {
  month: string
  revenue: number
  expenses: number
  profit: number
  expensesByCategory: {
    categoryName: string
    amount: number
  }[]
}
