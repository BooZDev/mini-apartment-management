import type { Metadata } from "next"
import { OccupancyReportPageClient } from "@/components/reports/occupancy-report-page-client"

export const metadata: Metadata = {
  title: "Báo cáo lấp đầy",
  description: "Tỷ lệ lấp đầy, phòng trống và hợp đồng sắp hết hạn.",
}

export default function OccupancyReportPage() {
  return <OccupancyReportPageClient />
}
