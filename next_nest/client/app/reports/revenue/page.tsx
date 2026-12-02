import type { Metadata } from "next"
import { RevenueReportPageClient } from "@/components/reports/revenue-report-page-client"

export const metadata: Metadata = {
  title: "Báo cáo doanh thu theo tháng",
  description: "Thống kê tiền thực thu, cấn trừ cọc, hoàn tiền và doanh thu thuần theo tháng dành cho Chủ nhà.",
}

export default function RevenueReportPage() {
  return <RevenueReportPageClient />
}
