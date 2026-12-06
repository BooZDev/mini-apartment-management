import type { Metadata } from "next"
import { ProfitReportPageClient } from "@/components/reports/profit-report-page-client"

export const metadata: Metadata = {
  title: "Thu, chi và lợi nhuận",
  description: "Báo cáo thu thuần, tổng chi và lợi nhuận theo tháng dành cho Chủ nhà.",
}

export default function ProfitReportPage() {
  return <ProfitReportPageClient />
}
