import type { Metadata } from "next"
import { DebtReportPageClient } from "@/components/reports/debt-report-page-client"

export const metadata: Metadata = {
  title: "Công nợ theo phòng",
  description: "Danh sách phòng còn công nợ, hóa đơn quá hạn và tổng tiền còn phải thu dành cho Kế toán và Chủ nhà.",
}

export default function DebtReportPage() {
  return <DebtReportPageClient />
}
